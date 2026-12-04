// Infinite Procedural Backrooms Chunk Engine (Mobile 60 FPS Optimized)
window.BackroomsWorld = (function () {
  const CHUNK_SIZE = 16;
  const CELL_SIZE = 4;
  const WALL_H = 3.8;
  const ACTIVE_RADIUS = 2; // 5x5 = 25 active chunks

  let scene = null;
  let worldSeed = 1337;
  const chunks = new Map(); // key "cx,cz" -> chunkData

  // Shared materials
  let mats = null;
  let sharedGeos = null;

  function hash2D(seed, x, z) {
    let h = seed ^ Math.imul(x, 374761393) ^ Math.imul(z, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  }

  function makeRng(seedNum) {
    let a = seedNum >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Merge an array of { x, y, z, w, h, d } boxes into 1 BufferGeometry (huge mobile FPS boost)
  function mergeBoxes(specs) {
    const count = specs.length;
    if (count === 0) return null;
    const base = new THREE.BoxGeometry(1, 1, 1);
    const bPos = base.attributes.position.array;
    const bNorm = base.attributes.normal.array;
    const bUv = base.attributes.uv.array;
    const bIdx = base.index.array;

    const vPerBox = bPos.length / 3; // 24
    const iPerBox = bIdx.length;     // 36

    const pos = new Float32Array(count * vPerBox * 3);
    const norm = new Float32Array(count * vPerBox * 3);
    const uv = new Float32Array(count * vPerBox * 2);
    const idx = new Uint16Array(count * iPerBox);

    for (let k = 0; k < count; k++) {
      const s = specs[k];
      const vOff = k * vPerBox;
      for (let i = 0; i < vPerBox; i++) {
        const i3 = i * 3;
        const d3 = (vOff + i) * 3;
        pos[d3] = bPos[i3] * s.w + s.x;
        pos[d3 + 1] = bPos[i3 + 1] * s.h + s.y;
        pos[d3 + 2] = bPos[i3 + 2] * s.d + s.z;

        norm[d3] = bNorm[i3];
        norm[d3 + 1] = bNorm[i3 + 1];
        norm[d3 + 2] = bNorm[i3 + 2];

        const i2 = i * 2;
        const d2 = (vOff + i) * 2;
        // Scale UVs lightly so walls don't look stretched
        const uScale = Math.max(s.w, s.d) * 0.35;
        uv[d2] = bUv[i2] * Math.max(1, uScale);
        uv[d2 + 1] = bUv[i2 + 1];
      }
      const iOff = k * iPerBox;
      for (let i = 0; i < iPerBox; i++) {
        idx[iOff + i] = bIdx[i] + vOff;
      }
    }

    base.dispose();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    return geo;
  }

  function init(threeScene, seed) {
    scene = threeScene;
    worldSeed = seed || 1337;

    const T = window.BackroomsTextures;
    mats = {
      wallClassic: new THREE.MeshLambertMaterial({ map: T.wallClassic() }),
      wallDisco: new THREE.MeshLambertMaterial({ map: T.wallDisco(), emissive: 0x220033 }),
      wallWar: new THREE.MeshLambertMaterial({ map: T.wallWar() }),
      wallGlitch: new THREE.MeshLambertMaterial({ map: T.wallGlitch(), emissive: 0x052820 }),
      floor: new THREE.MeshLambertMaterial({ map: T.floorCarpet() }),
      ceiling: new THREE.MeshLambertMaterial({
        map: T.ceilingTiles(),
        emissive: 0xfff8d0,
        emissiveIntensity: 0.32
      }),
      warSkyCeiling: new THREE.MeshBasicMaterial({ color: 0x3b6cb7 }),
      table: new THREE.MeshLambertMaterial({ map: T.tableWood() }),
      sandbag: new THREE.MeshLambertMaterial({ color: 0x9c8b62 })
    };

    sharedGeos = {
      plane: new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE)
    };
  }

  function setSeed(newSeed) {
    if (worldSeed === newSeed) return;
    worldSeed = newSeed;
    clearAll();
  }

  function setCeilingGlow(level) {
    if (!mats) return;
    mats.ceiling.emissiveIntensity = 0.36 * level;
  }

  function pickBiome(cx, cz, rng) {
    const dist = Math.hypot(cx, cz);
    if (cx === 0 && cz === 0) return 'classic';
    const r = rng();
    // Early chunks mix classic + pigs/dogs quickly so fun starts right away!
    if (dist <= 1.5) {
      if (r < 0.4) return 'classic';
      if (r < 0.7) return 'disco';
      return 'choir';
    }
    // Infinite escalation: weirder biomes become way more common further out
    const weirdChance = Math.min(0.88, 0.48 + dist * 0.04);
    if (r > weirdChance) return 'classic';
    const sub = rng();
    if (sub < 0.28) return 'disco';
    if (sub < 0.56) return 'choir';
    if (sub < 0.80) return 'war';
    return 'glitch';
  }

  function buildChunk(cx, cz) {
    const key = cx + ',' + cz;
    if (chunks.has(key)) return;

    const rng = makeRng(hash2D(worldSeed, cx, cz));
    const biome = pickBiome(cx, cz, rng);
    const group = new THREE.Group();
    const ox = cx * CHUNK_SIZE;
    const oz = cz * CHUNK_SIZE;
    group.position.set(ox, 0, oz);

    // Floor & Ceiling
    const floor = new THREE.Mesh(sharedGeos.plane, mats.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(CHUNK_SIZE / 2, 0, CHUNK_SIZE / 2);
    group.add(floor);

    const ceilMat = biome === 'war' ? mats.warSkyCeiling : mats.ceiling;
    const ceil = new THREE.Mesh(sharedGeos.plane, ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(CHUNK_SIZE / 2, WALL_H + (biome === 'war' ? 2.4 : 0), CHUNK_SIZE / 2);
    group.add(ceil);

    // Maze-like open Backrooms walls + pillars (leave spawn cell 0,0 open!)
    const wallSpecs = [];
    const wallBoxes = []; // World coordinates {minX, maxX, minZ, maxZ}
    const wallThick = 0.45;

    for (let gx = 0; gx < 4; gx++) {
      for (let gz = 0; gz < 4; gz++) {
        const isSpawnCenter = (cx === 0 && cz === 0 && gx >= 1 && gx <= 2 && gz >= 1 && gz <= 2);
        if (isSpawnCenter) continue;

        const cellX = gx * CELL_SIZE;
        const cellZ = gz * CELL_SIZE;
        const roll = rng();

        // Place occasional interior wall segments or pillars, keeping plenty of gaps
        if (roll < 0.24) {
          // Horizontal wall segment inside cell
          const w = CELL_SIZE * 0.85;
          const d = wallThick;
          const lx = cellX + CELL_SIZE * 0.5;
          const lz = cellZ + 0.35;
          wallSpecs.push({ x: lx, y: WALL_H / 2, z: lz, w, h: WALL_H, d });
          wallBoxes.push({
            minX: ox + lx - w / 2, maxX: ox + lx + w / 2,
            minZ: oz + lz - d / 2, maxZ: oz + lz + d / 2
          });
        } else if (roll < 0.46) {
          // Vertical wall segment
          const w = wallThick;
          const d = CELL_SIZE * 0.85;
          const lx = cellX + 0.35;
          const lz = cellZ + CELL_SIZE * 0.5;
          wallSpecs.push({ x: lx, y: WALL_H / 2, z: lz, w, h: WALL_H, d });
          wallBoxes.push({
            minX: ox + lx - w / 2, maxX: ox + lx + w / 2,
            minZ: oz + lz - d / 2, maxZ: oz + lz + d / 2
          });
        } else if (roll < 0.56) {
          // Square Backrooms pillar
          const s = 0.9;
          const lx = cellX + CELL_SIZE * 0.5;
          const lz = cellZ + CELL_SIZE * 0.5;
          wallSpecs.push({ x: lx, y: WALL_H / 2, z: lz, w: s, h: WALL_H, d: s });
          wallBoxes.push({
            minX: ox + lx - s / 2, maxX: ox + lx + s / 2,
            minZ: oz + lz - s / 2, maxZ: oz + lz + s / 2
          });
        }
      }
    }

    const wallGeo = mergeBoxes(wallSpecs);
    let wallMesh = null;
    if (wallGeo) {
      const wMat =
        biome === 'disco' ? mats.wallDisco :
        biome === 'war' ? mats.wallWar :
        biome === 'glitch' ? mats.wallGlitch :
        mats.wallClassic;
      wallMesh = new THREE.Mesh(wallGeo, wMat);
      group.add(wallMesh);
    }

    // Tables EVERYWHERE (2 to 4 tables per chunk, guaranteed walkable & hideable!)
    const tables = [];
    const tableSpecs = [];
    const tableCount = 2 + Math.floor(rng() * 3); // 2-4 tables in every 16x16 chunk!
    const candidateCells = [
      [0.5, 0.5], [1.5, 0.5], [2.5, 0.5], [3.5, 0.5],
      [0.5, 1.5], [1.5, 1.5], [2.5, 1.5], [3.5, 1.5],
      [0.5, 2.5], [1.5, 2.5], [2.5, 2.5], [3.5, 2.5],
      [0.5, 3.5], [1.5, 3.5], [2.5, 3.5], [3.5, 3.5]
    ];

    // Shuffle deterministically
    for (let i = candidateCells.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = candidateCells[i];
      candidateCells[i] = candidateCells[j];
      candidateCells[j] = tmp;
    }

    for (let i = 0; i < candidateCells.length && tables.length < tableCount; i++) {
      const lx = candidateCells[i][0] * CELL_SIZE;
      const lz = candidateCells[i][1] * CELL_SIZE;
      const wx = ox + lx;
      const wz = oz + lz;
      const halfW = 1.25;
      const halfD = 0.85;
      const topY = 1.12; // Plenty of crouch clearance underneath!

      // Check not overlapping any wall in this chunk
      let blocked = false;
      for (let w = 0; w < wallBoxes.length; w++) {
        const b = wallBoxes[w];
        if (wx + halfW + 0.35 > b.minX && wx - halfW - 0.35 < b.maxX &&
            wz + halfD + 0.35 > b.minZ && wz - halfD - 0.35 < b.maxZ) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      tables.push({ x: wx, z: wz, halfW, halfD, topY });

      // Tabletop
      tableSpecs.push({ x: lx, y: topY, z: lz, w: halfW * 2, h: 0.1, d: halfD * 2 });
      // 4 thin corner legs
      const legH = topY - 0.05;
      const legY = legH / 2;
      const oxLeg = halfW - 0.1;
      const ozLeg = halfD - 0.1;
      tableSpecs.push({ x: lx - oxLeg, y: legY, z: lz - ozLeg, w: 0.1, h: legH, d: 0.1 });
      tableSpecs.push({ x: lx + oxLeg, y: legY, z: lz - ozLeg, w: 0.1, h: legH, d: 0.1 });
      tableSpecs.push({ x: lx - oxLeg, y: legY, z: lz + ozLeg, w: 0.1, h: legH, d: 0.1 });
      tableSpecs.push({ x: lx + oxLeg, y: legY, z: lz + ozLeg, w: 0.1, h: legH, d: 0.1 });
    }

    const tableGeo = mergeBoxes(tableSpecs);
    let tableMesh = null;
    if (tableGeo) {
      tableMesh = new THREE.Mesh(tableGeo, mats.table);
      group.add(tableMesh);
    }

    // Optional War Sandbags in war chunks (small low cover props)
    let propGeo = null;
    if (biome === 'war') {
      const bagSpecs = [
        { x: 2.5, y: 0.28, z: 13.5, w: 2.2, h: 0.55, d: 0.65 },
        { x: 13.5, y: 0.28, z: 2.5, w: 0.65, h: 0.55, d: 2.2 }
      ];
      propGeo = mergeBoxes(bagSpecs);
      if (propGeo) {
        group.add(new THREE.Mesh(propGeo, mats.sandbag));
      }
    }

    scene.add(group);
    const chunkData = {
      key, cx, cz, biome, group, wallGeo, tableGeo, propGeo, wallBoxes, tables
    };
    chunks.set(key, chunkData);

    // Spawn chunk's absurd entities (pigs, dogs, war choppers, eagles, floating memes)
    if (window.BackroomsEntities) {
      window.BackroomsEntities.onChunkLoaded(chunkData, rng);
    }
  }

  function removeChunk(key) {
    const c = chunks.get(key);
    if (!c) return;
    if (window.BackroomsEntities) {
      window.BackroomsEntities.onChunkUnloaded(key);
    }
    scene.remove(c.group);
    if (c.wallGeo) c.wallGeo.dispose();
    if (c.tableGeo) c.tableGeo.dispose();
    if (c.propGeo) c.propGeo.dispose();
    chunks.delete(key);
  }

  function updateAround(px, pz) {
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);

    const needed = new Set();
    for (let dx = -ACTIVE_RADIUS; dx <= ACTIVE_RADIUS; dx++) {
      for (let dz = -ACTIVE_RADIUS; dz <= ACTIVE_RADIUS; dz++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = cx + ',' + cz;
        needed.add(key);
        if (!chunks.has(key)) {
          buildChunk(cx, cz);
        }
      }
    }

    for (const key of chunks.keys()) {
      if (!needed.has(key)) {
        removeChunk(key);
      }
    }

    const cur = chunks.get(pcx + ',' + pcz);
    return cur ? cur.biome : 'classic';
  }

  function clearAll() {
    for (const key of Array.from(chunks.keys())) {
      removeChunk(key);
    }
  }

  function getNearbyChunks(wx, wz) {
    const pcx = Math.floor(wx / CHUNK_SIZE);
    const pcz = Math.floor(wz / CHUNK_SIZE);
    const out = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const c = chunks.get((pcx + dx) + ',' + (pcz + dz));
        if (c) out.push(c);
      }
    }
    return out;
  }

  // Resolve circle-vs-AABB collision against walls (and tables only when NOT crouched!)
  function resolveCollision(x, z, radius, isCrouched) {
    const near = getNearbyChunks(x, z);
    let nx = x;
    let nz = z;

    function pushOut(boxMinX, boxMaxX, boxMinZ, boxMaxZ) {
      const closestX = Math.max(boxMinX, Math.min(nx, boxMaxX));
      const closestZ = Math.max(boxMinZ, Math.min(nz, boxMaxZ));
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          nx += (dx / dist) * overlap;
          nz += (dz / dist) * overlap;
        } else {
          // Center inside box: push out along shallowest axis
          const leftPen = Math.abs(nx - boxMinX);
          const rightPen = Math.abs(boxMaxX - nx);
          const topPen = Math.abs(nz - boxMinZ);
          const botPen = Math.abs(boxMaxZ - nz);
          const m = Math.min(leftPen, rightPen, topPen, botPen);
          if (m === leftPen) nx = boxMinX - radius;
          else if (m === rightPen) nx = boxMaxX + radius;
          else if (m === topPen) nz = boxMinZ - radius;
          else nz = boxMaxZ + radius;
        }
      }
    }

    for (let i = 0; i < near.length; i++) {
      const c = near[i];
      for (let w = 0; w < c.wallBoxes.length; w++) {
        const b = c.wallBoxes[w];
        pushOut(b.minX, b.maxX, b.minZ, b.maxZ);
      }
      // When standing, tables act as solid obstacles; when crouched, you glide right under!
      if (!isCrouched) {
        for (let t = 0; t < c.tables.length; t++) {
          const tb = c.tables[t];
          pushOut(tb.x - tb.halfW, tb.x + tb.halfW, tb.z - tb.halfD, tb.z + tb.halfD);
        }
      }
    }

    return { x: nx, z: nz };
  }

  // Check if player is currently under a table (safe!) or right next to one (show hint!)
  function checkTableStatus(wx, wz, isCrouched) {
    const near = getNearbyChunks(wx, wz);
    let underTable = false;
    let nearTable = false;

    for (let i = 0; i < near.length; i++) {
      const tables = near[i].tables;
      for (let t = 0; t < tables.length; t++) {
        const tb = tables[t];
        const dx = Math.abs(wx - tb.x);
        const dz = Math.abs(wz - tb.z);
        if (dx <= tb.halfW + 0.15 && dz <= tb.halfD + 0.15) {
          if (isCrouched) underTable = true;
          nearTable = true;
        } else if (dx <= tb.halfW + 1.2 && dz <= tb.halfD + 1.2) {
          nearTable = true;
        }
      }
    }
    return { underTable, nearTable };
  }

  return {
    CHUNK_SIZE,
    WALL_H,
    init,
    setSeed,
    setCeilingGlow,
    updateAround,
    clearAll,
    resolveCollision,
    checkTableStatus
  };
})();
