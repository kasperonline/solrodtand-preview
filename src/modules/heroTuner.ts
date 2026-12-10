export interface HeroTunerState {
  prismOpacity: number; // 0 - 100 (%)
  prismScale: number; // 60 - 160 (%)
  prismX: number; // -30 - 30 (vw shift)
  prismY: number; // -30 - 30 (vh shift)
  videoScale: number; // 65 - 130 (%)
  asymmetry: number; // 0 - 100 (%)
  fadeWidth: number; // 40 - 115 (%) — how wide the un-faded mask area is
  fadeSpeed: number; // 0 - 100 (%) — 0 = slow/gradual mist, 100 = fast/crisp drop-off
  offsetX: number; // -15 - 15
  offsetY: number; // -20 - 20
  videoOpacity: number; // 50 - 100 (%)
}

const STORAGE_KEY = 'soltand_hero_tuner_v6';

const DEFAULTS: HeroTunerState = {
  prismOpacity: 24,
  prismScale: 115,
  prismX: 0,
  prismY: 0,
  videoScale: 114,
  asymmetry: 13,
  fadeWidth: 109,
  fadeSpeed: 76,
  offsetX: -3,
  offsetY: 0,
  videoOpacity: 95,
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Generates an alpha SVG mask data URI with 4 overlapping radial-gradient lobes.
 * Every ellipse remains strictly clamped inside 0..1000 x 0..660 with 0% opacity at 100% radius,
 * guaranteeing zero visible rectangular edge or border line at any slider combination.
 */
export function buildAsymmetricMaskUri(
  asymmetryPct: number,
  fadeWidthPct = 80,
  fadeSpeedPct = 50,
): string {
  const t = clamp(asymmetryPct / 100, 0, 1);
  // fadeWidthPct: 40..115 mapped around 80 = 1.0x baseline radius
  const wMul = lerp(0.58, 1.24, clamp((fadeWidthPct - 40) / 75, 0, 1));
  // fadeSpeedPct: 0 = very gradual fade, 50 = baseline, 100 = crisp wide core + fast outer fade
  const s = clamp(fadeSpeedPct / 100, 0, 1);

  const aCx = lerp(520, 565, t);
  const aCy = lerp(330, 312, t);
  const aRx = clamp(lerp(355, 365, t) * wMul, 120, Math.min(aCx - 12, 988 - aCx));
  const aRy = clamp(lerp(240, 242, t) * wMul, 90, Math.min(aCy - 12, 648 - aCy));
  const aRot = lerp(0, -13, t);

  const bCx = lerp(540, 720, t);
  const bCy = lerp(340, 422, t);
  const bRx = clamp(lerp(260, 255, t) * wMul, 90, Math.min(bCx - 12, 988 - bCx));
  const bRy = clamp(lerp(200, 192, t) * wMul, 75, Math.min(bCy - 12, 648 - bCy));
  const bRot = lerp(0, 18, t);

  const cCx = lerp(535, 670, t);
  const cCy = lerp(310, 212, t);
  const cRx = clamp(lerp(230, 225, t) * wMul, 80, Math.min(cCx - 12, 988 - cCx));
  const cRy = clamp(lerp(165, 138, t) * wMul, 65, Math.min(cCy - 12, 648 - cCy));
  const cRot = lerp(0, -22, t);

  const dCx = lerp(475, 295, t);
  const dCy = lerp(335, 362, t);
  const dRx = clamp(lerp(235, 275, t) * wMul, 85, Math.min(dCx - 12, 988 - dCx));
  const dRy = clamp(lerp(195, 148, t) * wMul, 70, Math.min(dCy - 12, 648 - dCy));
  const dRot = lerp(0, -17, t);
  const dOp = lerp(0.28, 0.5, t).toFixed(2);
  const dOpMid = lerp(0.14, 0.26, t).toFixed(2);

  // Stop positions shift outward as fadeSpeed increases (faster drop near outer edge)
  const aS1 = lerp(16, 66, s).toFixed(0);
  const aS2 = lerp(40, 81, s).toFixed(0);
  const aS3 = lerp(66, 91, s).toFixed(0);
  const aS4 = lerp(85, 97, s).toFixed(0);

  const bS1 = lerp(22, 68, s).toFixed(0);
  const bS2 = lerp(52, 86, s).toFixed(0);
  const bS3 = lerp(78, 95, s).toFixed(0);

  const cS1 = lerp(26, 70, s).toFixed(0);
  const cS2 = lerp(62, 88, s).toFixed(0);

  const dS1 = lerp(20, 62, s).toFixed(0);
  const dS2 = lerp(52, 84, s).toFixed(0);
  const dS3 = lerp(78, 94, s).toFixed(0);

  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 660' preserveAspectRatio='none'>` +
    `<defs>` +
    `<radialGradient id='a' cx='50%' cy='50%' r='50%'>` +
    `<stop offset='0%' stop-color='%23fff' stop-opacity='1'/>` +
    `<stop offset='${aS1}%' stop-color='%23fff' stop-opacity='0.97'/>` +
    `<stop offset='${aS2}%' stop-color='%23fff' stop-opacity='0.74'/>` +
    `<stop offset='${aS3}%' stop-color='%23fff' stop-opacity='0.30'/>` +
    `<stop offset='${aS4}%' stop-color='%23fff' stop-opacity='0.05'/>` +
    `<stop offset='100%' stop-color='%23fff' stop-opacity='0'/>` +
    `</radialGradient>` +
    `<radialGradient id='b' cx='50%' cy='50%' r='50%'>` +
    `<stop offset='0%' stop-color='%23fff' stop-opacity='0.94'/>` +
    `<stop offset='${bS1}%' stop-color='%23fff' stop-opacity='0.74'/>` +
    `<stop offset='${bS2}%' stop-color='%23fff' stop-opacity='0.26'/>` +
    `<stop offset='${bS3}%' stop-color='%23fff' stop-opacity='0.04'/>` +
    `<stop offset='100%' stop-color='%23fff' stop-opacity='0'/>` +
    `</radialGradient>` +
    `<radialGradient id='c' cx='50%' cy='50%' r='50%'>` +
    `<stop offset='0%' stop-color='%23fff' stop-opacity='0.80'/>` +
    `<stop offset='${cS1}%' stop-color='%23fff' stop-opacity='0.44'/>` +
    `<stop offset='${cS2}%' stop-color='%23fff' stop-opacity='0.09'/>` +
    `<stop offset='100%' stop-color='%23fff' stop-opacity='0'/>` +
    `</radialGradient>` +
    `<radialGradient id='d' cx='50%' cy='50%' r='50%'>` +
    `<stop offset='0%' stop-color='%23fff' stop-opacity='${dOp}'/>` +
    `<stop offset='${dS1}%' stop-color='%23fff' stop-opacity='${dOpMid}'/>` +
    `<stop offset='${dS2}%' stop-color='%23fff' stop-opacity='0.06'/>` +
    `<stop offset='${dS3}%' stop-color='%23fff' stop-opacity='0.01'/>` +
    `<stop offset='100%' stop-color='%23fff' stop-opacity='0'/>` +
    `</radialGradient>` +
    `</defs>` +
    `<ellipse cx='${aCx.toFixed(1)}' cy='${aCy.toFixed(1)}' rx='${aRx.toFixed(1)}' ry='${aRy.toFixed(1)}' transform='rotate(${aRot.toFixed(1)} ${aCx.toFixed(1)} ${aCy.toFixed(1)})' fill='url(%23a)'/>` +
    `<ellipse cx='${bCx.toFixed(1)}' cy='${bCy.toFixed(1)}' rx='${bRx.toFixed(1)}' ry='${bRy.toFixed(1)}' transform='rotate(${bRot.toFixed(1)} ${bCx.toFixed(1)} ${bCy.toFixed(1)})' fill='url(%23b)'/>` +
    `<ellipse cx='${cCx.toFixed(1)}' cy='${cCy.toFixed(1)}' rx='${cRx.toFixed(1)}' ry='${cRy.toFixed(1)}' transform='rotate(${cRot.toFixed(1)} ${cCx.toFixed(1)} ${cCy.toFixed(1)})' fill='url(%23c)'/>` +
    `<ellipse cx='${dCx.toFixed(1)}' cy='${dCy.toFixed(1)}' rx='${dRx.toFixed(1)}' ry='${dRy.toFixed(1)}' transform='rotate(${dRot.toFixed(1)} ${dCx.toFixed(1)} ${dCy.toFixed(1)})' fill='url(%23d)'/>` +
    `</svg>`;

  return `url("data:image/svg+xml,${svg}")`;
}

function loadState(): HeroTunerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<HeroTunerState>;
    return {
      prismOpacity: typeof parsed.prismOpacity === 'number' ? parsed.prismOpacity : DEFAULTS.prismOpacity,
      prismScale: typeof parsed.prismScale === 'number' ? parsed.prismScale : DEFAULTS.prismScale,
      prismX: typeof parsed.prismX === 'number' ? parsed.prismX : DEFAULTS.prismX,
      prismY: typeof parsed.prismY === 'number' ? parsed.prismY : DEFAULTS.prismY,
      videoScale: typeof parsed.videoScale === 'number' ? parsed.videoScale : DEFAULTS.videoScale,
      asymmetry: typeof parsed.asymmetry === 'number' ? parsed.asymmetry : DEFAULTS.asymmetry,
      fadeWidth: typeof parsed.fadeWidth === 'number' ? parsed.fadeWidth : DEFAULTS.fadeWidth,
      fadeSpeed: typeof parsed.fadeSpeed === 'number' ? parsed.fadeSpeed : DEFAULTS.fadeSpeed,
      offsetX: typeof parsed.offsetX === 'number' ? parsed.offsetX : DEFAULTS.offsetX,
      offsetY: typeof parsed.offsetY === 'number' ? parsed.offsetY : DEFAULTS.offsetY,
      videoOpacity: typeof parsed.videoOpacity === 'number' ? parsed.videoOpacity : DEFAULTS.videoOpacity,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

function saveState(state: HeroTunerState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

function fmtSignedPct(n: number): string {
  return `${n > 0 ? '+' : ''}${n}%`;
}

export function initHeroTuner(): void {
  const heroBg = document.querySelector<HTMLElement>('.hero-bg-image');
  const videoLayer = document.getElementById('hero-video-layer');
  const videoEl = document.getElementById('hero-clinic-video');
  const root = document.getElementById('hero-tuner');
  if (!heroBg || !videoLayer || !videoEl || !root) return;

  let state = loadState();
  let activePanel: 'prism' | 'video' | null = null;

  const btnPrism = root.querySelector<HTMLButtonElement>('[data-tuner-toggle="prism"]');
  const btnVideo = root.querySelector<HTMLButtonElement>('[data-tuner-toggle="video"]');
  const panelPrism = root.querySelector<HTMLElement>('[data-tuner-panel="prism"]');
  const panelVideo = root.querySelector<HTMLElement>('[data-tuner-panel="video"]');

  const badgePrism = root.querySelector<HTMLElement>('[data-tuner-badge="prism"]');
  const badgeVideo = root.querySelector<HTMLElement>('[data-tuner-badge="video"]');

  const inputPrismOp = root.querySelector<HTMLInputElement>('#tuner-prism-opacity');
  const inputPrismScale = root.querySelector<HTMLInputElement>('#tuner-prism-scale');
  const inputPrismX = root.querySelector<HTMLInputElement>('#tuner-prism-x');
  const inputPrismY = root.querySelector<HTMLInputElement>('#tuner-prism-y');

  const inputScale = root.querySelector<HTMLInputElement>('#tuner-video-scale');
  const inputAsym = root.querySelector<HTMLInputElement>('#tuner-video-asymmetry');
  const inputFadeWidth = root.querySelector<HTMLInputElement>('#tuner-video-fade-width');
  const inputFadeSpeed = root.querySelector<HTMLInputElement>('#tuner-video-fade-speed');
  const inputOffset = root.querySelector<HTMLInputElement>('#tuner-video-offset');
  const inputOffsetY = root.querySelector<HTMLInputElement>('#tuner-video-offset-y');
  const inputVideoOp = root.querySelector<HTMLInputElement>('#tuner-video-opacity');

  const valPrismOp = root.querySelector<HTMLElement>('[data-tuner-val="prismOpacity"]');
  const valPrismScale = root.querySelector<HTMLElement>('[data-tuner-val="prismScale"]');
  const valPrismX = root.querySelector<HTMLElement>('[data-tuner-val="prismX"]');
  const valPrismY = root.querySelector<HTMLElement>('[data-tuner-val="prismY"]');

  const valScale = root.querySelector<HTMLElement>('[data-tuner-val="videoScale"]');
  const valAsym = root.querySelector<HTMLElement>('[data-tuner-val="asymmetry"]');
  const valFadeWidth = root.querySelector<HTMLElement>('[data-tuner-val="fadeWidth"]');
  const valFadeSpeed = root.querySelector<HTMLElement>('[data-tuner-val="fadeSpeed"]');
  const valOffset = root.querySelector<HTMLElement>('[data-tuner-val="offsetX"]');
  const valOffsetY = root.querySelector<HTMLElement>('[data-tuner-val="offsetY"]');
  const valVideoOp = root.querySelector<HTMLElement>('[data-tuner-val="videoOpacity"]');

  function applyState(): void {
    heroBg!.style.opacity = (state.prismOpacity / 100).toFixed(2);
    heroBg!.style.setProperty('--prism-scale', (state.prismScale / 100).toFixed(3));
    heroBg!.style.setProperty('--prism-x', `${state.prismX}vw`);
    heroBg!.style.setProperty('--prism-y', `${state.prismY}vh`);

    videoLayer!.style.setProperty('--vscale', (state.videoScale / 100).toFixed(3));
    videoLayer!.style.setProperty('--vshift-x', `${state.offsetX * 12}px`);
    videoLayer!.style.setProperty('--vshift-y', `${state.offsetY * 8}px`);

    const maskUri = buildAsymmetricMaskUri(state.asymmetry, state.fadeWidth, state.fadeSpeed);
    videoLayer!.style.webkitMaskImage = maskUri;
    videoLayer!.style.maskImage = maskUri;

    videoEl!.style.opacity = (state.videoOpacity / 100).toFixed(2);

    if (inputPrismOp) inputPrismOp.value = String(state.prismOpacity);
    if (inputPrismScale) inputPrismScale.value = String(state.prismScale);
    if (inputPrismX) inputPrismX.value = String(state.prismX);
    if (inputPrismY) inputPrismY.value = String(state.prismY);

    if (inputScale) inputScale.value = String(state.videoScale);
    if (inputAsym) inputAsym.value = String(state.asymmetry);
    if (inputFadeWidth) inputFadeWidth.value = String(state.fadeWidth);
    if (inputFadeSpeed) inputFadeSpeed.value = String(state.fadeSpeed);
    if (inputOffset) inputOffset.value = String(state.offsetX);
    if (inputOffsetY) inputOffsetY.value = String(state.offsetY);
    if (inputVideoOp) inputVideoOp.value = String(state.videoOpacity);

    if (valPrismOp) valPrismOp.textContent = `${state.prismOpacity}%`;
    if (valPrismScale) valPrismScale.textContent = `${state.prismScale}%`;
    if (valPrismX) valPrismX.textContent = fmtSignedPct(state.prismX);
    if (valPrismY) valPrismY.textContent = fmtSignedPct(state.prismY);

    if (valScale) valScale.textContent = `${state.videoScale}%`;
    if (valAsym) valAsym.textContent = `${state.asymmetry}%`;
    if (valFadeWidth) valFadeWidth.textContent = `${state.fadeWidth}%`;
    if (valFadeSpeed) valFadeSpeed.textContent = `${state.fadeSpeed}%`;
    if (valOffset) valOffset.textContent = fmtSignedPct(state.offsetX);
    if (valOffsetY) valOffsetY.textContent = fmtSignedPct(state.offsetY);
    if (valVideoOp) valVideoOp.textContent = `${state.videoOpacity}%`;

    if (badgePrism) badgePrism.textContent = `${state.prismOpacity}% · ${state.prismScale}%`;
    if (badgeVideo) badgeVideo.textContent = `${state.videoScale}% · ${state.asymmetry}%`;

    saveState(state);
  }

  function syncPanels(): void {
    const prismOpen = activePanel === 'prism';
    const videoOpen = activePanel === 'video';
    if (panelPrism) panelPrism.hidden = !prismOpen;
    if (panelVideo) panelVideo.hidden = !videoOpen;
    btnPrism?.setAttribute('aria-expanded', String(prismOpen));
    btnVideo?.setAttribute('aria-expanded', String(videoOpen));
    btnPrism?.classList.toggle('is-active', prismOpen);
    btnVideo?.classList.toggle('is-active', videoOpen);
  }

  btnPrism?.addEventListener('click', () => {
    activePanel = activePanel === 'prism' ? null : 'prism';
    syncPanels();
  });

  btnVideo?.addEventListener('click', () => {
    activePanel = activePanel === 'video' ? null : 'video';
    syncPanels();
  });

  inputPrismOp?.addEventListener('input', () => {
    state.prismOpacity = Number(inputPrismOp.value);
    applyState();
  });
  inputPrismScale?.addEventListener('input', () => {
    state.prismScale = Number(inputPrismScale.value);
    applyState();
  });
  inputPrismX?.addEventListener('input', () => {
    state.prismX = Number(inputPrismX.value);
    applyState();
  });
  inputPrismY?.addEventListener('input', () => {
    state.prismY = Number(inputPrismY.value);
    applyState();
  });

  inputScale?.addEventListener('input', () => {
    state.videoScale = Number(inputScale.value);
    applyState();
  });
  inputAsym?.addEventListener('input', () => {
    state.asymmetry = Number(inputAsym.value);
    applyState();
  });
  inputFadeWidth?.addEventListener('input', () => {
    state.fadeWidth = Number(inputFadeWidth.value);
    applyState();
  });
  inputFadeSpeed?.addEventListener('input', () => {
    state.fadeSpeed = Number(inputFadeSpeed.value);
    applyState();
  });
  inputOffset?.addEventListener('input', () => {
    state.offsetX = Number(inputOffset.value);
    applyState();
  });
  inputOffsetY?.addEventListener('input', () => {
    state.offsetY = Number(inputOffsetY.value);
    applyState();
  });
  inputVideoOp?.addEventListener('input', () => {
    state.videoOpacity = Number(inputVideoOp.value);
    applyState();
  });

  root.querySelectorAll<HTMLButtonElement>('[data-tuner-reset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state = { ...DEFAULTS };
      applyState();
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-tuner-copy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const summary =
        `Prisme: ${state.prismOpacity}% · Str ${state.prismScale}% · X ${fmtSignedPct(state.prismX)} · Y ${fmtSignedPct(state.prismY)} | ` +
        `Video: Str ${state.videoScale}% · Asym ${state.asymmetry}% · Bredde ${state.fadeWidth}% · Fade ${state.fadeSpeed}% · X ${fmtSignedPct(state.offsetX)} · Y ${fmtSignedPct(state.offsetY)} · Kerne ${state.videoOpacity}%`;
      const prev = btn.textContent;
      void navigator.clipboard?.writeText(summary).then(
        () => {
          btn.textContent = 'Kopieret ✓';
          window.setTimeout(() => {
            btn.textContent = prev;
          }, 1600);
        },
        () => {
          window.prompt('Kopiér dine indstillinger:', summary);
        },
      );
    });
  });

  document.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Escape' && activePanel) {
      activePanel = null;
      syncPanels();
    }
  });

  applyState();
  syncPanels();
}
