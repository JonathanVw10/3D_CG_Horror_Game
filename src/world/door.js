// AI MOD - Hubungkan objek Horror_Door dan 3 gembok dari level_kit.glb ke sistem interaksi pintu horor
import * as THREE from 'three/webgpu';
import { DOOR_CONFIG, PADLOCK_CONFIGS, PLAYER_CONFIG } from '../config.js';

// AI MOD - Pasang interaksi pintu horor coklat dan 3 gembok berwarna menggunakan rig dari level_kit.glb
export function loadHorrorDoor(scene, externalRig) {
  if (!externalRig || !externalRig.horrorDoor) {
    throw new Error('Exit door rig dari level_kit.glb tidak ditemukan');
  }

  const wallX = externalRig.wall.x;
  const doorCenterZ = externalRig.wall.z;
  const { wallDepth } = DOOR_CONFIG;

  // AI FIX - Batasi jarak cahaya lampu horor di depan pintu agar tidak menembus daun pintu ke ruang keluar
  const doorLight = new THREE.PointLight(0xd8b48a, 1.6, 2.6, 1.7);
  doorLight.position.set(wallX - 1.1, 2.2, doorCenterZ);
  scene.add(doorLight);

  const hingePivot = externalRig.horrorDoor;
  const doorGroup = externalRig.horrorDoor;
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 2.43, 1.24),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.set(0, 1.215, 0.62);
  doorGroup.add(hitbox);

  // AI MOD - Hubungkan 3 gembok berwarna pada daun pintu dari level_kit.glb
  const padlocks = [];
  const padlockHitboxes = [];

  for (const cfg of PADLOCK_CONFIGS) {
    const padlockGroup = externalRig.padlocks?.[cfg.nodeName];
    if (!padlockGroup) {
      throw new Error(`Padlock "${cfg.nodeName}" tidak ditemukan di level_kit.glb`);
    }

    const padHitbox = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 6, 6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    padHitbox.position.set(0, 0.03, 0);
    padlockGroup.add(padHitbox);

    const entry = {
      config: cfg,
      group: padlockGroup,
      hitbox: padHitbox,
      // AI MOD - Status gembok ('locked' | 'unlocking' | 'removed')
      state: 'locked',
      unlockTimer: 0,
      velY: 0,
      baseY: padlockGroup.position.y,
    };

    padHitbox.userData.padlockEntry = entry;
    padlocks.push(entry);
    padlockHitboxes.push(padHitbox);
  }

  const doorCollider = {
    minX: wallX - wallDepth / 2,
    maxX: wallX + wallDepth / 2,
    minZ: doorCenterZ - 0.55,
    maxZ: doorCenterZ + 0.55,
  };

  let isOpen = false;
  let currentAngle = 0;
  let targetAngle = 0;
  let eerieTime = 0;

  const raycaster = new THREE.Raycaster();
  const screenCenter = new THREE.Vector2(0, 0);
  const highlightVec = new THREE.Vector3();
  // AI MOD - Siapkan vektor scratch agar findTarget pintu keluar bebas alokasi Vector3 tiap frame
  const camForward = new THREE.Vector3();
  const toDoor = new THREE.Vector3();

  // AI MOD - Hitung jumlah gembok yang masih terkunci di pintu
  function getLockedCount() {
    return padlocks.filter((p) => p.state === 'locked').length;
  }

  // AI MOD - Ambil gembok terkunci pertama (atau yang cocok dengan kunci yang dimiliki pemain)
  function findMatchingOrFirstLocked(ownedKeyIds) {
    if (ownedKeyIds && ownedKeyIds.size > 0) {
      const matched = padlocks.find(
        (p) => p.state === 'locked' && ownedKeyIds.has(p.config.keyId)
      );
      if (matched) return matched;
    }
    return padlocks.find((p) => p.state === 'locked') || null;
  }

  return {
    totalPadlocks: padlocks.length,

    getLockedCount,

    // AI MOD - Cek apakah pintu kayu sedang terbuka
    isOpen() {
      return isOpen;
    },

    // AI MOD - Kembalikan collider pintu jika pintu masih tertutup atau terkunci
    getColliders() {
      if (isOpen && Math.abs(currentAngle) > Math.PI / 4) {
        return [];
      }
      return [doorCollider];
    },

    // AI MOD - Deteksi apakah pemain membidik gembok spesifik atau pintu horor coklat
    findTarget(camera, ownedKeyIds) {
      raycaster.setFromCamera(screenCenter, camera);
      raycaster.far = PLAYER_CONFIG.interactDistance;

      if (getLockedCount() > 0) {
        const padHits = raycaster.intersectObjects(padlockHitboxes, false);
        for (const hit of padHits) {
          const entry = hit.object.userData.padlockEntry;
          if (entry && entry.state === 'locked') {
            return { kind: 'padlock', padlock: entry };
          }
        }
      }

      const doorHits = raycaster.intersectObject(hitbox, false);
      if (doorHits.length > 0) {
        if (getLockedCount() > 0) {
          return {
            kind: 'padlock',
            padlock: findMatchingOrFirstLocked(ownedKeyIds),
          };
        }
        return { kind: 'door' };
      }

      camera.getWorldDirection(camForward);
      camForward.y = 0;
      if (camForward.lengthSq() > 0) camForward.normalize();

      toDoor.set(wallX - camera.position.x, 0, doorCenterZ - camera.position.z);
      const dist = toDoor.length();
      if (dist <= 2.35 && dist > 0.01) {
        toDoor.normalize();
        if (camForward.dot(toDoor) >= 0.65) {
          if (getLockedCount() > 0) {
            return {
              kind: 'padlock',
              padlock: findMatchingOrFirstLocked(ownedKeyIds),
            };
          }
          return { kind: 'door' };
        }
      }

      return null;
    },

    // AI MOD - Buka satu gembok jika pemain memiliki kunci dengan warna yang sesuai
    unlockPadlock(padlockEntry) {
      if (!padlockEntry || padlockEntry.state !== 'locked') return false;
      padlockEntry.state = 'unlocking';
      padlockEntry.unlockTimer = 0;
      padlockEntry.velY = 0.3;
      return true;
    },

    // AI MOD - Sorot gembok yang sedang dibidik pemain
    setHighlightedPadlock(targetPadlock) {
      for (const pad of padlocks) {
        if (pad.state !== 'locked') continue;
        const scale = pad === targetPadlock ? 1.24 : 1.0;
        highlightVec.setScalar(scale);
        pad.group.scale.lerp(highlightVec, 0.35);
      }
    },

    // AI MOD - Buka atau tutup pintu coklat saat semua gembok sudah terbuka
    toggle() {
      if (getLockedCount() > 0) return false;
      isOpen = !isOpen;
      targetAngle = isOpen ? Math.PI / 2 : 0;
      return isOpen;
    },

    // AI MOD - Animasikan pembukaan gembok jatuh, engsel pintu berderit, serta kedipan lampu horor
    update(deltaSeconds) {
      eerieTime += deltaSeconds;

      // AI MOD - Animasi gembok yang baru dibuka: bergetar singkat lalu jatuh lepas dari pintu
      for (const pad of padlocks) {
        if (pad.state !== 'unlocking') continue;
        pad.unlockTimer += deltaSeconds;

        if (pad.unlockTimer < 0.25) {
          const t = pad.unlockTimer / 0.25;
          pad.group.position.y = pad.baseY + Math.sin(t * Math.PI) * 0.035;
          pad.group.rotation.z = Math.sin(t * Math.PI * 2) * 0.15;
        } else {
          pad.velY -= 9.5 * deltaSeconds;
          pad.group.position.y += pad.velY * deltaSeconds;
          pad.group.position.x -= 0.45 * deltaSeconds;
          pad.group.rotation.z += 4.2 * deltaSeconds;

          if (pad.group.position.y <= 0.06) {
            pad.state = 'removed';
            pad.group.visible = false;
            doorGroup.remove(pad.group);
          }
        }
      }

      // AI MOD - Kedipan halus lampu lorong di depan pintu horor
      const pulse = Math.sin(eerieTime * 7.3) * Math.sin(eerieTime * 19.1);
      doorLight.intensity = pulse > 0.72 ? 0.65 : 1.65;

      const diff = targetAngle - currentAngle;
      if (Math.abs(diff) < 0.002) {
        currentAngle = targetAngle;
      } else {
        currentAngle += diff * Math.min(1, deltaSeconds * 4.5);
      }

      // AI MOD - Getaran tipis berhantu sesaat setiap beberapa detik ketika pintu tertutup
      let rattle = 0;
      if (!isOpen && currentAngle === 0) {
        const cycle = eerieTime % 5.5;
        if (cycle < 0.25) {
          rattle = Math.sin(cycle * 55) * 0.005;
        }
      }

      hingePivot.rotation.y = currentAngle + rattle;
    },
  };
}
