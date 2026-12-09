import * as THREE from 'three';

export type ImplantMode = 'exploded' | 'placement';

export interface ImplantStepInfo {
  step: number;
  title: string;
  description: string;
}

export const IMPLANT_STEPS: ImplantStepInfo[] = [
  {
    step: 1,
    title: '3D-opmåling uden at røre nabotænderne',
    description:
      'Mellemrummet mellem de to sunde nabotænder opmåles præcist. Fordelen ved et implantat er, at vi ikke behøver at beslibe dine raske nabotænder, som man gør ved en bro.',
  },
  {
    step: 2,
    title: 'Isættelse af titanium-implantatet (kunstig tandrod)',
    description:
      'Implantatet er en lille biokompatibel skrue med præcisionsgevind, der sættes skånsomt ned i kæbeknoglen under lokalbedøvelse. Her vokser knoglen fast omkring skruen og skaber et solidt fundament.',
  },
  {
    step: 3,
    title: 'Montering af abutment (forbindelsesled)',
    description:
      'Når den kunstige tandrod sidder stabilt, monteres et lille formstøbt mellemstykke (abutment) i toppen af implantatet lige ved tandkødsranden.',
  },
  {
    step: 4,
    title: 'Påsætning af den færdige porcelænskrone',
    description:
      'Til sidst fastgøres en individuelt fremstillet og farvetilpasset krone oven på mellemstykket, så tanden føles, tygger og ser ud som din egen naturlige tand.',
  },
];

export interface ImplantPartCallout {
  id: 'crown' | 'abutment' | 'screw';
  title: string;
  subtitle: string;
  detail: string;
}

export const IMPLANT_PARTS: ImplantPartCallout[] = [
  {
    id: 'crown',
    title: 'Porcelænskrone',
    subtitle: 'Synlig, naturtro tandkrone',
    detail: 'Individuelt formet og farvetilpasset i stærk keramik, så den falder naturligt ind i tandrækken.',
  },
  {
    id: 'abutment',
    title: 'Abutment (mellemstykke)',
    subtitle: 'Præcisionsled i titanium eller zirkonia',
    detail: 'Forbinder den kunstige tandrod under tandkødet sikkert med den synlige krone over tandkødet.',
  },
  {
    id: 'screw',
    title: 'Titanium-implantat',
    subtitle: 'Kunstig tandrod med skruegevind',
    detail: 'Fungerer som en stærk, kunstig tandrod i kæbeknoglen, uden at nabotænderne skal beslibes.',
  },
];

/**
 * Builds a high-detail threaded titanium implant screw BufferGeometry.
 */
function createThreadedImplantGeometry(): THREE.BufferGeometry {
  const radialSegs = 48;
  const heightSegs = 120;
  const height = 1.95;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let ih = 0; ih <= heightSegs; ih++) {
    const v = ih / heightSegs; // 0 = bottom apex, 1 = top collar
    const y = (v - 0.5) * height;

    // Tapered root profile
    let baseR = 0.24 + 0.19 * Math.pow(v, 0.52);
    if (v < 0.08) {
      // Rounded apical dome
      baseR *= Math.sin((v / 0.08) * (Math.PI / 2));
    }

    for (let ir = 0; ir <= radialSegs; ir++) {
      const theta = (ir / radialSegs) * Math.PI * 2;

      // Helical screw thread ridge (8 turns along body)
      let thread = 0;
      if (v > 0.09 && v < 0.88) {
        const env = Math.sin(((v - 0.09) / 0.79) * Math.PI);
        const phase = v * Math.PI * 2 * 8.5 - theta;
        const wave = Math.max(0, Math.sin(phase));
        thread = Math.pow(wave, 1.5) * 0.058 * Math.min(1, env * 2.2);
      } else if (v >= 0.88) {
        // Machined micro-grooved titanium collar at top
        thread = 0.015 * Math.sin((v - 0.88) * 160);
      }

      const r = baseR + thread;
      positions.push(Math.cos(theta) * r, y, Math.sin(theta) * r);
    }
  }

  for (let ih = 0; ih < heightSegs; ih++) {
    for (let ir = 0; ir < radialSegs; ir++) {
      const a = ih * (radialSegs + 1) + ir;
      const b = a + radialSegs + 1;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds an anatomical molar/premolar porcelain crown BufferGeometry.
 */
function createPorcelainCrownGeometry(): THREE.BufferGeometry {
  const uSegs = 44;
  const vSegs = 28;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = cervical margin, 1 = occlusal cusps
    for (let iu = 0; iu <= uSegs; iu++) {
      const theta = (iu / uSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const sq = 1 + 0.09 * Math.cos(4 * theta);
      const bulge = 0.74 + 0.3 * Math.sin(v * Math.PI * 0.76);
      const cap = v < 0.82 ? bulge : bulge * (1 - Math.pow((v - 0.82) / 0.18, 1.75));

      const rx = 0.68 * sq * Math.max(0.015, cap);
      const rz = 0.62 * sq * Math.max(0.015, cap);

      const fourCusp = Math.abs(cosT * sinT) * 2;
      const cuspLift = v > 0.68 ? fourCusp * 0.17 * Math.sin(((v - 0.68) / 0.32) * Math.PI) : 0;
      const fissure = v > 0.82 ? (1 - fourCusp) * 0.11 * ((v - 0.82) / 0.18) : 0;

      const y = v * 0.96 + cuspLift - fissure;
      positions.push(cosT * rx, y, sinT * rz);
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * (uSegs + 1) + iu;
      const b = a + uSegs + 1;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export interface ImplantController {
  setActive: (active: boolean) => void;
  setMode: (mode: ImplantMode) => void;
  setStep: (step: number) => void;
  highlightPart: (part: 'crown' | 'abutment' | 'screw' | null) => void;
}

/**
 * Interactive 3D Implant Anatomy & Placement Studio.
 */
export function initImplant3D(
  container: HTMLElement,
  labelsContainer: HTMLElement,
  onSelectPart: (part: 'crown' | 'abutment' | 'screw') => void,
): ImplantController {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, -0.05, 9.8);
  camera.lookAt(0, -0.1, 0);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return {
      setActive: () => {},
      setMode: () => {},
      setStep: () => {},
      highlightPart: () => {},
    };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  container.appendChild(renderer.domElement);

  // Studio clinical lighting
  scene.add(new THREE.AmbientLight(0xf3f7fc, 1.55));

  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(5, 7, 6);
  scene.add(key);

  const cyanRim = new THREE.DirectionalLight(0x0ea5e9, 1.6);
  cyanRim.position.set(-6, 2, -4);
  scene.add(cyanRim);

  const warmSpec = new THREE.PointLight(0xe0f2fe, 1.2, 16);
  warmSpec.position.set(2, -3, 5);
  scene.add(warmSpec);

  const stageGroup = new THREE.Group();
  stageGroup.rotation.set(0.14, -0.38, 0);
  scene.add(stageGroup);

  // 1. Jawbone & Gum architectural translucent cross-section + untouched neighbor teeth
  const jawGroup = new THREE.Group();
  stageGroup.add(jawGroup);

  const boneGeom = new THREE.BoxGeometry(4.6, 2.25, 1.75, 10, 6, 4);
  const boneSolid = new THREE.Mesh(
    boneGeom,
    new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.35,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }),
  );
  boneSolid.position.set(0, -1.32, 0);

  const boneWire = new THREE.Mesh(
    boneGeom,
    new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      wireframe: true,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    }),
  );
  boneWire.position.copy(boneSolid.position);
  jawGroup.add(boneSolid, boneWire);

  // Gingiva / gumline contour plane
  const gumGeom = new THREE.BoxGeometry(4.64, 0.28, 1.78);
  const gumMesh = new THREE.Mesh(
    gumGeom,
    new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.24,
      roughness: 0.4,
      depthWrite: false,
    }),
  );
  gumMesh.position.set(0, -0.12, 0);
  jawGroup.add(gumMesh);

  // Two healthy untouched neighboring teeth (ghosted optical glass so user sees zero grinding!)
  const neighborCrownGeom = createPorcelainCrownGeometry();
  for (const dir of [-1, 1] as const) {
    const nGroup = new THREE.Group();
    nGroup.position.set(dir * 1.56, -0.02, 0);

    const nCrown = new THREE.Mesh(
      neighborCrownGeom,
      new THREE.MeshPhysicalMaterial({
        color: 0xf1f6fb,
        transparent: true,
        opacity: 0.42,
        roughness: 0.3,
        depthWrite: false,
      }),
    );
    const nCrownWire = new THREE.Mesh(
      neighborCrownGeom,
      new THREE.MeshBasicMaterial({
        color: 0x64748b,
        wireframe: true,
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
      }),
    );
    // Neighbor root
    const nRootGeom = new THREE.ConeGeometry(0.36, 1.55, 24);
    nRootGeom.rotateX(Math.PI);
    const nRoot = new THREE.Mesh(
      nRootGeom,
      new THREE.MeshBasicMaterial({
        color: 0x94a3b8,
        wireframe: true,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      }),
    );
    nRoot.position.y = -0.82;
    nGroup.add(nCrown, nCrownWire, nRoot);
    jawGroup.add(nGroup);
  }

  // Optical vertical alignment laser axis
  const axisGeom = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, -2.5, 0),
    new THREE.Vector3(0, 2.8, 0),
  ]);
  const axisLine = new THREE.Line(
    axisGeom,
    new THREE.LineBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.45 }),
  );
  stageGroup.add(axisLine);

  // 2. Titanium Implant Screw (Artificial Tooth Root)
  const screwGroup = new THREE.Group();
  const screwMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.78,
    roughness: 0.24,
    emissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.05,
  });
  const screwMesh = new THREE.Mesh(createThreadedImplantGeometry(), screwMat);
  const screwWire = new THREE.Mesh(
    screwMesh.geometry,
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
    }),
  );
  screwGroup.add(screwMesh, screwWire);
  stageGroup.add(screwGroup);

  // 3. Precision Abutment (Connector)
  const abutmentGroup = new THREE.Group();
  const abutmentMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4ee,
    metalness: 0.72,
    roughness: 0.2,
    emissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.05,
  });
  const lowerHex = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.42, 6), abutmentMat);
  lowerHex.position.y = -0.22;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.26, 0.22, 32), abutmentMat);
  collar.position.y = 0.08;
  const upperPost = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.5, 32), abutmentMat);
  upperPost.position.y = 0.44;
  abutmentGroup.add(lowerHex, collar, upperPost);
  stageGroup.add(abutmentGroup);

  // 4. Porcelain Crown
  const crownGroup = new THREE.Group();
  const crownMat = new THREE.MeshPhysicalMaterial({
    color: 0xfafcff,
    roughness: 0.16,
    metalness: 0.02,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    transmission: 0.12,
    thickness: 0.7,
    emissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.04,
  });
  const crownMesh = new THREE.Mesh(createPorcelainCrownGeometry(), crownMat);
  const crownWire = new THREE.Mesh(
    crownMesh.geometry,
    new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      wireframe: true,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
    }),
  );
  crownGroup.add(crownMesh, crownWire);
  stageGroup.add(crownGroup);

  // Osseointegration pulse ring around screw in step 2+
  const osseoRing = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.56, 48),
    new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.35,
    }),
  );
  osseoRing.rotation.x = Math.PI / 2;
  osseoRing.position.y = -0.3;
  stageGroup.add(osseoRing);

  // Interactive 3D-to-2D Part Callout Pins
  const calloutDefs: {
    id: 'crown' | 'abutment' | 'screw';
    label: string;
    group: THREE.Group;
    localOffset: THREE.Vector3;
    side: 'left' | 'right';
  }[] = [
    {
      id: 'crown',
      label: 'Porcelænskrone',
      group: crownGroup,
      localOffset: new THREE.Vector3(0.62, 0.52, 0),
      side: 'right',
    },
    {
      id: 'abutment',
      label: 'Abutment',
      group: abutmentGroup,
      localOffset: new THREE.Vector3(-0.38, 0.32, 0),
      side: 'left',
    },
    {
      id: 'screw',
      label: 'Titanium-implantat',
      group: screwGroup,
      localOffset: new THREE.Vector3(0.42, 0.42, 0),
      side: 'right',
    },
  ];

  const calloutEls = calloutDefs.map((def) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `implant-pin implant-pin-${def.side}`;
    btn.dataset.part = def.id;
    btn.innerHTML = `
      <span class="implant-pin-dot" aria-hidden="true"></span>
      <span class="implant-pin-line" aria-hidden="true"></span>
      <span class="implant-pin-label">${def.label}</span>
    `;
    btn.addEventListener('click', () => onSelectPart(def.id));
    labelsContainer.appendChild(btn);
    return { def, el: btn };
  });

  // State & Animation Targets
  let mode: ImplantMode = 'exploded';
  let step = 1;
  let highlighted: 'crown' | 'abutment' | 'screw' | null = 'screw';

  const anim = {
    screwY: -1.35,
    screwRotY: 0,
    screwOpacity: 1,
    abutmentY: 0.35,
    abutmentOpacity: 1,
    crownY: 1.55,
    crownOpacity: 1,
    jawOpacity: 0.75,
  };

  function getTargets() {
    if (mode === 'exploded') {
      return {
        screwY: -1.32,
        screwSpin: 0,
        screwVisible: 1,
        abutmentY: 0.18,
        abutmentVisible: 1,
        crownY: 1.26,
        crownVisible: 1,
        jawScale: 0.92,
      };
    }

    // Placement sequence steps 1 -> 4
    if (step === 1) {
      return {
        screwY: 1.15,
        screwSpin: 0,
        screwVisible: 0.22,
        abutmentY: 2.2,
        abutmentVisible: 0,
        crownY: 2.8,
        crownVisible: 0,
        jawScale: 1,
      };
    }
    if (step === 2) {
      return {
        screwY: -1.16,
        screwSpin: Math.PI * 2,
        screwVisible: 1,
        abutmentY: 2.0,
        abutmentVisible: 0,
        crownY: 2.7,
        crownVisible: 0,
        jawScale: 1,
      };
    }
    if (step === 3) {
      return {
        screwY: -1.16,
        screwSpin: Math.PI * 2,
        screwVisible: 1,
        abutmentY: -0.18,
        abutmentVisible: 1,
        crownY: 1.85,
        crownVisible: 0.18,
        jawScale: 1,
      };
    }
    // Step 4: Full seated implant + abutment + crown
    return {
      screwY: -1.16,
      screwSpin: Math.PI * 2,
      screwVisible: 1,
      abutmentY: -0.18,
      abutmentVisible: 1,
      crownY: -0.02,
      crownVisible: 1,
      jawScale: 1,
    };
  }

  // Interactive drag-to-orbit + subtle cursor response
  let isDragging = false;
  let lastX = 0;
  let lastY = 0;
  let targetYaw = -0.36;
  let targetPitch = 0.16;
  let currentYaw = -0.36;
  let currentPitch = 0.16;

  container.addEventListener('pointerdown', (e: PointerEvent) => {
    isDragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    container.setPointerCapture(e.pointerId);
  });

  container.addEventListener('pointermove', (e: PointerEvent) => {
    if (isDragging) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetYaw += dx * 0.008;
      targetPitch = Math.max(-0.35, Math.min(0.58, targetPitch + dy * 0.006));
    } else if (!reducedMotion) {
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        targetYaw = -0.36 + nx * 0.35;
        targetPitch = 0.16 + ny * 0.2;
      }
    }
  });

  const endDrag = () => {
    isDragging = false;
  };
  container.addEventListener('pointerup', endDrag);
  container.addEventListener('pointercancel', endDrag);

  let width = 1;
  let height = 1;

  function resize(): void {
    const rect = container.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    camera.aspect = width / height;
    camera.position.z = width < 520 ? 10.8 : 9.8;
    camera.lookAt(0, -0.1, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  const projVec = new THREE.Vector3();

  function renderFrame(nowMs: number): void {
    const t = nowMs * 0.001;
    const tgt = getTargets();
    const lerp = reducedMotion ? 0.45 : 0.15;

    anim.screwY += (tgt.screwY - anim.screwY) * lerp;
    anim.screwRotY += (tgt.screwSpin - anim.screwRotY) * lerp;
    anim.screwOpacity += (tgt.screwVisible - anim.screwOpacity) * lerp;
    anim.abutmentY += (tgt.abutmentY - anim.abutmentY) * lerp;
    anim.abutmentOpacity += (tgt.abutmentVisible - anim.abutmentOpacity) * lerp;
    anim.crownY += (tgt.crownY - anim.crownY) * lerp;
    anim.crownOpacity += (tgt.crownVisible - anim.crownOpacity) * lerp;

    screwGroup.position.y = anim.screwY;
    screwGroup.rotation.y = anim.screwRotY + (reducedMotion ? 0 : t * 0.25);
    screwGroup.visible = anim.screwOpacity > 0.03;
    screwMat.transparent = anim.screwOpacity < 0.98;
    screwMat.opacity = anim.screwOpacity;

    abutmentGroup.position.y = anim.abutmentY;
    abutmentGroup.visible = anim.abutmentOpacity > 0.03;
    abutmentMat.transparent = anim.abutmentOpacity < 0.98;
    abutmentMat.opacity = anim.abutmentOpacity;

    crownGroup.position.y = anim.crownY;
    crownGroup.visible = anim.crownOpacity > 0.03;
    crownMat.opacity = anim.crownOpacity;
    crownMat.transparent = anim.crownOpacity < 0.98;

    // Highlight emissive boost on selected component
    screwMat.emissiveIntensity = highlighted === 'screw' ? 0.26 : 0.05;
    abutmentMat.emissiveIntensity = highlighted === 'abutment' ? 0.26 : 0.05;
    crownMat.emissiveIntensity = highlighted === 'crown' ? 0.22 : 0.04;

    const pulse = 1 + (reducedMotion ? 0 : Math.sin(t * 2.4) * 0.08);
    osseoRing.scale.setScalar(pulse);
    (osseoRing.material as THREE.MeshBasicMaterial).opacity =
      mode === 'placement' && step === 2 ? 0.48 : 0.16;

    currentYaw += (targetYaw - currentYaw) * 0.08;
    currentPitch += (targetPitch - currentPitch) * 0.08;
    stageGroup.rotation.y = currentYaw + (!isDragging && !reducedMotion ? Math.sin(t * 0.35) * 0.06 : 0);
    stageGroup.rotation.x = currentPitch;

    renderer.render(scene, camera);

    // Project 3D callout labels cleanly
    stageGroup.updateMatrixWorld();
    for (const item of calloutEls) {
      const partVisible = item.def.group.visible && (mode === 'exploded' || (
        (item.def.id === 'screw' && step >= 2) ||
        (item.def.id === 'abutment' && step >= 3) ||
        (item.def.id === 'crown' && step >= 4)
      ));
      item.el.style.opacity = partVisible ? '1' : '0';
      item.el.style.pointerEvents = partVisible ? 'auto' : 'none';
      item.el.classList.toggle('is-active', highlighted === item.def.id);

      projVec.copy(item.def.localOffset).applyMatrix4(item.def.group.matrixWorld);
      projVec.project(camera);
      const sx = (projVec.x * 0.5 + 0.5) * width;
      const sy = (-projVec.y * 0.5 + 0.5) * height;
      item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
    }
  }

  let active = false;
  let rafId = 0;

  function loop(now: number): void {
    if (!active) return;
    renderFrame(now);
    rafId = requestAnimationFrame(loop);
  }

  window.addEventListener('resize', () => {
    if (active) resize();
  }, { passive: true });

  return {
    setActive(nextActive: boolean) {
      if (active === nextActive) return;
      active = nextActive;
      if (active) {
        resize();
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(loop);
      } else {
        cancelAnimationFrame(rafId);
      }
    },
    setMode(nextMode: ImplantMode) {
      mode = nextMode;
      if (mode === 'exploded') {
        highlighted = 'screw';
      } else {
        highlighted = step === 2 ? 'screw' : step === 3 ? 'abutment' : step === 4 ? 'crown' : null;
      }
    },
    setStep(nextStep: number) {
      step = Math.max(1, Math.min(4, nextStep));
      if (mode === 'placement') {
        highlighted = step === 2 ? 'screw' : step === 3 ? 'abutment' : step === 4 ? 'crown' : null;
      }
    },
    highlightPart(part) {
      highlighted = part;
    },
  };
}
