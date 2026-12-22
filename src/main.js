// USER
import {
  createScene,
  createCamera,
  createRenderer,
  setupWindowResize,
} from './core/renderer.js';
import { buildDemoScene } from './world/demoScene.js';
// AI MOD - Sambungkan kontrol jalan FPP, crowbar tangan, loader item, dan barikade tembok berpapan ke main loop
import {
  setupFppMouseLook,
  setupFppMovement,
  attachCrowbarToCamera,
  setupFlashlight,
} from './player/fppCamera.js';
import { loadGameItems } from './world/items.js';
import { loadBarricade } from './world/barricade.js';
// AI GEN - Buatkan pintu yang seram tapi resolusi dan qualitynya tidak terlalu tinggi
// AI MOD - Import modul pintu kayu horor coklat dan temboknya
import { loadHorrorDoor } from './world/door.js';
// AIGEN - Import modul hantu/monster untuk memuat identitas dan data runtime monster ke scene
import { loadMonsters } from './world/monsters.js';
// AI GEN - Import pembangun level labirin enclosed dari level_kit.glb
import { buildRandomizedLevel } from './world/levelBuilder.js';
//ai Modify - Import modul Main Menu bertema horor dan modal Kreator/Kontrol
import { setupMainMenu } from './ui/mainMenu.js';
import { CAMERA_CONFIG, ITEM_CONFIGS } from './config.js';

// AI FIX - Kenapa error dan layar menjadi hitam agak nge glitch, di console ada kesalahan pada WebGPU
async function startApp() {
  const scene = createScene();
  const camera = createCamera();
  // AI MOD - Masukkan kamera ke scene supaya model crowbar di tangan FPP ikut ter-render
  scene.add(camera);
  const renderer = createRenderer();

  // AI MOD - Simpan status kepemilikan crowbar, item, level acak, barikade papan, dan pintu horor
  let levelSystem = null;
  let barricadeSystem = null;
  let doorSystem = null;
  let itemSystem = null;
  // AIGEN - Simpan sistem data dan entitas hantu/monster
  let monsterSystem = null;
  let heldCrowbar = null;
  let hasCrowbar = false;

  // AI MOD - Baca seed acak dari URL (?seed=...) atau buat seed acak baru untuk generator labirin
  const urlParams = new URLSearchParams(window.location.search);
  const rawSeed = urlParams.get('seed');
  const levelSeed =
    rawSeed !== null && rawSeed !== ''
      ? Number(rawSeed)
      : Math.floor(Math.random() * 1e9);

  //ai Modify - Inisialisasi Main Menu & sambungkan status bermain ke kontrol kamera dan HUD
  let mouseLook = null;
  const menu = setupMainMenu({
    onStart() {
      camera.position.set(0, CAMERA_CONFIG.eyeHeight, 0);
      if (mouseLook) mouseLook.resetLook();
      updateHud();
      try {
        const lockPromise = renderer.domElement.requestPointerLock();
        if (lockPromise && typeof lockPromise.catch === 'function') {
          lockPromise.catch(() => {});
        }
      } catch (_) {
        // Abaikan jika pointer lock tidak didukung oleh container
      }
    },
    onResume() {
      updateHud();
    },
  });

  buildDemoScene(scene);
  mouseLook = setupFppMouseLook(camera, renderer.domElement, () => menu.isPlaying());
  // AI MOD - Aktifkan gerak jalan pemain sambil cek collider spasial O(1) tembok labirin, papan barikade, dan pintu horor tanpa alokasi array tiap frame
  const updateMovement = setupFppMovement(
    camera,
    (x, z, radius) => {
      if (levelSystem && levelSystem.collidesAt(x, z, radius)) {
        return true;
      }
      if (barricadeSystem && z > -6.5 && z < -3.5 && x > -2.5 && x < 2.5) {
        const bCols = barricadeSystem.getColliders();
        for (let i = 0; i < bCols.length; i += 1) {
          const box = bCols[i];
          if (
            x + radius > box.minX &&
            x - radius < box.maxX &&
            z + radius > box.minZ &&
            z - radius < box.maxZ
          ) {
            return true;
          }
        }
      }
      if (doorSystem && x > 4.5 && z > -1 && z < 3) {
        const dCols = doorSystem.getColliders();
        for (let i = 0; i < dCols.length; i += 1) {
          const box = dCols[i];
          if (
            x + radius > box.minX &&
            x - radius < box.maxX &&
            z + radius > box.minZ &&
            z - radius < box.maxZ
          ) {
            return true;
          }
        }
      }
      return false;
    },
    () => (levelSystem ? levelSystem.getBounds() : null),
    () => menu.isPlaying()
  );
  setupWindowResize(camera, renderer);

  await renderer.init();

  // AI MOD - Hubungkan elemen HUD inventori dan siapkan penghitung kunci serta baterai
  const crosshairEl = document.getElementById('crosshair');
  const promptEl = document.getElementById('interact-prompt');
  const hudCrowbarEl = document.getElementById('hud-crowbar');
  const hudPlankEl = document.getElementById('hud-plank');
  const hudDoorEl = document.getElementById('hud-door');
  const hudKeysEl = document.getElementById('hud-keys');
  const hudBatteryEl = document.getElementById('hud-battery');
  const hudFlashEl = document.getElementById('hud-flash');
  const hudLoadingEl = document.getElementById('hud-loading');
  const flashBarContainerEl = document.getElementById('flash-bar-container');
  const flashSegments = flashBarContainerEl
    ? Array.from(flashBarContainerEl.querySelectorAll('.flash-segment'))
    : [];
  // AI GEN - Ambil elemen slot hotbar (maksimal 3 item)
  const hotbarSlots = Array.from(document.querySelectorAll('#hotbar .hotbar-slot'));

  // AI MOD - Siapkan sistem quick-flash pada kamera (aktif setelah mengambil flashlight)
  const flashlight = setupFlashlight(camera);

  const totals = {
    key: ITEM_CONFIGS.filter((item) => item.type === 'key').length,
    battery: ITEM_CONFIGS.filter((item) => item.type === 'battery').length,
  };

  const inventory = {
    keys: [],
    keyIds: new Set(),
    batteries: 0,
    // AI MOD - Simpan objek item di 3 slot hotbar (null jika kosong)
    hotbar: [null, null, null],
  };

  // AI GEN - Indeks slot hotbar yang sedang dipilih (0, 1, atau 2)
  let selectedHotbarIndex = 0;

  let currentItemTarget = null;
  let currentNailTarget = null;
  // AI MOD - Status target gembok atau pintu coklat yang sedang dibidik
  let currentDoorTarget = null;

  // AI GEN - Buat ikon SVG 2D untuk setiap item di hotbar
  function getHotbarIconSvg(itemId) {
    if (itemId === 'crowbar') {
      return '<svg class="hotbar-icon" viewBox="0 0 32 32" fill="none"><path d="M8 25L20 9C21.5 7 24.5 7.5 25.5 10" stroke="#ef4444" stroke-width="3.2" stroke-linecap="round"/><path d="M6 26L9.5 23" stroke="#cbd5e1" stroke-width="3.2" stroke-linecap="round"/></svg>';
    }
    if (itemId === 'flashlight') {
      return '<svg class="hotbar-icon" viewBox="0 0 32 32" fill="none"><rect x="7" y="13" width="12" height="6" rx="1.5" fill="#475569"/><path d="M19 11L25 9V23L19 21V11Z" fill="#94a3b8"/><rect x="24" y="10" width="2.5" height="12" rx="1" fill="#fde047"/></svg>';
    }
    const keyColor =
      itemId === 'old_gold_key'
        ? '#ffd166'
        : itemId === 'old_key'
          ? '#cbd5e1'
          : '#93c5fd';
    return `<svg class="hotbar-icon" viewBox="0 0 32 32" fill="none"><circle cx="11" cy="16" r="4.5" stroke="${keyColor}" stroke-width="2.5"/><path d="M15.5 16H26M22 16V20M25 16V19" stroke="${keyColor}" stroke-width="2.5" stroke-linecap="round"/></svg>`;
  }

  // AI MOD - Perbarui tulisan status crowbar, sisa paku di papan, kunci, dan baterai di HUD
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

    if (hudDoorEl && doorSystem) {
      const locked = doorSystem.getLockedCount();
      if (doorSystem.isOpen()) {
        hudDoorEl.textContent = 'Pintu Horor: Terbuka!';
        hudDoorEl.style.color = '#4ade80';
      } else if (locked === 0) {
        hudDoorEl.textContent = 'Pintu Horor: Siap dibuka!';
        hudDoorEl.style.color = '#fde047';
      } else {
        hudDoorEl.textContent = `Pintu Horor: Terkunci (${locked}/${doorSystem.totalPadlocks} gembok)`;
        hudDoorEl.style.color = '#fca5a5';
      }
    }

    const keyNames = inventory.keys.join(', ');
    hudKeysEl.textContent = keyNames
      ? `Kunci: ${inventory.keys.length} / ${totals.key} (${keyNames})`
      : `Kunci: ${inventory.keys.length} / ${totals.key}`;
    hudBatteryEl.textContent = `Baterai: ${inventory.batteries} / ${totals.battery}`;
    if (hudFlashEl) {
      if (flashlight.isUnlocked()) {
        hudFlashEl.textContent = `Flashlight: ${flashlight.getUses()} / ${flashlight.getMaxUses()} (Tekan F)`;
        hudFlashEl.style.color = flashlight.getUses() > 0 ? '#fde047' : '#f87171';
      } else {
        hudFlashEl.textContent = 'Flashlight: Belum diambil';
        hudFlashEl.style.color = '#fca5a5';
      }
    }
    if (flashBarContainerEl) {
      flashBarContainerEl.style.display =
        menu.isPlaying() && flashlight.isUnlocked() ? 'flex' : 'none';
      const uses = flashlight.getUses();
      for (let i = 0; i < flashSegments.length; i += 1) {
        flashSegments[i].classList.toggle('empty', i >= uses);
      }
    }
    // AI MOD - Perbarui tampilan 3 slot hotbar hanya dengan ikon 2D dan sorot slot yang dipilih
    for (let i = 0; i < hotbarSlots.length; i += 1) {
      const item = inventory.hotbar[i];
      if (item) {
        hotbarSlots[i].innerHTML = getHotbarIconSvg(item.config.id);
        hotbarSlots[i].classList.add('filled');
      } else {
        hotbarSlots[i].innerHTML = '';
        hotbarSlots[i].classList.remove('filled');
      }
      hotbarSlots[i].classList.toggle('selected', i === selectedHotbarIndex);
    }
  }

  updateHud();

  // AI MOD - Buat aksi ambil item (kunci, baterai, crowbar) dan cabut paku satu per satu pakai crowbar
  function triggerInteract() {
    if (itemSystem && currentItemTarget) {
      const picked = currentItemTarget;
      if (itemSystem.collectItem(picked)) {
        if (picked.config.type === 'crowbar') {
          hasCrowbar = true;
          // AI MOD - Tampilkan model crowbar yang sudah terpasang di kamera agar bebas stutter saat mengambil item
          if (heldCrowbar) {
            heldCrowbar.setVisible(true);
          } else {
            heldCrowbar = attachCrowbarToCamera(camera, picked.modelGroup);
          }
        } else if (picked.config.type === 'key') {
          inventory.keys.push(picked.config.label);
          inventory.keyIds.add(picked.config.id);
        } else if (picked.config.type === 'battery') {
          inventory.batteries += 1;
          // AI MOD - Isi ulang 2 usage flashlight saat mengambil baterai
          flashlight.recharge(2);
        } else if (picked.config.type === 'flashlight') {
          // AI GEN - Aktifkan fitur quick-flash saat pemain mengambil item flashlight
          flashlight.unlock();
        }
        // AI MOD - Baterai langsung dikonsumsi sehingga tidak masuk ke hotbar; item lain mengisi slot kosong pertama
        if (picked.config.type !== 'battery') {
          const emptyIndex = inventory.hotbar.indexOf(null);
          if (emptyIndex !== -1) {
            inventory.hotbar[emptyIndex] = picked;
          }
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
      return;
    }

    // AI MOD - Buka gembok satu per satu pakai kunci yang sesuai warna lalu buka/tutup pintu horor
    if (doorSystem && currentDoorTarget) {
      if (currentDoorTarget.kind === 'padlock' && currentDoorTarget.padlock) {
        const pad = currentDoorTarget.padlock;
        if (
          inventory.keyIds.has(pad.config.keyId) &&
          doorSystem.unlockPadlock(pad)
        ) {
          inventory.keyIds.delete(pad.config.keyId);
          const keyIdx = inventory.keys.indexOf(pad.config.keyLabel);
          if (keyIdx !== -1) inventory.keys.splice(keyIdx, 1);

          const hotbarIdx = inventory.hotbar.findIndex(
            (slotItem) => slotItem && slotItem.config.id === pad.config.keyId
          );
          if (hotbarIdx !== -1) inventory.hotbar[hotbarIdx] = null;

          currentDoorTarget = null;
          updateHud();
        }
        return;
      }

      if (currentDoorTarget.kind === 'door') {
        doorSystem.toggle();
        updateHud();
      }
    }
  }

  // AI GEN - Jatuhkan item dari slot hotbar yang dipilih tepat di bawah posisi pemain
  function dropSelectedItem() {
    if (!itemSystem) return;
    const item = inventory.hotbar[selectedHotbarIndex];
    if (!item) return;

    itemSystem.dropItem(item, camera.position);
    inventory.hotbar[selectedHotbarIndex] = null;

    if (item.config.type === 'crowbar') {
      hasCrowbar = false;
      // AI FIX - Sembunyikan model crowbar di tangan pemain saat dijatuhkan tanpa menghapusnya dari scene graph
      if (heldCrowbar) {
        heldCrowbar.setVisible(false);
      }
    } else if (item.config.type === 'flashlight') {
      flashlight.lock();
    } else if (item.config.type === 'key') {
      inventory.keyIds.delete(item.config.id);
      const keyIdx = inventory.keys.indexOf(item.config.label);
      if (keyIdx !== -1) inventory.keys.splice(keyIdx, 1);
    }

    updateHud();
  }

  //ai Modify - Jalankan interaksi ambil item (E), quick-flash (F), pilih slot hotbar (1-3), dan jatuhkan item (R) hanya saat bermain
  window.addEventListener('keydown', (event) => {
    if (!menu.isPlaying()) return;
    if (event.code === 'KeyE') {
      triggerInteract();
    } else if (event.code === 'KeyF') {
      if (flashlight.triggerFlash()) {
        updateHud();
      }
    } else if (event.code === 'Digit1') {
      selectedHotbarIndex = 0;
      updateHud();
    } else if (event.code === 'Digit2') {
      selectedHotbarIndex = 1;
      updateHud();
    } else if (event.code === 'Digit3') {
      selectedHotbarIndex = 2;
      updateHud();
    } else if (event.code === 'KeyR') {
      dropSelectedItem();
    }
  });

  renderer.domElement.addEventListener('mousedown', (event) => {
    if (
      menu.isPlaying() &&
      event.button === 0 &&
      document.pointerLockElement === renderer.domElement
    ) {
      triggerInteract();
    }
  });

  // AI GEN - Muat level acak enclosed (level_kit.glb) beserta rig pintu keluar horor
  const levelPromise = buildRandomizedLevel(scene, { seed: levelSeed });

  //ai Modify - Muat semua model 3D item dan barikade sekaligus sambil tampilkan progres loading di HUD & Main Menu
  const itemsPromise = loadGameItems(scene, (loaded, total) => {
    if (hudLoadingEl) {
      hudLoadingEl.textContent = `Loading... (${loaded}/${total})`;
    }
    menu.setLoadingStatus('Loading...', 'loading');
  });

  const barricadePromise = loadBarricade(scene);
  // AIGEN - Muat entitas dan data hantu/monster dari MONSTER_CONFIGS
  const monsterPromise = loadMonsters(scene);

  // AI MOD - Gabungkan pemuatan level, item, barikade, dan monster dalam Promise.all
  Promise.all([levelPromise, itemsPromise, barricadePromise, monsterPromise])
    .then(([level, items, barricade, monsters]) => {
      levelSystem = level;
      itemSystem = items;
      barricadeSystem = barricade;
      monsterSystem = monsters;
      doorSystem = loadHorrorDoor(scene, level.exitDoorRig);
      // AI MOD - Pasang model crowbar ke kamera sejak awal dalam keadaan tersembunyi agar tidak terjadi lag saat pertama kali diambil
      const crowbarItem = items.items.find((i) => i.config.type === 'crowbar');
      if (crowbarItem && !heldCrowbar) {
        heldCrowbar = attachCrowbarToCamera(camera, crowbarItem.modelGroup);
        heldCrowbar.setVisible(false);
      }
      console.info(
        `Level generated (seed=${level.layout.seed}): ${level.layout.cells.length} tiles, ${level.layout.rooms.length} medium room(s), ${level.layout.lamps.length} ceiling lamps`
      );
      updateHud();
      menu.setLoadingStatus('', 'ready');

      if (hudLoadingEl) {
        hudLoadingEl.textContent = 'Semua model 3D siap';
        setTimeout(() => {
          hudLoadingEl.style.display = 'none';
        }, 1200);
      }
    })
    .catch((err) => {
      console.error('Gagal memuat model 3D:', err);
      menu.setLoadingStatus('Gagal memuat sebagian model 3D', 'error');
      if (hudLoadingEl) {
        hudLoadingEl.style.color = '#f87171';
        hudLoadingEl.textContent = 'Gagal memuat beberapa model 3D';
      }
    });

  // AI MOD - Perbarui pergerakan, animasi item, ayunan crowbar, jatuhnya papan, dan teks prompt tiap frame
  let lastTime = performance.now();

  function renderFrame(now) {
    const deltaSeconds = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    const elapsedSeconds = now / 1000;

    const playing = menu.isPlaying();

    //ai Modify - Gerakkan kamera sinematik pelan saat berada di Main Menu awal
    if (!playing && !menu.hasStarted()) {
      camera.position.set(
        Math.sin(elapsedSeconds * 0.25) * 0.35,
        CAMERA_CONFIG.eyeHeight + Math.sin(elapsedSeconds * 0.45) * 0.04,
        0.4 + Math.cos(elapsedSeconds * 0.22) * 0.15
      );
      camera.rotation.y = -0.22 + Math.sin(elapsedSeconds * 0.18) * 0.18;
      camera.rotation.x = -0.04 + Math.cos(elapsedSeconds * 0.3) * 0.02;
    }

    if (playing) {
      updateMovement(deltaSeconds);
    }
    flashlight.update(deltaSeconds);

    // AI MOD - Perbarui pool lampu atap terdekat mengikuti posisi pemain
    if (levelSystem) {
      levelSystem.update(camera.position);
    }

    if (hasCrowbar && heldCrowbar) {
      heldCrowbar.update(deltaSeconds, elapsedSeconds);
    }

    if (itemSystem) {
      itemSystem.update(elapsedSeconds);
      currentItemTarget = playing ? itemSystem.findTargetItem(camera) : null;
    }

    if (barricadeSystem) {
      barricadeSystem.update(deltaSeconds);
      // AI MOD - Lewati raycast barikade bila papan sudah terbuka atau pemain berada lebih dari 5m dari pintu barikade
      const nearBarricade =
        playing &&
        !currentItemTarget &&
        !barricadeSystem.isOpen() &&
        Math.hypot(camera.position.x, camera.position.z + 5.0) <= 5.0;
      currentNailTarget = nearBarricade
        ? barricadeSystem.findTarget(camera)
        : null;
      barricadeSystem.setHighlightedNail(hasCrowbar ? currentNailTarget : null);
    }

    // AI MOD - Perbarui animasi buka gembok, pintu coklat, dan sorot gembok target tiap frame
    if (doorSystem) {
      doorSystem.update(deltaSeconds);
      // AI MOD - Lewati raycast pintu keluar bila pemain berada lebih dari 5m dari posisi pintu (6, 1)
      const nearDoor =
        playing &&
        !currentItemTarget &&
        !currentNailTarget &&
        Math.hypot(camera.position.x - 6.0, camera.position.z - 1.0) <= 5.0;
      currentDoorTarget = nearDoor
        ? doorSystem.findTarget(camera, inventory.keyIds)
        : null;
      const targetPadlock =
        currentDoorTarget &&
        currentDoorTarget.kind === 'padlock' &&
        currentDoorTarget.padlock &&
        inventory.keyIds.has(currentDoorTarget.padlock.config.keyId)
          ? currentDoorTarget.padlock
          : null;
      doorSystem.setHighlightedPadlock(targetPadlock);
    }

    // AIGEN - Perbarui status, jarak ke pemain, dan orientasi billboard hantu/monster tiap frame
    if (monsterSystem) {
      monsterSystem.update(deltaSeconds, elapsedSeconds, camera);
    }

    if (!playing) {
      crosshairEl.classList.remove('active');
      promptEl.style.display = 'none';
    } else if (currentItemTarget) {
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
    } else if (currentDoorTarget && doorSystem) {
      if (currentDoorTarget.kind === 'padlock' && currentDoorTarget.padlock) {
        const pad = currentDoorTarget.padlock;
        if (inventory.keyIds.has(pad.config.keyId)) {
          crosshairEl.classList.add('active');
          promptEl.textContent = `[E / Klik] Buka ${pad.config.label} (${pad.config.keyLabel})`;
        } else {
          crosshairEl.classList.remove('active');
          promptEl.textContent = `Terkunci! Butuh ${pad.config.keyLabel} (${doorSystem.getLockedCount()}/${doorSystem.totalPadlocks} gembok)`;
        }
      } else {
        // AI MOD - Tampilkan prompt buka atau tutup pintu saat semua gembok sudah terbuka
        crosshairEl.classList.add('active');
        promptEl.textContent = doorSystem.isOpen()
          ? '[E / Klik] Tutup Pintu'
          : '[E / Klik] Buka Pintu';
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
