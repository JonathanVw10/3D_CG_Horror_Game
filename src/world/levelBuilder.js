// AI GEN - Muat aset level_kit.glb, bake pencahayaan lampu atap ke lightmap, dan gabungkan geometri statis agar ringan tanpa artefak bayangan
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LEVEL_CONFIG } from '../config.js';
import { generateLevelLayout } from './mazeGenerator.js';
import { createLightmapBaker } from './lightmapBaker.js';

const WALL_SEGMENT_SCALE_Z =
  (LEVEL_CONFIG.cellSize - LEVEL_CONFIG.wallThickness) / LEVEL_CONFIG.cellSize;
// AI MOD - Ukuran chunk 16x16 meter (4x4 sel) agar kamera berjarak far 24m bisa melakukan frustum culling pada bagian labirin yang jauh
const CHUNK_SIZE = 16;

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

// AI GEN - Gabungkan beberapa instance template ke satu BufferGeometry statis beserta baking lightmap uv1
function buildMergedBakedGeometry(entries, baker, visibleAxesFilter) {
  const parts = [];
  let totalVerts = 0;
  let totalIndices = 0;

  const worldMat = new THREE.Matrix4();
  const instanceMat = new THREE.Matrix4();
  const normalMat = new THREE.Matrix3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const tmpPos = new THREE.Vector3();
  const tmpNorm = new THREE.Vector3();

  for (const entry of entries) {
    const { templateObj, transforms, meshFilter } = entry;
    templateObj.updateMatrixWorld(true);
    const invRoot = templateObj.matrixWorld.clone().invert();
    const relMatrix = new THREE.Matrix4();

    const subMeshes = [];
    templateObj.traverse((child) => {
      if (!child.isMesh) return;
      if (meshFilter && !meshFilter(child)) return;
      relMatrix.multiplyMatrices(invRoot, child.matrixWorld);
      subMeshes.push({
        geometry: child.geometry,
        relMatrix: relMatrix.clone(),
      });
    });

    for (const sub of subMeshes) {
      const geom = sub.geometry;
      const posAttr = geom.attributes.position;
      const normAttr = geom.attributes.normal;
      const uvAttr = geom.attributes.uv;
      const idxAttr = geom.index;

      for (let tIdx = 0; tIdx < transforms.length; tIdx += 1) {
        const t = transforms[tIdx];
        euler.set(t.rx || 0, t.ry || 0, t.rz || 0);
        quat.setFromEuler(euler);
        worldMat.compose(
          new THREE.Vector3(t.x, t.y, t.z),
          quat,
          new THREE.Vector3(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1)
        );
        instanceMat.multiplyMatrices(worldMat, sub.relMatrix);
        normalMat.getNormalMatrix(instanceMat);

        const uv1 = baker
          ? baker.bakeGeometryInstance(geom, instanceMat, visibleAxesFilter)
          : null;

        const vCount = posAttr.count;
        const posOut = new Float32Array(vCount * 3);
        const normOut = new Float32Array(vCount * 3);
        const uvOut = new Float32Array(vCount * 2);

        for (let i = 0; i < vCount; i += 1) {
          tmpPos
            .set(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i))
            .applyMatrix4(instanceMat);
          posOut[i * 3] = tmpPos.x;
          posOut[i * 3 + 1] = tmpPos.y;
          posOut[i * 3 + 2] = tmpPos.z;

          tmpNorm
            .set(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i))
            .applyMatrix3(normalMat)
            .normalize();
          normOut[i * 3] = tmpNorm.x;
          normOut[i * 3 + 1] = tmpNorm.y;
          normOut[i * 3 + 2] = tmpNorm.z;

          uvOut[i * 2] = uvAttr ? uvAttr.getX(i) : 0;
          uvOut[i * 2 + 1] = uvAttr ? uvAttr.getY(i) : 0;
        }

        const triIndices = [];
        if (idxAttr) {
          for (let i = 0; i < idxAttr.count; i += 1) {
            triIndices.push(idxAttr.getX(i) + totalVerts);
          }
        } else {
          for (let i = 0; i < vCount; i += 1) {
            triIndices.push(i + totalVerts);
          }
        }

        parts.push({ posOut, normOut, uvOut, uv1, triIndices });
        totalVerts += vCount;
        totalIndices += triIndices.length;
      }
    }
  }

  const merged = new THREE.BufferGeometry();
  const allPos = new Float32Array(totalVerts * 3);
  const allNorm = new Float32Array(totalVerts * 3);
  const allUv = new Float32Array(totalVerts * 2);
  const allUv1 = baker ? new Float32Array(totalVerts * 2) : null;
  const allIdx = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const p of parts) {
    allPos.set(p.posOut, vOffset * 3);
    allNorm.set(p.normOut, vOffset * 3);
    allUv.set(p.uvOut, vOffset * 2);
    if (allUv1 && p.uv1) {
      allUv1.set(p.uv1, vOffset * 2);
    }
    allIdx.set(p.triIndices, iOffset);
    vOffset += p.posOut.length / 3;
    iOffset += p.triIndices.length;
  }

  merged.setAttribute('position', new THREE.BufferAttribute(allPos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(allNorm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(allUv, 2));
  if (allUv1) {
    merged.setAttribute('uv1', new THREE.BufferAttribute(allUv1, 2));
  }
  merged.setIndex(new THREE.BufferAttribute(allIdx, 1));
  merged.computeBoundingSphere();

  return merged;
}

// AI GEN - Buat material hasil cloning dengan lightmap ter-bake dan haluskan normalScale Wall_Paint
function makeBakedMaterial(sourceMat, lightMapTex) {
  const mat = sourceMat.clone();
  mat.lightMap = lightMapTex;
  // AI FIX - Atur intensitas lightMap ke level horor yang redup agar tembok di dekat lampu tidak silau putih
  mat.lightMapIntensity = 1.15;
  if (mat.name === 'Wall_Paint' && mat.normalScale) {
    mat.normalScale.set(0.22, 0.22);
  }
  return mat;
}

// AI GEN - Buat indeks spasial 4x4m untuk daftar collider tembok agar pengecekan tabrakan pemain berjalan konstan O(1) tiap frame
function buildSpatialColliderGrid(colliders, bucketSize = 4) {
  const buckets = new Map();
  for (let i = 0; i < colliders.length; i += 1) {
    const box = colliders[i];
    const x0 = Math.floor(box.minX / bucketSize);
    const x1 = Math.floor(box.maxX / bucketSize);
    const z0 = Math.floor(box.minZ / bucketSize);
    const z1 = Math.floor(box.maxZ / bucketSize);
    for (let bx = x0; bx <= x1; bx += 1) {
      for (let bz = z0; bz <= z1; bz += 1) {
        const key = `${bx},${bz}`;
        let list = buckets.get(key);
        if (!list) {
          list = [];
          buckets.set(key, list);
        }
        list.push(box);
      }
    }
  }

  return function collidesAt(x, z, radius) {
    const gx0 = Math.floor((x - radius) / bucketSize);
    const gx1 = Math.floor((x + radius) / bucketSize);
    const gz0 = Math.floor((z - radius) / bucketSize);
    const gz1 = Math.floor((z + radius) / bucketSize);

    for (let gx = gx0; gx <= gx1; gx += 1) {
      for (let gz = gz0; gz <= gz1; gz += 1) {
        const list = buckets.get(`${gx},${gz}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i += 1) {
          const box = list[i];
          if (
            x + radius > box.minX &&
            x - radius < box.maxX &&
            z + radius > box.minZ &&
            z - radius < box.maxZ
          ) {
            return true;
          }
        }
      }
    }
    return false;
  };
}

// AI GEN - Bangun seluruh level 3D enclosed ke dalam scene lengkap dengan baking pencahayaan statis dan rig pintu keluar
export async function buildRandomizedLevel(
  scene,
  { seed = Date.now(), config = LEVEL_CONFIG } = {}
) {
  const layout = generateLevelLayout(config, seed);
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(config.kitPath);
  gltf.scene.updateMatrixWorld(true);
  const templates = getTemplateMap(gltf.scene);
  const baker = createLightmapBaker(layout);

  const levelGroup = new THREE.Group();
  levelGroup.name = 'GeneratedLevel';
  scene.add(levelGroup);

  // AI MOD - Kelompokkan transform lantai, atap, lampu, tembok, dan sudut ke dalam chunk 16x16m agar frustum culling efektif pada camera.far 24m
  const chunkMap = new Map();

  function getChunk(wx, wz) {
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const key = `${cx},${cz}`;
    let chunk = chunkMap.get(key);
    if (!chunk) {
      chunk = {
        floorTransforms: [],
        ceilingNormalTransforms: [],
        ceilingLampTransforms: [],
        wallTransforms: [],
        cornerTransforms: [],
      };
      chunkMap.set(key, chunk);
    }
    return chunk;
  }

  for (const cell of layout.cells) {
    const chunk = getChunk(cell.worldX, cell.worldZ);
    chunk.floorTransforms.push({ x: cell.worldX - 2, y: 0, z: cell.worldZ + 2 });
    const ceilingTransform = {
      x: cell.worldX - 2,
      y: config.wallHeight,
      z: cell.worldZ + 2,
    };
    if (cell.hasLamp) {
      chunk.ceilingLampTransforms.push(ceilingTransform);
    } else {
      chunk.ceilingNormalTransforms.push(ceilingTransform);
    }
  }

  for (const corner of layout.corners) {
    const chunk = getChunk(corner.x, corner.z);
    chunk.cornerTransforms.push({
      x: corner.x - 0.25,
      y: 0,
      z: corner.z + 0.25,
    });
  }

  const doorWalls = [];

  for (const wall of layout.walls) {
    if (wall.type === 'wall') {
      const chunk = getChunk(wall.x, wall.z);
      chunk.wallTransforms.push(
        wall.orientation === 'ns'
          ? {
              x: wall.x - 0.25,
              y: 0,
              z: wall.z + 1.75,
              ry: 0,
              sz: WALL_SEGMENT_SCALE_Z,
            }
          : {
              x: wall.x - 1.75,
              y: 0,
              z: wall.z - 0.25,
              ry: -Math.PI / 2,
              sz: WALL_SEGMENT_SCALE_Z,
            }
      );
    } else {
      doorWalls.push(wall);
    }
  }

  // AI MOD - Bake uv1 dan gabungkan geometri per chunk 16x16m agar mesh di luar bubble kabut dilewati oleh frustum culling
  const chunkGeoms = [];
  for (const chunk of chunkMap.values()) {
    const entry = {
      floorGeom:
        chunk.floorTransforms.length > 0
          ? buildMergedBakedGeometry(
              [
                {
                  templateObj: templates.Floor,
                  transforms: chunk.floorTransforms,
                },
              ],
              baker,
              (axis) => axis === 'py'
            )
          : null,
      ceilingGeom:
        chunk.ceilingNormalTransforms.length > 0 ||
        chunk.ceilingLampTransforms.length > 0
          ? buildMergedBakedGeometry(
              [
                {
                  templateObj: templates.Ceiling_Normal,
                  transforms: chunk.ceilingNormalTransforms,
                },
                {
                  templateObj: templates.Ceiling_Lamp,
                  transforms: chunk.ceilingLampTransforms,
                  meshFilter: (m) => m.material?.name === 'Ceiling_Tile',
                },
              ],
              baker,
              (axis) => axis === 'ny'
            )
          : null,
      lampGlowGeom:
        chunk.ceilingLampTransforms.length > 0
          ? buildMergedBakedGeometry(
              [
                {
                  templateObj: templates.Ceiling_Lamp,
                  transforms: chunk.ceilingLampTransforms,
                  meshFilter: (m) => m.material?.name === 'Lamp_Glow',
                },
              ],
              null,
              null
            )
          : null,
      wallAndCornersGeom:
        chunk.wallTransforms.length > 0 || chunk.cornerTransforms.length > 0
          ? buildMergedBakedGeometry(
              [
                {
                  templateObj: templates.Wall,
                  transforms: chunk.wallTransforms,
                },
                {
                  templateObj: templates.Corner_Piece,
                  transforms: chunk.cornerTransforms,
                },
              ],
              baker,
              null
            )
          : null,
    };
    chunkGeoms.push(entry);
  }

  // AI GEN - Siapkan juga geometri Door_Wall (barikade & pintu keluar) sebelum tekstur lightmap di-finalize
  const bakedDoorEntries = [];
  let exitDoorRig = null;

  for (const wall of doorWalls) {
    const doorWallObj = templates.Door_Wall.clone(true);
    if (wall.type === 'barricade') {
      const unusedDoor = doorWallObj.getObjectByName('Horror_Door');
      if (unusedDoor && unusedDoor.parent) {
        unusedDoor.parent.remove(unusedDoor);
      }
    }

    placeWallObject(doorWallObj, wall);
    levelGroup.add(doorWallObj);
    doorWallObj.updateMatrixWorld(true);

    const doorWallMesh = doorWallObj.isMesh
      ? doorWallObj
      : doorWallObj.getObjectByName('Door_Wall');
    if (doorWallMesh && doorWallMesh.geometry) {
      const clonedGeom = doorWallMesh.geometry.clone();
      const uv1 = baker.bakeGeometryInstance(
        clonedGeom,
        doorWallMesh.matrixWorld,
        (axis) => axis !== 'py'
      );
      clonedGeom.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
      doorWallMesh.geometry = clonedGeom;
      bakedDoorEntries.push(doorWallMesh);
    }

    if (wall.type === 'exit_door') {
      const horrorDoor = doorWallObj.getObjectByName('Horror_Door');
      exitDoorRig = {
        wall,
        wallObj: doorWallObj,
        horrorDoor,
        padlocks: {
          Padlock_Silver: horrorDoor?.getObjectByName('Padlock_Silver') || null,
          Padlock_Gold: horrorDoor?.getObjectByName('Padlock_Gold') || null,
          Padlock_Iron: horrorDoor?.getObjectByName('Padlock_Iron') || null,
        },
      };
    }
  }

  // AI GEN - Finalisasi tekstur lightmap DataTexture terlebih dahulu lalu pasang pada material sebelum mesh ditambahkan ke scene
  const lightMapTex = baker.finalizeTexture();

  const floorBaseMat = templates.Floor.material;
  const ceilingTileMat = templates.Ceiling_Normal.material;
  const lampGlowMat =
    templates.Ceiling_Lamp.children.find(
      (c) => c.isMesh && c.material?.name === 'Lamp_Glow'
    )?.material || templates.Ceiling_Lamp.children[1]?.material;
  const wallBaseMat = templates.Wall.material;

  const floorBakedMat = makeBakedMaterial(floorBaseMat, lightMapTex);
  const ceilingBakedMat = makeBakedMaterial(ceilingTileMat, lightMapTex);
  const wallBakedMat = makeBakedMaterial(wallBaseMat, lightMapTex);

  for (const chunk of chunkGeoms) {
    if (chunk.floorGeom) {
      levelGroup.add(new THREE.Mesh(chunk.floorGeom, floorBakedMat));
    }
    if (chunk.ceilingGeom) {
      levelGroup.add(new THREE.Mesh(chunk.ceilingGeom, ceilingBakedMat));
    }
    if (chunk.lampGlowGeom) {
      levelGroup.add(new THREE.Mesh(chunk.lampGlowGeom, lampGlowMat));
    }
    if (chunk.wallAndCornersGeom) {
      levelGroup.add(new THREE.Mesh(chunk.wallAndCornersGeom, wallBakedMat));
    }
  }

  for (const doorWallMesh of bakedDoorEntries) {
    doorWallMesh.material = wallBakedMat;
  }

  // AI MOD - Siapkan fungsi lookup tabrakan spasial O(1) agar pemain tidak memindai seluruh 380+ collider tiap frame
  const collidesAt = buildSpatialColliderGrid(layout.colliders, config.cellSize);

  return {
    layout,
    levelGroup,
    exitDoorRig,
    // AI GEN - Lampu atap kini sudah di-bake ke lightmap statis sehingga tidak perlu update cahaya dinamis tiap frame
    update() {},
    collidesAt,
    getColliders() {
      return layout.colliders;
    },
    getBounds() {
      return layout.bounds;
    },
  };
}
