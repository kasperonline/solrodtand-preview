import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DENTITION_TEETH } from '../data/dentitionManifest';

interface LoadedToothItem {
  fdi: number;
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  uniforms: {
    uScanHighlight: { value: number };
  };
  centerX: number;
  hoverAmount: number;
}

/**
 * Mirrors a BufferGeometry across X while preserving outward triangle winding and normals.
 */
function mirrorGeometryX(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geom = source.clone();
  for (const attrName of ['position', 'normal', 'tangent'] as const) {
    const attr = geom.attributes[attrName];
    if (!attr) continue;
    for (let i = 0; i < attr.count; i++) {
      attr.setX(i, -attr.getX(i));
    }
    if (attrName === 'tangent') {
      for (let i = 0; i < attr.count; i++) {
        attr.setW(i, -attr.getW(i));
      }
    }
    attr.needsUpdate = true;
  }

  const index = geom.index;
  if (index) {
    const arr = index.array as Uint16Array | Uint32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    index.needsUpdate = true;
  }

  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

/**
 * Builds a smooth, anatomical translucent gingiva (gum) envelope tightly fitted around
 * the actual placed tooth root & cervical coordinates of the upper or lower jaw,
 * letting the real anatomical roots show softly through the semi-transparent gum tissue.
 */
function createTranslucentGingivaGeometry(
  orderedTeeth: { pos: THREE.Vector3; box: THREE.Box3; fdi: number }[],
  isUpper: boolean,
): THREE.BufferGeometry {
  // Build control points along the real tooth arch from right 2nd molar to left 2nd molar
  const rawPts = orderedTeeth.map((t) => {
    const c = t.box.getCenter(new THREE.Vector3());
    // Cervical margin sits roughly ~42% from crown tip toward root apex
    const h = t.box.max.y - t.box.min.y;
    const neckY = isUpper ? t.box.min.y + h * 0.40 : t.box.max.y - h * 0.40;
    const apexY = isUpper ? t.box.max.y + 0.14 : t.box.min.y - 0.14;
    return {
      pt: new THREE.Vector3(c.x, neckY, c.z),
      neckY,
      apexY,
      depth: Math.max(0.75, (t.box.max.z - t.box.min.z) * 0.56),
    };
  });

  // Slightly extend past the 2nd molars for clean rounded posterior gum closure
  const firstDir = rawPts[0].pt.clone().sub(rawPts[1].pt).normalize().multiplyScalar(0.45);
  const lastDir = rawPts[rawPts.length - 1].pt
    .clone()
    .sub(rawPts[rawPts.length - 2].pt)
    .normalize()
    .multiplyScalar(0.45);

  const curvePts = [
    rawPts[0].pt.clone().add(firstDir),
    ...rawPts.map((r) => r.pt),
    rawPts[rawPts.length - 1].pt.clone().add(lastDir),
  ];

  const archCurve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal', 0.5);

  // Sample average root apex height cleanly across the jaw
  const avgApexY = isUpper
    ? Math.max(...rawPts.map((r) => r.apexY)) - 0.08
    : Math.min(...rawPts.map((r) => r.apexY)) + 0.08;

  const uSteps = 120;
  const vSteps = 28;
  const positions: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let iu = 0; iu <= uSteps; iu++) {
    const u = iu / uSteps;
    const pt = archCurve.getPointAt(u);
    const tangent = archCurve.getTangentAt(u).setY(0).normalize();
    // Outward normal pointing toward lips/cheeks
    const outward = new THREE.Vector3().crossVectors(up, tangent).normalize();
    // Ensure outward points away from center (0, y, -0.8)
    const radialCheck = new THREE.Vector3(pt.x, 0, pt.z + 0.9);
    if (outward.dot(radialCheck) < 0) outward.negate();

    // Find distance to nearest tooth center for subtle natural interdental papilla scalloping
    let minD = 99;
    let nearestNeck = pt.y;
    for (const r of rawPts) {
      const d = Math.hypot(pt.x - r.pt.x, pt.z - r.pt.z);
      if (d < minD) {
        minD = d;
        nearestNeck = r.neckY;
      }
    }
    const papilla = Math.min(0.14, minD * 0.34);

    // Taper smoothly at the very back ends of the jaw
    const endTaper = Math.min(1, Math.min(u, 1 - u) / 0.06);
    const smoothEnd = endTaper * endTaper * (3 - 2 * endTaper);

    // Buccal/lingual thickness slightly wider posteriorly around molars
    const postFactor = 1.0 + 0.24 * Math.abs(u - 0.5) * 2;
    const halfThick = 0.52 * postFactor * (0.35 + 0.65 * smoothEnd);

    const marginY = isUpper
      ? nearestNeck - papilla * 0.85 * smoothEnd
      : nearestNeck + papilla * 0.85 * smoothEnd;

    const topY = isUpper
      ? avgApexY - (1 - smoothEnd) * 0.28
      : avgApexY + (1 - smoothEnd) * 0.28;

    const midY = (marginY + topY) * 0.5;
    const halfH = Math.abs(topY - marginY) * 0.5;

    for (let iv = 0; iv <= vSteps; iv++) {
      const phi = (iv / vSteps) * Math.PI * 2;
      const cPhi = Math.cos(phi); // +1 buccal/labial, -1 lingual/palatal
      const sPhi = Math.sin(phi); // vertical around cross-section

      // Slight squaring at apical border for clean anatomical medical-model silhouette
      const sqY = Math.sign(sPhi) * Math.pow(Math.abs(sPhi), 0.78);
      const sqZ = Math.sign(cPhi) * Math.pow(Math.abs(cPhi), 0.88);

      // Gentle alveolar contour narrowing slightly toward tooth neck
      const crownSide = isUpper ? sqY < 0 : sqY > 0;
      const neckPinch = crownSide ? 1 - 0.24 * Math.abs(sqY) : 1.04;

      const offsetOut = sqZ * halfThick * neckPinch;
      const px = pt.x + outward.x * offsetOut;
      const py = midY + sqY * halfH;
      const pz = pt.z + outward.z * offsetOut;

      positions.push(px, py, pz);
    }
  }

  for (let iu = 0; iu < uSteps; iu++) {
    for (let iv = 0; iv < vSteps; iv++) {
      const a = iu * (vSteps + 1) + iv;
      const b = a + vSteps + 1;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates the custom University of Dundee enamel + cementum root material:
 * Uses the embedded Tissue Parameter Atlas (R = enamel mask, G = roughness, A = baked AO)
 * to render realistic, clean white human tooth crowns and natural ivory roots,
 * with subtle optical cyan scan highlight under the moving laser line or cursor.
 */
function createDentalTissueMaterial(
  baseMat: THREE.MeshStandardMaterial,
): { material: THREE.MeshPhysicalMaterial; uniforms: { uScanHighlight: { value: number } } } {
  const uniforms = {
    uScanHighlight: { value: 0 },
  };

  const paramMap = baseMat.roughnessMap ?? baseMat.metalnessMap ?? null;
  const normalMap = baseMat.normalMap ?? null;

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.22,
    metalness: 0.0,
    ior: 1.58,
    clearcoat: 0.82,
    clearcoatRoughness: 0.14,
    normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: paramMap,
  });

  if (paramMap) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uScanHighlight = uniforms.uScanHighlight;
      shader.uniforms.uParamAtlas = { value: paramMap };

      shader.fragmentShader =
        'uniform float uScanHighlight;\nuniform sampler2D uParamAtlas;\n' +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
             vec4 tissue = texture2D(uParamAtlas, vRoughnessMapUv);
             float enamelMask = smoothstep(0.32, 0.68, tissue.r);
             float ao = mix(0.76, 1.0, tissue.a);
             vec3 crownColor = vec3(0.975, 0.975, 0.968);
             vec3 rootColor  = vec3(0.865, 0.775, 0.690);
             vec3 baseTissue = mix(rootColor, crownColor, enamelMask) * ao;
             vec3 scanTint = vec3(0.72, 0.93, 1.0);
             diffuseColor.rgb = mix(baseTissue, scanTint, uScanHighlight * 0.28 * enamelMask);`,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `float roughnessFactor = roughness;
             vec4 tRough = texture2D(uParamAtlas, vRoughnessMapUv);
             float eMask = smoothstep(0.32, 0.68, tRough.r);
             roughnessFactor = mix(0.62, 0.14, eMask);`,
          );
    };
  }

  return { material: mat, uniforms };
}

/**
 * Initializes the Interactive 3D Human Dentition Hero Stage using the University of Dundee
 * School of Dentistry 28-tooth permanent dentition (CC BY 4.0) with natural Class I occlusion,
 * translucent gingiva showing the anatomical roots, and understated cursor response.
 */
export function initDentalArch3D(container: HTMLElement): void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(27, 1, 0.05, 100);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  // Balanced clinical studio lighting
  scene.add(new THREE.AmbientLight(0xf6f9fd, 1.55));

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.25);
  keyLight.position.set(4.5, 5.0, 9.0);
  scene.add(keyLight);

  const softFill = new THREE.DirectionalLight(0xeef6ff, 1.15);
  softFill.position.set(-5.5, -2.0, 6.5);
  scene.add(softFill);

  const cyanRim = new THREE.DirectionalLight(0x38bdf8, 1.05);
  cyanRim.position.set(-5.0, 3.5, -5.0);
  scene.add(cyanRim);

  const rightBack = new THREE.DirectionalLight(0xffffff, 0.85);
  rightBack.position.set(6.0, -1.5, -4.0);
  scene.add(rightBack);

  const dentitionRig = new THREE.Group();
  scene.add(dentitionRig);

  const archPivot = new THREE.Group();
  dentitionRig.add(archPivot);

  // Subtle vertical optical scan line sweeping across the dentition
  const scanFramePts = [
    new THREE.Vector3(0, -1.35, -1.7),
    new THREE.Vector3(0, 1.35, -1.7),
    new THREE.Vector3(0, 1.35, 1.7),
    new THREE.Vector3(0, -1.35, 1.7),
    new THREE.Vector3(0, -1.35, -1.7),
  ];
  const scanLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(scanFramePts),
    new THREE.LineBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.2,
    }),
  );
  dentitionRig.add(scanLine);

  const teethItems: LoadedToothItem[] = [];
  const raycastTargets: THREE.Mesh[] = [];
  let modelReady = false;

  const loader = new GLTFLoader();
  loader.load(
    './assets/models/dundee-dentition.glb',
    (gltf) => {
      const sourceMeshes = new Map<number, THREE.Mesh>();
      gltf.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const match = /^FDI_(\d+)$/.exec(obj.name);
          if (match) {
            sourceMeshes.set(Number(match[1]), obj);
          }
        }
      });

      const mirrorMat4 = new THREE.Matrix4().makeScale(-1, 1, 1);
      const mirroredCache = new Map<number, THREE.BufferGeometry>();

      // Prepare slightly scaled molar fallback for FDI 26/16 using FDI_27
      const src27 = sourceMeshes.get(27);
      let geom26: THREE.BufferGeometry | null = null;
      if (src27) {
        geom26 = src27.geometry.clone();
        geom26.computeBoundingBox();
        const b27 = geom26.boundingBox!;
        const c27 = b27.getCenter(new THREE.Vector3());
        geom26.translate(-c27.x, -c27.y, -c27.z);
        geom26.scale(1.12, 1.06, 1.08);
        geom26.computeBoundingBox();
      }

      const rawAssembly = new THREE.Group();
      const placedByFdi = new Map<number, { pos: THREE.Vector3; box: THREE.Box3; fdi: number }>();

      for (const entry of DENTITION_TEETH) {
        const srcMesh =
          entry.source === 26 ? src27 : sourceMeshes.get(entry.source);
        if (!srcMesh) continue;

        const baseGeom =
          entry.source === 26 && geom26 ? geom26 : srcMesh.geometry;

        const m = new THREE.Matrix4().fromArray(entry.matrix);
        // Bring upper & lower arches into tight, natural, closed Class I human occlusion (matching reference!)
        const isUpper = entry.fdi < 30;
        m.elements[13] += isUpper ? -0.06 : 0.06;

        let geomToUse = baseGeom;
        if (m.determinant() < 0) {
          const cacheKey = entry.source;
          if (!mirroredCache.has(cacheKey)) {
            mirroredCache.set(cacheKey, mirrorGeometryX(baseGeom));
          }
          geomToUse = mirroredCache.get(cacheKey)!;
          m.multiply(mirrorMat4);
        }

        const { material, uniforms } = createDentalTissueMaterial(
          srcMesh.material as THREE.MeshStandardMaterial,
        );

        const mesh = new THREE.Mesh(geomToUse, material);
        mesh.name = `FDI_${entry.fdi}`;
        mesh.applyMatrix4(m);
        mesh.updateMatrixWorld(true);
        mesh.userData.toothIdx = teethItems.length;

        const worldBox = new THREE.Box3().setFromObject(mesh);
        const worldPos = worldBox.getCenter(new THREE.Vector3());
        placedByFdi.set(entry.fdi, { pos: worldPos, box: worldBox, fdi: entry.fdi });

        rawAssembly.add(mesh);
        raycastTargets.push(mesh);
        teethItems.push({
          fdi: entry.fdi,
          mesh,
          material,
          uniforms,
          centerX: worldPos.x,
          hoverAmount: 0,
        });
      }

      // Build anatomically fitted translucent upper & lower gingiva envelopes over the roots
      const upperOrder = [17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27]
        .map((fdi) => placedByFdi.get(fdi))
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      const lowerOrder = [47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37]
        .map((fdi) => placedByFdi.get(fdi))
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      const createGumMaterial = () =>
        new THREE.MeshPhysicalMaterial({
          color: 0xd999a3,
          roughness: 0.34,
          metalness: 0.0,
          clearcoat: 0.52,
          clearcoatRoughness: 0.24,
          transparent: true,
          opacity: 0.46,
          depthWrite: false,
          side: THREE.FrontSide,
        });

      if (upperOrder.length >= 4) {
        const upperGum = new THREE.Mesh(
          createTranslucentGingivaGeometry(upperOrder, true),
          createGumMaterial(),
        );
        upperGum.renderOrder = 2;
        rawAssembly.add(upperGum);
      }

      if (lowerOrder.length >= 4) {
        const lowerGum = new THREE.Mesh(
          createTranslucentGingivaGeometry(lowerOrder, false),
          createGumMaterial(),
        );
        lowerGum.renderOrder = 2;
        rawAssembly.add(lowerGum);
      }

      // Center & normalize assembly cleanly into hero viewport scale
      const totalBox = new THREE.Box3().setFromObject(rawAssembly);
      const center = totalBox.getCenter(new THREE.Vector3());
      const size = totalBox.getSize(new THREE.Vector3());
      rawAssembly.position.sub(center);

      const normScale = 3.55 / Math.max(size.x, size.y, size.z, 0.001);
      archPivot.scale.setScalar(normScale);
      archPivot.add(rawAssembly);
      archPivot.updateMatrixWorld(true);

      // Update normalized centerX for laser scan beam sync
      for (const item of teethItems) {
        item.centerX = (item.centerX - center.x) * normScale;
      }

      modelReady = true;
      renderFrame(performance.now());
    },
    undefined,
    () => {
      // Fail gracefully if GLB unavailable
    },
  );

  // Understated pointer interaction (preserving the smooth animation the user liked)
  const pointerNDC = new THREE.Vector2(99, 99);
  const smoothCursor = { x: 0, y: 0, tx: 0, ty: 0 };
  const raycaster = new THREE.Raycaster();
  let hoveredIdx = -1;

  const heroEl = container.closest('section') ?? document.body;

  heroEl.addEventListener(
    'pointermove',
    (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      pointerNDC.set(nx, ny);
      smoothCursor.tx = Math.max(-1, Math.min(1, nx));
      smoothCursor.ty = Math.max(-1, Math.min(1, ny));
    },
    { passive: true },
  );

  heroEl.addEventListener(
    'pointerleave',
    () => {
      pointerNDC.set(99, 99);
      smoothCursor.tx = 0;
      smoothCursor.ty = 0;
      hoveredIdx = -1;
    },
    { passive: true },
  );

  let width = 1;
  let height = 1;

  function resize(): void {
    const rect = container.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    camera.aspect = width / height;

    if (width >= 1100) {
      dentitionRig.position.set(1.16, -0.02, 0);
      dentitionRig.scale.setScalar(0.85);
      camera.position.set(0, 0.08, 7.8);
      camera.lookAt(0.05, 0, 0);
    } else if (width >= 680) {
      dentitionRig.position.set(0.68, -0.22, -0.2);
      dentitionRig.scale.setScalar(0.75);
      camera.position.set(0, 0.12, 8.0);
      camera.lookAt(0, -0.04, 0);
    } else {
      dentitionRig.position.set(0, -1.16, -0.2);
      dentitionRig.scale.setScalar(0.60);
      camera.position.set(0, 0.12, 8.3);
      camera.lookAt(0, -0.15, 0);
    }

    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (reducedMotion && modelReady) {
      renderFrame(0);
    }
  }

  function renderFrame(nowMs: number): void {
    const t = nowMs * 0.001;

    smoothCursor.x += (smoothCursor.tx - smoothCursor.x) * 0.04;
    smoothCursor.y += (smoothCursor.ty - smoothCursor.y) * 0.04;

    const breathYaw = reducedMotion ? 0 : Math.sin(t * 0.26) * 0.05;
    const breathPitch = reducedMotion ? 0 : Math.cos(t * 0.2) * 0.02;

    // Classic 3/4 dental presentation angle matching the reference (shows front incisors + side occlusion)
    dentitionRig.rotation.y = -0.44 + breathYaw + smoothCursor.x * 0.16;
    dentitionRig.rotation.x = 0.04 + breathPitch - smoothCursor.y * 0.08;
    dentitionRig.rotation.z = -0.01 + smoothCursor.x * 0.012;

    const scanX = reducedMotion ? 0.6 : Math.sin(t * 0.44) * 1.75;
    scanLine.position.x = scanX;

    if (modelReady && pointerNDC.x < 10) {
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      hoveredIdx = hits.length > 0 ? (hits[0].object.userData.toothIdx as number) : -1;
    } else {
      hoveredIdx = -1;
    }

    for (let i = 0; i < teethItems.length; i++) {
      const item = teethItems[i];
      const targetH = i === hoveredIdx ? 1 : 0;
      item.hoverAmount += (targetH - item.hoverAmount) * 0.12;
      const laserProx = Math.max(0, 1 - Math.abs(item.centerX - scanX) / 0.36);
      item.uniforms.uScanHighlight.value = Math.min(1, laserProx * 0.55 + item.hoverAmount * 0.9);
    }

    renderer.render(scene, camera);
  }

  let visible = true;
  let rafId = 0;

  function loop(now: number): void {
    if (!visible) return;
    renderFrame(now);
    rafId = requestAnimationFrame(loop);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      visible = entries[0]?.isIntersecting ?? true;
      if (visible && !reducedMotion) {
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(loop);
      } else {
        cancelAnimationFrame(rafId);
      }
    },
    { threshold: 0.01 },
  );
  observer.observe(heroEl);

  window.addEventListener('resize', resize, { passive: true });
  resize();

  if (!reducedMotion) {
    rafId = requestAnimationFrame(loop);
  }
}
