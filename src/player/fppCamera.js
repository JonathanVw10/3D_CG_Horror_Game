// USER
// AI MOD - Import THREE dan config pemain untuk gerak jalan WASD dan crowbar di kamera FPP
import * as THREE from 'three/webgpu';
import { MOUSE_CONFIG, PLAYER_CONFIG } from '../config.js';

// USER
//ai Modify - Tambahkan parameter canControl agar kamera tidak bergerak saat Main Menu terbuka
export function setupFppMouseLook(camera, canvas, canControl = () => true) {
  let yaw = 0;    // Gerakan Horizontal (Kiri-Kanan)
  let pitch = 0;  // Gerakan Vertikal (Atas-Bawah)

  // AI MOD - Tambahkan mode drag mouse agar kamera tetap bisa diputar kalau pointer lock diblokir
  let isDragging = false;
  // AI FIX - Abaikan event mousemove pertama tepat setelah pointer lock berubah untuk mencegah lonjakan delta kursor di browser
  let skipNextMove = false;

  // USER
  // AI MOD - Cegah error saat klik layar di iframe/webview yang menolak pointer lock
  function onCanvasClick() {
    if (!canControl()) return;
    try {
      const lockPromise = canvas.requestPointerLock();
      if (lockPromise && typeof lockPromise.catch === 'function') {
        lockPromise.catch(() => {});
      }
    } catch (_) {}
  }

  // AI MOD - Aktifkan putar kamera saat tombol mouse ditekan
  function onMouseDown() {
    if (!canControl()) return;
    isDragging = true;
  }

  // AI MOD - Matikan putar kamera drag saat tombol mouse dilepas
  function onMouseUp() {
    isDragging = false;
  }

  // AI GEN - Buat agar saat mouse tidak ke lock terus-menerus
  function onMouseMove(event) {
    if (!canControl()) return;
    // AI MOD - Izinkan putar kamera baik lewat pointer lock maupun drag mouse
    if (document.pointerLockElement !== canvas && !isDragging) {
      return;
    }
    if (skipNextMove) {
      skipNextMove = false;
      return;
    }

    // AI FIX - Batasi delta movementX/Y maksimal +-120px agar bug lonjakan pointer lock tidak memutar kamera secara instan
    const dx = Math.max(-120, Math.min(120, event.movementX || 0));
    const dy = Math.max(-120, Math.min(120, event.movementY || 0));
    yaw -= dx * MOUSE_CONFIG.sensitivity;
    pitch -= dy * MOUSE_CONFIG.sensitivity;
    pitch = Math.max(-MOUSE_CONFIG.maxPitch, Math.min(MOUSE_CONFIG.maxPitch, pitch));
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
  }
  // AI FIX - Tandai transisi pointer lock agar frame pertama pasca lock tidak melompat
  function onPointerLockChange() {
    skipNextMove = true;
  }
  // USER
  canvas.addEventListener('click', onCanvasClick);
  document.addEventListener('pointerlockchange', onPointerLockChange);
  // AI MOD - Hubungkan event mouse down/up untuk fallback drag kamera
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);

  return {
    resetLook() {
      yaw = 0;
      pitch = 0;
      camera.rotation.y = 0;
      camera.rotation.x = 0;
    },
  };
}

// AI MOD - Tambahkan kontrol jalan FPP pakai WASD/panah yang tertahan saat menabrak tembok atau papan serta mendukung batas level dan status menu
export function setupFppMovement(camera, getColliders, getBounds, canControl = () => true) {
  const keys = new Set();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const moveDir = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const playerRadius = 0.35;

  // AI MOD - Cek tabrakan pemain dengan kotak collider tembok dan pintu papan menggunakan lookup spasial O(1) bila tersedia
  function collidesAt(x, z) {
    if (!getColliders) return false;
    const result = getColliders(x, z, playerRadius);
    if (typeof result === 'boolean') return result;
    for (let i = 0; i < result.length; i += 1) {
      const box = result[i];
      if (
        x + playerRadius > box.minX &&
        x - playerRadius < box.maxX &&
        z + playerRadius > box.minZ &&
        z - playerRadius < box.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  // AI MOD - Deteksi tombol jalan yang ditekan pemain
  function onKeyDown(event) {
    keys.add(event.code);
  }

  // AI MOD - Hapus status tombol saat dilepas pemain
  function onKeyUp(event) {
    keys.delete(event.code);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // AI MOD - Gerakkan kamera tiap frame dan geser halus di sepanjang tembok kalau menabrak
  return function updateMovement(deltaSeconds) {
    if (!canControl()) return;
    const forwardInput =
      (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
      (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const strafeInput =
      (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
      (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);

    if (forwardInput === 0 && strafeInput === 0) return;

    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() > 0) forward.normalize();

    right.crossVectors(forward, upAxis).normalize();

    moveDir
      .set(0, 0, 0)
      .addScaledVector(forward, forwardInput)
      .addScaledVector(right, strafeInput);

    if (moveDir.lengthSq() > 0) {
      moveDir.normalize();
      const totalStep = PLAYER_CONFIG.moveSpeed * deltaSeconds;
      // AI MOD - Gunakan batas area dinamis dari layout labirin yang di-generate agar pemain bisa menjelajah seluruh peta
      const bounds = getBounds ? getBounds() : null;
      const minX = bounds ? bounds.minX + playerRadius : -9.5;
      const maxX = bounds ? bounds.maxX - playerRadius : 9.5;
      const minZ = bounds ? bounds.minZ + playerRadius : -9.5;
      const maxZ = bounds ? bounds.maxZ - playerRadius : 9.5;

      // AI FIX - Bagi langkah gerak menjadi sub-step <= 0.12m agar pemain tidak menembus sudut tembok saat terjadi lag
      const subSteps = Math.max(1, Math.ceil(totalStep / 0.12));
      const step = totalStep / subSteps;

      for (let s = 0; s < subSteps; s += 1) {
        const nextX = THREE.MathUtils.clamp(
          camera.position.x + moveDir.x * step,
          minX,
          maxX
        );
        const nextZ = THREE.MathUtils.clamp(
          camera.position.z + moveDir.z * step,
          minZ,
          maxZ
        );

        if (!collidesAt(nextX, camera.position.z)) {
          camera.position.x = nextX;
        }
        if (!collidesAt(camera.position.x, nextZ)) {
          camera.position.z = nextZ;
        }
      }
    }
  };
}

// AI MOD - Pasang model 3D crowbar di tangan kanan kamera FPP setelah pemain mengambil crowbar
export function attachCrowbarToCamera(camera, crowbarModel) {
  const handPivot = new THREE.Group();
  const basePos = new THREE.Vector3(0.34, -0.28, -0.56);
  const baseRot = new THREE.Euler(-0.48, Math.PI + 0.2, 0.18);

  const modelClone = crowbarModel.clone(true);
  modelClone.rotation.set(0, 0, 0);
  modelClone.scale.setScalar(0.82);

  handPivot.position.copy(basePos);
  handPivot.rotation.copy(baseRot);
  handPivot.add(modelClone);
  camera.add(handPivot);

  let swingProgress = 0;
  let isSwinging = false;

  return {
    // AI MOD - Ubah visibilitas crowbar di tangan tanpa perlu melepas atau memasang ulang mesh ke kamera
    setVisible(visible) {
      handPivot.visible = Boolean(visible);
    },
    // AI GEN - Hapus model crowbar dari tangan kamera saat dijatuhkan
    remove() {
      handPivot.visible = false;
    },
    // AI MOD - Mainkan animasi ayunan crowbar saat mencabut paku
    swing() {
      swingProgress = 0;
      isSwinging = true;
    },
    // AI MOD - Gerakkan crowbar di tangan secara halus dan ayunkan saat mencabut paku
    update(deltaSeconds, elapsedSeconds) {
      let swingOffsetZ = 0;
      let swingPitch = 0;

      if (isSwinging) {
        swingProgress += deltaSeconds / 0.28;
        if (swingProgress >= 1) {
          isSwinging = false;
          swingProgress = 0;
        } else {
          const curve = Math.sin(swingProgress * Math.PI);
          swingOffsetZ = -0.18 * curve;
          swingPitch = -0.45 * curve;
        }
      }

      const idleBob = Math.sin(elapsedSeconds * 2.4) * 0.006;
      handPivot.position.set(
        basePos.x,
        basePos.y + idleBob,
        basePos.z + swingOffsetZ
      );
      handPivot.rotation.set(
        baseRot.x + swingPitch,
        baseRot.y,
        baseRot.z
      );
    },
  };
}

// AI MOD - Sistem quick-flash pada kamera tanpa model fisik di tangan (aktif setelah mengambil item flashlight)
export function setupFlashlight(camera) {
  const spotLight = new THREE.SpotLight(0xfff5d6, 0, 18, Math.PI / 4.5, 0.45, 1.5);
  // AI FIX - Aktifkan bayangan pada senter kamera agar sorot cahaya tidak menembus tembok
  spotLight.castShadow = true;
  spotLight.shadow.mapSize.set(512, 512);
  spotLight.shadow.camera.near = 0.2;
  spotLight.shadow.camera.far = 18;
  spotLight.shadow.bias = -0.0005;
  spotLight.shadow.normalBias = 0.02;
  spotLight.position.set(0, 0, 0);
  spotLight.target.position.set(0, 0, -1);
  camera.add(spotLight);
  camera.add(spotLight.target);

  const maxUses = 4;
  let unlocked = false;
  let uses = maxUses;
  let flashTimer = 0;
  let cooldownTimer = 0;
  const flashDuration = 0.4;
  const cooldownDuration = 0.8;

  return {
    unlock() {
      unlocked = true;
    },
    // AI GEN - Nonaktifkan flash jika item flashlight dijatuhkan
    lock() {
      unlocked = false;
    },
    isUnlocked() {
      return unlocked;
    },
    triggerFlash() {
      if (!unlocked || uses <= 0 || cooldownTimer > 0) return false;
      uses -= 1;
      flashTimer = flashDuration;
      cooldownTimer = cooldownDuration;
      return true;
    },
    recharge(amount = 2) {
      uses = Math.min(maxUses, uses + amount);
    },
    getUses() {
      return uses;
    },
    getMaxUses() {
      return maxUses;
    },
    isFlashing() {
      return flashTimer > 0;
    },
    update(deltaSeconds) {
      if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - deltaSeconds);
        const ratio = flashTimer / flashDuration;
        spotLight.intensity = ratio * 22;
      } else {
        spotLight.intensity = 0;
      }

      if (cooldownTimer > 0) {
        cooldownTimer = Math.max(0, cooldownTimer - deltaSeconds);
      }
    },
  };
}
