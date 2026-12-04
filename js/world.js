// Detailed Infinite Indoor & Outdoor Backrooms Engine for 54KAÇIŞ (Mobile 60 FPS)
window.BackroomsWorld = (function () {
  const CHUNK_SIZE = 24;
  const CELL_SIZE = 6;
  const WALL_H = 4.2;
  const ACTIVE_RADIUS = 2; // 5x5 = 25 chunks (120m x 120m active area)

  let scene = null;
  let worldSeed = 5454;
  const chunks = new Map();
  const collectedIds = new Set(); // Track picked-up items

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

  function mergeBoxes(specs) {
    const count = specs.length;
    if (count === 0) return null;
    const base = new THREE.BoxGeometry(1, 1, 1);
    const bPos = base.attributes.position.array;
    const bNorm = base.attributes.normal.array;
    const bUv = base.attributes.uv.array;
    const bIdx = base.index.array;

    const vPerBox = bPos.length / 3;
    const iPerBox = bIdx.length;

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
        const uScale = Math.max(s.w, s.d) * 0.28;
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
    worldSeed = seed || 5454;
    const T = window.BackroomsTextures;

    mats = {
      wallIndoor: new THREE.MeshLambertMaterial({ map: T.wallIndoor() }),
      wallWar: new THREE.MeshLambertMaterial({ map: T.wallWar() }),
      floorCarpet: new THREE.MeshLambertMaterial({ map: T.floorCarpet() }),
      floorGrass: new THREE.MeshLambertMaterial({ map: T.floorOutdoorGrass() }),
      floorWar: new THREE.MeshLambertMaterial({ map: T.floorWarGround() }),
      floorPool: new THREE.MeshBasicMaterial({ map: T.floorPool() }),
      ceiling: new THREE.MeshLambertMaterial({
        map: T.ceilingTiles(),
        emissive: 0xfff8d5,
        emissiveIntensity: 0.35
      }),
      lampGlow: new THREE.MeshBasicMaterial({ color: 0xfff6bd }),
      lampPole: new THREE.MeshLambertMaterial({ color: 0x26292e }),
      treeTrunk: new THREE.MeshLambertMaterial({ color: 0x4f351f }),
      treeLeaves: new THREE.MeshLambertMaterial({ color: 0x1d4d27 }),
      table: new THREE.MeshLambertMaterial({ map: T.tableWood() }),
      tableProp: new THREE.MeshLambertMaterial({ color: 0x272a30 }),
      sandbag: new THREE.MeshLambertMaterial({ color: 0x8f7f56 }),
      stageWood: new THREE.MeshLambertMaterial({ color: 0x2b1c3d, emissive: 0x1f0a36 }),
      posters: [
        new THREE.MeshBasicMaterial({ map: T.posterTex(0) }),
        new THREE.MeshBasicMaterial({ map: T.posterTex(1) }),
        new THREE.MeshBasicMaterial({ map: T.posterTex(2) }),
        new THREE.MeshBasicMaterial({ map: T.posterTex(3) })
      ],
      pickupSpeed: new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
      pickupGold: new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    };

    sharedGeos = {
      plane: new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE),
      poolPlane: new THREE.PlaneGeometry(8, 8),
      posterPlane: new THREE.PlaneGeometry(1.5, 1.5),
      pickupBox: new THREE.BoxGeometry(0.55, 0.75, 0.55),
      pickupOct: new THREE.OctahedronGeometry(0.48, 0)
    };
  }

  function setSeed(newSeed) {
    if (worldSeed === newSeed) return;
    worldSeed = newSeed;
    collectedIds.clear();
    clearAll();
  }

  function setCeilingGlow(level) {
    if (!mats) return;
    mats.ceiling.emissiveIntensity = 0.38 * level;
    mats.lampGlow.color.setRGB(level, level * 0.96, level * 0.74);
  }

  function pickZone(cx, cz, rng) {
    if (cx === 0 && cz === 0) return 'indoor';
    if (cx === 0 && cz === -1) return 'courtyard'; // Guaranteed outdoor view right outside spawn!
    if (cx === 1 && cz === 0) return 'stage';      // Guaranteed early stage landmark!

    const r = rng();
    if (r < 0.46) return 'indoor';
    if (r < 0.76) return 'courtyard';
    if (r < 0.90) return 'warzone';
    return 'stage';
  }

  function addTableWithDetail(tables, tableSpecs, detailSpecs, lx, lz, wx, wz) {
    const halfW = 1.35;
    const halfD = 0.9;
    const topY = 1.15;
    tables.push({ x: wx, z: wz, halfW, halfD, topY });

    // Tabletop
    tableSpecs.push({ x: lx, y: topY, z: lz, w: halfW * 2, h: 0.1, d: halfD * 2 });
    // 4 legs
    const legH = topY - 0.05;
    const legY = legH / 2;
    const oxL = halfW - 0.12;
    const ozL = halfD - 0.12;
    tableSpecs.push({ x: lx - oxL, y: legY, z: lz - ozL, w: 0.12, h: legH, d: 0.12 });
    tableSpecs.push({ x: lx + oxL, y: legY, z: lz - ozL, w: 0.12, h: legH, d: 0.12 });
    tableSpecs.push({ x: lx - oxL, y: legY, z: lz + ozL, w: 0.12, h: legH, d: 0.12 });
    tableSpecs.push({ x: lx + oxL, y: legY, z: lz + ozL, w: 0.12, h: legH, d: 0.12 });

    // Small office monitor / prop on top of table for visual detail
    detailSpecs.push({ x: lx - 0.35, y: topY + 0.25, z: lz, w: 0.52, h: 0.38, d: 0.08 });
    detailSpecs.push({ x: lx - 0.35, y: topY + 0.08, z: lz, w: 0.22, h: 0.08, d: 0.22 });
  }

  function buildChunk(cx, cz) {
    const key = cx + ',' + cz;
    if (chunks.has(key)) return;

    const rng = makeRng(hash2D(worldSeed, cx, cz));
    const zone = pickZone(cx, cz, rng);
    const group = new THREE.Group();
    const ox = cx * CHUNK_SIZE;
    const oz = cz * CHUNK_SIZE;
    group.position.set(ox, 0, oz);

    // Floor
    const floorMat =
      zone === 'courtyard' ? mats.floorGrass :
      zone === 'warzone' ? mats.floorWar :
      mats.floorCarpet;
    const floor = new THREE.Mesh(sharedGeos.plane, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(CHUNK_SIZE / 2, 0, CHUNK_SIZE / 2);
    group.add(floor);

    const wallSpecs = [];
    const wallBoxes = [];
    const tableSpecs = [];
    const detailSpecs = [];
    const lampSpecs = [];
    const treeTrunkSpecs = [];
    const treeLeafSpecs = [];
    const tables = [];

    // Ceiling only for INDOOR zone! Courtyard, Warzone & Stage are OPEN AIR ("DIŞARISI")!
    if (zone === 'indoor') {
      const ceil = new THREE.Mesh(sharedGeos.plane, mats.ceiling);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set(CHUNK_SIZE / 2, WALL_H, CHUNK_SIZE / 2);
      group.add(ceil);

      // Clean architectural rooms/pillars with generous doorways (no messy clutter!)
      const wallThick = 0.55;
      for (let gx = 0; gx < 4; gx++) {
        for (let gz = 0; gz < 4; gz++) {
          // Leave spawn room (0,0) center clear
          if (cx === 0 && cz === 0 && gx >= 1 && gx <= 2 && gz >= 1 && gz <= 2) continue;

          const cellX = gx * CELL_SIZE;
          const cellZ = gz * CELL_SIZE;
          const roll = rng();

          if (roll < 0.22) {
            // Room wall with doorway gap
            const w = CELL_SIZE * 0.72;
            const d = wallThick;
            const lx = cellX + CELL_SIZE * 0.5;
            const lz = cellZ + 0.5;
            wallSpecs.push({ x: lx, y: WALL_H / 2, z: lz, w, h: WALL_H, d });
            wallBoxes.push({ minX: ox + lx - w / 2, maxX: ox + lx + w / 2, minZ: oz + lz - d / 2, maxZ: oz + lz + d / 2 });

            // Occasional framed meme poster
            if (rng() < 0.35) {
              const pMesh = new THREE.Mesh(sharedGeos.posterPlane, mats.posters[Math.floor(rng() * 4)]);
              pMesh.position.set(lx, 2.2, lz + d / 2 + 0.03);
              group.add(pMesh);
            }
          } else if (roll < 0.40) {
            const w = wallThick;
            const d = CELL_SIZE * 0.72;
            const lx = cellX + 0.5;
            const lz = cellZ + CELL_SIZE * 0.5;
            wallSpecs.push({ x: lx, y: WALL_H / 2, z: lz, w, h: WALL_H, d });
            wallBoxes.push({ minX: ox + lx - w / 2, maxX: ox + lx + w / 2, minZ: oz + lz - d / 2, maxZ: oz + lz + d / 2 });
          } else if (roll < 0.50) {
            // Wide Backrooms architectural pillar
            const s = 1.1;
            const lx = cellX + CELL_SIZE * 0.5;
            const lz = cellZ + CELL_SIZE * 0.5;
            wallSpecs.push({ x: lx, y: WALL_H / 2, z: lz, w: s, h: WALL_H, d: s });
            wallBoxes.push({ minX: ox + lx - s / 2, maxX: ox + lx + s / 2, minZ: oz + lz - s / 2, maxZ: oz + lz + s / 2 });
          }
        }
      }
    } else if (zone === 'courtyard') {
      // Outdoor Courtyard: Central glowing pool + streetlamps + trees!
      const pool = new THREE.Mesh(sharedGeos.poolPlane, mats.floorPool);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(CHUNK_SIZE / 2, 0.03, CHUNK_SIZE / 2);
      group.add(pool);

      // 4 Streetlamps at plaza corners
      const corners = [[4, 4], [20, 4], [4, 20], [20, 20]];
      for (const [lx, lz] of corners) {
        detailSpecs.push({ x: lx, y: 2.3, z: lz, w: 0.22, h: 4.6, d: 0.22 });
        lampSpecs.push({ x: lx, y: 4.75, z: lz, w: 0.65, h: 0.32, d: 0.65 });
      }

      // 4 Trees along outer perimeter
      const treeSpots = [[2.2, 12], [21.8, 12], [12, 2.2], [12, 21.8]];
      for (const [tx, tz] of treeSpots) {
        if (rng() < 0.75) {
          treeTrunkSpecs.push({ x: tx, y: 1.6, z: tz, w: 0.55, h: 3.2, d: 0.55 });
          treeLeafSpecs.push({ x: tx, y: 3.8, z: tz, w: 2.2, h: 2.0, d: 2.2 });
          treeLeafSpecs.push({ x: tx, y: 5.1, z: tz, w: 1.4, h: 1.3, d: 1.4 });
          wallBoxes.push({ minX: ox + tx - 0.35, maxX: ox + tx + 0.35, minZ: oz + tz - 0.35, maxZ: oz + tz + 0.35 });
        }
      }
    } else if (zone === 'warzone') {
      // Open-sky Military War Front: Sandbag bunkers + watchtower + crates
      const bunkers = [
        { x: 6, y: 0.45, z: 6, w: 3.4, h: 0.9, d: 0.8 },
        { x: 18, y: 0.45, z: 6, w: 3.4, h: 0.9, d: 0.8 },
        { x: 6, y: 0.45, z: 18, w: 0.8, h: 0.9, d: 3.4 },
        { x: 18, y: 0.45, z: 18, w: 0.8, h: 0.9, d: 3.4 }
      ];
      for (const b of bunkers) {
        wallSpecs.push(b);
        wallBoxes.push({ minX: ox + b.x - b.w / 2, maxX: ox + b.x + b.w / 2, minZ: oz + b.z - b.d / 2, maxZ: oz + b.z + b.d / 2 });
      }
      // Corner watchtower frame
      detailSpecs.push({ x: 3.5, y: 3.0, z: 3.5, w: 1.6, h: 6.0, d: 1.6 });
      wallBoxes.push({ minX: ox + 2.7, maxX: ox + 4.3, minZ: oz + 2.7, maxZ: oz + 4.3 });
    } else if (zone === 'stage') {
      // Special Rare Disco / Choir Plaza (open sky + raised stage in center)
      const stageMesh = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 7.2), mats.stageWood);
      stageMesh.position.set(CHUNK_SIZE / 2, 0.325, CHUNK_SIZE / 2);
      group.add(stageMesh);
      wallBoxes.push({
        minX: ox + CHUNK_SIZE / 2 - 3.6,
        maxX: ox + CHUNK_SIZE / 2 + 3.6,
        minZ: oz + CHUNK_SIZE / 2 - 3.6,
        maxZ: oz + CHUNK_SIZE / 2 + 3.6
      });
      // Stage corner spotlights
      for (const [lx, lz] of [[8, 8], [16, 8], [8, 16], [16, 16]]) {
        detailSpecs.push({ x: lx, y: 2.2, z: lz, w: 0.2, h: 4.4, d: 0.2 });
        lampSpecs.push({ x: lx, y: 4.5, z: lz, w: 0.55, h: 0.35, d: 0.55 });
      }
    }

    // Spawn 2–3 hideable Tables in EVERY zone (avoiding walls/pool/stage)
    const tableSpots =
      zone === 'courtyard' || zone === 'stage'
        ? [[5.5, 12], [18.5, 12], [12, 5.5], [12, 18.5]]
        : [[3, 3], [15, 3], [9, 9], [21, 9], [3, 15], [15, 15], [9, 21], [21, 21]];

    for (let i = tableSpots.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = tableSpots[i];
      tableSpots[i] = tableSpots[j];
      tableSpots[j] = tmp;
    }

    const wantTables = 3;
    for (let i = 0; i < tableSpots.length && tables.length < wantTables; i++) {
      const lx = tableSpots[i][0];
      const lz = tableSpots[i][1];
      const wx = ox + lx;
      const wz = oz + lz;
      let blocked = false;
      for (let w = 0; w < wallBoxes.length; w++) {
        const b = wallBoxes[w];
        if (wx + 1.6 > b.minX && wx - 1.6 < b.maxX && wz + 1.2 > b.minZ && wz - 1.2 < b.maxZ) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        addTableWithDetail(tables, tableSpecs, detailSpecs, lx, lz, wx, wz);
      }
    }

    // Build merged meshes
    const wallGeo = mergeBoxes(wallSpecs);
    if (wallGeo) {
      group.add(new THREE.Mesh(wallGeo, zone === 'warzone' ? mats.sandbag : mats.wallIndoor));
    }
    const tableGeo = mergeBoxes(tableSpecs);
    if (tableGeo) group.add(new THREE.Mesh(tableGeo, mats.table));

    const detailGeo = mergeBoxes(detailSpecs);
    if (detailGeo) group.add(new THREE.Mesh(detailGeo, mats.tableProp));

    const lampGeo = mergeBoxes(lampSpecs);
    if (lampGeo) group.add(new THREE.Mesh(lampGeo, mats.lampGlow));

    const trunkGeo = mergeBoxes(treeTrunkSpecs);
    if (trunkGeo) group.add(new THREE.Mesh(trunkGeo, mats.treeTrunk));

    const leafGeo = mergeBoxes(treeLeafSpecs);
    if (leafGeo) group.add(new THREE.Mesh(leafGeo, mats.treeLeaves));

    // Optional Collectible (Energy Drink or Gold Relic)
    let pickup = null;
    if ((cx !== 0 || cz !== 0) && rng() < 0.65) {
      const pid = key + '_p';
      if (!collectedIds.has(pid)) {
        const pKind = rng() < 0.45 ? 'speed' : 'gold';
        const pMesh = new THREE.Mesh(
          pKind === 'speed' ? sharedGeos.pickupBox : sharedGeos.pickupOct,
          pKind === 'speed' ? mats.pickupSpeed : mats.pickupGold
        );
        const px = tables.length > 0 ? tables[0].x - ox : CHUNK_SIZE / 2;
        const pz = tables.length > 0 ? tables[0].z - oz : CHUNK_SIZE / 2;
        const py = tables.length > 0 ? 1.85 : 1.1;
        pMesh.position.set(px, py, pz);
        group.add(pMesh);
        pickup = { id: pid, kind: pKind, x: ox + px, z: oz + pz, mesh: pMesh, baseY: py };
      }
    }

    scene.add(group);
    const chunkData = {
      key, cx, cz, zone, group,
      geos: [wallGeo, tableGeo, detailGeo, lampGeo, trunkGeo, leafGeo],
      wallBoxes, tables, pickup
    };
    chunks.set(key, chunkData);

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
    for (const g of c.geos) {
      if (g) g.dispose();
    }
    chunks.delete(key);
  }

  function updateAround(px, pz, timeSec) {
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);

    const needed = new Set();
    for (let dx = -ACTIVE_RADIUS; dx <= ACTIVE_RADIUS; dx++) {
      for (let dz = -ACTIVE_RADIUS; dz <= ACTIVE_RADIUS; dz++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = cx + ',' + cz;
        needed.add(key);
        if (!chunks.has(key)) buildChunk(cx, cz);
      }
    }

    for (const key of chunks.keys()) {
      if (!needed.has(key)) removeChunk(key);
    }

    // Animate & check pickups
    let picked = null;
    for (const c of chunks.values()) {
      if (c.pickup && !collectedIds.has(c.pickup.id)) {
        const p = c.pickup;
        p.mesh.rotation.y = timeSec * 2.5;
        p.mesh.position.y = p.baseY + Math.sin(timeSec * 3.5) * 0.16;
        if (Math.hypot(px - p.x, pz - p.z) < 1.75) {
          collectedIds.add(p.id);
          c.group.remove(p.mesh);
          picked = p.kind;
          c.pickup = null;
        }
      }
    }

    const cur = chunks.get(pcx + ',' + pcz);
    return { zone: cur ? cur.zone : 'indoor', picked };
  }

  function clearAll() {
    for (const key of Array.from(chunks.keys())) removeChunk(key);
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

  function resolveCollision(x, z, radius, isCrouched) {
    const near = getNearbyChunks(x, z);
    let nx = x;
    let nz = z;

    function pushOut(minX, maxX, minZ, maxZ) {
      const cx = Math.max(minX, Math.min(nx, maxX));
      const cz = Math.max(minZ, Math.min(nz, maxZ));
      const dx = nx - cx;
      const dz = nz - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        if (dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const ov = radius - d;
          nx += (dx / d) * ov;
          nz += (dz / d) * ov;
        } else {
          const lp = Math.abs(nx - minX);
          const rp = Math.abs(maxX - nx);
          const tp = Math.abs(nz - minZ);
          const bp = Math.abs(maxZ - nz);
          const m = Math.min(lp, rp, tp, bp);
          if (m === lp) nx = minX - radius;
          else if (m === rp) nx = maxX + radius;
          else if (m === tp) nz = minZ - radius;
          else nz = maxZ + radius;
        }
      }
    }

    for (let i = 0; i < near.length; i++) {
      const c = near[i];
      for (let w = 0; w < c.wallBoxes.length; w++) {
        const b = c.wallBoxes[w];
        pushOut(b.minX, b.maxX, b.minZ, b.maxZ);
      }
      if (!isCrouched) {
        for (let t = 0; t < c.tables.length; t++) {
          const tb = c.tables[t];
          pushOut(tb.x - tb.halfW, tb.x + tb.halfW, tb.z - tb.halfD, tb.z + tb.halfD);
        }
      }
    }
    return { x: nx, z: nz };
  }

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
        } else if (dx <= tb.halfW + 1.4 && dz <= tb.halfD + 1.4) {
          nearTable = true;
        }
      }
    }
    return { underTable, nearTable };
  }

  function getNearbyTables(wx, wz) {
    const near = getNearbyChunks(wx, wz);
    const out = [];
    for (let i = 0; i < near.length; i++) {
      for (let t = 0; t < near[i].tables.length; t++) {
        out.push(near[i].tables[t]);
      }
    }
    return out;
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
    checkTableStatus,
    getNearbyTables
  };
})();
