// AI GEN - Buat generator layout labirin enclosed bergaya Pac-Man (memiliki loop, ruang terbuka sedang/besar, area spawn, barikade, dan pintu keluar) serta pengacakan lampu atap berjarak minimal ~2 blok
import { LEVEL_CONFIG } from '../config.js';

const DIRS = [
  { key: 'N', dx: 0, dz: -1, opp: 'S' },
  { key: 'S', dx: 0, dz: 1, opp: 'N' },
  { key: 'E', dx: 1, dz: 0, opp: 'W' },
  { key: 'W', dx: -1, dz: 0, opp: 'E' },
];

// AI GEN - Buat fungsi PRNG deterministik berbasis seed agar layout labirin bisa direproduksi lewat parameter ?seed=
export function createSeededRng(seed) {
  let state = (Number(seed) || 1) >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// AI GEN - Acak urutan elemen array di tempat menggunakan algoritma Fisher-Yates
function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function cellKey(gx, gz) {
  return `${gx},${gz}`;
}

// AI GEN - Bangun data sel grid 4x4 meter beserta koordinat dunia dan batas temboknya
function makeCell(gx, gz, zone, config) {
  const half = config.cellSize / 2;
  return {
    gx,
    gz,
    key: cellKey(gx, gz),
    zone,
    roomId: null,
    hasLamp: false,
    worldX: gx * config.cellSize,
    // AI MOD - Geser +1 meter pada sumbu Z agar sel spawn (0,0) mencakup Z [-1, 3] dan batas utaranya tepat di Z=-5 untuk barikade
    worldZ: gz * config.cellSize + 1,
    minX: gx * config.cellSize - half,
    maxX: gx * config.cellSize + half,
    minZ: gz * config.cellSize + 1 - half,
    maxZ: gz * config.cellSize + 1 + half,
    open: { N: false, S: false, E: false, W: false },
  };
}

// AI GEN - Buka akses jalan dua arah antara dua sel grid yang bertetangga
function openPassage(cellMap, a, dirKey) {
  const dir = DIRS.find((d) => d.key === dirKey);
  if (!dir) return false;
  const b = cellMap.get(cellKey(a.gx + dir.dx, a.gz + dir.dz));
  if (!b) return false;
  a.open[dir.key] = true;
  b.open[dir.opp] = true;
  return true;
}

// AI MOD - Perluas generator ruangan untuk mengukir ruang terbuka besar dan sedang di dalam labirin yang lebih luas
function carveMediumRooms(cellMap, config, rng) {
  const {
    mazeMinX,
    mazeMaxX,
    mazeMinZ,
    mazeMaxZ,
    minMediumRooms,
    maxMediumRooms,
  } = config;

  const targetRooms =
    minMediumRooms +
    Math.floor(rng() * (maxMediumRooms - minMediumRooms + 1));
  const rooms = [];
  const largeCandidates = [];
  const mediumCandidates = [];

  const largeSizes = [
    { w: 4, h: 3 },
    { w: 3, h: 4 },
    { w: 3, h: 3 },
  ];
  const mediumSizes = [
    { w: 3, h: 2 },
    { w: 2, h: 3 },
    { w: 2, h: 2 },
  ];

  function collectCandidates(sizes, outList) {
    for (const size of sizes) {
      for (let x = mazeMinX; x <= mazeMaxX - size.w + 1; x += 1) {
        for (let z = mazeMinZ; z <= mazeMaxZ - size.h + 1; z += 1) {
          // AI GEN - Pertahankan sel pintu masuk barikade (0, -2) tetap berupa lorong sempit
          const coversEntry =
            x <= 0 && x + size.w - 1 >= 0 && z <= -2 && z + size.h - 1 >= -2;
          if (coversEntry) continue;
          outList.push({ x, z, w: size.w, h: size.h });
        }
      }
    }
    shuffleInPlace(outList, rng);
  }

  collectCandidates(largeSizes, largeCandidates);
  collectCandidates(mediumSizes, mediumCandidates);

  function tryPlaceRoom(cand) {
    // AI GEN - Sisakan jarak minimal 1 sel lorong di antara ruangan terbuka agar tidak menyatu menjadi satu kotak kosong besar
    const overlapsExisting = rooms.some(
      (r) =>
        cand.x <= r.x + r.w &&
        cand.x + cand.w >= r.x &&
        cand.z <= r.z + r.h &&
        cand.z + cand.h >= r.z
    );
    if (overlapsExisting) return false;

    const roomId = rooms.length + 1;
    const roomCells = [];
    for (let gx = cand.x; gx < cand.x + cand.w; gx += 1) {
      for (let gz = cand.z; gz < cand.z + cand.h; gz += 1) {
        const cell = cellMap.get(cellKey(gx, gz));
        cell.zone = 'room';
        cell.roomId = roomId;
        roomCells.push(cell);
      }
    }

    for (const cell of roomCells) {
      if (cell.gx + 1 < cand.x + cand.w) openPassage(cellMap, cell, 'E');
      if (cell.gz + 1 < cand.z + cand.h) openPassage(cellMap, cell, 'S');
    }

    rooms.push({ id: roomId, ...cand, cells: roomCells });
    return true;
  }

  // AI MOD - Tempatkan 1-2 ruang terbuka besar terlebih dahulu lalu lengkapi dengan ruang terbuka sedang
  const largeTarget = 1 + Math.floor(rng() * 2);
  let largePlaced = 0;
  for (const cand of largeCandidates) {
    if (largePlaced >= largeTarget || rooms.length >= targetRooms) break;
    if (tryPlaceRoom(cand)) largePlaced += 1;
  }

  for (const cand of mediumCandidates) {
    if (rooms.length >= targetRooms) break;
    tryPlaceRoom(cand);
  }

  return rooms;
}

// AI MOD - Hitung jumlah jalur terbuka pada sel labirin untuk mendeteksi jalan buntu
function countMazeExits(cellMap, cell) {
  let count = 0;
  for (const d of DIRS) {
    if (!cell.open[d.key]) continue;
    const nb = cellMap.get(cellKey(cell.gx + d.dx, cell.gz + d.dz));
    if (nb && (nb.zone === 'maze' || nb.zone === 'room')) {
      count += 1;
    }
  }
  return count;
}

// AI MOD - Cek apakah suatu blok 2x2 di luar ruang terbuka akan menjadi ruang kosong tanpa tiang pemisah
function is2x2SquareFullyOpen(cellMap, x0, z0, pendingA, pendingB) {
  const tl = cellMap.get(cellKey(x0, z0));
  const tr = cellMap.get(cellKey(x0 + 1, z0));
  const bl = cellMap.get(cellKey(x0, z0 + 1));
  const br = cellMap.get(cellKey(x0 + 1, z0 + 1));
  if (!tl || !tr || !bl || !br) return false;

  const group = [tl, tr, bl, br];
  if (group.some((c) => c.zone !== 'maze' && c.zone !== 'room')) return false;

  // AI MOD - Abaikan blok 2x2 yang memang bagian dalam ruang terbuka yang sama
  if (
    tl.roomId !== null &&
    group.every((c) => c.roomId === tl.roomId)
  ) {
    return false;
  }

  function hasEdge(u, v, dirKey) {
    if (u.open[dirKey]) return true;
    return (
      (u === pendingA && v === pendingB) ||
      (u === pendingB && v === pendingA)
    );
  }

  return (
    hasEdge(tl, tr, 'E') &&
    hasEdge(tl, bl, 'S') &&
    hasEdge(tr, br, 'S') &&
    hasEdge(bl, br, 'E')
  );
}

// AI MOD - Cegah pembukaan dinding yang secara tidak sengaja membentuk area terbuka 2x2 di jalur lorong Pac-Man
function wouldCreate2x2Opening(cellMap, a, b) {
  if (a.gx === b.gx) {
    const zTop = Math.min(a.gz, b.gz);
    return (
      is2x2SquareFullyOpen(cellMap, a.gx - 1, zTop, a, b) ||
      is2x2SquareFullyOpen(cellMap, a.gx, zTop, a, b)
    );
  }
  const xLeft = Math.min(a.gx, b.gx);
  return (
    is2x2SquareFullyOpen(cellMap, xLeft, a.gz - 1, a, b) ||
    is2x2SquareFullyOpen(cellMap, xLeft, a.gz, a, b)
  );
}

// AI MOD - Ukir lorong labirin bergaya Pac-Man dengan menghilangkan jalan buntu, menambah banyak loop, dan membuka beberapa pintu masuk ke setiap ruang terbuka
function carveMazeCorridors(cellMap, rooms, config, rng) {
  const entryCell = cellMap.get(cellKey(0, -2));
  const visited = new Set();
  const roomMap = new Map(rooms.map((r) => [r.id, r]));

  function markVisited(cell) {
    if (cell.roomId !== null) {
      const room = roomMap.get(cell.roomId);
      for (const rc of room.cells) visited.add(rc.key);
      return room.cells;
    }
    visited.add(cell.key);
    return [cell];
  }

  function getFrontierNeighbors(groupCells) {
    const options = [];
    for (const src of groupCells) {
      for (const d of DIRS) {
        const nb = cellMap.get(cellKey(src.gx + d.dx, src.gz + d.dz));
        if (!nb) continue;
        if (nb.zone !== 'maze' && nb.zone !== 'room') continue;
        if (visited.has(nb.key)) continue;
        options.push({ src, nb, dir: d.key });
      }
    }
    return options;
  }

  const stack = [markVisited(entryCell)];

  while (stack.length > 0) {
    const currentGroup = stack[stack.length - 1];
    const options = getFrontierNeighbors(currentGroup);

    if (options.length === 0) {
      stack.pop();
      continue;
    }

    const pick = options[Math.floor(rng() * options.length)];
    openPassage(cellMap, pick.src, pick.dir);
    stack.push(markVisited(pick.nb));
  }

  // AI MOD - Tahap loop Pac-Man 1: sambungkan semua sel jalan buntu (minimal 2 jalur keluar) tanpa merusak bentuk lorong
  const mazeCells = Array.from(cellMap.values()).filter(
    (c) => c.zone === 'maze'
  );
  shuffleInPlace(mazeCells, rng);

  for (const cell of mazeCells) {
    if (countMazeExits(cellMap, cell) >= 2) continue;

    const closedNeighbors = [];
    for (const d of DIRS) {
      if (cell.open[d.key]) continue;
      const nb = cellMap.get(cellKey(cell.gx + d.dx, cell.gz + d.dz));
      if (!nb || (nb.zone !== 'maze' && nb.zone !== 'room')) continue;
      closedNeighbors.push({
        dir: d.key,
        nb,
        makesBlob: wouldCreate2x2Opening(cellMap, cell, nb),
        nbExits: countMazeExits(cellMap, nb),
      });
    }
    if (closedNeighbors.length === 0) continue;

    shuffleInPlace(closedNeighbors, rng);
    closedNeighbors.sort((a, b) => {
      if (a.makesBlob !== b.makesBlob) return a.makesBlob ? 1 : -1;
      return a.nbExits - b.nbExits;
    });

    openPassage(cellMap, cell, closedNeighbors[0].dir);
  }

  // AI MOD - Tahap loop Pac-Man 2: tambah jalur pintas memutar di sekeliling blok tembok agar terbentuk banyak loop
  const extraEdges = [];
  for (const cell of cellMap.values()) {
    if (cell.zone !== 'maze' && cell.zone !== 'room') continue;
    for (const dirKey of ['E', 'S']) {
      if (cell.open[dirKey]) continue;
      const d = DIRS.find((item) => item.key === dirKey);
      const nb = cellMap.get(cellKey(cell.gx + d.dx, cell.gz + d.dz));
      if (!nb || (nb.zone !== 'maze' && nb.zone !== 'room')) continue;
      if (cell.roomId !== null && cell.roomId === nb.roomId) continue;
      extraEdges.push({ cell, nb, dirKey });
    }
  }
  shuffleInPlace(extraEdges, rng);

  for (const edge of extraEdges) {
    if (wouldCreate2x2Opening(cellMap, edge.cell, edge.nb)) continue;
    if (rng() < config.corridorLoopChance) {
      openPassage(cellMap, edge.cell, edge.dirKey);
    }
  }

  // AI MOD - Pastikan setiap ruang terbuka memiliki 2-3 pintu masuk dari lorong agar menjadi penghubung antar loop
  for (const room of rooms) {
    const doorwayEdges = [];
    let currentEntrances = 0;

    for (const rc of room.cells) {
      for (const d of DIRS) {
        const nb = cellMap.get(cellKey(rc.gx + d.dx, rc.gz + d.dz));
        if (!nb || (nb.zone !== 'maze' && nb.zone !== 'room')) continue;
        if (nb.roomId === room.id) continue;
        if (rc.open[d.key]) {
          currentEntrances += 1;
        } else {
          doorwayEdges.push({ src: rc, nb, dir: d.key });
        }
      }
    }

    const desiredEntrances = room.w * room.h >= 9 ? 3 : 2;
    shuffleInPlace(doorwayEdges, rng);
    for (const edge of doorwayEdges) {
      if (currentEntrances >= desiredEntrances) break;
      if (wouldCreate2x2Opening(cellMap, edge.src, edge.nb)) continue;
      openPassage(cellMap, edge.src, edge.dir);
      currentEntrances += 1;
    }
  }
}

// AI GEN - Acak posisi lampu atap (Ceiling_Lamp) sambil menjaga jarak minimum antar lampu sekitar 2 blok
function assignCeilingLamps(cellMap, config, rng) {
  const minDist = config.minLampDistanceCells;
  const lamps = [];

  function canPlaceLamp(cell) {
    return lamps.every(
      (lamp) => Math.hypot(cell.gx - lamp.gx, cell.gz - lamp.gz) >= minDist
    );
  }

  // AI GEN - Pasang satu lampu di bagian tengah area spawn agar item dan barikade selalu terlihat jelas
  const spawnLamp = cellMap.get(cellKey(0, -1));
  if (spawnLamp) {
    spawnLamp.hasLamp = true;
    lamps.push(spawnLamp);
  }

  const remaining = Array.from(cellMap.values()).filter(
    (c) => !c.hasLamp && c.zone !== 'exit'
  );
  shuffleInPlace(remaining, rng);

  for (const cell of remaining) {
    if (canPlaceLamp(cell)) {
      cell.hasLamp = true;
      lamps.push(cell);
    }
  }

  return lamps;
}

// AI GEN - Kumpulkan seluruh segmen tembok, slot pintu barikade/keluar, pilar sudut, dan kotak collider AABB tanpa duplikasi
function buildWallSegmentsAndCorners(cellMap, config) {
  const half = config.cellSize / 2;
  const wallT = config.wallThickness;
  const halfT = wallT / 2;
  // AI GEN - Setengah lebar bukaan bersih pintu pada Door_Wall berskala 0.875 (~1.10 meter)
  const doorwayOpeningHalf = 0.55;

  const segments = [];
  const segmentSeen = new Set();
  const cornerMap = new Map();
  const colliders = [];

  function registerCorner(vx, vz) {
    const k = `${vx.toFixed(3)},${vz.toFixed(3)}`;
    if (!cornerMap.has(k)) {
      cornerMap.set(k, { x: vx, z: vz });
      colliders.push({
        minX: vx - halfT,
        maxX: vx + halfT,
        minZ: vz - halfT,
        maxZ: vz + halfT,
      });
    }
  }

  function addSegment(type, orientation, cx, cz) {
    const id = `${orientation}:${cx.toFixed(3)},${cz.toFixed(3)}`;
    if (segmentSeen.has(id)) return;
    segmentSeen.add(id);
    segments.push({ type, orientation, x: cx, z: cz });

    if (orientation === 'ns') {
      registerCorner(cx, cz - half);
      registerCorner(cx, cz + half);
      if (type === 'wall') {
        colliders.push({
          minX: cx - halfT,
          maxX: cx + halfT,
          minZ: cz - half + halfT,
          maxZ: cz + half - halfT,
        });
      } else {
        // AI GEN - Buat collider tembok kiri-kanan yang mengapit celah pintu
        colliders.push(
          {
            minX: cx - halfT,
            maxX: cx + halfT,
            minZ: cz - half + halfT,
            maxZ: cz - doorwayOpeningHalf,
          },
          {
            minX: cx - halfT,
            maxX: cx + halfT,
            minZ: cz + doorwayOpeningHalf,
            maxZ: cz + half - halfT,
          }
        );
      }
    } else {
      registerCorner(cx - half, cz);
      registerCorner(cx + half, cz);
      if (type === 'wall') {
        colliders.push({
          minX: cx - half + halfT,
          maxX: cx + half - halfT,
          minZ: cz - halfT,
          maxZ: cz + halfT,
        });
      } else {
        colliders.push(
          {
            minX: cx - half + halfT,
            maxX: cx - doorwayOpeningHalf,
            minZ: cz - halfT,
            maxZ: cz + halfT,
          },
          {
            minX: cx + doorwayOpeningHalf,
            maxX: cx + half - halfT,
            minZ: cz - halfT,
            maxZ: cz + halfT,
          }
        );
      }
    }
  }

  for (const cell of cellMap.values()) {
    // AI GEN - Cek dan tambahkan tembok sisi utara sel jika tertutup
    if (!cell.open.N) {
      const isBarricade = cell.gx === 0 && cell.gz === -1;
      addSegment(
        isBarricade ? 'barricade' : 'wall',
        'ew',
        cell.worldX,
        cell.minZ
      );
    }
    // AI GEN - Cek dan tambahkan tembok sisi selatan sel jika tertutup
    if (!cell.open.S) {
      const isBarricade = cell.gx === 0 && cell.gz === -2;
      addSegment(
        isBarricade ? 'barricade' : 'wall',
        'ew',
        cell.worldX,
        cell.maxZ
      );
    }
    // AI GEN - Cek dan tambahkan tembok sisi barat sel jika tertutup
    if (!cell.open.W) {
      const isExit = cell.gx === 2 && cell.gz === 0;
      addSegment(
        isExit ? 'exit_door' : 'wall',
        'ns',
        cell.minX,
        cell.worldZ
      );
    }
    // AI GEN - Cek dan tambahkan tembok sisi timur sel jika tertutup
    if (!cell.open.E) {
      const isExit = cell.gx === 1 && cell.gz === 0;
      addSegment(
        isExit ? 'exit_door' : 'wall',
        'ns',
        cell.maxX,
        cell.worldZ
      );
    }
  }

  return {
    walls: segments,
    corners: Array.from(cornerMap.values()),
    colliders,
  };
}

// AI GEN - Bangun layout level enclosed lengkap berisi area spawn, barikade, labirin loop + ruang terbuka, ruang keluar, dan posisi lampu acak
export function generateLevelLayout(
  config = LEVEL_CONFIG,
  seed = Date.now()
) {
  const rng = createSeededRng(seed);
  const cellMap = new Map();

  // AI GEN - Bangun area spawn (3 x 2 sel: gx di [-1..1], gz di [-1..0])
  for (let gx = config.spawnMinX; gx <= config.spawnMaxX; gx += 1) {
    for (let gz = config.spawnMinZ; gz <= config.spawnMaxZ; gz += 1) {
      const cell = makeCell(gx, gz, 'spawn', config);
      cellMap.set(cell.key, cell);
    }
  }
  for (let gx = config.spawnMinX; gx <= config.spawnMaxX; gx += 1) {
    for (let gz = config.spawnMinZ; gz <= config.spawnMaxZ; gz += 1) {
      const cell = cellMap.get(cellKey(gx, gz));
      if (gx < config.spawnMaxX) openPassage(cellMap, cell, 'E');
      if (gz < config.spawnMaxZ) openPassage(cellMap, cell, 'S');
    }
  }

  // AI GEN - Bangun area labirin utama yang terhubung ke area spawn lewat barikade
  for (let gx = config.mazeMinX; gx <= config.mazeMaxX; gx += 1) {
    for (let gz = config.mazeMinZ; gz <= config.mazeMaxZ; gz += 1) {
      const cell = makeCell(gx, gz, 'maze', config);
      cellMap.set(cell.key, cell);
    }
  }

  // AI GEN - Bangun ruang keluar tertutup di balik pintu keluar timur (2, 0)
  const exitCell = makeCell(config.spawnMaxX + 1, 0, 'exit', config);
  cellMap.set(exitCell.key, exitCell);

  // AI MOD - Ukir ruang terbuka dan lorong labirin bergaya Pac-Man
  const rooms = carveMediumRooms(cellMap, config, rng);
  carveMazeCorridors(cellMap, rooms, config, rng);

  // AI GEN - Acak penempatan lampu atap berjarak minimal minLampDistanceCells
  const lamps = assignCeilingLamps(cellMap, config, rng);

  // AI GEN - Bangun daftar tembok, slot pintu, pilar sudut, dan collider AABB
  const { walls, corners, colliders } = buildWallSegmentsAndCorners(
    cellMap,
    config
  );

  const cells = Array.from(cellMap.values());
  const bounds = {
    minX: Math.min(...cells.map((c) => c.minX)) + config.wallThickness / 2,
    maxX: Math.max(...cells.map((c) => c.maxX)) - config.wallThickness / 2,
    minZ: Math.min(...cells.map((c) => c.minZ)) + config.wallThickness / 2,
    maxZ: Math.max(...cells.map((c) => c.maxZ)) - config.wallThickness / 2,
  };

  const barricadeWall = walls.find((w) => w.type === 'barricade') || null;
  const exitDoorWall = walls.find((w) => w.type === 'exit_door') || null;

  return {
    seed,
    cells,
    cellMap,
    rooms,
    lamps,
    walls,
    corners,
    colliders,
    bounds,
    barricadeWall,
    exitDoorWall,
  };
}
