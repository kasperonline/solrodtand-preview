import * as THREE from 'three';

type ToothKind = 'central' | 'lateral' | 'canine' | 'premolar1' | 'premolar2' | 'molar1' | 'molar2';

interface ToothAnatomicalSpec {
  kind: ToothKind;
  /** Mesio-distal crown width in world units (1 unit = 10 mm) */
  width: number;
  /** Labio-lingual / bucco-lingual crown depth in world units */
  depth: number;
  /** Clinical crown height in world units */
  height: number;
}

/**
 * Odontological proportions (1 unit = 10 mm, Wheeler's Dental Anatomy)
 */
const MAXILLARY_SPECS: ToothAnatomicalSpec[] = [
  { kind: 'central', width: 0.86, depth: 0.68, height: 1.00 },
  { kind: 'lateral', width: 0.67, depth: 0.58, height: 0.87 },
  { kind: 'canine', width: 0.77, depth: 0.75, height: 0.97 },
  { kind: 'premolar1', width: 0.71, depth: 0.86, height: 0.82 },
  { kind: 'premolar2', width: 0.69, depth: 0.86, height: 0.78 },
  { kind: 'molar1', width: 1.02, depth: 1.05, height: 0.74 },
  { kind: 'molar2', width: 0.92, depth: 1.00, height: 0.70 },
];

const MANDIBULAR_SPECS: ToothAnatomicalSpec[] = [
  { kind: 'central', width: 0.54, depth: 0.56, height: 0.84 },
  { kind: 'lateral', width: 0.59, depth: 0.60, height: 0.87 },
  { kind: 'canine', width: 0.69, depth: 0.71, height: 0.95 },
  { kind: 'premolar1', width: 0.70, depth: 0.76, height: 0.81 },
  { kind: 'premolar2', width: 0.72, depth: 0.80, height: 0.78 },
  { kind: 'molar1', width: 1.05, depth: 1.00, height: 0.74 },
  { kind: 'molar2', width: 0.97, depth: 0.96, height: 0.70 },
];

interface ArchSample {
  s: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
}

/**
 * Exact arc-length parameterized U-shaped human dental arch lookup table
 */
function buildHalfArchTable(archHalfWidth: number, archFrontZ: number, archDepth: number): ArchSample[] {
  const N = 2200;
  const rawPts: { x: number; z: number }[] = [];

  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = archHalfWidth * Math.pow(Math.sin(u * (Math.PI * 0.5)), 0.84);
    const z = archFrontZ - archDepth * Math.pow(u, 1.66);
    rawPts.push({ x, z });
  }

  const samples: ArchSample[] = [];
  let accS = 0;

  for (let i = 0; i <= N; i++) {
    if (i > 0) {
      accS += Math.hypot(rawPts[i].x - rawPts[i - 1].x, rawPts[i].z - rawPts[i - 1].z);
    }
    const prev = rawPts[Math.max(0, i - 1)];
    const next = rawPts[Math.min(N, i + 1)];
    let dx = next.x - prev.x;
    let dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;

    samples.push({
      s: accS,
      x: rawPts[i].x,
      z: rawPts[i].z,
      tx: dx,
      tz: dz,
      nx: -dz,
      nz: dx,
    });
  }

  return samples;
}

function sampleArchAtArcLength(table: ArchSample[], targetS: number): ArchSample {
  if (targetS <= 0) return table[0];
  const last = table[table.length - 1];
  if (targetS >= last.s) return last;

  let lo = 0;
  let hi = table.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (table[mid].s < targetS) lo = mid;
    else hi = mid;
  }

  const a = table[lo];
  const b = table[hi];
  const t = (targetS - a.s) / Math.max(1e-6, b.s - a.s);

  let tx = a.tx + (b.tx - a.tx) * t;
  let tz = a.tz + (b.tz - a.tz) * t;
  const tLen = Math.hypot(tx, tz) || 1;
  tx /= tLen;
  tz /= tLen;

  return {
    s: targetS,
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    tx,
    tz,
    nx: -tz,
    nz: tx,
  };
}

/**
 * Smoothstep helper for organic enamel surface transitions without sharp creases
 */
function smooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Generates an organic, watertight anatomical tooth crown geometry.
 * Neighboring crowns meet cleanly at natural proximal contact points without overlapping
 * and without picket-fence gaps, while tapering naturally at the gum neck and lingual side.
 */
function createClinicalCrownGeometry(
  spec: ToothAnatomicalSpec,
  side: -1 | 1,
  dirY: -1 | 1,
): THREE.BufferGeometry {
  const uSegs = 48;
  const vSegs = 34;
  // Exact proximal contact fit: 0.496 * width leaves a clean ~0.08mm hairline contact without mesh intersection
  const halfW = spec.width * 0.496;
  const halfD = spec.depth * 0.48;
  const H = spec.height;

  const isAnterior = spec.kind === 'central' || spec.kind === 'lateral';
  const isCanine = spec.kind === 'canine';
  const isPremolar = spec.kind === 'premolar1' || spec.kind === 'premolar2';

  const positions: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;

    for (let iu = 0; iu <= uSegs; iu++) {
      const theta = (iu / uSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Rounded-rectangular anatomical cross-section so labial faces look broad and natural
      const expX = isAnterior ? 0.72 : isCanine ? 0.80 : 0.76;
      const sCos = Math.sign(cosT) * Math.pow(Math.abs(cosT), expX);
      const sSin = Math.sign(sinT) * Math.pow(Math.abs(sinT), 0.86);

      // Lingual convergence: narrower toward tongue/palate so inner curve never pinches
      const lingualConv = sinT < 0 ? 1 - 0.17 * Math.abs(sinT) : 1;

      let x = 0;
      let yMag = 0;
      let z = 0;

      if (isAnterior) {
        // INCISORS: Broad smooth labial enamel, natural proximal contact at upper third, crisp incisal edge
        const wallV = Math.min(1, v / 0.85);
        const cap = smooth01((v - 0.85) / 0.15);

        // Cervical neck (0.84) widens smoothly to full contact width (1.0) at wallV ~ 0.68
        const contactCurve = 0.84 + 0.16 * Math.sin(Math.pow(wallV, 0.72) * Math.PI * 0.64);
        const isDistal = cosT * side > 0;
        const cornerSoft = smooth01((wallV - 0.76) / 0.24) * (isDistal ? 0.10 : 0.045);
        const wFactor = (contactCurve - cornerSoft) * (1 - 0.96 * cap);

        // Labial convexity + lingual cingulum tapering smoothly into a rounded incisal ridge at zRidge
        const zRidge = 0.045;
        let zLocal: number;
        if (sinT >= 0) {
          const labProfile = 0.90 + 0.10 * Math.sin(wallV * Math.PI * 0.68) - 0.22 * Math.pow(wallV, 2.2);
          zLocal = sSin * halfD * labProfile;
        } else {
          const cingulum = 0.34 + 0.62 * Math.exp(-Math.pow((wallV - 0.20) / 0.26, 2));
          zLocal = sSin * halfD * cingulum * (1 - 0.52 * smooth01(wallV));
        }

        x = sCos * halfW * wFactor * lingualConv;
        z = zLocal * (1 - cap) + zRidge * cap;
        const edgeRoundY = Math.pow(Math.abs(cosT), 3.2) * cornerSoft * 0.28 * H;
        yMag = -0.16 * H + (wallV * 0.97 + cap * 0.03) * H - edgeRoundY * (1 - cap * 0.5);
      } else if (isCanine) {
        // CANINE: Smooth convex labial ridge & soft natural ~118-degree cusp (zero crease)
        const wallV = Math.min(1, v / 0.82);
        const cap = smooth01((v - 0.82) / 0.18);

        const contactCurve = 0.82 + 0.18 * Math.sin(Math.pow(wallV, 0.75) * Math.PI * 0.62);
        const wFactor = contactCurve * (1 - 0.98 * cap);

        const dProfile =
          sinT >= 0
            ? 0.88 + 0.12 * Math.sin(wallV * Math.PI * 0.64) - 0.18 * Math.pow(wallV, 2.0)
            : 0.36 + 0.58 * Math.exp(-Math.pow((wallV - 0.22) / 0.28, 2));

        const zCenter = 0.03 * wallV;
        x = sCos * halfW * wFactor * lingualConv;
        z = (sSin * halfD * dProfile + zCenter) * (1 - 0.98 * cap) + zCenter * cap;

        // Gentle central cusp peak blending smoothly into proximal contact shoulders
        const cuspPeak = (1 - smooth01(Math.abs(cosT))) * 0.13 * H * smooth01((wallV - 0.35) / 0.65);
        yMag = -0.16 * H + (wallV * 0.90 + cap * 0.03) * H + cuspPeak;
      } else if (isPremolar) {
        // PREMOLAR: Smooth bicuspid crown (buccal & palatal cusps + central occlusal groove)
        const wallV = Math.min(1, v / 0.78);
        const cap = smooth01((v - 0.78) / 0.22);

        const bulge = 0.83 + 0.17 * Math.sin(Math.pow(wallV, 0.75) * Math.PI * 0.68);
        const closure = 1 - 0.985 * cap;

        x = sCos * halfW * bulge * closure * lingualConv;
        z = sSin * halfD * bulge * closure;

        const cuspAsym = sinT >= 0 ? 1.0 : 0.84;
        const twoCusp = Math.pow(Math.abs(sinT), 1.35) * cuspAsym * (1 - 0.55 * cap);
        const cuspLift = smooth01((wallV - 0.52) / 0.48) * twoCusp * 0.13 * H;
        const groove = cap * 0.055 * H;

        yMag = -0.16 * H + wallV * 0.93 * H + cuspLift - groove;
      } else {
        // MOLAR: Broad rounded crown with 4 smooth anatomical cusps & central fossa
        const wallV = Math.min(1, v / 0.77);
        const cap = smooth01((v - 0.77) / 0.23);

        const bulge = 0.84 + 0.16 * Math.sin(Math.pow(wallV, 0.75) * Math.PI * 0.68);
        const closure = 1 - 0.985 * cap;
        const buccalGroove = 1 - 0.035 * Math.pow(Math.cos(2 * theta), 2) * wallV;

        x = sCos * halfW * bulge * buccalGroove * closure * (sinT < 0 ? 0.92 : 1.0);
        z = sSin * halfD * bulge * buccalGroove * closure;

        const fourCusp = Math.pow(Math.abs(cosT * sinT) * 2, 0.9) * (1 - 0.55 * cap);
        const cuspLift = smooth01((wallV - 0.50) / 0.50) * fourCusp * 0.13 * H;
        const fossa = cap * 0.065 * H;

        yMag = -0.16 * H + wallV * 0.92 * H + cuspLift - fossa;
      }

      positions.push(x, yMag * dirY, z);
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * (uSegs + 1) + iu;
      const b = a + uSegs + 1;
      const c = b + 1;
      const d = a + 1;
      if (dirY > 0) {
        indices.push(a, d, b);
        indices.push(b, d, c);
      } else {
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Sculpted anatomical digital-cast gingiva (gum) base with subtle interdental papilla scallops
 * and a clean trimmed 3D-scan model border.
 */
function createGingivaBaseGeometry(
  halfTable: ArchSample[],
  centersS: number[],
  maxArcS: number,
  dirY: -1 | 1,
): THREE.BufferGeometry {
  const steps = 128;
  const ringSegs = 26;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= steps; i++) {
    const sSigned = ((i / steps) * 2 - 1) * maxArcS;
    const absS = Math.abs(sSigned);
    const side = sSigned >= 0 ? 1 : -1;
    const sample = sampleArchAtArcLength(halfTable, absS);

    const cx = side * sample.x;
    const cz = sample.z;
    const nx = side * sample.nx;
    const nz = sample.nz;

    const spee = 0.12 * Math.pow(absS / maxArcS, 2);

    // Subtle gingival scalloping: rises slightly into interdental papillae between tooth centers
    let minDistToCenter = 99;
    for (const cs of centersS) {
      const d = Math.abs(absS - cs);
      if (d < minDistToCenter) minDistToCenter = d;
    }
    const papillaLift = Math.min(0.08, minDistToCenter * 0.16);

    // Gently taper alveolar ridge at the very back past 2nd molar
    const endCap = absS > maxArcS - 0.28 ? smooth01((maxArcS - absS) / 0.28) : 1;
    const capScale = 0.25 + 0.75 * endCap;

    for (let j = 0; j <= ringSegs; j++) {
      const phi = (j / ringSegs) * Math.PI * 2;
      const cPhi = Math.cos(phi); // +1 = labial/buccal, -1 = lingual
      const sPhi = Math.sin(phi); // +1/-1 vertical

      const radHoriz = (cPhi >= 0 ? 0.43 : 0.46) * capScale;
      const radVert = 0.46 * capScale;

      const yCenter = -dirY * 0.42 + spee;

      let yLocal = sPhi * radVert;
      // Crown-facing gingival margin gets subtle interdental papilla scallop
      if (dirY * yLocal > 0) {
        yLocal += dirY * papillaLift * Math.max(0, cPhi) * endCap;
      }
      // Clean flat digital-scan base trim on outer top/bottom edge
      if (-dirY * yLocal > 0.34) {
        yLocal = -dirY * 0.34;
      }

      const px = cx + nx * (cPhi * radHoriz);
      const py = yCenter + yLocal;
      const pz = cz + nz * (cPhi * radHoriz);
      positions.push(px, py, pz);
    }
  }

  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < ringSegs; j++) {
      const a = i * (ringSegs + 1) + j;
      const b = a + ringSegs + 1;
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

interface ScannedToothItem {
  group: THREE.Group;
  solidMesh: THREE.Mesh;
  wireMesh: THREE.Mesh;
  worldX: number;
  hoverAmount: number;
}

/**
 * Clean, realistic 3D Intraoral Dental Arch Scan for the Hero Stage.
 * Zero text boxes, zero tooth overlap, natural proximal tooth contact, understated cursor response.
 */
export function initDentalArch3D(container: HTMLElement): void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(29, 1, 0.1, 100);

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
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  // Balanced clinical studio lighting
  scene.add(new THREE.AmbientLight(0xf3f7fc, 1.5));

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
  keyLight.position.set(4.5, 6.0, 9.0);
  scene.add(keyLight);

  const softFill = new THREE.DirectionalLight(0xe0f2fe, 1.0);
  softFill.position.set(-6.0, -2.5, 5.5);
  scene.add(softFill);

  const cyanRimLeft = new THREE.DirectionalLight(0x0ea5e9, 1.35);
  cyanRimLeft.position.set(-5.5, 4.0, -5.0);
  scene.add(cyanRimLeft);

  const cyanRimRight = new THREE.DirectionalLight(0x38bdf8, 1.05);
  cyanRimRight.position.set(6.5, -2.5, -4.0);
  scene.add(cyanRimRight);

  const dentalRig = new THREE.Group();
  scene.add(dentalRig);

  const allTeeth: ScannedToothItem[] = [];
  const raycastMeshes: THREE.Mesh[] = [];

  function buildJaw(
    specs: ToothAnatomicalSpec[],
    archHalfWidth: number,
    archFrontZ: number,
    archDepth: number,
    dirY: -1 | 1,
    jawYOffset: number,
  ): THREE.Group {
    const jawGroup = new THREE.Group();
    jawGroup.position.y = jawYOffset;

    const archTable = buildHalfArchTable(archHalfWidth, archFrontZ, archDepth);
    const microContactSep = 0.004; // 0.04mm hairline separation so proximal contacts touch visually without intersecting

    const centersS: number[] = [];
    let cursorS = microContactSep * 0.5;
    for (let k = 0; k < specs.length; k++) {
      centersS.push(cursorS + specs[k].width * 0.5);
      cursorS += specs[k].width + microContactSep;
    }

    const totalArcS = cursorS + 0.24;

    // Smooth sculpted digital-cast gingiva base
    const gingivaGeom = createGingivaBaseGeometry(archTable, centersS, totalArcS, dirY);
    const gingivaMesh = new THREE.Mesh(
      gingivaGeom,
      new THREE.MeshPhysicalMaterial({
        color: 0xe4eef7,
        roughness: 0.42,
        metalness: 0.02,
        clearcoat: 0.22,
        clearcoatRoughness: 0.35,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      }),
    );

    const gingivaWire = new THREE.Mesh(
      gingivaGeom,
      new THREE.MeshBasicMaterial({
        color: 0x0284c7,
        wireframe: true,
        transparent: true,
        opacity: 0.045,
        depthWrite: false,
      }),
    );
    jawGroup.add(gingivaMesh, gingivaWire);

    for (const side of [-1, 1] as const) {
      for (let k = 0; k < specs.length; k++) {
        const spec = specs[k];
        const s = centersS[k];
        const sample = sampleArchAtArcLength(archTable, s);

        const px = side * sample.x;
        const pz = sample.z;
        const nx = side * sample.nx;
        const nz = sample.nz;

        const xAxis = new THREE.Vector3(nz, 0, -nx).normalize();
        const yAxis = new THREE.Vector3(0, 1, 0);
        const zAxis = new THREE.Vector3(nx, 0, nz).normalize();
        const basis = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);

        const spee = 0.12 * Math.pow(s / totalArcS, 2);

        const toothGroup = new THREE.Group();
        toothGroup.setRotationFromMatrix(basis);
        toothGroup.position.set(px, spee, pz);

        // Subtle natural labial inclination on incisors
        const labialTilt = k <= 1 ? 0.07 : k === 2 ? 0.04 : 0.015;
        toothGroup.rotateX(-dirY * labialTilt);

        const crownGeom = createClinicalCrownGeometry(spec, side, dirY);

        const solidMat = new THREE.MeshPhysicalMaterial({
          color: 0xfbfdff,
          roughness: 0.20,
          metalness: 0.02,
          clearcoat: 0.82,
          clearcoatRoughness: 0.15,
          emissive: new THREE.Color(0x0284c7),
          emissiveIntensity: 0.025,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        });

        const wireMat = new THREE.MeshBasicMaterial({
          color: 0x0284c7,
          wireframe: true,
          transparent: true,
          opacity: 0.068,
          depthWrite: false,
        });

        const solidMesh = new THREE.Mesh(crownGeom, solidMat);
        const wireMesh = new THREE.Mesh(crownGeom, wireMat);

        solidMesh.userData.toothIdx = allTeeth.length;
        toothGroup.add(solidMesh, wireMesh);
        jawGroup.add(toothGroup);

        raycastMeshes.push(solidMesh);
        allTeeth.push({
          group: toothGroup,
          solidMesh,
          wireMesh,
          worldX: px,
          hoverAmount: 0,
        });
      }
    }

    return jawGroup;
  }

  // Refined, natural slight bite separation (~3.5mm anterior scan clearance — calm, never gaping)
  const upperJaw = buildJaw(MAXILLARY_SPECS, 2.84, 1.72, 4.10, -1, 0.90);
  dentalRig.add(upperJaw);

  const lowerJaw = buildJaw(MANDIBULAR_SPECS, 2.64, 1.52, 3.92, 1, -0.92);
  lowerJaw.rotation.x = 0.045;
  dentalRig.add(lowerJaw);

  // Subtle outer scanner calibration halo
  const calibRing = new THREE.Mesh(
    new THREE.RingGeometry(3.75, 3.77, 112),
    new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.13,
    }),
  );
  calibRing.rotation.x = Math.PI * 0.5;
  calibRing.position.set(0, -0.02, -0.35);
  dentalRig.add(calibRing);

  // Delicate vertical optical laser scan plane sweeping softly across the arch
  const scanFramePts = [
    new THREE.Vector3(0, -1.75, -2.8),
    new THREE.Vector3(0, 1.75, -2.8),
    new THREE.Vector3(0, 1.75, 2.15),
    new THREE.Vector3(0, -1.75, 2.15),
    new THREE.Vector3(0, -1.75, -2.8),
  ];
  const scanLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(scanFramePts),
    new THREE.LineBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.24,
    }),
  );
  dentalRig.add(scanLine);

  const scanSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(4.95, 3.5),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.032,
      depthWrite: false,
    }),
  );
  scanSheet.rotation.y = Math.PI * 0.5;
  scanSheet.position.z = -0.32;
  scanLine.add(scanSheet);

  // Understated pointer state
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

    // Framed cleanly inside the right viewport clearing with breathing room on all sides
    if (width >= 1100) {
      dentalRig.position.set(2.35, -0.02, 0);
      dentalRig.scale.setScalar(0.84);
      camera.position.set(0, 1.15, 13.0);
      camera.lookAt(0.15, -0.04, 0);
    } else if (width >= 680) {
      dentalRig.position.set(1.35, -0.45, -0.4);
      dentalRig.scale.setScalar(0.74);
      camera.position.set(0, 1.25, 13.6);
      camera.lookAt(0, -0.12, 0);
    } else {
      dentalRig.position.set(0, -1.95, -0.4);
      dentalRig.scale.setScalar(0.58);
      camera.position.set(0, 1.25, 14.2);
      camera.lookAt(0, -0.35, 0);
    }

    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (reducedMotion) {
      renderFrame(0);
    }
  }

  function renderFrame(nowMs: number): void {
    const t = nowMs * 0.001;

    // Understated damped cursor influence
    smoothCursor.x += (smoothCursor.tx - smoothCursor.x) * 0.04;
    smoothCursor.y += (smoothCursor.ty - smoothCursor.y) * 0.04;

    const breathYaw = reducedMotion ? 0 : Math.sin(t * 0.26) * 0.04;
    const breathPitch = reducedMotion ? 0 : Math.cos(t * 0.2) * 0.02;

    dentalRig.rotation.y = -0.34 + breathYaw + smoothCursor.x * 0.13;
    dentalRig.rotation.x = 0.14 + breathPitch - smoothCursor.y * 0.075;
    dentalRig.rotation.z = -0.015 + smoothCursor.x * 0.012;

    const scanX = reducedMotion ? 0.85 : Math.sin(t * 0.45) * 2.75;
    scanLine.position.x = scanX;
    calibRing.rotation.z = t * 0.05;

    if (pointerNDC.x < 10) {
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(raycastMeshes, false);
      hoveredIdx = hits.length > 0 ? (hits[0].object.userData.toothIdx as number) : -1;
    } else {
      hoveredIdx = -1;
    }

    for (let i = 0; i < allTeeth.length; i++) {
      const item = allTeeth[i];
      const targetH = i === hoveredIdx ? 1 : 0;
      item.hoverAmount += (targetH - item.hoverAmount) * 0.12;

      const laserProx = Math.max(0, 1 - Math.abs(item.worldX - scanX) / 0.52);

      const wireMat = item.wireMesh.material as THREE.MeshBasicMaterial;
      wireMat.opacity = 0.058 + laserProx * 0.14 + item.hoverAmount * 0.24;

      const solidMat = item.solidMesh.material as THREE.MeshPhysicalMaterial;
      solidMat.emissiveIntensity = 0.02 + laserProx * 0.07 + item.hoverAmount * 0.16;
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
