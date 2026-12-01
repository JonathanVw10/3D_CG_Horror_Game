// Konfigurasi utama proyek (mudah diubah dari satu tempat)

export const CAMERA_CONFIG = {
  fov: 75,
  near: 0.1,
  far: 100,
  eyeHeight: 1.6,
};

export const MOUSE_CONFIG = {
  sensitivity: 0.002,
  maxPitch: Math.PI / 2 - 0.05, // ~85 derajat agar kamera tidak terbalik
};

export const SCENE_CONFIG = {
  backgroundColor: 0x181c22,
};
