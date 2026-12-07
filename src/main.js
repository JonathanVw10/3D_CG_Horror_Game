// USER
import {
  createScene,
  createCamera,
  createRenderer,
  setupWindowResize,
} from './core/renderer.js';
import { buildDemoScene } from './world/demoScene.js';
//ai Modify - Sambungkan kontrol jalan FPP, crowbar tangan, loader item, dan barikade tembok berpapan ke main loop
import {
  setupFppMouseLook,
  setupFppMovement,
  attachCrowbarToCamera,
} from './player/fppCamera.js';
import { loadGameItems } from './world/items.js';
import { loadBarricade } from './world/barricade.js';
import { ITEM_CONFIGS } from './config.js';

// AIFIX - Kenapa error dan layar menjadi hitam agak nge glitch, di console ada
//         kesalahan pada WebGPU
async function startApp() {
  const scene = createScene();
  const camera = createCamera();
  //ai Modify - Masukkan kamera ke scene supaya model crowbar di tangan FPP ikut ter-render
  scene.add(camera);
  const renderer = createRenderer();

  //ai Modify - Simpan status kepemilikan crowbar, item, dan barikade papan
  let barricadeSystem = null;
  let itemSystem = null;
  let heldCrowbar = null;
  let hasCrowbar = false;

  buildDemoScene(scene);
  setupFppMouseLook(camera, renderer.domElement);
  //ai Modify - Aktifkan gerak jalan pemain sambil cek collider tembok dan papan barikade
  const updateMovement = setupFppMovement(camera, () =>
    barricadeSystem ? barricadeSystem.getColliders() : []
  );
  setupWindowResize(camera, renderer);

  await renderer.init();

  //ai Modify - Hubungkan elemen HUD inventori dan siapkan penghitung kunci serta baterai
  const crosshairEl = document.getElementById('crosshair');
  const promptEl = document.getElementById('interact-prompt');
  const hudCrowbarEl = document.getElementById('hud-crowbar');
  const hudPlankEl = document.getElementById('hud-plank');
  const hudKeysEl = document.getElementById('hud-keys');
  const hudBatteryEl = document.getElementById('hud-battery');
  const hudLoadingEl = document.getElementById('hud-loading');

  const totals = {
    key: ITEM_CONFIGS.filter((item) => item.type === 'key').length,
    battery: ITEM_CONFIGS.filter((item) => item.type === 'battery').length,
  };

  const inventory = {
    keys: [],
    batteries: 0,
  };

  let currentItemTarget = null;
  let currentNailTarget = null;

  //ai Modify - Perbarui tulisan status crowbar, sisa paku di papan, kunci, dan baterai di HUD
  function updateHud() {
    hudCrowbarEl.textContent = hasCrowbar
      ? 'Crowbar: Terpasang (siap cabut paku)'
      : 'Crowbar: Belum diambil';
    hudCrowbarEl.style.color = hasCrowbar ? '#4ade80' : '#fca5a5';

    if (barricadeSystem) {
      const remaining = barricadeSystem.getRemainingNails();
      if (barricadeSystem.isOpen()) {
        hudPlankEl.textContent = 'Pintu Papan: Terbuka!';
        hudPlankEl.style.color = '#4ade80';
      } else {
        hudPlankEl.textContent = `Pintu Papan: ${remaining} / ${barricadeSystem.totalNails} paku terpasang`;
        hudPlankEl.style.color = '#fde047';
      }
    }

    const keyNames = inventory.keys.join(', ');
    hudKeysEl.textContent = keyNames
      ? `Kunci: ${inventory.keys.length} / ${totals.key} (${keyNames})`
      : `Kunci: ${inventory.keys.length} / ${totals.key}`;
    hudBatteryEl.textContent = `Baterai: ${inventory.batteries} / ${totals.battery}`;
  }

  updateHud();

  //ai Modify - Buat aksi ambil item (kunci, baterai, crowbar) dan cabut paku satu per satu pakai crowbar
  function triggerInteract() {
    if (itemSystem && currentItemTarget) {
      const picked = currentItemTarget;
      if (itemSystem.collectItem(picked)) {
        if (picked.config.type === 'crowbar') {
          hasCrowbar = true;
          heldCrowbar = attachCrowbarToCamera(camera, picked.modelGroup);
        } else if (picked.config.type === 'key') {
          inventory.keys.push(picked.config.label);
        } else if (picked.config.type === 'battery') {
          inventory.batteries += 1;
        }
        currentItemTarget = null;
        updateHud();
      }
      return;
    }

    if (barricadeSystem && currentNailTarget && hasCrowbar) {
      if (heldCrowbar) heldCrowbar.swing();
      if (barricadeSystem.pullNail(currentNailTarget)) {
        currentNailTarget = null;
        updateHud();
      }
    }
  }

  //ai Modify - Jalankan interaksi ambil item atau cabut paku saat tekan E atau klik kiri
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyE') {
      triggerInteract();
    }
  });

  renderer.domElement.addEventListener('mousedown', (event) => {
    if (
      event.button === 0 &&
      document.pointerLockElement === renderer.domElement
    ) {
      triggerInteract();
    }
  });

  //ai Modify - Muat semua model 3D item dan barikade sekaligus sambil tampilkan progres loading di HUD
  const itemsPromise = loadGameItems(scene, (loaded, total) => {
    if (hudLoadingEl) {
      hudLoadingEl.textContent = `Memuat model 3D... (${loaded}/${total})`;
    }
  });

  const barricadePromise = loadBarricade(scene);

  Promise.all([itemsPromise, barricadePromise])
    .then(([items, barricade]) => {
      itemSystem = items;
      barricadeSystem = barricade;
      updateHud();

      if (hudLoadingEl) {
        hudLoadingEl.textContent = 'Semua model 3D siap';
        setTimeout(() => {
          hudLoadingEl.style.display = 'none';
        }, 1200);
      }
    })
    .catch((err) => {
      console.error('Gagal memuat model 3D:', err);
      if (hudLoadingEl) {
        hudLoadingEl.style.color = '#f87171';
        hudLoadingEl.textContent = 'Gagal memuat beberapa model 3D';
      }
    });

  //ai Modify - Perbarui pergerakan, animasi item, ayunan crowbar, jatuhnya papan, dan teks prompt tiap frame
  let lastTime = performance.now();

  function renderFrame(now) {
    const deltaSeconds = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    const elapsedSeconds = now / 1000;

    updateMovement(deltaSeconds);

    if (heldCrowbar) {
      heldCrowbar.update(deltaSeconds, elapsedSeconds);
    }

    if (itemSystem) {
      itemSystem.update(elapsedSeconds);
      currentItemTarget = itemSystem.findTargetItem(camera);
    }

    if (barricadeSystem) {
      barricadeSystem.update(deltaSeconds);
      currentNailTarget = currentItemTarget
        ? null
        : barricadeSystem.findTarget(camera);
      barricadeSystem.setHighlightedNail(hasCrowbar ? currentNailTarget : null);
    }

    if (currentItemTarget) {
      crosshairEl.classList.add('active');
      promptEl.textContent = `[E] Ambil ${currentItemTarget.config.label}`;
      promptEl.style.display = 'block';
    } else if (currentNailTarget && barricadeSystem) {
      const remaining = barricadeSystem.getRemainingNails();
      const nextStep = barricadeSystem.getPulledCount() + 1;
      if (hasCrowbar) {
        crosshairEl.classList.add('active');
        promptEl.textContent = `[E / Klik] Cabut Paku (${nextStep}/${barricadeSystem.totalNails})`;
      } else {
        crosshairEl.classList.remove('active');
        promptEl.textContent = `Butuh Crowbar untuk mencabut paku (${remaining} tersisa)`;
      }
      promptEl.style.display = 'block';
    } else {
      crosshairEl.classList.remove('active');
      promptEl.style.display = 'none';
    }

    renderer.render(scene, camera);
  }

  renderer.setAnimationLoop(renderFrame);
}

startApp();
