//ai Modify - Modifikasi game agar ada dua tembok dengan papan plank terpasang dan 4 paku yang bisa dicabut pakai crowbar
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BARRICADE_CONFIG, PLAYER_CONFIG } from '../config.js';
import { normalizeModel } from './modelUtils.js';

//ai Modify - Buatkan dua tembok kiri dan kanan dengan celah pintu di tengah serta penghalang agar tidak bisa ditembus
function buildWalls(scene) {
  const { doorZ, doorHalfWidth, wallWidth, wallHeight, wallDepth } =
    BARRICADE_CONFIG;

  const wallGeo = new THREE.BoxGeometry(wallWidth, wallHeight, wallDepth);
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x3b4252,
    roughness: 0.9,
    metalness: 0.08,
  });

  const leftWall = new THREE.Mesh(wallGeo, wallMat);
  leftWall.position.set(
    -(doorHalfWidth + wallWidth / 2),
    wallHeight / 2,
    doorZ
  );
  scene.add(leftWall);

  const rightWall = new THREE.Mesh(wallGeo, wallMat);
  rightWall.position.set(
    doorHalfWidth + wallWidth / 2,
    wallHeight / 2,
    doorZ
  );
  scene.add(rightWall);

  // Collider AABB horizontal untuk mencegah pemain menembus tembok
  const wallColliders = [
    {
      minX: -(doorHalfWidth + wallWidth),
      maxX: -doorHalfWidth,
      minZ: doorZ - wallDepth / 2,
      maxZ: doorZ + wallDepth / 2,
    },
    {
      minX: doorHalfWidth,
      maxX: doorHalfWidth + wallWidth,
      minZ: doorZ - wallDepth / 2,
      maxZ: doorZ + wallDepth / 2,
    },
  ];

  return wallColliders;
}

//ai Modify - Pasang papan plank menempel di celah dua tembok dan tancapkan 4 paku di sudut-sudut papannya
export async function loadBarricade(scene) {
  const wallColliders = buildWalls(scene);
  const loader = new GLTFLoader();

  const { doorZ, wallDepth, doorHalfWidth, plankScale, nailSize, nailOffsets } =
    BARRICADE_CONFIG;

  const frontWallZ = doorZ + wallDepth / 2;
  const plankOriginZ = frontWallZ + 0.062 * plankScale;
  const plankOriginY = 0.08;

  // Cahaya sorot hangat pada papan & paku agar kepala paku terlihat jelas
  const doorLight = new THREE.PointLight(0xffe8c2, 3.2, 7, 1.4);
  doorLight.position.set(0, 2.25, frontWallZ + 1.15);
  scene.add(doorLight);

  const [plankGltf, nailGltf] = await Promise.all([
    loader.loadAsync(BARRICADE_CONFIG.plankPath),
    loader.loadAsync(BARRICADE_CONFIG.nailPath),
  ]);

  // Grup papan kayu terpasang di celah dua tembok
  const plankGroup = new THREE.Group();
  plankGroup.position.set(0, plankOriginY, plankOriginZ);

  const plankMesh = plankGltf.scene;
  plankMesh.scale.setScalar(plankScale);
  plankGroup.add(plankMesh);

  // Hitbox papan agar mudah diarahkan dengan crosshair
  const plankHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 2.2, 0.35),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  plankHitbox.position.set(0, 1.05, 0.08);
  plankGroup.add(plankHitbox);

  scene.add(plankGroup);

  // Siapkan 4 paku terpasang pada titik papan yang menempel ke dua tembok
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
      state: 'nailed', // 'nailed' | 'pulling' | 'removed'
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

  let plankState = 'mounted'; // 'mounted' | 'falling' | 'fallen'
  let fallAngularVel = 0;

  const raycaster = new THREE.Raycaster();
  const screenCenter = new THREE.Vector2(0, 0);
  const highlightVec = new THREE.Vector3();

  //ai Modify - Ambil paku berikutnya yang masih menempel di papan
  function getNextNailed() {
    return nails.find((n) => n.state === 'nailed') || null;
  }

  //ai Modify - Hitung sisa paku yang masih terpasang di papan
  function getRemainingCount() {
    return nails.filter((n) => n.state === 'nailed').length;
  }

  return {
    totalNails: nails.length,

    getRemainingNails: getRemainingCount,

    //ai Modify - Hitung jumlah paku yang sudah berhasil dicabut
    getPulledCount() {
      return nails.length - getRemainingCount();
    },

    //ai Modify - Cek apakah pintu papan sudah terbuka setelah paku dicabut
    isOpen() {
      return plankState !== 'mounted';
    },

    //ai Modify - Blokir jalan di celah tembok selama papan masih terpasang dan buka jalannya setelah papan jatuh
    getColliders() {
      if (plankState === 'mounted') {
        return [...wallColliders, doorCollider];
      }
      return wallColliders;
    },

    //ai Modify - Deteksi saat crowbar/crosshair diarahkan ke paku atau papan plank
    findTarget(camera) {
      if (plankState !== 'mounted') return null;

      raycaster.setFromCamera(screenCenter, camera);
      raycaster.far = PLAYER_CONFIG.interactDistance;

      // Prioritaskan paku yang tepat dibidik crosshair
      const nailHits = raycaster.intersectObjects(nailHitboxes, false);
      for (const hit of nailHits) {
        const entry = hit.object.userData.nailEntry;
        if (entry && entry.state === 'nailed') {
          return entry;
        }
      }

      // Jika crosshair mengarah ke papan, pilih paku terdekat yang masih tertancap
      const plankHits = raycaster.intersectObject(plankHitbox, false);
      if (plankHits.length > 0) {
        return getNextNailed();
      }

      // Fallback jarak dekat saat pemain berdiri menghadap papan pintu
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

    //ai Modify - Cabut paku satu per satu dan jatuhkan papan plank setelah ke-4 paku tercabut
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

    //ai Modify - Perbesar sedikit paku yang sedang dibidik crowbar agar terlihat interaktif
    setHighlightedNail(targetNail) {
      for (const nail of nails) {
        if (nail.state !== 'nailed') continue;
        const targetScale = nail === targetNail ? 1.24 : 1.0;
        highlightVec.setScalar(targetScale);
        nail.model.scale.lerp(highlightVec, 0.35);
      }
    },

    //ai Modify - Animasikan paku tertarik keluar lalu jatuh, dan jatuhkan papan ke lantai saat 4 paku habis
    update(deltaSeconds) {
      // Animasi paku dicabut keluar lalu jatuh ke lantai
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

      // Animasi papan kayu jatuh ke lantai setelah 4 paku tercabut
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
