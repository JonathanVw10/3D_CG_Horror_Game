// AI MOD - Modifikasi game agar papan plank terpasang pada pintu barikade level_kit.glb dan 4 paku bisa dicabut pakai crowbar
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BARRICADE_CONFIG, PLAYER_CONFIG } from '../config.js';
import { normalizeModel } from './modelUtils.js';

// AI MOD - Pasang papan plank menempel di celah pintu barikade level_kit.glb dan tancapkan 4 paku di sudut-sudut papannya
export async function loadBarricade(scene) {
  const loader = new GLTFLoader();

  const { doorZ, wallDepth, doorHalfWidth, plankScale, nailSize, nailOffsets } =
    BARRICADE_CONFIG;

  const frontWallZ = doorZ + wallDepth / 2;
  const plankOriginZ = frontWallZ + 0.062 * plankScale;
  const plankOriginY = 0.08;

  // AI FIX - Batasi jarak cahaya barikade agar kepala paku terlihat jelas tanpa menembus papan pintu ke lorong labirin
  const doorLight = new THREE.PointLight(0xffe8c2, 2.8, 2.5, 1.6);
  doorLight.position.set(0, 2.1, frontWallZ + 0.85);
  scene.add(doorLight);

  const [plankGltf, nailGltf] = await Promise.all([
    loader.loadAsync(BARRICADE_CONFIG.plankPath),
    loader.loadAsync(BARRICADE_CONFIG.nailPath),
  ]);

  // AI MOD - Buat grup papan kayu yang terpasang di celah pintu barikade
  const plankGroup = new THREE.Group();
  plankGroup.position.set(0, plankOriginY, plankOriginZ);

  const plankMesh = plankGltf.scene;
  // AI FIX - Aktifkan castShadow dan receiveShadow pada papan kayu agar memblokir cahaya lampu
  plankMesh.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  plankGroup.add(plankMesh);

  // AI MOD - Buat hitbox papan agar mudah diarahkan dengan crosshair
  const plankHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 2.2, 0.35),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  plankHitbox.position.set(0, 1.05, 0.08);
  plankGroup.add(plankHitbox);

  scene.add(plankGroup);

  // AI MOD - Siapkan 4 paku terpasang pada titik papan yang menempel ke kusen pintu barikade
  const nails = [];
  const nailHitboxes = [];

  nailOffsets.forEach((offset, index) => {
    const nailModel = normalizeModel(
      nailGltf.scene.clone(true),
      nailSize,
      { x: Math.PI / 2, y: 0, z: 0 }
    );

    const nailContainer = new THREE.Group();
    nailContainer.position.set(
      offset.x * plankScale,
      plankOriginY + offset.y * plankScale,
      plankOriginZ + offset.z * plankScale + 0.02
    );
    nailContainer.add(nailModel);

    const hitbox = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    nailContainer.add(hitbox);
    scene.add(nailContainer);

    const entry = {
      index,
      container: nailContainer,
      model: nailModel,
      hitbox,
      // AI MOD - Status paku ('nailed' | 'pulling' | 'removed')
      state: 'nailed',
      pullTime: 0,
      startZ: nailContainer.position.z,
      velY: 0,
    };

    hitbox.userData.nailEntry = entry;
    nails.push(entry);
    nailHitboxes.push(hitbox);
  });

  const doorCollider = {
    minX: -doorHalfWidth,
    maxX: doorHalfWidth,
    minZ: doorZ - wallDepth / 2,
    maxZ: doorZ + wallDepth / 2,
  };

  // AI MOD - Status papan barikade ('mounted' | 'falling' | 'fallen')
  let plankState = 'mounted';
  let fallAngularVel = 0;

  const raycaster = new THREE.Raycaster();
  const screenCenter = new THREE.Vector2(0, 0);
  const highlightVec = new THREE.Vector3();

  // AI MOD - Ambil paku berikutnya yang masih menempel di papan
  function getNextNailed() {
    return nails.find((n) => n.state === 'nailed') || null;
  }

  // AI MOD - Hitung sisa paku yang masih terpasang di papan
  function getRemainingCount() {
    return nails.filter((n) => n.state === 'nailed').length;
  }

  return {
    totalNails: nails.length,

    getRemainingNails: getRemainingCount,

    // AI MOD - Hitung jumlah paku yang sudah berhasil dicabut
    getPulledCount() {
      return nails.length - getRemainingCount();
    },

    // AI MOD - Cek apakah pintu papan sudah terbuka setelah paku dicabut
    isOpen() {
      return plankState !== 'mounted';
    },

    // AI MOD - Blokir jalan di celah pintu selama papan masih terpasang dan buka jalannya setelah papan jatuh
    getColliders() {
      if (plankState === 'mounted') {
        return [doorCollider];
      }
      return [];
    },

    // AI MOD - Deteksi saat crowbar/crosshair diarahkan ke paku atau papan plank
    findTarget(camera) {
      if (plankState !== 'mounted') return null;

      raycaster.setFromCamera(screenCenter, camera);
      raycaster.far = PLAYER_CONFIG.interactDistance;

      // AI MOD - Prioritaskan paku yang tepat dibidik crosshair
      const nailHits = raycaster.intersectObjects(nailHitboxes, false);
      for (const hit of nailHits) {
        const entry = hit.object.userData.nailEntry;
        if (entry && entry.state === 'nailed') {
          return entry;
        }
      }

      // AI MOD - Jika crosshair mengarah ke papan, pilih paku terdekat yang masih tertancap
      const plankHits = raycaster.intersectObject(plankHitbox, false);
      if (plankHits.length > 0) {
        return getNextNailed();
      }

      // AI MOD - Fallback jarak dekat saat pemain berdiri menghadap papan pintu
      const camForward = new THREE.Vector3();
      camera.getWorldDirection(camForward);
      camForward.y = 0;
      if (camForward.lengthSq() > 0) camForward.normalize();

      const toDoor = new THREE.Vector3(
        0 - camera.position.x,
        0,
        plankOriginZ - camera.position.z
      );
      const dist = toDoor.length();
      if (dist <= 2.35 && dist > 0.01) {
        toDoor.normalize();
        if (camForward.dot(toDoor) >= 0.65) {
          return getNextNailed();
        }
      }

      return null;
    },

    // AI MOD - Cabut paku satu per satu dan jatuhkan papan plank setelah ke-4 paku tercabut
    pullNail(nailEntry) {
      if (!nailEntry || nailEntry.state !== 'nailed') return false;
      nailEntry.state = 'pulling';
      nailEntry.pullTime = 0;
      nailEntry.velY = 0.6;

      if (getRemainingCount() === 0 && plankState === 'mounted') {
        plankState = 'falling';
        fallAngularVel = 0.4;
      }
      return true;
    },

    // AI MOD - Perbesar sedikit paku yang sedang dibidik crowbar agar terlihat interaktif
    setHighlightedNail(targetNail) {
      for (const nail of nails) {
        if (nail.state !== 'nailed') continue;
        const targetScale = nail === targetNail ? 1.24 : 1.0;
        highlightVec.setScalar(targetScale);
        nail.model.scale.lerp(highlightVec, 0.35);
      }
    },

    // AI MOD - Animasikan paku tertarik keluar lalu jatuh, dan jatuhkan papan ke lantai saat 4 paku habis
    update(deltaSeconds) {
      // AI MOD - Animasi paku dicabut keluar lalu jatuh ke lantai
      for (const nail of nails) {
        if (nail.state !== 'pulling') continue;

        nail.pullTime += deltaSeconds;
        if (nail.pullTime < 0.22) {
          const t = nail.pullTime / 0.22;
          nail.container.position.z = nail.startZ + t * 0.36;
          nail.container.rotation.x = t * 0.25;
        } else {
          nail.velY -= 9.8 * deltaSeconds;
          nail.container.position.y += nail.velY * deltaSeconds;
          nail.container.position.z += 0.55 * deltaSeconds;
          nail.container.rotation.x += 4.5 * deltaSeconds;

          if (nail.container.position.y <= 0.05) {
            nail.state = 'removed';
            nail.container.visible = false;
            scene.remove(nail.container);
          }
        }
      }

      // AI MOD - Animasi papan kayu jatuh ke lantai setelah 4 paku tercabut
      if (plankState === 'falling') {
        fallAngularVel += 5.5 * deltaSeconds;
        plankGroup.rotation.x += fallAngularVel * deltaSeconds;
        plankGroup.position.y = Math.min(
          0.19,
          plankGroup.position.y + 0.25 * deltaSeconds
        );

        const targetAngle = Math.PI / 2 - 0.04;
        if (plankGroup.rotation.x >= targetAngle) {
          plankGroup.rotation.x = targetAngle;
          plankGroup.position.y = 0.19;
          plankState = 'fallen';
        }
      }
    },
  };
}
