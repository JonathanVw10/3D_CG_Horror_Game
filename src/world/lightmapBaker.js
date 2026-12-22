// AI GEN - Buat sistem baking lightmap statis 1024x1024 ke DataTexture (uv1) setelah generateLevelLayout selesai agar pencahayaan lampu atap ter-bake mulus tanpa tembus tembok dan tanpa shadow map
import * as THREE from 'three/webgpu';

const ATLAS_SIZE = 1024;
const SLOT_SIZE = 16;
const INNER_SIZE = 14;
const SLOTS_PER_ROW = ATLAS_SIZE / SLOT_SIZE;
const LAMP_BAKE_RANGE = 9.5;
const LAMP_BAKE_STRENGTH = 1.55;
const SPATIAL_BUCKET_SIZE = 4;

// AI GEN - Bangun indeks spasial 4x4m untuk daftar collider agar pengecekan halangan sinar raycast saat baking berlangsung sangat cepat
function buildColliderGrid(colliders) {
  const buckets = new Map();
  for (let i = 0; i < colliders.length; i += 1) {
    const box = colliders[i];
    const x0 = Math.floor(box.minX / SPATIAL_BUCKET_SIZE);
    const x1 = Math.floor(box.maxX / SPATIAL_BUCKET_SIZE);
    const z0 = Math.floor(box.minZ / SPATIAL_BUCKET_SIZE);
    const z1 = Math.floor(box.maxZ / SPATIAL_BUCKET_SIZE);
    for (let bx = x0; bx <= x1; bx += 1) {
      for (let bz = z0; bz <= z1; bz += 1) {
        const key = `${bx},${bz}`;
        let arr = buckets.get(key);
        if (!arr) {
          arr = [];
          buckets.set(key, arr);
        }
        arr.push(box);
      }
    }
  }
  return buckets;
}

// AI GEN - Uji apakah segmen garis 2D (ax, az) ke (bx, bz) terhalang oleh kotak collider tembok atau pintu tertutup
function isRayBlockedByWalls(ax, az, bx, bz, colliderBuckets, visitedBoxes) {
  const dx = bx - ax;
  const dz = bz - az;
  const minRayX = Math.min(ax, bx);
  const maxRayX = Math.max(ax, bx);
  const minRayZ = Math.min(az, bz);
  const maxRayZ = Math.max(az, bz);

  const gx0 = Math.floor(minRayX / SPATIAL_BUCKET_SIZE);
  const gx1 = Math.floor(maxRayX / SPATIAL_BUCKET_SIZE);
  const gz0 = Math.floor(minRayZ / SPATIAL_BUCKET_SIZE);
  const gz1 = Math.floor(maxRayZ / SPATIAL_BUCKET_SIZE);

  visitedBoxes.clear();

  for (let gx = gx0; gx <= gx1; gx += 1) {
    for (let gz = gz0; gz <= gz1; gz += 1) {
      const list = colliderBuckets.get(`${gx},${gz}`);
      if (!list) continue;

      for (let i = 0; i < list.length; i += 1) {
        const box = list[i];
        if (visitedBoxes.has(box)) continue;
        visitedBoxes.add(box);

        if (
          box.maxX <= minRayX ||
          box.minX >= maxRayX ||
          box.maxZ <= minRayZ ||
          box.minZ >= maxRayZ
        ) {
          continue;
        }

        let tMin = 0.01;
        let tMax = 0.99;

        if (Math.abs(dx) < 1e-6) {
          if (ax <= box.minX || ax >= box.maxX) continue;
        } else {
          const invDx = 1 / dx;
          let t1 = (box.minX - ax) * invDx;
          let t2 = (box.maxX - ax) * invDx;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
          }
          tMin = Math.max(tMin, t1);
          tMax = Math.min(tMax, t2);
          if (tMin > tMax) continue;
        }

        if (Math.abs(dz) < 1e-6) {
          if (az <= box.minZ || az >= box.maxZ) continue;
        } else {
          const invDz = 1 / dz;
          let t1 = (box.minZ - az) * invDz;
          let t2 = (box.maxZ - az) * invDz;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
          }
          tMin = Math.max(tMin, t1);
          tMax = Math.min(tMax, t2);
          if (tMin > tMax) continue;
        }

        return true;
      }
    }
  }

  return false;
}

// AI GEN - Hitung intensitas cahaya RGB hasil baking pada titik permukaan 3D terhadap seluruh lampu atap dengan cek halangan tembok
function sampleBakedIrradiance(
  wx,
  wy,
  wz,
  nx,
  ny,
  nz,
  lamps,
  colliderBuckets,
  visitedBoxes
) {
  let r = 0;
  let g = 0;
  let b = 0;

  const rayStartX = wx + nx * 0.06;
  const rayStartZ = wz + nz * 0.06;
  const isCeiling = ny < -0.5;

  for (let i = 0; i < lamps.length; i += 1) {
    const lamp = lamps[i];
    const lx = lamp.worldX;
    const ly = 3.8;
    const lz = lamp.worldZ;

    const dx = lx - wx;
    const dy = ly - wy;
    const dz = lz - wz;
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq > LAMP_BAKE_RANGE * LAMP_BAKE_RANGE || distSq < 1e-4) continue;

    const dist = Math.sqrt(distSq);
    if (
      isRayBlockedByWalls(
        rayStartX,
        rayStartZ,
        lx,
        lz,
        colliderBuckets,
        visitedBoxes
      )
    ) {
      continue;
    }

    const t = Math.max(0, 1 - dist / LAMP_BAKE_RANGE);
    const distAtten = (t * t) / (1 + 0.045 * dist * dist);

    let factor = 0;
    if (isCeiling) {
      // AI GEN - Berikan pantulan cahaya lembut pada atap di sekitar lampu yang terlihat langsung
      const ndotl = Math.max(0, (nx * dx + ny * dy + nz * dz) / dist);
      factor = (ndotl * 0.55 + 0.24 * t) * distAtten * 1.1;
    } else {
      const ndotl = Math.max(0, (nx * dx + ny * dy + nz * dz) / dist);
      if (ndotl <= 0) continue;
      factor = ndotl * distAtten * LAMP_BAKE_STRENGTH;
    }

    r += factor * 1.0;
    g += factor * 0.9;
    b += factor * 0.7;
  }

  return [Math.min(1, r), Math.min(1, g), Math.min(1, b)];
}

// AI GEN - Konversi nilai linear [0..1] ke byte sRGB [0..255] agar gradasi gelap bebas banding
function linearToSrgbByte(v) {
  const c = Math.max(0, Math.min(1, v));
  const srgb =
    c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(srgb * 255);
}

// AI GEN - Kelompokkan vertex geometri menurut 6 arah normal utama agar tiap sisi mendapat slot lightmap bersih
function analyzeGeometryFaceGroups(geom) {
  const posAttr = geom.attributes.position;
  const normAttr = geom.attributes.normal;
  const groups = new Map();

  for (let i = 0; i < posAttr.count; i += 1) {
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const az = Math.abs(nz);

    let axisKey;
    if (ax >= ay && ax >= az) {
      axisKey = nx >= 0 ? 'px' : 'nx';
    } else if (ay >= ax && ay >= az) {
      axisKey = ny >= 0 ? 'py' : 'ny';
    } else {
      axisKey = nz >= 0 ? 'pz' : 'nz';
    }

    if (!groups.has(axisKey)) {
      groups.set(axisKey, {
        axisKey,
        indices: [],
        uMin: Infinity,
        uMax: -Infinity,
        vMin: Infinity,
        vMax: -Infinity,
        normal: new THREE.Vector3(nx, ny, nz),
        samplePos: new THREE.Vector3(
          posAttr.getX(i),
          posAttr.getY(i),
          posAttr.getZ(i)
        ),
      });
    }

    const g = groups.get(axisKey);
    g.indices.push(i);
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const pz = posAttr.getZ(i);

    let uVal;
    let vVal;
    if (axisKey === 'px' || axisKey === 'nx') {
      uVal = pz;
      vVal = py;
    } else if (axisKey === 'py' || axisKey === 'ny') {
      uVal = px;
      vVal = pz;
    } else {
      uVal = px;
      vVal = py;
    }

    g.uMin = Math.min(g.uMin, uVal);
    g.uMax = Math.max(g.uMax, uVal);
    g.vMin = Math.min(g.vMin, vVal);
    g.vMax = Math.max(g.vMax, vVal);
  }

  return Array.from(groups.values());
}

// AI GEN - Buat baker atlas lightmap 1024x1024 dengan slot 16x16 (14x14 isi + padding 1 piksel) agar bebas bocor antar sisi
export function createLightmapBaker(layout) {
  const data = new Uint8Array(ATLAS_SIZE * ATLAS_SIZE * 4);
  for (let i = 3; i < data.length; i += 4) {
    data[i] = 255;
  }

  // AI GEN - Tambahkan collider pintu barikade dan pintu keluar tertutup agar cahaya spawn tidak tembus ke labirin/ruang keluar
  const bakeColliders = [
    ...layout.colliders,
    { minX: -0.55, maxX: 0.55, minZ: -5.275, maxZ: -4.725 },
    { minX: 5.75, maxX: 6.25, minZ: 0.45, maxZ: 1.55 },
  ];
  const colliderBuckets = buildColliderGrid(bakeColliders);
  const visitedBoxes = new Set();

  // AI GEN - Sisihkan slot 0 sebagai warna hitam (0,0,0) untuk sisi tersembunyi yang tidak terlihat pemain
  let nextSlot = 1;
  const maxSlots = SLOTS_PER_ROW * SLOTS_PER_ROW;

  function allocateSlot() {
    if (nextSlot >= maxSlots) {
      return 0;
    }
    const slot = nextSlot;
    nextSlot += 1;
    return slot;
  }

  function writeSlotUV(slot, u, v) {
    const sx = slot % SLOTS_PER_ROW;
    const sy = Math.floor(slot / SLOTS_PER_ROW);
    const minPx = sx * SLOT_SIZE + 1.5;
    const spanPx = INNER_SIZE - 1;
    const minPy = sy * SLOT_SIZE + 1.5;
    return [
      (minPx + u * spanPx) / ATLAS_SIZE,
      (minPy + v * spanPx) / ATLAS_SIZE,
    ];
  }

  // AI FIX - Geser titik sampel lantai/atap yang berada di dalam ketebalan tembok (0.25m) ke arah tengah sel agar tepi lantai di kaki tembok tidak menghitam
  function nudgeOutOfWalls(wx, wz, fcx, fcz) {
    const gx = Math.floor(wx / SPATIAL_BUCKET_SIZE);
    const gz = Math.floor(wz / SPATIAL_BUCKET_SIZE);
    const list = colliderBuckets.get(`${gx},${gz}`);
    if (!list) return [wx, wz];

    let x = wx;
    let z = wz;
    for (let i = 0; i < list.length; i += 1) {
      const b = list[i];
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
        const dx = fcx - x;
        const dz = fcz - z;
        const len = Math.hypot(dx, dz) || 1;
        x += (dx / len) * 0.28;
        z += (dz / len) * 0.28;
        break;
      }
    }
    return [x, z];
  }

  function bakeSlotRect(slot, w00, w10, w01, wn) {
    if (slot === 0) return;
    const sx = slot % SLOTS_PER_ROW;
    const sy = Math.floor(slot / SLOTS_PER_ROW);
    const baseX = sx * SLOT_SIZE;
    const baseY = sy * SLOT_SIZE;

    const eU = new THREE.Vector3().subVectors(w10, w00);
    const eV = new THREE.Vector3().subVectors(w01, w00);
    const fcx = w00.x + (eU.x + eV.x) * 0.5;
    const fcz = w00.z + (eU.z + eV.z) * 0.5;
    const isHorizontal = Math.abs(wn.y) > 0.5;

    for (let py = 0; py < SLOT_SIZE; py += 1) {
      const clampedY = Math.max(0, Math.min(INNER_SIZE - 1, py - 1));
      const tv = clampedY / (INNER_SIZE - 1);

      for (let px = 0; px < SLOT_SIZE; px += 1) {
        const clampedX = Math.max(0, Math.min(INNER_SIZE - 1, px - 1));
        const rawTu = clampedX / (INNER_SIZE - 1);
        const tu = isHorizontal ? rawTu : 0.02 + rawTu * 0.96;

        let wx = w00.x + eU.x * tu + eV.x * tv;
        const wy = w00.y + eU.y * tu + eV.y * tv;
        let wz = w00.z + eU.z * tu + eV.z * tv;

        if (isHorizontal) {
          [wx, wz] = nudgeOutOfWalls(wx, wz, fcx, fcz);
        }

        const [lr, lg, lb] = sampleBakedIrradiance(
          wx,
          wy,
          wz,
          wn.x,
          wn.y,
          wn.z,
          layout.lamps,
          colliderBuckets,
          visitedBoxes
        );

        const idx = ((baseY + py) * ATLAS_SIZE + (baseX + px)) * 4;
        data[idx] = linearToSrgbByte(lr);
        data[idx + 1] = linearToSrgbByte(lg);
        data[idx + 2] = linearToSrgbByte(lb);
        data[idx + 3] = 255;
      }
    }
  }

  function makeLocalPoint(axisKey, fixedPos, uVal, vVal) {
    if (axisKey === 'px' || axisKey === 'nx') {
      return new THREE.Vector3(fixedPos.x, vVal, uVal);
    }
    if (axisKey === 'py' || axisKey === 'ny') {
      return new THREE.Vector3(uVal, fixedPos.y, vVal);
    }
    return new THREE.Vector3(uVal, vVal, fixedPos.z);
  }

  const groupCache = new WeakMap();

  // AI GEN - Bake uv1 dan warna lightmap untuk satu buah geometri pada matriks dunia tertentu
  function bakeGeometryInstance(geom, worldMatrix, visibleAxesFilter) {
    let faceGroups = groupCache.get(geom);
    if (!faceGroups) {
      faceGroups = analyzeGeometryFaceGroups(geom);
      groupCache.set(geom, faceGroups);
    }

    const posAttr = geom.attributes.position;
    const uv1Array = new Float32Array(posAttr.count * 2);
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(worldMatrix);

    for (const fg of faceGroups) {
      const shouldBake = !visibleAxesFilter || visibleAxesFilter(fg.axisKey);
      const slot = shouldBake ? allocateSlot() : 0;

      const uSpan = Math.max(1e-5, fg.uMax - fg.uMin);
      const vSpan = Math.max(1e-5, fg.vMax - fg.vMin);

      if (slot !== 0) {
        const w00 = makeLocalPoint(
          fg.axisKey,
          fg.samplePos,
          fg.uMin,
          fg.vMin
        ).applyMatrix4(worldMatrix);
        const w10 = makeLocalPoint(
          fg.axisKey,
          fg.samplePos,
          fg.uMax,
          fg.vMin
        ).applyMatrix4(worldMatrix);
        const w01 = makeLocalPoint(
          fg.axisKey,
          fg.samplePos,
          fg.uMin,
          fg.vMax
        ).applyMatrix4(worldMatrix);
        const wn = fg.normal.clone().applyMatrix3(normalMatrix).normalize();
        bakeSlotRect(slot, w00, w10, w01, wn);
      }

      for (const vi of fg.indices) {
        const px = posAttr.getX(vi);
        const py = posAttr.getY(vi);
        const pz = posAttr.getZ(vi);
        let uVal;
        let vVal;
        if (fg.axisKey === 'px' || fg.axisKey === 'nx') {
          uVal = pz;
          vVal = py;
        } else if (fg.axisKey === 'py' || fg.axisKey === 'ny') {
          uVal = px;
          vVal = pz;
        } else {
          uVal = px;
          vVal = py;
        }
        const uNorm = (uVal - fg.uMin) / uSpan;
        const vNorm = (vVal - fg.vMin) / vSpan;
        const [au, av] = writeSlotUV(slot, uNorm, vNorm);
        uv1Array[vi * 2] = au;
        uv1Array[vi * 2 + 1] = av;
      }
    }

    return uv1Array;
  }

  // AI GEN - Buat DataTexture final yang terikat pada uv1 (channel = 1) tanpa mipmap antar slot
  function finalizeTexture() {
    const tex = new THREE.DataTexture(
      data,
      ATLAS_SIZE,
      ATLAS_SIZE,
      THREE.RGBAFormat
    );
    tex.channel = 1;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  return {
    bakeGeometryInstance,
    finalizeTexture,
    getSlotCount: () => nextSlot,
  };
}
