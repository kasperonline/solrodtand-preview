import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

interface SmileToothMesh {
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  scanWire?: THREE.Mesh;
  scanWireMat?: THREE.MeshBasicMaterial;
  centerX: number;
  hoverAmount: number;
}

/**
 * Loads and renders the high-resolution anatomical human dentition & smile (`human-smile.glb`),
 * with natural glossy enamel, soft porcelain-blush gingiva that fades seamlessly at outer edges,
 * a subtle travelling optical scan beam, and understated damped cursor interaction.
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
  renderer.toneMappingExposure = 1.07;
  container.appendChild(renderer.domElement);

  // Soft studio portrait & clinical lighting so enamel highlights look natural and lifelike
  scene.add(new THREE.AmbientLight(0xf6f9fd, 1.55));

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.15);
  keyLight.position.set(3.8, 4.8, 8.8);
  scene.add(keyLight);

  const softFrontFill = new THREE.DirectionalLight(0xeef6ff, 1.05);
  softFrontFill.position.set(-4.8, -1.8, 6.5);
  scene.add(softFrontFill);

  const cyanRimLeft = new THREE.DirectionalLight(0x38bdf8, 1.15);
  cyanRimLeft.position.set(-5.5, 3.2, -4.5);
  scene.add(cyanRimLeft);

  const cyanRimRight = new THREE.DirectionalLight(0x0ea5e9, 0.95);
  cyanRimRight.position.set(6.0, -2.0, -3.5);
  scene.add(cyanRimRight);

  const smileRig = new THREE.Group();
  scene.add(smileRig);

  const smilePivot = new THREE.Group();
  smileRig.add(smilePivot);

  // Delicate outer optical calibration ring & subtle vertical scan line
  const calibRing = new THREE.Mesh(
    new THREE.RingGeometry(2.18, 2.195, 112),
    new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.13,
    }),
  );
  calibRing.rotation.x = Math.PI * 0.5;
  calibRing.position.set(0, -0.05, -0.1);
  smileRig.add(calibRing);

  const scanFramePts = [
    new THREE.Vector3(0, -1.35, -1.6),
    new THREE.Vector3(0, 1.35, -1.6),
    new THREE.Vector3(0, 1.35, 1.65),
    new THREE.Vector3(0, -1.35, 1.65),
    new THREE.Vector3(0, -1.35, -1.6),
  ];
  const scanLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(scanFramePts),
    new THREE.LineBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.22,
    }),
  );
  smileRig.add(scanLine);

  const scanSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(3.25, 2.7),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.028,
      depthWrite: false,
    }),
  );
  scanSheet.rotation.y = Math.PI * 0.5;
  scanLine.add(scanSheet);

  const teethItems: SmileToothMesh[] = [];
  const raycastTargets: THREE.Mesh[] = [];
  let modelReady = false;

  const loader = new GLTFLoader();
  loader.load(
    './assets/models/human-smile.glb',
    (gltf) => {
      const root = gltf.scene;
      const toothMeshes: THREE.Mesh[] = [];

      root.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const nm = obj.name || '';
        const isUpper = nm.startsWith('upper-');
        const isGum = nm.includes('gum');

        // Subtle, natural relaxed smile freeway space (~1.1mm separation between upper & lower)
        obj.position.y += isUpper ? 0.020 : -0.020;

        if (isGum) {
          // Soft Nordic pearl-blush porcelain gingiva with seamless edge fade
          const gumMat = new THREE.MeshPhysicalMaterial({
            color: 0xead5dc,
            roughness: 0.36,
            metalness: 0.01,
            clearcoat: 0.42,
            clearcoatRoughness: 0.24,
            transparent: true,
            depthWrite: true,
          });

          gumMat.onBeforeCompile = (shader) => {
            shader.vertexShader =
              'varying vec3 vRawPos;\n' +
              shader.vertexShader.replace(
                '#include <begin_vertex>',
                '#include <begin_vertex>\nvRawPos = position;',
              );
            shader.fragmentShader =
              'varying vec3 vRawPos;\n' +
              shader.fragmentShader.replace(
                '#include <dithering_fragment>',
                `#include <dithering_fragment>
                 float topFade = 1.0 - smoothstep(-0.15, 0.042, vRawPos.y);
                 float botFade = smoothstep(-1.055, -0.85, vRawPos.y);
                 float backFade = smoothstep(-0.34, -0.04, vRawPos.z);
                 gl_FragColor.a *= topFade * botFade * backFade;`,
              );
          };
          obj.material = gumMat;
          obj.renderOrder = 1;
        } else {
          toothMeshes.push(obj);
        }
      });

      // Compute centered bounds before attaching subtle scan wireframes
      const box = new THREE.Box3().setFromObject(root);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      root.position.sub(center);

      const normScale = 3.35 / Math.max(size.x, size.y, size.z, 0.001);
      smilePivot.scale.setScalar(normScale);
      smilePivot.add(root);
      smilePivot.updateMatrixWorld(true);

      // Style all 28 real anatomical human teeth with lifelike glossy enamel + subtle cursor/laser scan sheen
      for (const mesh of toothMeshes) {
        mesh.geometry.computeBoundingBox();
        const tBox = mesh.geometry.boundingBox!;
        const localCenter = tBox.getCenter(new THREE.Vector3());
        const worldCenter = localCenter.clone().applyMatrix4(mesh.matrixWorld);
      const rigLocalCenter = smileRig.worldToLocal(worldCenter.clone());

        const enamelMat = new THREE.MeshPhysicalMaterial({
          color: 0xfdfcfb,
          roughness: 0.13,
          metalness: 0.01,
          ior: 1.56,
          clearcoat: 0.94,
          clearcoatRoughness: 0.09,
          emissive: new THREE.Color(0x0ea5e9),
          emissiveIntensity: 0.012,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        });
        mesh.material = enamelMat;

        // Ultra-delicate optical scan wireframe (nearly invisible at rest, illuminates gently under scan beam / cursor)
        const wireMat = new THREE.MeshBasicMaterial({
          color: 0x0284c7,
          wireframe: true,
          transparent: true,
          opacity: 0.0,
          depthWrite: false,
        });
        const wireMesh = new THREE.Mesh(mesh.geometry, wireMat);
        mesh.add(wireMesh);

        mesh.userData.toothIdx = teethItems.length;
        raycastTargets.push(mesh);
        teethItems.push({
          mesh,
          material: enamelMat,
          scanWire: wireMesh,
          scanWireMat: wireMat,
          centerX: rigLocalCenter.x,
          hoverAmount: 0,
        });
      }

      modelReady = true;
      renderFrame(performance.now());
    },
    undefined,
    () => {
      // Fail silently if asset cannot be fetched
    },
  );

  // Understated pointer interaction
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
      smileRig.position.set(1.16, -0.02, 0);
      smileRig.scale.setScalar(0.69);
      camera.position.set(0, 0.16, 7.05);
      camera.lookAt(0.05, -0.02, 0);
    } else if (width >= 680) {
      smileRig.position.set(0.72, -0.25, -0.2);
      smileRig.scale.setScalar(0.62);
      camera.position.set(0, 0.2, 7.3);
      camera.lookAt(0, -0.05, 0);
    } else {
      smileRig.position.set(0, -1.08, -0.2);
      smileRig.scale.setScalar(0.5);
      camera.position.set(0, 0.2, 7.7);
      camera.lookAt(0, -0.18, 0);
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

    const breathYaw = reducedMotion ? 0 : Math.sin(t * 0.26) * 0.045;
    const breathPitch = reducedMotion ? 0 : Math.cos(t * 0.2) * 0.02;

    // Natural 3/4 portrait smile angle
    smileRig.rotation.y = -0.22 + breathYaw + smoothCursor.x * 0.14;
    smileRig.rotation.x = 0.05 + breathPitch - smoothCursor.y * 0.08;
    smileRig.rotation.z = -0.01 + smoothCursor.x * 0.012;

    const scanX = reducedMotion ? 0.55 : Math.sin(t * 0.44) * 1.65;
    scanLine.position.x = scanX;
    calibRing.rotation.z = t * 0.05;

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

      const laserProx = Math.max(0, 1 - Math.abs(item.centerX - scanX) / 0.34);

      if (item.scanWireMat) {
        // At rest teeth look purely natural and glossy; scan mesh appears softly only along the laser beam or hovered tooth
        item.scanWireMat.opacity = laserProx * 0.14 + item.hoverAmount * 0.24;
      }
      item.material.emissiveIntensity = 0.01 + laserProx * 0.06 + item.hoverAmount * 0.15;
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
