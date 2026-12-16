// AI GEN - Muat aset level_kit.glb dan susun level tertutup (lantai, atap, lampu acak, tembok, barikade, dan pintu keluar) berdasarkan hasil mazeGenerator
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LEVEL_CONFIG } from '../config.js';
import { generateLevelLayout } from './mazeGenerator.js';

const WALL_SEGMENT_SCALE_Z =
  (LEVEL_CONFIG.cellSize - LEVEL_CONFIG.wallThickness) / LEVEL_CONFIG.cellSize;
const LAMP_SPOT_INTENSITY = 14.0;
const LAMP_SPOT_RANGE = 10.5;
// AI FIX - Batasi radius cahaya pantul atap (< 2.25m) agar hanya menerangi langit-langit sel lampu tanpa menembus tembok
const LAMP_CEILING_FILL_INTENSITY = 1.4;
const LAMP_CEILING_FILL_RANGE = 2.1;

// AI FIX - Atur properti castShadow dan receiveShadow pada seluruh mesh dalam sebuah grup objek
function configureShadows(obj, { cast = false, receive = true } = {}) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

// AI GEN - Ambil referensi objek template dari level_kit.glb berdasarkan namanya
function getTemplateMap(root) {
  const templates = {};
  const required = [
    'Floor',
    'Ceiling_Normal',
    'Ceiling_Lamp',
    'Wall',
    'Corner_Piece',
    'Door_Wall',
  ];

  for (const name of required) {
    const obj = root.getObjectByName(name);
    if (!obj) {
      throw new Error(`Template "${name}" tidak ditemukan di level_kit.glb`);
    }
    templates[name] = obj;
  }
  return templates;
}

// AI GEN - Atur posisi, rotasi, dan skala segmen tembok agar pas mengisi celah antar Corner_Piece tanpa tumpang tindih
function placeWallObject(obj, wall) {
  obj.scale.set(1, 1, WALL_SEGMENT_SCALE_Z);
  if (wall.orientation === 'ns') {
    obj.rotation.set(0, 0, 0);
    obj.position.set(wall.x - 0.25, 0, wall.z + 1.75);
  } else {
    obj.rotation.set(0, -Math.PI / 2, 0);
    obj.position.set(wall.x - 1.75, 0, wall.z - 0.25);
  }
}

// AI GEN - Bangun seluruh level 3D enclosed ke dalam scene dan siapkan rig pintu keluar serta sistem update lampu
export async function buildRandomizedLevel(
  scene,
  { seed = Date.now(), config = LEVEL_CONFIG } = {}
) {
  const layout = generateLevelLayout(config, seed);
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(config.kitPath);
  const templates = getTemplateMap(gltf.scene);

  const levelGroup = new THREE.Group();
  levelGroup.name = 'GeneratedLevel';
  scene.add(levelGroup);

  const lampSpots = [];

  // AI GEN - Pasang lantai dan atap tertutup (atap normal atau atap lampu hasil randomizer)
  for (const cell of layout.cells) {
    const floor = templates.Floor.clone(true);
    floor.rotation.set(0, 0, 0);
    floor.scale.set(1, 1, 1);
    floor.position.set(cell.worldX - 2, 0, cell.worldZ + 2);
    configureShadows(floor, { cast: false, receive: true });
    levelGroup.add(floor);

    const ceilingTemplate = cell.hasLamp
      ? templates.Ceiling_Lamp
      : templates.Ceiling_Normal;
    const ceiling = ceilingTemplate.clone(true);
    ceiling.rotation.set(0, 0, 0);
    ceiling.scale.set(1, 1, 1);
    ceiling.position.set(cell.worldX - 2, config.wallHeight, cell.worldZ + 2);
    configureShadows(ceiling, { cast: false, receive: true });
    levelGroup.add(ceiling);

    if (cell.hasLamp) {
      lampSpots.push({ x: cell.worldX, y: 3.82, z: cell.worldZ, distSq: 0 });
    }
  }

  // AI FIX - Ganti PointLight berjarak jauh dengan SpotLight ke bawah yang melempar bayangan agar cahaya lampu tidak menembus tembok ke ruangan sebelah
  const maxLights = Math.min(
    config.maxActiveLampLights || 6,
    lampSpots.length
  );
  const lightPool = [];
  for (let i = 0; i < maxLights; i += 1) {
    const spotLight = new THREE.SpotLight(
      0xffe6b3,
      0,
      LAMP_SPOT_RANGE,
      Math.PI * 0.4,
      0.55,
      1.5
    );
    spotLight.castShadow = true;
    spotLight.shadow.mapSize.set(512, 512);
    spotLight.shadow.camera.near = 0.25;
    spotLight.shadow.camera.far = LAMP_SPOT_RANGE;
    spotLight.shadow.bias = -0.0005;
    spotLight.shadow.normalBias = 0.02;

    const fillLight = new THREE.PointLight(
      0xffe6b3,
      0,
      LAMP_CEILING_FILL_RANGE,
      2.0
    );

    levelGroup.add(spotLight);
    levelGroup.add(spotLight.target);
    levelGroup.add(fillLight);
    lightPool.push({ spotLight, fillLight });
  }

  function updateLampPool(playerPosition) {
    if (!playerPosition || lightPool.length === 0) return;

    for (let i = 0; i < lampSpots.length; i += 1) {
      const spot = lampSpots[i];
      const dx = spot.x - playerPosition.x;
      const dz = spot.z - playerPosition.z;
      spot.distSq = dx * dx + dz * dz;
    }

    lampSpots.sort((a, b) => a.distSq - b.distSq);

    for (let i = 0; i < lightPool.length; i += 1) {
      const spot = lampSpots[i];
      const { spotLight, fillLight } = lightPool[i];

      spotLight.position.set(spot.x, spot.y, spot.z);
      spotLight.target.position.set(spot.x, 0, spot.z);
      fillLight.position.set(spot.x, 3.55, spot.z);

      const dist = Math.sqrt(spot.distSq);
      // AI MOD - Redupkan intensitas perlahan di atas 16m agar pergantian lampu tidak terlihat patah
      const fade =
        dist <= 16 ? 1 : Math.max(0, 1 - (dist - 16) / 8);
      spotLight.intensity = LAMP_SPOT_INTENSITY * fade;
      fillLight.intensity = LAMP_CEILING_FILL_INTENSITY * fade;
    }
  }

  updateLampPool(new THREE.Vector3(0, 1.6, 0));

  // AI GEN - Pasang pilar sudut (Corner_Piece) untuk menutup rapat setiap pertemuan tembok
  for (const corner of layout.corners) {
    const piece = templates.Corner_Piece.clone(true);
    piece.rotation.set(0, 0, 0);
    piece.scale.set(1, 1, 1);
    piece.position.set(corner.x - 0.25, 0, corner.z + 0.25);
    configureShadows(piece, { cast: true, receive: true });
    levelGroup.add(piece);
  }

  // AI GEN - Pasang tembok biasa, kusen pintu barikade, dan pintu keluar horor lengkap dengan 3 gemboknya
  let exitDoorRig = null;

  for (const wall of layout.walls) {
    if (wall.type === 'wall') {
      const wallObj = templates.Wall.clone(true);
      placeWallObject(wallObj, wall);
      configureShadows(wallObj, { cast: true, receive: true });
      levelGroup.add(wallObj);
      continue;
    }

    if (wall.type === 'barricade') {
      const barricadeWallObj = templates.Door_Wall.clone(true);
      const unusedDoor = barricadeWallObj.getObjectByName('Horror_Door');
      if (unusedDoor && unusedDoor.parent) {
        unusedDoor.parent.remove(unusedDoor);
      }
      placeWallObject(barricadeWallObj, wall);
      configureShadows(barricadeWallObj, { cast: true, receive: true });
      levelGroup.add(barricadeWallObj);
      continue;
    }

    if (wall.type === 'exit_door') {
      const exitWallObj = templates.Door_Wall.clone(true);
      placeWallObject(exitWallObj, wall);
      configureShadows(exitWallObj, { cast: true, receive: true });
      levelGroup.add(exitWallObj);

      const horrorDoor = exitWallObj.getObjectByName('Horror_Door');
      exitDoorRig = {
        wall,
        wallObj: exitWallObj,
        horrorDoor,
        padlocks: {
          Padlock_Silver: horrorDoor?.getObjectByName('Padlock_Silver') || null,
          Padlock_Gold: horrorDoor?.getObjectByName('Padlock_Gold') || null,
          Padlock_Iron: horrorDoor?.getObjectByName('Padlock_Iron') || null,
        },
      };
    }
  }

  return {
    layout,
    levelGroup,
    exitDoorRig,
    update: updateLampPool,
    getColliders() {
      return layout.colliders;
    },
    getBounds() {
      return layout.bounds;
    },
  };
}
