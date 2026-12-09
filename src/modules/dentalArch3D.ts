import * as THREE from 'three';

export interface ArchHotspot {
  id: string;
  label: string;
  sublabel: string;
  targetRoute: string;
  targetExtra?: string;
  worldPos: THREE.Vector3;
}

interface ToothUnit {
  group: THREE.Group;
  solidMesh: THREE.Mesh;
  wireMesh: THREE.Mesh;
  baseY: number;
  hoverAmount: number;
  index: number;
  toothType: 'incisor' | 'canine' | 'premolar' | 'molar';
}

/**
 * Generates an anatomically sculpted tooth BufferGeometry (crown + cusps + root)
 * parameterized by tooth type: incisor, canine, premolar, or molar.
 */
function createToothGeometry(
  type: 'incisor' | 'canine' | 'premolar' | 'molar',
  scaleWidth = 1,
): THREE.BufferGeometry {
  const uSegs = 36;
  const vSegs = 30;
  const positions: number[] = [];
  const indices: number[] = [];

  //Dimensions tuned per tooth anatomy — clear crown height vs gentle root inside translucent gum scan
  const cfg = {
    incisor: { w: 0.44 * scaleWidth, d: 0.31, crownH: 0.96, rootH: 0.72 },
    canine: { w: 0.44 * scaleWidth, d: 0.39, crownH: 1.04, rootH: 0.86 },
    premolar: { w: 0.48 * scaleWidth, d: 0.5, crownH: 0.84, rootH: 0.76 },
    molar: { w: 0.65 * scaleWidth, d: 0.62, crownH: 0.8, rootH: 0.78 },
  }[type];

  for (let iv = 0; iv <= vSegs; iv++) {
    // v = 0 -> root tip (top/apical), v = 1 -> occlusal/incisal surface
    const v = iv / vSegs;

    for (let iu = 0; iu <= uSegs; iu++) {
      const theta = (iu / uSegs) * Math.PI * 2;
      const cosT = Math.cos(theta); // mesial-distal (width)
      const sinT = Math.sin(theta); // labial/buccal (+) to lingual/palatal (-)

      let y = 0;
      let rx = cfg.w;
      let rz = cfg.d;
      let offsetX = 0;
      let offsetZ = 0;

      if (v < 0.46) {
        // ROOT ZONE (v: 0 -> 0.46)
        const rv = v / 0.46; // 0 at apex, 1 at cervical neck (CEJ)
        y = cfg.rootH * (1 - rv);
        const taper = Math.pow(rv, 0.58);
        rx = cfg.w * 0.74 * taper;
        rz = cfg.d * 0.76 * taper;

        // Molar dual/triple root bifurcation sculpting
        if (type === 'molar') {
          const split = (1 - rv) * 0.16;
          const pinch = 1 - 0.36 * (1 - rv) * Math.pow(Math.abs(sinT), 1.4);
          rx *= 1 + 0.25 * (1 - rv);
          rz *= pinch;
          offsetX = Math.sign(cosT) * split * 0.35 * Math.abs(cosT);
        } else {
          // Slight natural distal root curvature
          offsetZ = -(1 - rv) * (1 - rv) * 0.12;
        }
      } else {
        // CROWN ZONE (v: 0.46 -> 1.0)
        const cv = (v - 0.46) / 0.54; // 0 at neck, 1 at occlusal tip

        // Superellipse / anatomical cross-section
        const bulge = Math.sin(cv * Math.PI * 0.78);
        const neckFactor = 0.74 + 0.28 * bulge;

        if (type === 'incisor') {
          // Chisel-like crown: wide mesio-distally, thin labio-lingually toward edge
          rx = cfg.w * (0.76 + 0.26 * Math.pow(cv, 0.45)) * (1 - 0.12 * Math.pow(cv, 6));
          const thinEdge = 1 - 0.72 * Math.pow(cv, 1.65);
          rz = cfg.d * neckFactor * Math.max(0.14, thinEdge);
          // Slight lingual concavity
          if (sinT < 0) {
            rz *= 1 - 0.22 * Math.sin(cv * Math.PI) * Math.abs(sinT);
          }
          y = -cv * cfg.crownH;
          // Close the incisal edge smoothly at cv -> 1
          if (cv > 0.92) {
            const cap = (cv - 0.92) / 0.08;
            rx *= 1 - 0.85 * cap * cap;
            rz *= 1 - 0.92 * cap;
          }
        } else if (type === 'canine') {
          // Diamond pointed cusp
          const cuspTaper = cv < 0.7 ? 0.76 + 0.28 * (cv / 0.7) : 1.04 * (1 - 0.94 * Math.pow((cv - 0.7) / 0.3, 1.35));
          rx = cfg.w * Math.max(0.03, cuspTaper);
          rz = cfg.d * Math.max(0.03, cuspTaper * (1 - 0.28 * Math.pow(cv, 1.4)));
          y = -cv * cfg.crownH;
        } else if (type === 'premolar') {
          // Two cusps (buccal & palatal) with central occlusal groove
          const wall = cv < 0.82 ? neckFactor : (0.74 + 0.28 * Math.sin(0.82 * Math.PI * 0.78)) * (1 - Math.pow((cv - 0.82) / 0.18, 1.7));
          rx = cfg.w * Math.max(0.02, wall);
          rz = cfg.d * Math.max(0.02, wall);

          const cuspLift = cv > 0.72 ? Math.abs(sinT) * 0.14 * Math.sin(((cv - 0.72) / 0.28) * Math.PI) : 0;
          const fissureDip = cv > 0.84 ? (1 - Math.abs(sinT)) * 0.11 * ((cv - 0.84) / 0.16) : 0;
          y = -(cv * cfg.crownH + cuspLift - fissureDip);
        } else {
          // Molar: squarish rounded crown + 4 anatomical cusps + central cross-fissure
          const sq = 1 + 0.11 * Math.cos(4 * theta);
          const wall = cv < 0.82 ? neckFactor : (0.74 + 0.28 * Math.sin(0.82 * Math.PI * 0.78)) * (1 - Math.pow((cv - 0.82) / 0.18, 1.75));
          rx = cfg.w * sq * Math.max(0.02, wall);
          rz = cfg.d * sq * Math.max(0.02, wall);

          const fourCusp = Math.abs(cosT * sinT) * 2; // peaks at the 4 corners
          const cuspLift = cv > 0.7 ? fourCusp * 0.15 * Math.sin(((cv - 0.7) / 0.3) * Math.PI) : 0;
          const fissureDip = cv > 0.83 ? (1 - fourCusp) * 0.1 * ((cv - 0.83) / 0.17) : 0;
          y = -(cv * cfg.crownH + cuspLift - fissureDip);
        }
      }

      const x = cosT * rx + offsetX;
      const z = sinT * rz + offsetZ;
      positions.push(x, y, z);
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * (uSegs + 1) + iu;
      const b = a + uSegs + 1;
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
 * Initializes the Interactive 3D Dental Arch Scan Stage on the landing view.
 */
export function initDentalArch3D(
  container: HTMLElement,
  hotspotsContainer: HTMLElement,
  onNavigate: (route: string, extra?: string) => void,
): { setActive: (active: boolean) => void } {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0.3, 2.35, 11.4);
  camera.lookAt(0, -0.15, 0);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return { setActive: () => {} };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  // Lighting tailored for Porcelain + Optical Cyan Fresnel aesthetics
  const ambient = new THREE.AmbientLight(0xf4f8fd, 1.65);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
  keyLight.position.set(5, 8, 7);
  scene.add(keyLight);

  const rimCyan = new THREE.DirectionalLight(0x0ea5e9, 1.45);
  rimCyan.position.set(-7, 3, -4);
  scene.add(rimCyan);

  const bottomFill = new THREE.PointLight(0x38bdf8, 1.1, 18);
  bottomFill.position.set(0, -4, 4);
  scene.add(bottomFill);

  // Root pivot group for the entire 3D dental scan
  const archPivot = new THREE.Group();
  // Position slightly to the right on wide desktop so left typography breathes cleanly
  archPivot.rotation.set(0.42, -0.32, 0.04);
  scene.add(archPivot);

  // Upper + subtle lower dental arch group
  const upperArchGroup = new THREE.Group();
  archPivot.add(upperArchGroup);

  // Shared optical scan uniforms
  const scanUniforms = {
    uScanX: { value: 0.0 },
    uCursorPos: { value: new THREE.Vector3(99, 99, 99) },
  };

  // Build upper dental arch: 14 teeth (-7..+7 skipping 0)
  const toothSpecs: { side: -1 | 1; slot: number; type: ToothUnit['toothType']; scale: number }[] = [];
  for (const side of [-1, 1] as const) {
    toothSpecs.push(
      { side, slot: 1, type: 'incisor', scale: 1.04 }, // Central incisor
      { side, slot: 2, type: 'incisor', scale: 0.84 }, // Lateral incisor
      { side, slot: 3, type: 'canine', scale: 0.96 },  // Canine
      { side, slot: 4, type: 'premolar', scale: 0.94 }, // 1st premolar
      { side, slot: 5, type: 'premolar', scale: 0.98 }, // 2nd premolar
      { side, slot: 6, type: 'molar', scale: 1.06 },    // 1st molar
      { side, slot: 7, type: 'molar', scale: 0.96 },    // 2nd molar
    );
  }

  // Pre-build geometries per type
  const geomCache = new Map<string, THREE.BufferGeometry>();
  function getGeom(type: ToothUnit['toothType'], scale: number): THREE.BufferGeometry {
    const key = `${type}-${scale}`;
    if (!geomCache.has(key)) {
      geomCache.set(key, createToothGeometry(type, scale));
    }
    return geomCache.get(key)!;
  }

  const teeth: ToothUnit[] = [];
  const raycastTargets: THREE.Mesh[] = [];

  // Parabolic dental arch curve helper
  function archCoords(side: -1 | 1, slot: number): { x: number; z: number; yaw: number } {
    // Cumulative arc parameterization along a realistic human maxillary arch
    const slotAngles = [0, 0.13, 0.36, 0.61, 0.86, 1.11, 1.38, 1.66];
    const a = slotAngles[slot];
    const radiusX = 2.48;
    const radiusZ = 2.95;
    const x = side * Math.sin(a * 0.88) * radiusX;
    const z = Math.cos(a * 0.92) * radiusZ - 1.1;
    // Tangent normal yaw so labial/buccal face points outward along arch
    const dx = Math.cos(a * 0.88) * radiusX;
    const dz = -Math.sin(a * 0.92) * radiusZ * side;
    const yaw = Math.atan2(dz, dx);
    return { x, z, yaw };
  }

  toothSpecs.forEach((spec, idx) => {
    const geom = getGeom(spec.type, spec.scale);
    const { x, z, yaw } = archCoords(spec.side, spec.slot);

    const solidMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7fbff,
      roughness: 0.24,
      metalness: 0.04,
      transmission: 0.18,
      thickness: 0.8,
      clearcoat: 0.7,
      clearcoatRoughness: 0.18,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.05,
    });

    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      wireframe: true,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
    });

    const unitGroup = new THREE.Group();
    const baseY = 0.35 - spec.slot * 0.03;
    unitGroup.position.set(x, baseY, z);
    // Rotate so +Z (labial/buccal) faces outward from the arch
    unitGroup.rotation.y = -yaw;
    // Subtle anatomical inclination (incisors flare slightly forward)
    unitGroup.rotation.x = spec.slot <= 2 ? 0.14 : 0.04;

    const solidMesh = new THREE.Mesh(geom, solidMat);
    solidMesh.userData.toothIndex = idx;

    const wireMesh = new THREE.Mesh(geom, wireMat);
    wireMesh.scale.setScalar(1.006);

    unitGroup.add(solidMesh, wireMesh);
    upperArchGroup.add(unitGroup);

    raycastTargets.push(solidMesh);
    teeth.push({
      group: unitGroup,
      solidMesh,
      wireMesh,
      baseY,
      hoverAmount: 0,
      index: idx,
      toothType: spec.type,
    });
  });

  // Lower jaw ghosted optical scan arch (slightly open bite so upper & lower crowns are distinctly readable)
  const lowerArchGroup = new THREE.Group();
  lowerArchGroup.position.set(0, -2.05, -0.16);
  lowerArchGroup.rotation.x = 0.1;
  lowerArchGroup.scale.set(0.93, -0.88, 0.93);
  archPivot.add(lowerArchGroup);

  toothSpecs.forEach((spec) => {
    const geom = getGeom(spec.type, spec.scale * 0.94);
    const { x, z, yaw } = archCoords(spec.side, spec.slot);

    const lowerSolid = new THREE.Mesh(
      geom,
      new THREE.MeshPhysicalMaterial({
        color: 0xeef5fc,
        roughness: 0.35,
        metalness: 0.02,
        transparent: true,
        opacity: 0.56,
        emissive: new THREE.Color(0x0284c7),
        emissiveIntensity: 0.03,
      }),
    );
    const lowerWire = new THREE.Mesh(
      geom,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
      }),
    );
    const g = new THREE.Group();
    g.position.set(x, 0.25 - spec.slot * 0.02, z);
    g.rotation.y = -yaw;
    g.add(lowerSolid, lowerWire);
    lowerArchGroup.add(g);
  });

  // Sculpted Translucent Gingiva (Gum) Arch Scan Band enveloping upper & lower roots
  const gumCurvePts: THREE.Vector3[] = [];
  for (let i = -36; i <= 36; i++) {
    const a = (i / 36) * 1.68;
    const s = a >= 0 ? 1 : -1;
    const aa = Math.abs(a);
    gumCurvePts.push(
      new THREE.Vector3(
        s * Math.sin(aa * 0.88) * 2.48,
        0.58 - aa * 0.04,
        Math.cos(aa * 0.92) * 2.94 - 1.1,
      ),
    );
  }
  const upperGumCurve = new THREE.CatmullRomCurve3(gumCurvePts);
  const upperGumTube = new THREE.TubeGeometry(upperGumCurve, 72, 0.46, 18, false);
  upperGumTube.scale(1, 1.18, 1);
  const gumMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.32,
    transparent: true,
    opacity: 0.42,
    clearcoat: 0.4,
    depthWrite: false,
  });
  const upperGumMesh = new THREE.Mesh(upperGumTube, gumMat);
  const upperGumWire = new THREE.Mesh(
    upperGumTube,
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
    }),
  );
  upperArchGroup.add(upperGumMesh, upperGumWire);

  const lowerGumMesh = new THREE.Mesh(
    upperGumTube,
    new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.36,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    }),
  );
  lowerArchGroup.add(lowerGumMesh);

  // Optical Gingiva / Arch Calibration Rings & Point Cloud around the dental scan
  const curvePoints: THREE.Vector3[] = [];
  for (let i = -70; i <= 70; i++) {
    const a = (i / 70) * 1.72;
    const s = a >= 0 ? 1 : -1;
    const aa = Math.abs(a);
    curvePoints.push(
      new THREE.Vector3(
        s * Math.sin(aa * 0.88) * 2.55,
        0.52,
        Math.cos(aa * 0.92) * 3.0 - 1.1,
      ),
    );
  }
  const archLineGeom = new THREE.BufferGeometry().setFromPoints(curvePoints);
  const archLine = new THREE.Line(
    archLineGeom,
    new THREE.LineBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.34 }),
  );
  archPivot.add(archLine);

  // Outer calibrated orbital measurement ring
  const ringGeom = new THREE.RingGeometry(3.45, 3.475, 96);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x0284c7,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.16,
  });
  const orbitRing = new THREE.Mesh(ringGeom, ringMat);
  orbitRing.rotation.x = Math.PI / 2;
  orbitRing.position.set(0, -0.52, -0.15);
  archPivot.add(orbitRing);

  // Travelling Optical Laser Scan Band (sweeps gently across the 3D teeth)
  const scanBandGeom = new THREE.PlaneGeometry(7.2, 4.2);
  const scanBandMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.07,
    depthWrite: false,
  });
  const scanBand = new THREE.Mesh(scanBandGeom, scanBandMat);
  scanBand.rotation.y = Math.PI / 2;
  archPivot.add(scanBand);

  const scanEdgeGeom = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, -2.1, -3.5),
    new THREE.Vector3(0, 2.1, -3.5),
    new THREE.Vector3(0, 2.1, 3.5),
    new THREE.Vector3(0, -2.1, 3.5),
    new THREE.Vector3(0, -2.1, -3.5),
  ]);
  const scanEdge = new THREE.Line(
    scanEdgeGeom,
    new THREE.LineBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.35 }),
  );
  scanBand.add(scanEdge);

  // Subtle floating 3D scan point cloud
  const pcCount = 190;
  const pcPositions = new Float32Array(pcCount * 3);
  for (let i = 0; i < pcCount; i++) {
    const a = ((i / pcCount) * 2 - 1) * 1.75;
    const spread = (Math.sin(i * 12.9898) * 0.5 + 0.5) * 0.85;
    pcPositions[i * 3] = Math.sin(a * 0.88) * (2.2 + spread);
    pcPositions[i * 3 + 1] = ((i * 73) % 100) / 100 * 2.8 - 1.7;
    pcPositions[i * 3 + 2] = Math.cos(Math.abs(a) * 0.92) * (2.6 + spread * 0.7) - 1.1;
  }
  const pcGeom = new THREE.BufferGeometry();
  pcGeom.setAttribute('position', new THREE.BufferAttribute(pcPositions, 3));
  const pointCloud = new THREE.Points(
    pcGeom,
    new THREE.PointsMaterial({
      color: 0x0284c7,
      size: 0.042,
      transparent: true,
      opacity: 0.42,
    }),
  );
  archPivot.add(pointCloud);

  // Interactive 3D Hotspots anchored directly to anatomical zones on the arch
  const hotspots: ArchHotspot[] = [
    {
      id: 'hs-front',
      label: 'Æstetik og Invisalign',
      sublabel: 'Usynlig tandretning og blegning',
      targetRoute: 'behandlinger',
      targetExtra: 'tandregulering',
      worldPos: new THREE.Vector3(-0.35, -0.35, 1.92),
    },
    {
      id: 'hs-implant',
      label: '3D Implantat-opbygning',
      sublabel: 'Se skrue, abutment og krone i 3D',
      targetRoute: 'implantat',
      worldPos: new THREE.Vector3(2.05, 0.75, 0.75),
    },
    {
      id: 'hs-crown',
      label: 'Kroner og genopbygning',
      sublabel: 'Stærke, naturtro restaureringer',
      targetRoute: 'behandlinger',
      targetExtra: 'kroner',
      worldPos: new THREE.Vector3(-2.28, -0.18, 0.12),
    },
    {
      id: 'hs-calm',
      label: 'Tryghed ved tandlægeskræk',
      sublabel: 'Roligt tempo og fuld gennemsigtighed',
      targetRoute: 'behandlinger',
      targetExtra: 'tandlaegeangst',
      worldPos: new THREE.Vector3(1.52, -1.25, 1.38),
    },
  ];

  // Create accessible HTML hotspot pins projected from 3D space
  const hotspotEls = hotspots.map((hs) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const flipInward = hs.worldPos.x > 0.4;
    btn.className = `arch-hotspot ${flipInward ? 'arch-hotspot-left' : ''}`;
    btn.innerHTML = `
      <span class="arch-hotspot-node" aria-hidden="true"></span>
      <span class="arch-hotspot-card">
        <span class="arch-hotspot-title">${hs.label}</span>
        <span class="arch-hotspot-sub">${hs.sublabel}</span>
      </span>
    `;
    btn.addEventListener('click', () => onNavigate(hs.targetRoute, hs.targetExtra));
    hotspotsContainer.appendChild(btn);
    return { hs, el: btn, flipInward };
  });

  // Understated pointer interaction state
  const pointerNDC = new THREE.Vector2(99, 99);
  const smoothPointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const raycaster = new THREE.Raycaster();
  let hoveredToothIdx = -1;

  function onPointerMove(e: PointerEvent): void {
    const rect = container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    pointerNDC.set(nx, ny);
    smoothPointer.tx = nx;
    smoothPointer.ty = ny;
  }

  function onPointerLeave(): void {
    pointerNDC.set(99, 99);
    smoothPointer.tx = 0;
    smoothPointer.ty = 0;
    hoveredToothIdx = -1;
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', onPointerLeave, { passive: true });

  let width = 1;
  let height = 1;

  function resize(): void {
    const rect = container.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    camera.aspect = width / height;

    // Shift arch offset responsively: centered on mobile, right-balanced on desktop
    if (width >= 1024) {
      archPivot.position.set(1.65, 0.22, -0.35);
      camera.position.set(0.1, 1.95, 11.4);
    } else {
      archPivot.position.set(0, 0.15, -0.65);
      camera.position.set(0, 2.0, 12.6);
    }
    camera.lookAt(0, -0.15, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (reducedMotion) {
      renderFrame(0);
    }
  }

  const projVec = new THREE.Vector3();

  function renderFrame(nowMs: number): void {
    const t = nowMs * 0.001;

    // Understated damped rotation responding subtly to cursor
    smoothPointer.x += (smoothPointer.tx - smoothPointer.x) * 0.045;
    smoothPointer.y += (smoothPointer.ty - smoothPointer.y) * 0.045;

    const idleYaw = reducedMotion ? 0 : Math.sin(t * 0.32) * 0.07;
    const idlePitch = reducedMotion ? 0 : Math.cos(t * 0.26) * 0.03;

    archPivot.rotation.y = -0.34 + idleYaw + smoothPointer.x * 0.22;
    archPivot.rotation.x = 0.4 + idlePitch - smoothPointer.y * 0.13;

    // Travelling laser scan plane
    const scanX = reducedMotion ? 0.6 : Math.sin(t * 0.55) * 2.65;
    scanBand.position.x = scanX;
    scanUniforms.uScanX.value = scanX;
    orbitRing.rotation.z = t * 0.08;

    // Raycast teeth subtly under cursor
    if (pointerNDC.x < 10) {
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      hoveredToothIdx = hits.length > 0 ? (hits[0].object.userData.toothIndex as number) : -1;
    } else {
      hoveredToothIdx = -1;
    }

    // Update each tooth's optical scan highlight (cursor + laser plane proximity)
    for (const unit of teeth) {
      const distToHover =
        hoveredToothIdx >= 0 ? Math.abs(unit.index - hoveredToothIdx) : 99;
      const isDirect = unit.index === hoveredToothIdx;
      const isNeighbor = distToHover === 1;
      const laserProx = Math.max(0, 1 - Math.abs(unit.group.position.x - scanX) / 0.85);

      const targetHover = isDirect ? 1 : isNeighbor ? 0.35 : 0;
      unit.hoverAmount += (targetHover - unit.hoverAmount) * 0.12;

      // Subtle precision elevation (1-2mm feel) and wireframe scan reveal
      unit.group.position.y = unit.baseY - unit.hoverAmount * 0.11;

      const wireMat = unit.wireMesh.material as THREE.MeshBasicMaterial;
      wireMat.opacity = 0.11 + laserProx * 0.18 + unit.hoverAmount * 0.38;

      const solidMat = unit.solidMesh.material as THREE.MeshPhysicalMaterial;
      solidMat.emissiveIntensity = 0.04 + laserProx * 0.09 + unit.hoverAmount * 0.24;
    }

    renderer.render(scene, camera);

    // Project 3D hotspot anchors cleanly to 2D screen coordinates (clamped inside safe bounds)
    archPivot.updateMatrixWorld();
    const padX = width < 740 ? 16 : 36;
    for (const item of hotspotEls) {
      projVec.copy(item.hs.worldPos).applyMatrix4(archPivot.matrixWorld);
      projVec.project(camera);
      const rawX = (projVec.x * 0.5 + 0.5) * width;
      const rawY = (-projVec.y * 0.5 + 0.5) * height;
      const sx = Math.max(padX, Math.min(width - padX, rawX));
      const sy = Math.max(24, Math.min(height - 28, rawY));
      item.el.style.transform = item.flipInward
        ? `translate3d(calc(${sx.toFixed(1)}px - 100% + 7px), calc(${sy.toFixed(1)}px - 50%), 0)`
        : `translate3d(calc(${sx.toFixed(1)}px - 7px), calc(${sy.toFixed(1)}px - 50%), 0)`;
    }
  }

  let active = true;
  let rafId = 0;

  function loop(now: number): void {
    if (!active) return;
    renderFrame(now);
    rafId = requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize, { passive: true });
  resize();

  if (!reducedMotion) {
    rafId = requestAnimationFrame(loop);
  } else {
    renderFrame(0);
  }

  return {
    setActive(nextActive: boolean) {
      if (active === nextActive) return;
      active = nextActive;
      if (active) {
        resize();
        if (!reducedMotion) {
          cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(loop);
        } else {
          renderFrame(0);
        }
      } else {
        cancelAnimationFrame(rafId);
      }
    },
  };
}
