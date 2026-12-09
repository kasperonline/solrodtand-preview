/**
 * Native <dialog> Top-Layer Controller
 * Implements Modern Web Guidance patterns:
 * - Native showModal() with top-layer rendering & built-in focus return
 * - Exit animation fallback when `overlay` or discrete `display` transition is unsupported
 * - Progressive light-dismiss fallback when `closedby="any"` is unsupported (Safari)
 * - Clean returnValue reset on close
 */

let supportsDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

export async function closeDialogGracefully(dialog: HTMLDialogElement): Promise<void> {
  if (!dialog.open) return;

  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 400)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }

  dialog.close();
}

export function openDialogById(id: string): void {
  const dialog = document.getElementById(id);
  if (dialog instanceof HTMLDialogElement && !dialog.open) {
    dialog.removeAttribute('data-closing');
    dialog.showModal();
  }
}

export function initDialogs(): void {
  const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog.modal-dialog');

  // Light-dismiss fallback when closedby is unsupported
  const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;
  const isOutside = (e: PointerEvent, dialog: HTMLDialogElement): boolean => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  dialogs.forEach((dialog) => {
    // Animate Esc / cancel requests gracefully when exit fallback is needed
    dialog.addEventListener('cancel', (event) => {
      if (!supportsTopLayerExit()) {
        event.preventDefault();
        void closeDialogGracefully(dialog);
      }
    });

    // Always clear stale returnValue on close
    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
      if (dialog.id === 'mobile-nav-dialog') {
        document.getElementById('menu-toggle')?.setAttribute('aria-expanded', 'false');
      }
    });

    if (!supportsClosedBy && dialog.getAttribute('closedby') === 'any') {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e, dialog)) {
          void closeDialogGracefully(dialog);
        }
      });
    }
  });

  // Delegated open / close / switch triggers
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const openBtn = target.closest<HTMLElement>('[data-open-dialog]');
    if (openBtn) {
      const id = openBtn.dataset.openDialog;
      if (id) openDialogById(id);
      return;
    }

    const closeBtn = target.closest<HTMLElement>('[data-close-dialog]');
    if (closeBtn) {
      const dlg = closeBtn.closest<HTMLDialogElement>('dialog');
      if (dlg) void closeDialogGracefully(dlg);
      return;
    }

    const switchBtn = target.closest<HTMLElement>('[data-switch-dialog]');
    if (switchBtn) {
      const nextId = switchBtn.dataset.switchDialog;
      const currentDlg = switchBtn.closest<HTMLDialogElement>('dialog');
      if (currentDlg) {
        void closeDialogGracefully(currentDlg).then(() => {
          if (nextId) openDialogById(nextId);
        });
      }
    }
  });

  // Mobile menu button
  const menuToggle = document.getElementById('menu-toggle');
  const mobileDialog = document.getElementById('mobile-nav-dialog');
  if (menuToggle && mobileDialog instanceof HTMLDialogElement) {
    menuToggle.addEventListener('click', () => {
      menuToggle.setAttribute('aria-expanded', 'true');
      openDialogById('mobile-nav-dialog');
    });

    mobileDialog.querySelectorAll<HTMLAnchorElement>('[data-mobile-link]').forEach((link) => {
      link.addEventListener('click', () => {
        void closeDialogGracefully(mobileDialog);
      });
    });
  }
}
