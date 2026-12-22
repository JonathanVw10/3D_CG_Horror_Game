// AI MOD - Batasi jarak render camera.far agar selaras dengan batas kabut (hanya merender area dalam radius bubble pemain)
export const CAMERA_CONFIG = {
  fov: 75,
  near: 0.1,
  far: 24,
  eyeHeight: 1.6,
};

// USER
export const MOUSE_CONFIG = {
  sensitivity: 0.002,
  // USER
  maxPitch: Math.PI / 2 - 0.05,
};

// AI MOD - Sesuaikan warna background gelap dan tambahkan konfigurasi kabut (fog) jarak dekat untuk membatasi jarak pandang pemain
export const SCENE_CONFIG = {
  backgroundColor: 0x090b0f,
  fogColor: 0x090b0f,
  fogNear: 7,
  fogFar: 22,
};

// AI MOD - Ubah judul game menjadi Monochrome
export const GAME_INFO = {
  titleLine1: 'MONOCHROME',
  titleLine2: '',
  tagline: 'Cabut palangnya. Temukan kuncinya. Jangan menoleh.',
  projectLabel: 'Proyek Grafika Komputer: UAS',
  creators: [
    { name: 'Jayden', initial: 'J' },
    { name: 'Dominic', initial: 'D' },
    { name: 'Jonathan', initial: 'J' },
    { name: 'Ricko', initial: 'R' },
  ],
};

// AI MOD - Tambahkan konfigurasi kecepatan jalan pemain dan jarak jangkauan interaksi
export const PLAYER_CONFIG = {
  moveSpeed: 4.5,
  interactDistance: 3.5,
};

// AI MOD - Masukkan daftar model 3D crowbar, 3 kunci, dan baterai beserta posisi, skala, dan rotasinya
export const ITEM_CONFIGS = [
  {
    id: 'crowbar',
    type: 'crowbar',
    label: 'Crowbar',
    path: './assets/models/crowbar.glb',
    targetSize: 0.7,
    position: { x: -1.85, y: 1.42, z: -2.6 },
    rotation: { x: 0.15, y: 0.3, z: -0.45 },
    pedestalHeight: 1.05,
    glowColor: 0xef4444,
  },
  {
    id: 'old_key',
    type: 'key',
    label: 'Old Key',
    path: './assets/models/old_key.glb',
    targetSize: 0.45,
    position: { x: -2.75, y: 1.36, z: -3.2 },
    pedestalHeight: 1.05,
    glowColor: 0xaab4c2,
  },
  {
    id: 'old_gold_key',
    type: 'key',
    label: 'Old Gold Key',
    path: './assets/models/old_gold_key.glb',
    targetSize: 0.5,
    position: { x: 1.85, y: 1.36, z: -2.6 },
    pedestalHeight: 1.05,
    glowColor: 0xffd166,
  },
  {
    id: 'key',
    type: 'key',
    label: 'Iron Key',
    path: './assets/models/key.glb',
    targetSize: 0.5,
    position: { x: 2.65, y: 1.4, z: -3.1 },
    pedestalHeight: 1.05,
    glowColor: 0x93c5fd,
  },
  {
    id: 'battery',
    type: 'battery',
    label: 'Baterai',
    path: './assets/models/battery_low_poly.glb',
    targetSize: 0.35,
    position: { x: 3.25, y: 1.34, z: -3.6 },
    rotation: { x: 0, y: 0, z: Math.PI },
    pedestalHeight: 1.05,
    glowColor: 0x4ade80,
  },
  // AI GEN - Tambahkan item flashlight yang bisa diambil pemain
  {
    id: 'flashlight',
    type: 'flashlight',
    label: 'Flashlight',
    path: './assets/models/flashlight.glb',
    targetSize: 0.35,
    position: { x: -1.0, y: 1.38, z: -2.2 },
    rotation: { x: 0.2, y: 0.4, z: 0 },
    pedestalHeight: 1.05,
    glowColor: 0xfef08a,
  },
];

// AI GEN - Tambahkan konfigurasi grid level enclosed, labirin loop Pac-Man, ruang terbuka sedang/besar, dan jarak minimum lampu atap
export const LEVEL_CONFIG = {
  kitPath: './assets/models/level_kit.glb',
  cellSize: 4,
  wallHeight: 4,
  wallThickness: 0.5,
  spawnMinX: -1,
  spawnMaxX: 1,
  spawnMinZ: -1,
  spawnMaxZ: 0,
  mazeMinX: -7,
  mazeMaxX: 7,
  mazeMinZ: -13,
  mazeMaxZ: -2,
  minMediumRooms: 4,
  maxMediumRooms: 6,
  minLampDistanceCells: 2.2,
  corridorLoopChance: 0.35,
  maxActiveLampLights: 6,
};

// AI MOD - Tambahkan konfigurasi papan plank, paku, dan posisi pintu barikade pada level_kit.glb
export const BARRICADE_CONFIG = {
  plankPath: './assets/models/psx_planks.glb',
  nailPath: './assets/models/nail.glb',
  doorX: 0.0,
  doorZ: -5.0,
  doorHalfWidth: 0.55,
  wallWidth: 4.2,
  wallHeight: 4.0,
  wallDepth: 0.55,
  plankScale: 0.82,
  nailSize: 0.22,
  nailOffsets: [
    { x: -0.79, y: 0.91, z: 0.188 },
    { x: -0.8, y: 1.72, z: 0.188 },
    { x: 0.82, y: 0.57, z: 0.125 },
    { x: 0.77, y: 1.64, z: 0.188 },
  ],
};

// AI MOD - Konfigurasi posisi pintu keluar horor dari level_kit.glb agar ringan dan menyeramkan
export const DOOR_CONFIG = {
  wallX: 6.0,
  wallStartZ: -1.0,
  wallEndZ: 3.0,
  wallHeight: 4.0,
  wallDepth: 0.5,
  doorCenterZ: 1.0,
  doorWidth: 1.225,
  doorHeight: 2.5,
};

// AI MOD - Tambahkan konfigurasi 3 gembok (padlock) di pintu dengan warna sesuai 3 kunci (Old Key, Old Gold Key, Iron Key)
export const PADLOCK_CONFIGS = [
  {
    id: 'padlock_silver',
    nodeName: 'Padlock_Silver',
    label: 'Gembok Perak',
    keyId: 'old_key',
    keyLabel: 'Old Key',
    color: 0xcbd5e1,
    y: 1.66,
  },
  {
    id: 'padlock_gold',
    nodeName: 'Padlock_Gold',
    label: 'Gembok Emas',
    keyId: 'old_gold_key',
    keyLabel: 'Old Gold Key',
    color: 0xd4af37,
    y: 1.38,
  },
  {
    id: 'padlock_iron',
    nodeName: 'Padlock_Iron',
    label: 'Gembok Besi',
    keyId: 'key',
    keyLabel: 'Iron Key',
    color: 0x475569,
    y: 0.78,
  },
];

// AIGEN - Tambahkan daftar data identitas hantu/monster beserta koordinat, aset sprite, status, dan parameter AI untuk pengembangan ke depan
export const MONSTER_CONFIGS = [
  {
    id: 'none',
    name: 'none',
    type: 'ghost',
    label: 'none',
    assets: {
      folder: './assets/monsters/none',
      default: './assets/monsters/none/1.png',
      idle: './assets/monsters/none/1.png',
      walk: './assets/monsters/none/2.png',
      chase: './assets/monsters/none/3.png',
      attack: './assets/monsters/none/4.png',
    },
    size: { width: 2.1, height: 2.1 },
    position: { x: -4.0, y: 0, z: -3.8 },
    spawnPosition: { x: -4.0, y: 0, z: -3.8 },
    rotation: { x: 0, y: 0, z: 0 },
    state: 'idle', // 'idle' | 'patrol' | 'walk' | 'chase' | 'stunned' | 'attack' | 'despawned'
    active: true,
    visible: true,
    billboard: true,
    stats: {
      moveSpeed: 1.8,
      chaseSpeed: 4.0,
      detectionRange: 10.0,
      loseSightRange: 14.0,
      attackRange: 1.4,
      stunDuration: 3.0,
      damage: 100,
    },
    patrolPoints: [
      { x: -4.0, y: 0, z: -3.8 },
      { x: -2.5, y: 0, z: -7.5 },
      { x: 2.5, y: 0, z: -7.5 },
    ],
    colliderRadius: 0.45,
    glowColor: 0xdc2626,
  },
];
