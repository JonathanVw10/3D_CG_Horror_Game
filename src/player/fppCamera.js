import { MOUSE_CONFIG } from '../config.js';

export function setupFppMouseLook(camera, canvas) {
  let yaw = 0;    // Gerakan Horizontal (Kiri-Kanan)
  let pitch = 0;  // Gerakan Vertikal (Atas-Bawah)

  function onCanvasClick() {
    canvas.requestPointerLock();
  }

  function onMouseMove(event) {
    if (document.pointerLockElement !== canvas) {
      return
    };
    // Pergerakan Mouse X (pixel) * Sensitivity (config.js)
    // 1 putaran = 6.28 radian = 360 degree
    yaw -= event.movementX * MOUSE_CONFIG.sensitivity;
    pitch -= event.movementY * MOUSE_CONFIG.sensitivity;
    pitch = Math.max(-MOUSE_CONFIG.maxPitch, Math.min(MOUSE_CONFIG.maxPitch, pitch));

    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
  }

  canvas.addEventListener('click', onCanvasClick);
  window.addEventListener('mousemove', onMouseMove);
}
