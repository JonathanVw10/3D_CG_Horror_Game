//ai Modify - Buatkan modul Main Menu, menu jeda, panel kontrol, dan panel kreator bertema horor (versi anti-slop)
import { GAME_INFO } from '../config.js';

/**
 * Mengatur tampilan Main Menu, overlay jeda, modal Kontrol & Kreator,
 * serta visibilitas HUD saat berpindah antara menu dan gameplay.
 */
export function setupMainMenu({ onStart, onResume, onRestart }) {
  const menuOverlay = document.getElementById('main-menu');
  const menuTitle1 = document.getElementById('menu-title-1');
  const menuTitle2 = document.getElementById('menu-title-2');
  const menuTagline = document.getElementById('menu-tagline');
  const menuStatusEl = document.getElementById('menu-status');
  const menuStatusTextEl = document.getElementById('menu-status-text');
  const menuFooterCreators = document.getElementById('menu-footer-creators');

  const btnStart = document.getElementById('btn-start');
  const btnStartLabel = document.getElementById('btn-start-label');
  const btnRestart = document.getElementById('btn-restart');
  const btnControls = document.getElementById('btn-controls');
  const btnCreators = document.getElementById('btn-creators');
  const btnOpenMenu = document.getElementById('btn-open-menu');

  const modalBackdrop = document.getElementById('menu-modal-backdrop');
  const modalControls = document.getElementById('modal-controls');
  const modalCreators = document.getElementById('modal-creators');
  const creatorsList = document.getElementById('creators-list');
  const creatorsProjectLabel = document.getElementById('creators-project-label');
  const modalCloseButtons = Array.from(document.querySelectorAll('.modal-close-btn'));

  const crosshairEl = document.getElementById('crosshair');
  const promptEl = document.getElementById('interact-prompt');
  const hudEl = document.getElementById('hud');
  const hotbarEl = document.getElementById('hotbar');
  const flashBarContainerEl = document.getElementById('flash-bar-container');

  // Isi teks dinamis dari GAME_INFO (src/config.js)
  if (menuTitle1) menuTitle1.textContent = GAME_INFO.titleLine1;
  if (menuTitle2) menuTitle2.textContent = GAME_INFO.titleLine2;
  if (menuTagline) menuTagline.textContent = GAME_INFO.tagline;
  if (creatorsProjectLabel) creatorsProjectLabel.textContent = GAME_INFO.projectLabel;

  if (menuFooterCreators) {
    menuFooterCreators.textContent = GAME_INFO.creators
      .map((creator) => creator.name)
      .join(', ');
  }

  // Daftar kreator rata dan bersih (tanpa nested box atau kode fiktif)
  if (creatorsList) {
    creatorsList.innerHTML = '';
    for (const creator of GAME_INFO.creators) {
      const row = document.createElement('li');
      row.className = 'creator-row';

      const initial = document.createElement('span');
      initial.className = 'creator-initial';
      initial.setAttribute('aria-hidden', 'true');
      initial.textContent = creator.initial;

      const name = document.createElement('span');
      name.className = 'creator-name';
      name.textContent = creator.name;

      row.appendChild(initial);
      row.appendChild(name);
      creatorsList.appendChild(row);
    }
  }

  let isPlaying = false;
  let hasStarted = false;
  let hudFadeTimer = null;
  let hudHideTimer = null;
  let activeModal = null;
  let lastTriggerEl = null;

  function setGameplayUiVisible(visible) {
    if (crosshairEl) crosshairEl.style.display = visible ? 'block' : 'none';
    if (hotbarEl) hotbarEl.style.display = visible ? 'flex' : 'none';
    if (btnOpenMenu) btnOpenMenu.style.display = visible ? 'inline-flex' : 'none';
    if (!visible) {
      if (promptEl) promptEl.style.display = 'none';
      if (flashBarContainerEl) flashBarContainerEl.style.display = 'none';
      if (hudEl) {
        hudEl.style.display = 'none';
        hudEl.style.opacity = '0';
      }
    }
  }

  function startHudAutoHide() {
    if (!hudEl) return;
    if (hudFadeTimer) clearTimeout(hudFadeTimer);
    if (hudHideTimer) clearTimeout(hudHideTimer);

    hudEl.style.display = 'block';
    hudEl.style.opacity = '1';

    hudFadeTimer = setTimeout(() => {
      hudEl.style.opacity = '0';
      hudHideTimer = setTimeout(() => {
        hudEl.style.display = 'none';
      }, 600);
    }, 7000);
  }

  function openModal(modalType, triggerEl) {
    activeModal = modalType;
    lastTriggerEl = triggerEl || document.activeElement;
    if (!modalBackdrop) return;
    modalBackdrop.classList.add('open');
    if (modalControls) modalControls.classList.toggle('open', modalType === 'controls');
    if (modalCreators) modalCreators.classList.toggle('open', modalType === 'creators');

    const activeDialog = modalType === 'controls' ? modalControls : modalCreators;
    const closeBtn = activeDialog ? activeDialog.querySelector('.modal-close-btn') : null;
    if (closeBtn) closeBtn.focus();
  }

  function closeModal() {
    if (!activeModal) return;
    activeModal = null;
    if (modalBackdrop) modalBackdrop.classList.remove('open');
    if (modalControls) modalControls.classList.remove('open');
    if (modalCreators) modalCreators.classList.remove('open');
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
    lastTriggerEl = null;
  }

  function enterGameplay() {
    const firstStart = !hasStarted;
    hasStarted = true;
    isPlaying = true;
    closeModal();

    if (menuOverlay) {
      menuOverlay.classList.add('hidden');
      menuOverlay.setAttribute('aria-hidden', 'true');
    }
    setGameplayUiVisible(true);

    if (firstStart) {
      startHudAutoHide();
      if (onStart) onStart();
    } else if (onResume) {
      onResume();
    }
  }

  function openMenu() {
    isPlaying = false;
    closeModal();

    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }

    if (btnStartLabel) {
      btnStartLabel.textContent = hasStarted ? 'LANJUTKAN' : 'MULAI BERMAIN';
    } else if (btnStart) {
      btnStart.textContent = hasStarted ? 'LANJUTKAN' : 'MULAI BERMAIN';
    }
    if (btnRestart) {
      btnRestart.style.display = hasStarted ? 'inline-flex' : 'none';
    }
    if (menuOverlay) {
      menuOverlay.classList.remove('hidden');
      menuOverlay.setAttribute('aria-hidden', 'false');
    }
    setGameplayUiVisible(false);
    if (btnStart) btnStart.focus();
  }

  if (btnStart) btnStart.addEventListener('click', enterGameplay);
  if (btnRestart) {
    btnRestart.addEventListener('click', () => {
      if (onRestart) {
        onRestart();
      } else {
        window.location.reload();
      }
    });
  }
  if (btnControls) btnControls.addEventListener('click', () => openModal('controls', btnControls));
  if (btnCreators) btnCreators.addEventListener('click', () => openModal('creators', btnCreators));
  if (btnOpenMenu) btnOpenMenu.addEventListener('click', openMenu);

  for (const closeBtn of modalCloseButtons) {
    closeBtn.addEventListener('click', closeModal);
  }

  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (event) => {
      if (event.target === modalBackdrop) closeModal();
    });
  }

  // Tombol ESC / M untuk membuka atau menutup menu / modal
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') {
      if (activeModal) {
        closeModal();
      } else if (isPlaying) {
        openMenu();
      } else if (hasStarted) {
        enterGameplay();
      }
    } else if (event.code === 'KeyM' && !activeModal) {
      if (isPlaying) {
        openMenu();
      } else if (hasStarted) {
        enterGameplay();
      }
    }
  });

  // Awalnya sembunyikan UI gameplay sampai tombol MULAI BERMAIN ditekan
  setGameplayUiVisible(false);

  return {
    isPlaying() {
      return isPlaying;
    },
    hasStarted() {
      return hasStarted;
    },
    setLoadingStatus(message, state = 'loading') {
      if (menuStatusTextEl) menuStatusTextEl.textContent = message;
      if (menuStatusEl) {
        menuStatusEl.classList.remove('loading', 'ready', 'error');
        menuStatusEl.classList.add(state);
        menuStatusEl.style.display = state === 'ready' ? 'none' : 'block';
      }
    },
    openMenu,
    enterGameplay,
  };
}
