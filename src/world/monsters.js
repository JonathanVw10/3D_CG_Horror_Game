//OTHER - https://threejs.org/manual/#scenegraph
import * as THREE from 'three/webgpu';
import { MONSTER_CONFIGS } from '../config.js';

const STATE_TEXTURE_MAP = {
  idle: 'idle',
  patrol: 'walk',
  walk: 'walk',
  chase: 'chase',
  attack: 'attack',
  stunned: 'idle',
  despawned: 'idle',
};

//OTHER - https://threejs.org/docs/pages/TextureLoader.html
//OTHER - https://threejs.org/docs/pages/Loader.html
//OTHER - https://threejs.org/manual/#textures
//OTHER - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all
async function loadMonsterTextures(textureLoader, assets) {
  const stateKeys = ['idle', 'walk', 'chase', 'attack'];
  const textures = {};
  const requestCache = new Map();

  function loadTextureOnce(path) {
    if (!requestCache.has(path)) {
      const promise = textureLoader.loadAsync(path).then((texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        //OTHER - https://threejs.org/manual/#billboards
        texture.minFilter = THREE.LinearFilter;
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        return texture;
      });
      requestCache.set(path, promise);
    }
    return requestCache.get(path);
  }

  await Promise.all(
    stateKeys.map(async (key) => {
      const path = assets[key] || assets.default;
      if (!path) return;
      textures[key] = await loadTextureOnce(path);
    })
  );

  if (!textures.idle && assets.default) {
    textures.idle = await loadTextureOnce(assets.default);
  }

  return textures;
}

//OTHER - https://threejs.org/docs/pages/PlaneGeometry.html
//OTHER - https://threejs.org/docs/pages/MeshStandardMaterial.html
//OTHER - https://threejs.org/manual/#transparency
function createMonsterBillboard(width, height, initialTexture) {
  const geometry = new THREE.PlaneGeometry(width, height);
  const material = new THREE.MeshStandardMaterial({
    map: initialTexture,
    transparent: true,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.85,
    metalness: 0.05,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = height / 2;
  return { spriteMesh: mesh, spriteMaterial: material };
}

//OTHER - https://threejs.org/docs/pages/CylinderGeometry.html
//OTHER - https://threejs.org/docs/pages/MeshBasicMaterial.html
function createMonsterHitbox(radius, height) {
  const geometry = new THREE.CylinderGeometry(radius, radius, height, 8);
  const material = new THREE.MeshBasicMaterial({ visible: false });
  const hitbox = new THREE.Mesh(geometry, material);
  hitbox.position.y = height / 2;
  return hitbox;
}

//OTHER - https://threejs.org/docs/pages/Group.html
//OTHER - https://threejs.org/docs/pages/PointLight.html
//OTHER - https://threejs.org/docs/pages/Vector3.html
function createMonsterEntity(scene, config, textures) {
  const initialState = config.state || 'idle';
  const initialTextureKey = STATE_TEXTURE_MAP[initialState] || 'idle';
  const initialTexture = textures[initialTextureKey] || textures.idle;

  const width = config.size?.width ?? 2.0;
  const height = config.size?.height ?? 2.0;
  const colliderRadius = config.colliderRadius ?? 0.45;

  const container = new THREE.Group();
  container.name = `monster_${config.id}`;
  container.rotation.order = 'YXZ';
  container.position.set(
    config.position.x,
    config.position.y,
    config.position.z
  );

  if (config.rotation) {
    container.rotation.set(
      config.rotation.x || 0,
      config.rotation.y || 0,
      config.rotation.z || 0
    );
  }

  const { spriteMesh, spriteMaterial } = createMonsterBillboard(
    width,
    height,
    initialTexture
  );
  container.add(spriteMesh);

  const hitbox = createMonsterHitbox(colliderRadius, height);
  container.add(hitbox);

  const glowLight = new THREE.PointLight(
    config.glowColor ?? 0xdc2626,
    0.55,
    3.5,
    2
  );
  glowLight.position.set(0, height * 0.65, 0.35);
  container.add(glowLight);

  const isVisible = config.visible ?? true;
  container.visible = isVisible;
  scene.add(container);

  const spawnPos = config.spawnPosition || config.position;

  const monsterEntry = {
    id: config.id,
    name: config.name,
    type: config.type,
    label: config.label ?? config.name,
    config,
    container,
    spriteMesh,
    spriteMaterial,
    textures,
    hitbox,
    glowLight,
    position: container.position,
    spawnPosition: new THREE.Vector3(spawnPos.x, spawnPos.y, spawnPos.z),
    targetPosition: null,
    velocity: new THREE.Vector3(0, 0, 0),
    baseSpriteY: height / 2,
    state: initialState,
    active: config.active ?? true,
    visible: isVisible,
    stunTimer: 0,
    patrolIndex: 0,
    lastSeenPlayerPosition: null,
    distanceToPlayer: Infinity,
  };

  hitbox.userData.monsterEntry = monsterEntry;
  return monsterEntry;
}

//OTHER - https://threejs.org/docs/pages/TextureLoader.html
//OTHER - https://threejs.org/docs/pages/Raycaster.html
export async function loadMonsters(scene, onProgress) {
  const monsters = [];
  const hitboxes = [];
  const textureLoader = new THREE.TextureLoader();
  const raycaster = new THREE.Raycaster();
  const screenCenter = new THREE.Vector2(0, 0);
  const lookTarget = new THREE.Vector3();

  let loadedCount = 0;

  await Promise.all(
    MONSTER_CONFIGS.map(async (config) => {
      const textures = await loadMonsterTextures(textureLoader, config.assets);
      const monsterEntry = createMonsterEntity(scene, config, textures);

      monsters.push(monsterEntry);
      hitboxes.push(monsterEntry.hitbox);

      loadedCount += 1;
      if (onProgress) {
        onProgress(loadedCount, MONSTER_CONFIGS.length);
      }
    })
  );

  function resolveMonster(monsterOrId) {
    if (!monsterOrId) return null;
    if (typeof monsterOrId === 'string') {
      return (
        monsters.find((m) => m.id === monsterOrId || m.name === monsterOrId) ||
        null
      );
    }
    return monsterOrId;
  }

  function serializeMonsterData(monster) {
    if (!monster) return null;
    return {
      id: monster.id,
      name: monster.name,
      type: monster.type,
      label: monster.label,
      state: monster.state,
      active: monster.active,
      visible: monster.visible,
      position: {
        x: monster.position.x,
        y: monster.position.y,
        z: monster.position.z,
      },
      spawnPosition: {
        x: monster.spawnPosition.x,
        y: monster.spawnPosition.y,
        z: monster.spawnPosition.z,
      },
      rotationY: monster.container.rotation.y,
      patrolIndex: monster.patrolIndex,
      stunTimer: monster.stunTimer,
      distanceToPlayer: monster.distanceToPlayer,
      stats: { ...monster.config.stats },
    };
  }

  return {
    monsters,

    getMonsterById(id) {
      return monsters.find((m) => m.id === id) || null;
    },

    getMonsterByName(name) {
      return monsters.find((m) => m.name === name) || null;
    },

    getMonsterData(monsterOrId) {
      return serializeMonsterData(resolveMonster(monsterOrId));
    },

    getAllMonsterData() {
      return monsters.map(serializeMonsterData);
    },

    //OTHER - https://threejs.org/docs/pages/Object3D.html
    setPosition(monsterOrId, x, y, z) {
      const monster = resolveMonster(monsterOrId);
      if (!monster) return false;
      monster.container.position.set(x, y, z);
      return true;
    },

    //OTHER - https://threejs.org/manual/#how-to-update-things
    //OTHER - https://threejs.org/docs/pages/Material.html
    setState(monsterOrId, nextState) {
      const monster = resolveMonster(monsterOrId);
      if (!monster) return false;

      monster.state = nextState;
      if (nextState === 'stunned') {
        monster.stunTimer = monster.config.stats?.stunDuration ?? 3.0;
      }

      const textureKey = STATE_TEXTURE_MAP[nextState] || 'idle';
      const nextTexture = monster.textures[textureKey] || monster.textures.idle;
      if (nextTexture && monster.spriteMaterial.map !== nextTexture) {
        monster.spriteMaterial.map = nextTexture;
        monster.spriteMaterial.needsUpdate = true;
      }

      if (nextState === 'despawned') {
        monster.visible = false;
        monster.container.visible = false;
      }
      return true;
    },

    setVisible(monsterOrId, visible) {
      const monster = resolveMonster(monsterOrId);
      if (!monster) return false;
      monster.visible = Boolean(visible);
      monster.container.visible = monster.visible;
      return true;
    },

    setActive(monsterOrId, active) {
      const monster = resolveMonster(monsterOrId);
      if (!monster) return false;
      monster.active = Boolean(active);
      return true;
    },

    //OTHER - https://threejs.org/docs/pages/Vector3.html
    resetPosition(monsterOrId) {
      const monster = resolveMonster(monsterOrId);
      if (!monster) return false;
      monster.container.position.copy(monster.spawnPosition);
      monster.velocity.set(0, 0, 0);
      monster.targetPosition = null;
      monster.stunTimer = 0;
      monster.patrolIndex = 0;
      monster.visible = true;
      monster.container.visible = true;
      this.setState(monster, 'idle');
      return true;
    },

    //OTHER - https://threejs.org/docs/pages/Raycaster.html
    //OTHER - https://threejs.org/manual/#picking
    findTargetMonster(camera, maxDistance = 15) {
      raycaster.setFromCamera(screenCenter, camera);
      raycaster.far = maxDistance;

      const hits = raycaster.intersectObjects(hitboxes, false);
      for (const hit of hits) {
        const entry = hit.object.userData.monsterEntry;
        if (entry && entry.active && entry.visible) {
          return entry;
        }
      }
      return null;
    },

    //OTHER - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/hypot
    getDistanceToPoint(monsterOrId, point) {
      const monster = resolveMonster(monsterOrId);
      if (!monster || !point) return Infinity;
      return Math.hypot(
        point.x - monster.position.x,
        point.z - monster.position.z
      );
    },

    //OTHER - https://threejs.org/docs/pages/Object3D.html
    //OTHER - https://threejs.org/manual/#billboards
    update(deltaSeconds, elapsedSeconds, camera) {
      for (let i = 0; i < monsters.length; i += 1) {
        const monster = monsters[i];
        if (!monster.active || !monster.visible) continue;

        if (monster.stunTimer > 0) {
          monster.stunTimer = Math.max(0, monster.stunTimer - deltaSeconds);
          if (monster.stunTimer === 0 && monster.state === 'stunned') {
            this.setState(monster, 'idle');
          }
        }

        if (camera) {
          const dx = camera.position.x - monster.position.x;
          const dz = camera.position.z - monster.position.z;
          monster.distanceToPlayer = Math.hypot(dx, dz);

          if (monster.config.billboard) {
            lookTarget.set(
              camera.position.x,
              monster.container.position.y,
              camera.position.z
            );
            monster.container.lookAt(lookTarget);
          }
        }

        monster.spriteMesh.position.y =
          monster.baseSpriteY + Math.sin(elapsedSeconds * 1.8 + i) * 0.025;
      }
    },
  };
}
