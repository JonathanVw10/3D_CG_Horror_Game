// USER
import * as THREE from 'three/webgpu';
import { MOUSE_CONFIG, PLAYER_CONFIG } from '../config.js';

// USER
export function setupFppMouseLook(camera, canvas) {
  let yaw = 0;    // Gerakan Horizontal (Kiri-Kanan)
  let pitch = 0;  // Gerakan Vertikal (Atas-Bawah)
  
  let isDragging = false;

  // USER
  function onCanvasClick() {
    try {
      const lockPromise = canvas.requestPointerLock();
      if (lockPromise && typeof lockPromise.catch === 'function') {
        lockPromise.catch(() => {});
      }
    } catch (_) {
      // Abaikan jika pointer lock tidak didukung oleh container
    }
  }

  function onMouseDown() {
    isDragging = true;
  }

  function onMouseUp() {
    isDragging = false;
  }

  //AIGEN - Buat agar saat mouse tidak ke lock terus-menerus
  function onMouseMove(event) {
    if (document.pointerLockElement !== canvas && !isDragging) {
      return;
    }

    // USER
    // Pergerakan Mouse X (pixel) * Sensitivity (config.js)
    // 1 putaran = 6.28 radian = 360 degree
    yaw -= event.movementX * MOUSE_CONFIG.sensitivity;
    pitch -= event.movementY * MOUSE_CONFIG.sensitivity;
    pitch = Math.max(-MOUSE_CONFIG.maxPitch, Math.min(MOUSE_CONFIG.maxPitch, pitch));
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
  }
  // USER
  canvas.addEventListener('click', onCanvasClick);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);
}

// AIGEN - Kontrol pergerakan FPP menggunakan WASD / tombol panah + deteksi tabrakan tembok
export function setupFppMovement(camera, getColliders) {
  const keys = new Set();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const moveDir = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const playerRadius = 0.35;

  function collidesAt(x, z) {
    if (!getColliders) return false;
    const colliders = getColliders();
    for (const box of colliders) {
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

  function onKeyDown(event) {
    keys.add(event.code);
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return function updateMovement(deltaSeconds) {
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
      const step = PLAYER_CONFIG.moveSpeed * deltaSeconds;
      const nextX = THREE.MathUtils.clamp(
        camera.position.x + moveDir.x * step,
        -9.5,
        9.5
      );
      const nextZ = THREE.MathUtils.clamp(
        camera.position.z + moveDir.z * step,
        -9.5,
        9.5
      );

      if (!collidesAt(nextX, camera.position.z)) {
        camera.position.x = nextX;
      }
      if (!collidesAt(camera.position.x, nextZ)) {
        camera.position.z = nextZ;
      }
    }
  };
}

// AIGEN - Pasang model crowbar di sudut tangan kanan kamera FPP dengan animasi mencabut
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
    swing() {
      swingProgress = 0;
      isSwinging = true;
    },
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
