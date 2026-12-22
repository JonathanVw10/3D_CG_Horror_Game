// AI MOD - Buatkan sistem untuk memasukkan model 3D kunci, baterai, dan crowbar ke dalam game
import * as THREE from 'three/webgpu';
import { ITEM_CONFIGS, PLAYER_CONFIG } from '../config.js';
// AI MOD - Gunakan model low-poly prosedural agar ringan dan sesuai gaya game horor low-res
import { createLowPolyItem } from './lowPolyItems.js';

// AI MOD - Buatkan pedestal penyangga untuk menaruh setiap item 3D agar terlihat jelas
function createPedestal(scene, config) {
  const height = config.pedestalHeight ?? 0.85;
  const geo = new THREE.CylinderGeometry(0.28, 0.34, height, 16);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x2a303a,
    roughness: 0.85,
    metalness: 0.15,
  });
  const pedestal = new THREE.Mesh(geo, mat);
  pedestal.position.set(config.position.x, height / 2, config.position.z);
  scene.add(pedestal);
  return pedestal;
}

// AI MOD - Muat semua model 3D item low-poly ke scene lengkap dengan cahaya sorot dan hitbox pengambilan
export async function loadGameItems(scene, onProgress) {
  const items = [];
  const hitboxes = [];
  const raycaster = new THREE.Raycaster();
  const screenCenter = new THREE.Vector2(0, 0);
  // AI MOD - Siapkan vektor scratch agar findTargetItem tidak mengalokasikan Vector3 baru tiap frame
  const camForward = new THREE.Vector3();
  const toItem = new THREE.Vector3();
  const flatDir = new THREE.Vector3();

  // AI FIX - Batasi jarak cahaya area item agar detail logam kunci dan baterai terlihat tanpa menembus tembok utara ke labirin
  const itemSpotLight = new THREE.PointLight(0xfff1d6, 3.2, 4.5, 1.6);
  itemSpotLight.position.set(0, 2.5, -2.8);
  scene.add(itemSpotLight);

  let loadedCount = 0;

  const loadTasks = ITEM_CONFIGS.map(async (config) => {
    createPedestal(scene, config);

    // AI MOD - Ganti loader .glb dengan model low-poly prosedural
    const modelGroup = createLowPolyItem(config);

    const container = new THREE.Group();
    container.position.set(
      config.position.x,
      config.position.y,
      config.position.z
    );
    container.add(modelGroup);

    // AI MOD - Buat hitbox transparan agar item tipis seperti kunci tetap mudah diarahkan crosshair
    const hitboxGeo = new THREE.SphereGeometry(0.32, 8, 8);
    const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitbox = new THREE.Mesh(hitboxGeo, hitboxMat);
    container.add(hitbox);

    // AI MOD - Hapus glowLight per-item agar scene lebih ringan
    scene.add(container);

    const itemEntry = {
      config,
      container,
      modelGroup,
      hitbox,
      baseY: config.position.y,
      collected: false,
    };

    hitbox.userData.itemEntry = itemEntry;
    items.push(itemEntry);
    hitboxes.push(hitbox);

    loadedCount += 1;
    if (onProgress) {
      onProgress(loadedCount, ITEM_CONFIGS.length);
    }
  });

  await Promise.all(loadTasks);

  return {
    items,

    // AI MOD - Buat item berputar dan melayang pelan di atas pedestal sebelum diambil
    update(elapsedSeconds) {
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item.collected) continue;

        item.modelGroup.rotation.y = elapsedSeconds * 1.1 + i * 0.9;
        item.container.position.y =
          item.baseY + Math.sin(elapsedSeconds * 2.2 + i) * 0.04;
      }
    },

    // AI MOD - Deteksi item yang dibidik crosshair atau saat pemain berdiri dekat di depannya tanpa raycast bila tidak ada item di dekat pemain
    findTargetItem(camera) {
      const maxCheckDist = PLAYER_CONFIG.interactDistance + 0.6;
      let hasNearbyItem = false;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item.collected) continue;
        const dx = item.container.position.x - camera.position.x;
        const dz = item.container.position.z - camera.position.z;
        if (dx * dx + dz * dz <= maxCheckDist * maxCheckDist) {
          hasNearbyItem = true;
          break;
        }
      }
      if (!hasNearbyItem) return null;

      raycaster.setFromCamera(screenCenter, camera);
      raycaster.far = PLAYER_CONFIG.interactDistance;

      const hits = raycaster.intersectObjects(hitboxes, false);
      for (const hit of hits) {
        const entry = hit.object.userData.itemEntry;
        if (entry && !entry.collected) {
          return entry;
        }
      }

      // AI MOD - Fallback jarak dekat saat pemain berdiri tepat di depan item dan menghadap ke arahnya
      camera.getWorldDirection(camForward);
      camForward.y = 0;
      if (camForward.lengthSq() > 0) camForward.normalize();

      let closestItem = null;
      let closestDist = 2.1;

      for (const item of items) {
        if (item.collected) continue;
        toItem.subVectors(item.container.position, camera.position);
        const horizontalDist = Math.hypot(toItem.x, toItem.z);
        if (horizontalDist > closestDist || horizontalDist < 0.01) continue;

        flatDir.set(toItem.x, 0, toItem.z).normalize();
        if (camForward.dot(flatDir) >= 0.72) {
          closestDist = horizontalDist;
          closestItem = item;
        }
      }

      return closestItem;
    },

    // AI MOD - Sembunyikan item saat diambil
    collectItem(item) {
      if (!item || item.collected) return false;
      item.collected = true;
      item.container.visible = false;
      return true;
    },

    // AI MOD - Tampilkan kembali item di bawah pemain saat dijatuhkan
    dropItem(item, playerPosition) {
      if (!item) return false;
      item.collected = false;
      item.baseY = 0.25;
      item.container.position.set(playerPosition.x, 0.25, playerPosition.z);
      item.container.visible = true;
      return true;
    },
  };
}
