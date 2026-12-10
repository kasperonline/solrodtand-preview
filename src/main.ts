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
import { initOpticalCanvas } from './modules/opticalCanvas';
import { initCursorEngine } from './modules/cursorEngine';
import { initHeroTuner } from './modules/heroTuner';
import { closeDialogGracefully, initDialogs, openDialogById } from './modules/dialogs';

/* ==========================================================================
   State (persisted across subpages via sessionStorage for estimate items)
   ========================================================================== */

const ESTIMATE_STORAGE_KEY = 'soltand_estimate_ids';

function loadSavedEstimate(): Set<string> {
  try {
    const raw = sessionStorage.getItem(ESTIMATE_STORAGE_KEY);
    if (!raw) return new Set<string>();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set<string>(parsed) : new Set<string>();
  } catch {
    return new Set<string>();
  }
}

function saveEstimate(ids: Set<string>): void {
  try {
    sessionStorage.setItem(ESTIMATE_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage restriction
  }
}

let activeTreatmentCategory: 'alle' | TreatmentCategory = 'alle';
let activeTreatmentId: string = TREATMENTS[0].id;

let activePriceCategory: 'alle' | PriceCategory = 'alle';
let priceSearchQuery = '';
const selectedEstimateIds = loadSavedEstimate();

let activeStaffGroup: 'alle' | StaffRoleGroup = 'alle';

/* ==========================================================================
   Formatters
   ========================================================================== */

function formatDKK(amount: number): string {
  return (
    amount.toLocaleString('da-DK', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + ' kr.'
  );
}

/* ==========================================================================
   Live Clinic & Phone Status (Europe/Copenhagen)
   ========================================================================== */

function getCopenhagenNow(): { dayIndex: number; minutes: number } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Copenhagen',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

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

function formatHourShort([hour, minute]: [number, number]): string {
  return minute === 0 ? String(hour) : `${hour}:${String(minute).padStart(2, '0')}`;
}

function getShortPhoneStatusLabel(
  dayIndex: number,
  minutes: number,
  today: (typeof OPENING_HOURS)[number] | undefined,
  isPhoneOpen: boolean,
): string {
  if (isPhoneOpen && today) {
    return `Åben frem til kl. ${formatHourShort(today.phoneClose)}`;
  }
  if (today && minutes < today.phoneOpen[0] * 60 + today.phoneOpen[1]) {
    return `Åbner i dag kl. ${formatHourShort(today.phoneOpen)}`;
  }
  const tomorrowIdx = (dayIndex + 1) % 7;
  const tomorrow = OPENING_HOURS.find((h) => h.dayIndex === tomorrowIdx);
  if (tomorrow) {
    return `Åbner i morgen kl. ${formatHourShort(tomorrow.phoneOpen)}`;
  }
  return `Åbner mandag kl. ${formatHourShort(OPENING_HOURS[0].phoneOpen)}`;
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

  const shortPhoneLabel = getShortPhoneStatusLabel(dayIndex, minutes, today, isPhoneOpen);

  const headerDot = document.getElementById('header-status-dot');
  if (headerDot) {
    headerDot.classList.toggle('is-open', isPhoneOpen);
    headerDot.title = isPhoneOpen
      ? `Telefonen er åben (${shortPhoneLabel.toLowerCase()})`
      : `Telefonen er lukket (${shortPhoneLabel.toLowerCase()})`;
  }

  const headerPhoneStatus = document.getElementById('header-phone-status');
  if (headerPhoneStatus) {
    headerPhoneStatus.textContent = shortPhoneLabel;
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
   Treatments Workbench (behandlinger.html)
   ========================================================================== */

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

  const items = getFilteredTreatments();
  listEl.innerHTML = items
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

  lensEl.innerHTML = `
    <div class="lens-scanline" aria-hidden="true"></div>
    <h2 class="lens-title">${t.title}</h2>
    <p class="lens-description">${t.description}</p>
    ${t.highlightNote ? `<p class="lens-note">${t.highlightNote}</p>` : ''}
    ${
      t.priceHint
        ? `
      <div class="lens-meta">
        <span class="text-muted">Vejledende pris</span>
        <span class="lens-price-value tabular-nums">${t.priceHint}</span>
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
        hasPriceItem
          ? `<button type="button" class="inline-button" id="lens-add-estimate" data-price-id="${t.priceItemId}">
               ${inEstimate ? 'Valgt i prisoverslag (se priser)' : 'Læg i prisoverslag'}
             </button>`
          : `<a href="./kontakt.html" class="inline-link">Stil os et spørgsmål</a>`
      }
    </div>
  `;

  const addBtn = document.getElementById('lens-add-estimate');
  if (addBtn && t.priceItemId) {
    addBtn.addEventListener('click', () => {
      if (selectedEstimateIds.has(t.priceItemId!)) {
        window.location.href = './priser.html';
      } else {
        toggleEstimateItem(t.priceItemId!);
        renderTreatmentLens();
      }
    });
  }
}

/* ==========================================================================
   Prices & Interactive Estimate Builder (priser.html)
   ========================================================================== */

function toggleEstimateItem(id: string): void {
  if (selectedEstimateIds.has(id)) {
    selectedEstimateIds.delete(id);
  } else {
    selectedEstimateIds.add(id);
  }
  saveEstimate(selectedEstimateIds);
  updateEstimateUI();
  renderPriceRows();
}

function updateEstimateUI(): void {
  const countEl = document.getElementById('estimate-count');
  const triggerEl = document.getElementById('estimate-trigger');
  const count = selectedEstimateIds.size;

  if (countEl) countEl.textContent = String(count);
  if (triggerEl) triggerEl.classList.toggle('has-items', count > 0);

  const itemsWrap = document.getElementById('estimate-items');
  const totalEl = document.getElementById('estimate-total');
  if (!itemsWrap || !totalEl) return;

  const selected = PRICE_LIST.filter((p) => selectedEstimateIds.has(p.id));
  const total = selected.reduce((sum, p) => sum + p.price, 0);

  if (selected.length === 0) {
    itemsWrap.innerHTML = `<p class="text-muted">Du har endnu ikke valgt ydelser. Klik på + ud for en eller flere ydelser i prislisten for at beregne et vejledende overslag.</p>`;
  } else {
    itemsWrap.innerHTML = `
      <ul class="estimate-list">
        ${selected
          .map(
            (item) => `
            <li class="estimate-list-item">
              <span>${item.name}</span>
              <span>
                <strong class="tabular-nums">${item.prefix} ${item.priceDisplay}</strong>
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
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      priceSearchQuery = searchInput.value;
      renderPriceRows();
    });
  }

  document.getElementById('clear-estimate-btn')?.addEventListener('click', () => {
    selectedEstimateIds.clear();
    saveEstimate(selectedEstimateIds);
    updateEstimateUI();
    renderPriceRows();
    renderTreatmentLens();
  });
}

/* ==========================================================================
   Timeline (index.html — Om os)
   ========================================================================== */

function initTimeline(): void {
  const listEl = document.getElementById('timeline-list');
  if (listEl) {
    listEl.innerHTML = TIMELINE.map(
      (entry) => `
        <li class="timeline-entry reveal-item">
          <span class="timeline-year">${entry.year}</span>
          <div class="timeline-content">
            <h4>${entry.title}</h4>
            <p>${entry.text}</p>
          </div>
        </li>
      `,
    ).join('');
  }

  const track = document.getElementById('timeline-track');
  const fill = document.getElementById('timeline-rail-fill');
  if (!track || !fill) return;

  const updateRail = () => {
    const rect = track.getBoundingClientRect();
    const vh = window.innerHeight;
    const progress = Math.min(1, Math.max(0.08, (vh * 0.72 - rect.top) / Math.max(rect.height, 1)));
    fill.style.setProperty('--timeline-progress', progress.toFixed(3));
  };

  window.addEventListener('scroll', updateRail, { passive: true });
  updateRail();
}

/* ==========================================================================
   Team Gallery (personale.html)
   ========================================================================== */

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

/* ==========================================================================
   Google Reviews (index.html — Oplevelser fra patienter)
   ========================================================================== */

function initReviews(): void {
  const layout = document.getElementById('reviews-layout');
  if (!layout) return;

  const curated = [
    REVIEWS.find((r) => r.id === 'bianca')!,
    REVIEWS.find((r) => r.id === 'karina')!,
    REVIEWS.find((r) => r.id === 'anja')!,
    REVIEWS.find((r) => r.id === 'per')!,
    REVIEWS.find((r) => r.id === 'peter')!,
    REVIEWS.find((r) => r.id === 'lars')!,
    REVIEWS.find((r) => r.id === 'alek')!,
  ];

  layout.innerHTML = curated
    .map(
      (r, idx) => `
        <article class="review-card optical-surface ${idx === 0 || idx === 3 ? 'is-featured' : ''}">
          <p class="review-quote">"${r.quote}"</p>
          <footer class="review-meta">
            <span class="review-author">${r.author}</span>
            <span>${r.source}</span>
          </footer>
        </article>
      `,
    )
    .join('');
}

/* ==========================================================================
   Scroll Effects & Multi-Page Active Nav State
   ========================================================================== */

function initScrollBehaviors(): void {
  const header = document.getElementById('site-header');
  const headerCloud = header?.querySelector<HTMLElement>('.header-inner');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSubpage = document.querySelector('.subpage-main') !== null;

  // Inject symmetrical dual-half SVG scroll progress border on the floating cloud header:
  // starts at mid-left, glides along BOTH top and bottom edges simultaneously, meets at mid-right
  let progressTop: SVGPathElement | null = null;
  let progressBottom: SVGPathElement | null = null;
  if (headerCloud) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'header-cloud-border');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');

    const defs = document.createElementNS(ns, 'defs');
    const grad = document.createElementNS(ns, 'linearGradient');
    grad.setAttribute('id', 'header-cloud-grad');
    grad.setAttribute('x1', '0%');
    grad.setAttribute('y1', '0%');
    grad.setAttribute('x2', '100%');
    grad.setAttribute('y2', '0%');

    const stops: [string, string, string][] = [
      ['0%', '#38bdf8', '0.72'],
      ['50%', '#0284c7', '0.78'],
      ['100%', '#38bdf8', '0.76'],
    ];
    for (const [offset, color, opacity] of stops) {
      const stop = document.createElementNS(ns, 'stop');
      stop.setAttribute('offset', offset);
      stop.setAttribute('stop-color', color);
      stop.setAttribute('stop-opacity', opacity);
      grad.appendChild(stop);
    }
    defs.appendChild(grad);
    svg.appendChild(defs);

    const makeHalf = (): SVGPathElement => {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('class', 'header-cloud-progress');
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', 'url(#header-cloud-grad)');
      path.setAttribute('stroke-width', '1.5');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('pathLength', '100');
      path.setAttribute('stroke-dasharray', '100');
      path.setAttribute('stroke-dashoffset', '100');
      return path;
    };

    progressTop = makeHalf();
    progressBottom = makeHalf();
    svg.appendChild(progressTop);
    svg.appendChild(progressBottom);
    headerCloud.appendChild(svg);

    const syncRingGeometry = () => {
      const w = headerCloud.offsetWidth;
      const h = headerCloud.offsetHeight;
      if (w < 10 || h < 10) return;

      const inset = 0.75;
      const r = Math.max(1, h / 2 - inset);
      const yMid = h / 2;
      const xLeftArcEnd = inset + r;
      const xRightArcStart = Math.max(xLeftArcEnd, w - inset - r);
      const xRight = w - inset;
      const yTop = inset;
      const yBot = h - inset;

      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

      const dTop = `M ${inset} ${yMid} A ${r} ${r} 0 0 1 ${xLeftArcEnd} ${yTop} L ${xRightArcStart} ${yTop} A ${r} ${r} 0 0 1 ${xRight} ${yMid}`;
      const dBot = `M ${inset} ${yMid} A ${r} ${r} 0 0 0 ${xLeftArcEnd} ${yBot} L ${xRightArcStart} ${yBot} A ${r} ${r} 0 0 0 ${xRight} ${yMid}`;

      progressTop!.setAttribute('d', dTop);
      progressBottom!.setAttribute('d', dBot);
    };

    syncRingGeometry();
    if ('ResizeObserver' in window) {
      new ResizeObserver(syncRingGeometry).observe(headerCloud);
    }
    window.addEventListener('resize', syncRingGeometry, { passive: true });
  }

  const onScroll = () => {
    const y = window.scrollY;
    header?.classList.toggle('is-scrolled', isSubpage || y > 24);

    if (progressTop && progressBottom) {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.max(0, Math.min(1, y / maxScroll));
      const dashOffset = (100 - pct * 100).toFixed(2);
      const op = pct > 0.004 ? '1' : '0';
      progressTop.setAttribute('stroke-dashoffset', dashOffset);
      progressBottom.setAttribute('stroke-dashoffset', dashOffset);
      progressTop.style.opacity = op;
      progressBottom.style.opacity = op;
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  // Highlight current page link in top navigation
  const path = window.location.pathname.toLowerCase();
  const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.site-nav .nav-link'));

  if (isSubpage) {
    navLinks.forEach((a) => {
      const href = (a.getAttribute('href') || '').replace(/^\.\//, '').split('#')[0];
      if (href && path.endsWith(href)) {
        a.classList.add('is-active');
        a.setAttribute('aria-current', 'page');
      }
    });
  }

  // Progressive fallback for scroll-driven reveal items
  const supportsViewTimeline = CSS.supports(
    '(animation-timeline: view()) and (animation-range: entry)',
  );
  if (!supportsViewTimeline && !reducedMotion) {
    const revealEls = document.querySelectorAll<HTMLElement>('.reveal-item');
    revealEls.forEach((el) => el.classList.add('reveal-fallback'));

    const revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12 },
    );
    revealEls.forEach((el) => revealObserver.observe(el));
  }
}

/* ==========================================================================
   Contact Forms (both dialog & inline page form on kontakt.html)
   ========================================================================== */

function initContactForms(): void {
  document.querySelectorAll<HTMLFormElement>('.js-contact-form').forEach((form) => {
    const feedback = form.querySelector<HTMLElement>('.form-feedback');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        if (feedback) {
          feedback.textContent = 'Udfyld venligst navn, gyldig e-mail og din besked.';
        }
        form.reportValidity();
        return;
      }

      const data = new FormData(form);
      const name = String(data.get('name') || '').trim();
      const email = String(data.get('email') || '').trim();
      const subject = String(data.get('subject') || 'Henvendelse via soltand.dk').trim();
      const message = String(data.get('message') || '').trim();

      if (feedback) {
        feedback.textContent = `Tak, ${name}. Din besked er klargjort til ${CLINIC_INFO.email}. Vi svarer som regel allerede samme dag.`;
      }

      window.location.href = `mailto:${CLINIC_INFO.email}?subject=${encodeURIComponent(
        subject,
      )}&body=${encodeURIComponent(`Navn: ${name}\nE-mail: ${email}\n\n${message}`)}`;

      setTimeout(() => {
        form.reset();
        const dlg = form.closest<HTMLDialogElement>('dialog');
        if (dlg) void closeDialogGracefully(dlg);
        if (feedback) feedback.textContent = '';
      }, 1800);
    });
  });

  (window as unknown as Record<string, unknown>).__openDialog = openDialogById;
}

/* ==========================================================================
   Boot
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const opticalCanvas = document.getElementById('optical-canvas') as HTMLCanvasElement | null;
  if (opticalCanvas) {
    initOpticalCanvas(opticalCanvas);
  }

  const heroVideo = document.getElementById('hero-clinic-video') as HTMLVideoElement | null;
  if (heroVideo) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const desktopMedia = window.matchMedia('(min-width: 681px)');
    let videoLoaded = false;
    let isHeroVisible = true;

    const syncHeroVideo = () => {
      if (!desktopMedia.matches || reducedMotion) {
        heroVideo.pause();
        return;
      }
      if (!videoLoaded) {
        const source = heroVideo.querySelector<HTMLSourceElement>('source[data-src]');
        if (source?.dataset.src) {
          source.src = source.dataset.src;
          heroVideo.load();
          videoLoaded = true;
        }
      }
      if (isHeroVisible) {
        void heroVideo.play().catch(() => {});
      } else {
        heroVideo.pause();
      }
    };

    if ('IntersectionObserver' in window) {
      const videoObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          isHeroVisible = entry.isIntersecting;
          syncHeroVideo();
        },
        { threshold: 0.05 },
      );
      videoObserver.observe(heroVideo);
    }

    desktopMedia.addEventListener('change', syncHeroVideo);
    syncHeroVideo();
  }

  initHeroTuner();

  initCursorEngine();
  initDialogs();
  initOpeningHoursAndStatus();
  window.setInterval(initOpeningHoursAndStatus, 60_000);

  renderTreatmentFilters();
  renderTreatmentList();
  renderTreatmentLens();

  initPrices();
  initTimeline();

  renderTeamFilters();
  renderTeamGrid();

  initReviews();
  initScrollBehaviors();
  initContactForms();
});
