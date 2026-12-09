import './styles/main.css';
import {
  CLINIC_INFO,
  OPENING_HOURS,
  PRICE_CATEGORIES,
  PRICE_LIST,
  REVIEWS,
  STAFF_GROUPS,
  STAFF_MEMBERS,
  TIMELINE,
  TREATMENTS,
  TREATMENT_CATEGORIES,
  type PriceCategory,
  type StaffRoleGroup,
  type TreatmentCategory,
} from './data/clinicData';
import { initDentalArch3D } from './modules/dentalArch3D';
import {
  IMPLANT_PARTS,
  IMPLANT_STEPS,
  initImplant3D,
  type ImplantController,
  type ImplantMode,
} from './modules/implant3D';
import { initCursorEngine } from './modules/cursorEngine';
import { closeDialogGracefully, initDialogs } from './modules/dialogs';

/* ==========================================================================
   Spatial Router & Multi-View State
   ========================================================================== */

const ROUTES = ['forside', 'behandlinger', 'implantat', 'priser', 'klinik', 'kontakt'] as const;
type RouteId = (typeof ROUTES)[number];

let currentRoute: RouteId = 'forside';

let archController: { setActive: (active: boolean) => void } | null = null;
let implantController: ImplantController | null = null;

let activeTreatmentCategory: 'alle' | TreatmentCategory = 'alle';
let activeTreatmentId: string = TREATMENTS[0].id;

let implantMode: ImplantMode = 'exploded';
let selectedImplantPart: 'crown' | 'abutment' | 'screw' = 'screw';
let currentImplantStep = 1;

let activePriceCategory: 'alle' | PriceCategory = 'alle';
let priceSearchQuery = '';
const selectedEstimateIds = new Set<string>();

let activeStaffGroup: 'alle' | StaffRoleGroup = 'alle';
let activeClinicTab: 'holdet' | 'historie' | 'anmeldelser' = 'holdet';

function parseHashRoute(): RouteId {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
  return (ROUTES as readonly string[]).includes(raw) ? (raw as RouteId) : 'forside';
}

function applyRouteDOM(nextRoute: RouteId): void {
  const nextIndex = ROUTES.indexOf(nextRoute);
  currentRoute = nextRoute;

  // Update views with content-visibility caching + inert focus containment
  document.querySelectorAll<HTMLElement>('.spatial-view').forEach((view) => {
    const isTarget = view.dataset.view === nextRoute;
    view.classList.toggle('inactive', !isTarget);
    view.setAttribute('aria-hidden', String(!isTarget));
    if (isTarget) {
      view.removeAttribute('inert');
    } else {
      view.setAttribute('inert', '');
    }
  });

  // Update floating orbital navigation rail & sliding optical indicator
  const nav = document.querySelector<HTMLElement>('.orbital-nav');
  nav?.style.setProperty('--active-idx', String(nextIndex));

  document.querySelectorAll<HTMLAnchorElement>('.orbital-link').forEach((link) => {
    const isMatch = link.dataset.routeLink === nextRoute;
    link.classList.toggle('is-active', isMatch);
    if (isMatch) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });

  // Activate only the visible 3D WebGL engine (zero background GPU waste!)
  archController?.setActive(nextRoute === 'forside');
  implantController?.setActive(nextRoute === 'implantat');

  window.scrollTo({ top: 0, behavior: 'instant' });
}

function navigateTo(route: string, extra?: string, updateHash = true): void {
  const targetRoute: RouteId = (ROUTES as readonly string[]).includes(route)
    ? (route as RouteId)
    : 'forside';

  // Optional deep selection (e.g., clicking a 3D tooth hotspot selects that treatment)
  if (targetRoute === 'behandlinger' && extra) {
    const found = TREATMENTS.find((t) => t.id === extra);
    if (found) {
      activeTreatmentCategory = 'alle';
      activeTreatmentId = found.id;
      renderTreatmentFilters();
      renderTreatmentList();
      renderTreatmentLens();
    }
  }

  if (targetRoute === currentRoute) {
    if (updateHash && window.location.hash !== `#/${targetRoute}`) {
      history.pushState(null, '', `#/${targetRoute}`);
    }
    return;
  }

  const prevIdx = ROUTES.indexOf(currentRoute);
  const nextIdx = ROUTES.indexOf(targetRoute);
  const direction = nextIdx >= prevIdx ? 'forward' : 'backward';

  if (updateHash) {
    history.pushState(null, '', `#/${targetRoute}`);
  }

  const focusTarget = () => {
    const activeView = document.getElementById(`view-${targetRoute}`);
    activeView?.focus({ preventScroll: true });
  };

  // Modern Directional View Transition with graceful fallback
  const docWithVT = document as Document & {
    startViewTransition?: (
      arg: (() => void) | { update: () => void; types?: string[] },
    ) => { finished: Promise<void> };
  };

  if (!docWithVT.startViewTransition) {
    applyRouteDOM(targetRoute);
    focusTarget();
    return;
  }

  try {
    const vt = docWithVT.startViewTransition({
      update: () => applyRouteDOM(targetRoute),
      types: [direction],
    });
    vt.finished.finally(focusTarget);
  } catch {
    // Fallback for browsers supporting startViewTransition(callback) without options object
    const vt = docWithVT.startViewTransition(() => applyRouteDOM(targetRoute));
    vt.finished.finally(focusTarget);
  }
}

function initRouter(): void {
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const routeTrigger = target.closest<HTMLElement>('[data-route-link]');
    if (routeTrigger) {
      e.preventDefault();
      const route = routeTrigger.dataset.routeLink;
      if (route) navigateTo(route);
      return;
    }

    const closeAndRoute = target.closest<HTMLElement>('[data-close-and-route]');
    if (closeAndRoute) {
      const route = closeAndRoute.dataset.closeAndRoute;
      const dlg = closeAndRoute.closest<HTMLDialogElement>('dialog');
      if (dlg) {
        void closeDialogGracefully(dlg).then(() => {
          if (route) navigateTo(route);
        });
      }
    }
  });

  window.addEventListener('hashchange', () => {
    const target = parseHashRoute();
    if (target !== currentRoute) {
      navigateTo(target, undefined, false);
    }
  });

  const initial = parseHashRoute();
  applyRouteDOM(initial);
}

/* ==========================================================================
   Live Clinic & Phone Status (Europe/Copenhagen)
   ========================================================================== */

function getCopenhagenNow(): { dayIndex: number; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Copenhagen',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());

  const weekdayMap: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 0,
  };

  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');

  return {
    dayIndex: weekdayMap[weekday] ?? 1,
    minutes: hour * 60 + minute,
  };
}

function initOpeningHoursAndStatus(): void {
  const { dayIndex, minutes } = getCopenhagenNow();
  const today = OPENING_HOURS.find((h) => h.dayIndex === dayIndex);

  const isClinicOpen = today
    ? minutes >= today.clinicOpen[0] * 60 + today.clinicOpen[1] &&
      minutes < today.clinicClose[0] * 60 + today.clinicClose[1]
    : false;

  const isPhoneOpen = today
    ? minutes >= today.phoneOpen[0] * 60 + today.phoneOpen[1] &&
      minutes < today.phoneClose[0] * 60 + today.phoneClose[1]
    : false;

  const headerDot = document.getElementById('header-status-dot');
  const headerText = document.getElementById('header-status-text');
  if (headerDot) headerDot.classList.toggle('is-open', isClinicOpen);
  if (headerText) {
    headerText.textContent = isClinicOpen
      ? `Åben til ${today!.clinic.split(' - ')[1]}`
      : 'Online booking åben';
  }

  const liveStatusEl = document.getElementById('contact-live-status');
  if (liveStatusEl) {
    const statusText = isClinicOpen
      ? `Klinikken er åben i dag til kl. ${today!.clinic.split(' - ')[1]}${
          isPhoneOpen ? ', og telefonen er åben.' : ', men telefonen er lukket.'
        }`
      : 'Klinikken er lukket lige nu. Online booking er åben døgnet rundt.';
    liveStatusEl.innerHTML = `<span class="status-dot ${isClinicOpen ? 'is-open' : ''}" aria-hidden="true"></span><span>${statusText}</span>`;
  }

  const hoursTable = document.getElementById('hours-table');
  if (hoursTable) {
    hoursTable.innerHTML = `
      <div class="hours-header-row">
        <span>Dag</span>
        <span>Klinik</span>
        <span>Telefon</span>
      </div>
      ${OPENING_HOURS.map(
        (h) => `
          <div class="hours-row ${h.dayIndex === dayIndex ? 'is-today' : ''}">
            <span>${h.day}</span>
            <span class="tabular-nums">${h.clinic}</span>
            <span class="tabular-nums">${h.phone}</span>
          </div>
        `,
      ).join('')}
    `;
  }
}

/* ==========================================================================
   VIEW 2: Treatments Atlas + Optical Tooth Cross-Section SVG
   ========================================================================== */

function getToothAnatomySVG(treatmentId: string): string {
  // Highlight specific anatomical region based on selected treatment
  const rootFocus = ['rodbehandling', 'implantater'].includes(treatmentId);
  const gumFocus = ['parodontosebehandling', 'tandrensning'].includes(treatmentId);
  const crownFocus = ['kroner', 'broer', 'plastfyldning', 'tandblegning', 'tandregulering'].includes(
    treatmentId,
  );

  return `
    <svg class="tooth-zone-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="62" height="62" rx="14" stroke="rgba(2,132,199,0.22)" fill="rgba(243,247,251,0.85)" />
      <!-- Gingiva / gumline -->
      <path d="M10 31c6 2.5 14 2.5 22 0 8 2.5 16 2.5 22 0" stroke="${
        gumFocus ? '#0284c7' : 'rgba(12,23,36,0.22)'
      }" stroke-width="${gumFocus ? '2.4' : '1.2'}" stroke-linecap="round" />
      <!-- Crown contour -->
      <path d="M19 25c0-8 4.8-13 13-13s13 5 13 13c0 3.2-1 6-2.3 8H21.3C20 31 19 28.2 19 25Z"
        fill="${crownFocus ? 'rgba(14,165,233,0.18)' : 'rgba(255,255,255,0.9)'}"
        stroke="${crownFocus ? '#0284c7' : '#0c1724'}"
        stroke-width="1.6" />
      <!-- Root & pulp canal -->
      <path d="M22 33l3.5 18c.4 1.8 2.2 1.8 2.8.2L32 41l3.7 10.2c.6 1.6 2.4 1.6 2.8-.2L42 33"
        fill="${rootFocus ? 'rgba(14,165,233,0.2)' : 'none'}"
        stroke="${rootFocus ? '#0284c7' : 'rgba(12,23,36,0.55)'}"
        stroke-width="1.6" stroke-linejoin="round" />
      <path d="M27 26c1.5-2 8.5-2 10 0l-2 17M27 26l2 17"
        stroke="${rootFocus ? '#0ea5e9' : 'rgba(2,132,199,0.35)'}"
        stroke-width="${rootFocus ? '1.8' : '1.1'}" stroke-linecap="round" />
    </svg>
  `;
}

function getFilteredTreatments() {
  if (activeTreatmentCategory === 'alle') return TREATMENTS;
  return TREATMENTS.filter((t) => t.category === activeTreatmentCategory);
}

function renderTreatmentFilters(): void {
  const container = document.getElementById('treatment-filter');
  if (!container) return;

  container.innerHTML = TREATMENT_CATEGORIES.map(
    (cat) => `
      <button
        type="button"
        class="segment-tab"
        role="tab"
        aria-selected="${activeTreatmentCategory === cat.id}"
        data-treatment-cat="${cat.id}"
      >
        ${cat.label}
      </button>
    `,
  ).join('');

  container.querySelectorAll<HTMLButtonElement>('[data-treatment-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTreatmentCategory = btn.dataset.treatmentCat as 'alle' | TreatmentCategory;
      const filtered = getFilteredTreatments();
      if (!filtered.some((t) => t.id === activeTreatmentId) && filtered.length > 0) {
        activeTreatmentId = filtered[0].id;
      }
      renderTreatmentFilters();
      renderTreatmentList();
      renderTreatmentLens();
    });
  });
}

function renderTreatmentList(): void {
  const listEl = document.getElementById('treatment-list');
  if (!listEl) return;

  listEl.innerHTML = getFilteredTreatments()
    .map(
      (t) => `
        <button
          type="button"
          class="treatment-item"
          role="option"
          aria-selected="${t.id === activeTreatmentId}"
          data-treatment-id="${t.id}"
        >
          <span class="treatment-item-title">
            <span>${t.title}</span>
            ${t.priceHint ? `<span class="treatment-item-price tabular-nums">${t.priceHint}</span>` : ''}
          </span>
          <span class="treatment-item-summary">${t.summary}</span>
        </button>
      `,
    )
    .join('');

  listEl.querySelectorAll<HTMLButtonElement>('[data-treatment-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.treatmentId;
      if (!id) return;
      activeTreatmentId = id;
      renderTreatmentList();
      renderTreatmentLens();
    });
  });
}

function renderTreatmentLens(): void {
  const lensEl = document.getElementById('treatment-lens');
  if (!lensEl) return;

  const t = TREATMENTS.find((item) => item.id === activeTreatmentId) ?? TREATMENTS[0];
  const hasPriceItem = Boolean(t.priceItemId);
  const inEstimate = t.priceItemId ? selectedEstimateIds.has(t.priceItemId) : false;
  const show3DImplantLink = ['implantater', 'kroner', 'broer'].includes(t.id);

  lensEl.innerHTML = `
    <div class="lens-header-row">
      <h2 class="lens-title">${t.title}</h2>
      ${getToothAnatomySVG(t.id)}
    </div>
    <p class="lens-description">${t.description}</p>
    ${t.highlightNote ? `<p class="lens-note">${t.highlightNote}</p>` : ''}
    ${
      t.priceHint
        ? `
      <div class="lens-meta">
        <span class="text-muted">Vejledende pris</span>
        <strong class="tabular-nums">${t.priceHint}</strong>
      </div>
    `
        : ''
    }
    <div class="lens-actions">
      ${
        t.urgent
          ? `<a href="${CLINIC_INFO.phoneHref}" class="btn-primary">Ring nu: ${CLINIC_INFO.phoneDisplay}</a>`
          : `<a href="${CLINIC_INFO.bookingUrl}" target="_blank" rel="noopener noreferrer" class="btn-primary">Book tid online</a>`
      }
      ${
        show3DImplantLink
          ? `<button type="button" class="btn-secondary btn-compact" data-route-link="implantat">Se i 3D Implantat-studiet</button>`
          : ''
      }
      ${
        hasPriceItem
          ? `<button type="button" class="inline-button" id="lens-add-estimate">
               ${inEstimate ? 'Fjern fra overslag' : 'Læg i prisoverslag'}
             </button>`
          : `<button type="button" class="inline-button" data-route-link="kontakt">Stil os et spørgsmål</button>`
      }
    </div>
  `;

  const addBtn = document.getElementById('lens-add-estimate');
  if (addBtn && t.priceItemId) {
    addBtn.addEventListener('click', () => {
      toggleEstimateItem(t.priceItemId!);
      renderTreatmentLens();
    });
  }
}

/* ==========================================================================
   VIEW 3: Interactive 3D Implant Studio Controls
   ========================================================================== */

function renderImplantPartsUI(): void {
  const list = document.getElementById('implant-parts-list');
  if (!list) return;

  list.innerHTML = IMPLANT_PARTS.map(
    (p) => `
      <button
        type="button"
        class="part-card ${selectedImplantPart === p.id ? 'is-selected' : ''}"
        data-select-part="${p.id}"
      >
        <div class="part-card-head">
          <span class="part-card-title">${p.title}</span>
          <span class="part-card-sub">${p.subtitle}</span>
        </div>
        <p class="part-card-detail">${p.detail}</p>
      </button>
    `,
  ).join('');

  list.querySelectorAll<HTMLButtonElement>('[data-select-part]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const part = btn.dataset.selectPart as 'crown' | 'abutment' | 'screw';
      selectedImplantPart = part;
      implantController?.highlightPart(part);
      renderImplantPartsUI();
    });
  });
}

function renderImplantStepUI(): void {
  const selector = document.getElementById('implant-step-selector');
  const detail = document.getElementById('implant-step-detail');
  if (!selector || !detail) return;

  selector.innerHTML = IMPLANT_STEPS.map(
    (s) => `
      <button
        type="button"
        class="step-pill tabular-nums"
        role="tab"
        aria-selected="${currentImplantStep === s.step}"
        data-implant-step="${s.step}"
      >
        Trin ${s.step}
      </button>
    `,
  ).join('');

  const info = IMPLANT_STEPS.find((s) => s.step === currentImplantStep) ?? IMPLANT_STEPS[0];
  detail.innerHTML = `
    <h3>${info.title}</h3>
    <p>${info.description}</p>
  `;

  selector.querySelectorAll<HTMLButtonElement>('[data-implant-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentImplantStep = Number(btn.dataset.implantStep);
      implantController?.setStep(currentImplantStep);
      renderImplantStepUI();
    });
  });
}

function initImplantStudio(): void {
  const webglEl = document.getElementById('implant-webgl');
  const labelsEl = document.getElementById('implant-labels');
  if (webglEl && labelsEl) {
    implantController = initImplant3D(webglEl, labelsEl, (part) => {
      selectedImplantPart = part;
      if (implantMode !== 'exploded') {
        setImplantMode('exploded');
      }
      implantController?.highlightPart(part);
      renderImplantPartsUI();
    });
  }

  const explodedBtn = document.getElementById('mode-exploded-btn');
  const placementBtn = document.getElementById('mode-placement-btn');
  const explodedPanel = document.getElementById('implant-exploded-panel');
  const placementPanel = document.getElementById('implant-placement-panel');

  function setImplantMode(nextMode: ImplantMode): void {
    implantMode = nextMode;
    explodedBtn?.setAttribute('aria-selected', String(nextMode === 'exploded'));
    placementBtn?.setAttribute('aria-selected', String(nextMode === 'placement'));
    if (explodedPanel) explodedPanel.hidden = nextMode !== 'exploded';
    if (placementPanel) placementPanel.hidden = nextMode !== 'placement';
    implantController?.setMode(nextMode);
    if (nextMode === 'placement') {
      implantController?.setStep(currentImplantStep);
      renderImplantStepUI();
    } else {
      implantController?.highlightPart(selectedImplantPart);
      renderImplantPartsUI();
    }
  }

  explodedBtn?.addEventListener('click', () => setImplantMode('exploded'));
  placementBtn?.addEventListener('click', () => setImplantMode('placement'));

  document.getElementById('implant-prev-step')?.addEventListener('click', () => {
    currentImplantStep = currentImplantStep > 1 ? currentImplantStep - 1 : 4;
    implantController?.setStep(currentImplantStep);
    renderImplantStepUI();
  });

  document.getElementById('implant-next-step')?.addEventListener('click', () => {
    currentImplantStep = currentImplantStep < 4 ? currentImplantStep + 1 : 1;
    implantController?.setStep(currentImplantStep);
    renderImplantStepUI();
  });

  renderImplantPartsUI();
  renderImplantStepUI();
}

/* ==========================================================================
   VIEW 4: Prices & Integrated Estimate Calculator
   ========================================================================== */

function formatDKK(amount: number): string {
  return (
    amount.toLocaleString('da-DK', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + ' kr.'
  );
}

function toggleEstimateItem(id: string): void {
  if (selectedEstimateIds.has(id)) {
    selectedEstimateIds.delete(id);
  } else {
    selectedEstimateIds.add(id);
  }
  updateEstimateUI();
  renderPriceRows();
}

function updateEstimateUI(): void {
  const count = selectedEstimateIds.size;
  const hudBtn = document.getElementById('hud-estimate-btn');
  const hudCount = document.getElementById('hud-estimate-count');
  if (hudBtn) hudBtn.hidden = count === 0;
  if (hudCount) hudCount.textContent = String(count);

  const itemsWrap = document.getElementById('estimate-items');
  const totalEl = document.getElementById('estimate-total');
  if (!itemsWrap || !totalEl) return;

  const selected = PRICE_LIST.filter((p) => selectedEstimateIds.has(p.id));
  const total = selected.reduce((sum, p) => sum + p.price, 0);

  if (selected.length === 0) {
    itemsWrap.innerHTML = `<p class="text-muted">Klik på + ved en ydelse i tabellen til venstre for at føje den til dit vejledende overslag.</p>`;
  } else {
    itemsWrap.innerHTML = `
      <ul class="estimate-list">
        ${selected
          .map(
            (item) => `
            <li class="estimate-list-item">
              <span>${item.name}</span>
              <span>
                <strong class="tabular-nums">${item.priceDisplay}</strong>
                <button type="button" class="estimate-remove" data-remove-estimate="${item.id}" aria-label="Fjern ${item.name}">✕</button>
              </span>
            </li>
          `,
          )
          .join('')}
      </ul>
    `;

    itemsWrap.querySelectorAll<HTMLButtonElement>('[data-remove-estimate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.removeEstimate;
        if (id) {
          toggleEstimateItem(id);
          renderTreatmentLens();
        }
      });
    });
  }

  totalEl.textContent = formatDKK(total);
}

function renderPriceFilters(): void {
  const container = document.getElementById('price-filter');
  if (!container) return;

  container.innerHTML = PRICE_CATEGORIES.map(
    (cat) => `
      <button
        type="button"
        class="segment-tab"
        role="tab"
        aria-selected="${activePriceCategory === cat.id}"
        data-price-cat="${cat.id}"
      >
        ${cat.label}
      </button>
    `,
  ).join('');

  container.querySelectorAll<HTMLButtonElement>('[data-price-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activePriceCategory = btn.dataset.priceCat as 'alle' | PriceCategory;
      renderPriceFilters();
      renderPriceRows();
    });
  });
}

function renderPriceRows(): void {
  const rowsEl = document.getElementById('price-rows');
  const emptyEl = document.getElementById('price-empty');
  if (!rowsEl || !emptyEl) return;

  const q = priceSearchQuery.trim().toLowerCase();
  const filtered = PRICE_LIST.filter((item) => {
    const matchCat = activePriceCategory === 'alle' || item.category === activePriceCategory;
    const matchQuery = q.length === 0 || item.name.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });

  emptyEl.hidden = filtered.length > 0;

  rowsEl.innerHTML = filtered
    .map((item) => {
      const selected = selectedEstimateIds.has(item.id);
      return `
        <li class="price-row">
          <span class="price-name">${item.name}</span>
          <span class="price-amount tabular-nums">
            <span class="price-prefix">${item.prefix}</span>${item.priceDisplay}
          </span>
          <span class="price-add-wrap">
            <button
              type="button"
              class="price-toggle-btn"
              aria-pressed="${selected}"
              aria-label="${selected ? 'Fjern' : 'Tilføj'} ${item.name} i overslag"
              data-toggle-price="${item.id}"
            >
              ${selected ? '✓' : '+'}
            </button>
          </span>
        </li>
      `;
    })
    .join('');

  rowsEl.querySelectorAll<HTMLButtonElement>('[data-toggle-price]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.togglePrice;
      if (id) {
        toggleEstimateItem(id);
        renderTreatmentLens();
      }
    });
  });
}

function initPrices(): void {
  renderPriceFilters();
  renderPriceRows();
  updateEstimateUI();

  const searchInput = document.getElementById('price-search') as HTMLInputElement | null;
  searchInput?.addEventListener('input', () => {
    priceSearchQuery = searchInput.value;
    renderPriceRows();
  });

  document.getElementById('clear-estimate-btn')?.addEventListener('click', () => {
    selectedEstimateIds.clear();
    updateEstimateUI();
    renderPriceRows();
    renderTreatmentLens();
  });
}

/* ==========================================================================
   VIEW 5: Clinic, Team (15) & 1963 Heritage (100% Real Photos Only)
   ========================================================================== */

function initClinicTabs(): void {
  const tabs = document.querySelectorAll<HTMLButtonElement>('[data-clinic-tab]');
  const panels: Record<typeof activeClinicTab, HTMLElement | null> = {
    holdet: document.getElementById('clinic-panel-holdet'),
    historie: document.getElementById('clinic-panel-historie'),
    anmeldelser: document.getElementById('clinic-panel-anmeldelser'),
  };

  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.clinicTab as typeof activeClinicTab;
      activeClinicTab = target;
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.clinicTab === target)));
      (Object.keys(panels) as (typeof activeClinicTab)[]).forEach((k) => {
        if (panels[k]) panels[k]!.hidden = k !== target;
      });
    });
  });
}

function renderTeamFilters(): void {
  const container = document.getElementById('team-filter');
  if (!container) return;

  container.innerHTML = STAFF_GROUPS.map(
    (g) => `
      <button
        type="button"
        class="segment-tab"
        role="tab"
        aria-selected="${activeStaffGroup === g.id}"
        data-staff-group="${g.id}"
      >
        ${g.label}
      </button>
    `,
  ).join('');

  container.querySelectorAll<HTMLButtonElement>('[data-staff-group]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeStaffGroup = btn.dataset.staffGroup as 'alle' | StaffRoleGroup;
      renderTeamFilters();
      renderTeamGrid();
    });
  });
}

function renderTeamGrid(): void {
  const gridEl = document.getElementById('team-grid');
  if (!gridEl) return;

  const members =
    activeStaffGroup === 'alle'
      ? STAFF_MEMBERS
      : STAFF_MEMBERS.filter((m) => m.group === activeStaffGroup);

  gridEl.innerHTML = members
    .map(
      (m) => `
        <article class="staff-card">
          <div class="staff-portrait">
            ${
              m.photoPrimary
                ? `
                  <img src="${m.photoPrimary}" alt="${m.name}, ${m.role} hos Solrød Tandklinik" loading="lazy" />
                  ${
                    m.photoHover
                      ? `<img src="${m.photoHover}" alt="" class="staff-img-hover" loading="lazy" aria-hidden="true" />`
                      : ''
                  }
                `
                : `
                  <div class="staff-placeholder">
                    <span class="staff-initials" aria-hidden="true">${m.initials}</span>
                    <span class="staff-pending">Portræt på vej</span>
                  </div>
                `
            }
          </div>
          <div class="staff-info">
            <h2 class="staff-name">${m.name}</h2>
            <p class="staff-role">${m.role}</p>
          </div>
        </article>
      `,
    )
    .join('');
}

function initTimelineAndReviews(): void {
  const listEl = document.getElementById('timeline-list');
  if (listEl) {
    listEl.innerHTML = TIMELINE.map(
      (entry) => `
        <li class="timeline-entry">
          <span class="timeline-year">${entry.year}</span>
          <div class="timeline-content">
            <h4>${entry.title}</h4>
            <p>${entry.text}</p>
          </div>
        </li>
      `,
    ).join('');
  }

  const reviewsEl = document.getElementById('reviews-layout');
  if (reviewsEl) {
    reviewsEl.innerHTML = REVIEWS.map(
      (r, idx) => `
        <article class="review-card chamfer-panel optical-surface ${
          idx === 1 || idx === 2 ? 'is-featured' : ''
        }">
          <p class="review-quote">"${r.quote}"</p>
          <footer class="review-meta">
            <span class="review-author">${r.author}</span>
            <span>${r.source}</span>
          </footer>
        </article>
      `,
    ).join('');
  }
}

/* ==========================================================================
   VIEW 6: Contact Form
   ========================================================================== */

function initContactForm(): void {
  const form = document.getElementById('contact-form') as HTMLFormElement | null;
  const feedback = document.getElementById('contact-feedback');
  if (!form || !feedback) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
      feedback.textContent = 'Udfyld venligst dit navn, en gyldig e-mail og din besked.';
      form.reportValidity();
      return;
    }

    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    const subject = String(data.get('subject') || 'Henvendelse via soltand.dk').trim();
    const message = String(data.get('message') || '').trim();

    feedback.textContent = `Tak, ${name}. Din besked åbnes nu i dit mailprogram til ${CLINIC_INFO.email}.`;

    window.location.href = `mailto:${CLINIC_INFO.email}?subject=${encodeURIComponent(
      subject,
    )}&body=${encodeURIComponent(`Navn: ${name}\nE-mail: ${email}\n\n${message}`)}`;
  });
}

/* ==========================================================================
   Boot
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const archContainer = document.getElementById('arch-webgl');
  const archHotspots = document.getElementById('arch-hotspots');
  if (archContainer && archHotspots) {
    archController = initDentalArch3D(archContainer, archHotspots, (route, extra) => {
      navigateTo(route, extra);
    });
  }

  initImplantStudio();
  initCursorEngine();
  initDialogs();
  initOpeningHoursAndStatus();

  renderTreatmentFilters();
  renderTreatmentList();
  renderTreatmentLens();

  initPrices();
  initClinicTabs();
  renderTeamFilters();
  renderTeamGrid();
  initTimelineAndReviews();
  initContactForm();

  initRouter();
});
