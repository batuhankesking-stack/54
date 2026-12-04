// Clean, Detailed 3D Entities, Teammate Beacons & Nextbot Chasers for 54KAÇIŞ
window.BackroomsEntities = (function () {
  let scene = null;
  const chunkProps = new Map();
  const chasers = [];
  const chaserCatalog = [];
  const remoteAvatars = new Map();

  let shared = null;
  const PLAYER_COLORS = [0x38e57c, 0x00d4ff, 0xff4fd8, 0xf5c43d];
  const PLAYER_HEX_CSS = ['#38e57c', '#00d4ff', '#ff4fd8', '#f5c43d'];

  function initShared() {
    if (shared) return;
    shared = {
      box: new THREE.BoxGeometry(1, 1, 1),
      cone: new THREE.ConeGeometry(1.1, 3.6, 8, 1, true),
      beaconGeo: new THREE.CylinderGeometry(0.16, 0.38, 20, 8, 1, true),
      plane: new THREE.PlaneGeometry(1.75, 2.2),
      pigMat: new THREE.MeshLambertMaterial({ color: 0xff85b3 }),
      pigSnoutMat: new THREE.MeshLambertMaterial({ color: 0xff4d8d }),
      darkMat: new THREE.MeshLambertMaterial({ color: 0x1a1a1a }),
      dogMat: new THREE.MeshLambertMaterial({ color: 0xd99b52 }),
      dogEarMat: new THREE.MeshLambertMaterial({ color: 0x7c491d }),
      chopperMat: new THREE.MeshLambertMaterial({ color: 0x3b4d34 }),
      bladeMat: new THREE.MeshBasicMaterial({ color: 0x222222 }),
      eagleMat: new THREE.MeshLambertMaterial({ color: 0x5c3a21 }),
      whiteMat: new THREE.MeshLambertMaterial({ color: 0xffffff }),
      beakMat: new THREE.MeshLambertMaterial({ color: 0xfacc15 }),
      discoConeMat: new THREE.MeshBasicMaterial({
        color: 0xff00ff,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false
      }),
      shadowMat: new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.35,
        depthWrite: false
      }),
      shadowGeo: new THREE.CircleGeometry(0.75, 10)
    };
  }

  function makeLabelSprite(text, bgColor = 'rgba(0,0,0,0.78)', textColor = '#fff', depthTest = true) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bgColor;
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(8, 8, 240, 48, 14);
      ctx.fill();
    } else {
      ctx.fillRect(8, 8, 240, 48);
    }
    ctx.fillStyle = textColor;
    ctx.font = 'bold 23px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.slice(0, 18), 128, 33);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(2.2, 0.55, 1);
    sp._canvas = c;
    sp._ctx = ctx;
    sp._tex = tex;
    sp._bg = bgColor;
    sp._fg = textColor;
    return sp;
  }

  function updateLabelText(sp, newText) {
    if (!sp || !sp._ctx || sp._lastText === newText) return;
    sp._lastText = newText;
    const ctx = sp._ctx;
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = sp._bg;
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(8, 8, 240, 48, 14);
      ctx.fill();
    } else {
      ctx.fillRect(8, 8, 240, 48);
    }
    ctx.fillStyle = sp._fg;
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(newText.slice(0, 19), 128, 33);
    sp._tex.needsUpdate = true;
  }

  function createDancingPig() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(shared.box, shared.pigMat);
    body.scale.set(0.9, 0.65, 1.25);
    body.position.y = 0.72;
    g.add(body);

    const head = new THREE.Mesh(shared.box, shared.pigMat);
    head.scale.set(0.62, 0.58, 0.62);
    head.position.set(0, 1.0, 0.68);
    g.add(head);

    const snout = new THREE.Mesh(shared.box, shared.pigSnoutMat);
    snout.scale.set(0.34, 0.24, 0.22);
    snout.position.set(0, 0.94, 1.04);
    g.add(snout);

    const shades = new THREE.Mesh(shared.box, shared.darkMat);
    shades.scale.set(0.54, 0.14, 0.1);
    shades.position.set(0, 1.12, 0.99);
    g.add(shades);

    for (const [lx, lz] of [[-0.3, -0.4], [0.3, -0.4], [-0.3, 0.4], [0.3, 0.4]]) {
      const leg = new THREE.Mesh(shared.box, shared.pigSnoutMat);
      leg.scale.set(0.2, 0.45, 0.2);
      leg.position.set(lx, 0.22, lz);
      g.add(leg);
    }

    const cone = new THREE.Mesh(shared.cone, shared.discoConeMat);
    cone.position.y = 2.4;
    g.add(cone);

    const lbl = makeLabelSprite('🐷 BREAKDANCE DOMUZ', 'rgba(200,0,140,0.8)', '#fff', true);
    lbl.position.y = 2.1;
    g.add(lbl);

    return { group: g, head, cone };
  }

  function createSingingDog() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(shared.box, shared.dogMat);
    body.scale.set(0.65, 0.6, 1.05);
    body.position.y = 0.62;
    g.add(body);

    const head = new THREE.Mesh(shared.box, shared.dogMat);
    head.scale.set(0.52, 0.52, 0.55);
    head.position.set(0, 1.02, 0.52);
    g.add(head);

    const earL = new THREE.Mesh(shared.box, shared.dogEarMat);
    earL.scale.set(0.14, 0.35, 0.2);
    earL.position.set(-0.28, 0.98, 0.52);
    g.add(earL);

    const earR = earL.clone();
    earR.position.x = 0.28;
    g.add(earR);

    const jaw = new THREE.Mesh(shared.box, shared.dogEarMat);
    jaw.scale.set(0.28, 0.14, 0.32);
    jaw.position.set(0, 0.82, 0.82);
    g.add(jaw);

    const lbl = makeLabelSprite('🐶 ♪ LA LA LAAA ♫', 'rgba(25,85,200,0.82)', '#fff', true);
    lbl.position.y = 1.9;
    g.add(lbl);

    return { group: g, head, jaw };
  }

  function createWarChopper() {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(shared.box, shared.chopperMat);
    hull.scale.set(1.3, 1.1, 3.0);
    g.add(hull);

    const tail = new THREE.Mesh(shared.box, shared.chopperMat);
    tail.scale.set(0.35, 0.35, 2.4);
    tail.position.set(0, 0.2, -2.3);
    g.add(tail);

    const rotor = new THREE.Mesh(shared.box, shared.bladeMat);
    rotor.scale.set(4.8, 0.08, 0.28);
    rotor.position.y = 0.7;
    g.add(rotor);

    return { group: g, rotor };
  }

  function createFreedomEagle() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(shared.box, shared.eagleMat);
    body.scale.set(0.55, 0.45, 1.1);
    g.add(body);

    const head = new THREE.Mesh(shared.box, shared.whiteMat);
    head.scale.set(0.4, 0.38, 0.42);
    head.position.set(0, 0.15, 0.65);
    g.add(head);

    const beak = new THREE.Mesh(shared.box, shared.beakMat);
    beak.scale.set(0.18, 0.15, 0.28);
    beak.position.set(0, 0.1, 0.95);
    g.add(beak);

    const wingL = new THREE.Mesh(shared.box, shared.eagleMat);
    wingL.scale.set(1.35, 0.09, 0.55);
    wingL.position.set(-0.9, 0.1, 0);
    g.add(wingL);

    const wingR = wingL.clone();
    wingR.position.x = 0.9;
    g.add(wingR);

    return { group: g, wingL, wingR };
  }

  function init(threeScene) {
    scene = threeScene;
    initShared();
  }

  function registerChaserImage(name, srcOrDataUrl, speed = 5.4, taunt = 'KAÇ!') {
    return new Promise((resolve) => {
      const loader = new THREE.TextureLoader();
      loader.load(
        srcOrDataUrl,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          const item = { name, src: srcOrDataUrl, tex, speed, taunt };
          chaserCatalog.push(item);
          resolve(item);
        },
        undefined,
        () => {
          const item = {
            name,
            src: srcOrDataUrl,
            tex: window.BackroomsTextures.fallbackChaser(),
            speed,
            taunt
          };
          chaserCatalog.push(item);
          resolve(item);
        }
      );
    });
  }

  function clearChasers() {
    for (const c of chasers) scene.remove(c.group);
    chasers.length = 0;
  }

  function spawnChasers(count = 2, centerX = 12, centerZ = 12) {
    clearChasers();
    if (chaserCatalog.length === 0) {
      chaserCatalog.push({
        name: 'Takipçi',
        src: 'assets/chasers/chaser-1.jpg',
        tex: window.BackroomsTextures.fallbackChaser(),
        speed: 5.4,
        taunt: 'PEŞİNDEYİM!'
      });
    }

    for (let i = 0; i < count; i++) {
      const cat = chaserCatalog[i % chaserCatalog.length];
      const g = new THREE.Group();

      const mat = new THREE.MeshBasicMaterial({
        map: cat.tex,
        side: THREE.DoubleSide,
        transparent: true
      });
      const card = new THREE.Mesh(shared.plane, mat);
      card.position.y = 1.25;
      g.add(card);

      const shadow = new THREE.Mesh(shared.shadowGeo, shared.shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.03;
      g.add(shadow);

      const statusLabel = makeLabelSprite('👀 PEŞİNDE!', 'rgba(185,28,28,0.85)', '#fff', true);
      statusLabel.position.y = 2.65;
      g.add(statusLabel);

      const angle = (i / Math.max(1, count)) * Math.PI * 2 + 0.9;
      const dist = 30 + i * 10;
      const sx = centerX + Math.cos(angle) * dist;
      const sz = centerZ + Math.sin(angle) * dist;
      g.position.set(sx, 0, sz);
      scene.add(g);

      chasers.push({
        id: i,
        name: cat.name,
        src: cat.src,
        group: g,
        card,
        statusLabel,
        x: sx,
        z: sz,
        vx: 0,
        vz: 0,
        speed: cat.speed + i * 0.4,
        state: 'CHASE',
        wanderAngle: angle,
        wanderTimer: 0
      });
    }
  }

  // Clean landmark spawning: Only Stage chunks have Pigs/Dogs; Warzone has Chopper/Eagle!
  function onChunkLoaded(chunk, rng) {
    const list = [];
    const ox = chunk.cx * window.BackroomsWorld.CHUNK_SIZE;
    const oz = chunk.cz * window.BackroomsWorld.CHUNK_SIZE;
    const mid = window.BackroomsWorld.CHUNK_SIZE / 2;

    if (chunk.zone === 'stage') {
      const pig = createDancingPig();
      pig.group.position.set(ox + mid - 1.4, 0.65, oz + mid);
      scene.add(pig.group);
      list.push({
        kind: 'pig',
        group: pig.group,
        head: pig.head,
        cone: pig.cone,
        baseX: ox + mid - 1.4,
        baseZ: oz + mid,
        phase: rng() * Math.PI * 2
      });

      const dog = createSingingDog();
      dog.group.position.set(ox + mid + 1.5, 0.65, oz + mid);
      scene.add(dog.group);
      list.push({
        kind: 'dog',
        group: dog.group,
        head: dog.head,
        jaw: dog.jaw,
        baseX: ox + mid + 1.5,
        baseZ: oz + mid,
        phase: rng() * Math.PI * 2
      });
    } else if (chunk.zone === 'warzone') {
      const chopper = createWarChopper();
      chopper.group.position.set(ox + mid, 8.5, oz + mid);
      scene.add(chopper.group);
      list.push({
        kind: 'chopper',
        group: chopper.group,
        rotor: chopper.rotor,
        baseX: ox + mid,
        baseZ: oz + mid,
        phase: rng() * Math.PI * 2
      });

      const eagle = createFreedomEagle();
      eagle.group.position.set(ox + mid, 5.2, oz + mid);
      scene.add(eagle.group);
      list.push({
        kind: 'eagle',
        group: eagle.group,
        wingL: eagle.wingL,
        wingR: eagle.wingR,
        baseX: ox + mid,
        baseZ: oz + mid,
        phase: rng() * Math.PI * 2
      });
    }

    chunkProps.set(chunk.key, list);
  }

  function onChunkUnloaded(chunkKey) {
    const list = chunkProps.get(chunkKey);
    if (!list) return;
    for (const item of list) scene.remove(item.group);
    chunkProps.delete(chunkKey);
  }

  function updateProps(timeSec, px, pz) {
    let nearestPigDist = 999;
    let nearestDogDist = 999;

    for (const list of chunkProps.values()) {
      for (const item of list) {
        const t = timeSec + item.phase;
        if (item.kind === 'pig') {
          item.group.rotation.y = t * 4.2;
          item.group.position.y = 0.65 + Math.abs(Math.sin(t * 7)) * 0.48;
          item.head.rotation.z = Math.sin(t * 10) * 0.26;
          item.cone.material.color.setHSL((t * 0.55) % 1, 1, 0.55);
          const d = Math.hypot(item.baseX - px, item.baseZ - pz);
          if (d < nearestPigDist) nearestPigDist = d;
        } else if (item.kind === 'dog') {
          item.group.rotation.y = Math.sin(t * 1.5) * 0.45;
          item.jaw.position.y = 0.82 - Math.abs(Math.sin(t * 11)) * 0.14;
          item.head.rotation.x = -0.15 - Math.abs(Math.sin(t * 5)) * 0.18;
          const d = Math.hypot(item.baseX - px, item.baseZ - pz);
          if (d < nearestDogDist) nearestDogDist = d;
        } else if (item.kind === 'chopper') {
          item.rotor.rotation.y = t * 18;
          item.group.position.x = item.baseX + Math.cos(t * 0.75) * 8.5;
          item.group.position.z = item.baseZ + Math.sin(t * 0.75) * 8.5;
          item.group.rotation.y = -t * 0.75;
        } else if (item.kind === 'eagle') {
          item.group.position.x = item.baseX + Math.sin(t * 1.2) * 7.5;
          item.group.position.z = item.baseZ + Math.cos(t * 1.2) * 7.5;
          item.group.position.y = 5.2 + Math.sin(t * 2.8) * 0.55;
          item.group.rotation.y = t * 1.2;
          const flap = Math.sin(t * 11) * 0.48;
          item.wingL.rotation.z = flap;
          item.wingR.rotation.z = -flap;
        }
      }
    }
    return { nearestPigDist, nearestDogDist };
  }

  function updateChasersHost(dt, timeSec, playersList, speedBoost) {
    let nearestToLocal = 999;
    const localPlayer = playersList[0];

    for (const c of chasers) {
      let target = null;
      let bestDist = 999;
      for (const p of playersList) {
        if (p.hidden || p.invuln > 0) continue;
        const d = Math.hypot(p.x - c.x, p.z - c.z);
        if (d < bestDist) {
          bestDist = d;
          target = p;
        }
      }

      // Reposition if left far behind (>58m from all players)
      let minAnyDist = 999;
      let anchor = localPlayer;
      for (const p of playersList) {
        const d = Math.hypot(p.x - c.x, p.z - c.z);
        if (d < minAnyDist) {
          minAnyDist = d;
          anchor = p;
        }
      }
      if (minAnyDist > 58 && anchor) {
        const ang = Math.random() * Math.PI * 2;
        c.x = anchor.x + Math.cos(ang) * 32;
        c.z = anchor.z + Math.sin(ang) * 32;
      }

      if (target) {
        c.state = 'CHASE';
        updateLabelText(c.statusLabel, '👀 PEŞİNDE!');
        const dx = target.x - c.x;
        const dz = target.z - c.z;
        const len = Math.hypot(dx, dz) || 1;
        const spd = c.speed + speedBoost;
        c.vx = (dx / len) * spd;
        c.vz = (dz / len) * spd;
      } else {
        c.state = 'CONFUSED';
        updateLabelText(c.statusLabel, '❓ NEREYE GİTTİ?');
        c.wanderTimer -= dt;
        if (c.wanderTimer <= 0) {
          c.wanderTimer = 1.6 + Math.random() * 1.8;
          c.wanderAngle += (Math.random() - 0.5) * 2.5;
        }
        const wspd = c.speed * 0.55;
        c.vx = Math.cos(c.wanderAngle) * wspd;
        c.vz = Math.sin(c.wanderAngle) * wspd;
      }

      const nextX = c.x + c.vx * dt;
      const nextZ = c.z + c.vz * dt;
      const res = window.BackroomsWorld.resolveCollision(nextX, nextZ, 0.52, true);
      if (Math.hypot(res.x - nextX, res.z - nextZ) > 0.05 && c.state === 'CONFUSED') {
        c.wanderAngle += Math.PI * 0.7;
      }
      c.x = res.x;
      c.z = res.z;

      c.group.position.set(c.x, 0, c.z);
      c.card.position.y = 1.25 + Math.abs(Math.sin(timeSec * 12 + c.id)) * 0.12;
      c.card.lookAt(localPlayer.x, 1.25, localPlayer.z);
      c.statusLabel.visible = (c.state === 'CONFUSED' || bestDist < 22);

      const dLocal = Math.hypot(localPlayer.x - c.x, localPlayer.z - c.z);
      if (dLocal < nearestToLocal) nearestToLocal = dLocal;
    }

    return nearestToLocal;
  }

  function applyRemoteChasers(remoteList, localX, localZ, timeSec) {
    let nearest = 999;
    for (let i = 0; i < remoteList.length && i < chasers.length; i++) {
      const r = remoteList[i];
      const c = chasers[i];
      c.x += (r.x - c.x) * 0.45;
      c.z += (r.z - c.z) * 0.45;
      c.state = r.s === 1 ? 'CONFUSED' : 'CHASE';
      updateLabelText(c.statusLabel, c.state === 'CONFUSED' ? '❓ NEREYE GİTTİ?' : '👀 PEŞİNDE!');
      c.group.position.set(c.x, 0, c.z);
      c.card.position.y = 1.25 + Math.abs(Math.sin(timeSec * 12 + c.id)) * 0.12;
      c.card.lookAt(localX, 1.25, localZ);
      const d = Math.hypot(localX - c.x, localZ - c.z);
      if (d < nearest) nearest = d;
    }
    return nearest;
  }

  function serializeChasers() {
    return chasers.map((c) => ({
      x: Math.round(c.x * 100) / 100,
      z: Math.round(c.z * 100) / 100,
      s: c.state === 'CONFUSED' ? 1 : 0
    }));
  }

  function getNearestChaserTo(px, pz) {
    let best = null;
    let bestD = 999;
    for (const c of chasers) {
      const d = Math.hypot(px - c.x, pz - c.z);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return { chaser: best, dist: bestD };
  }

  function getChaserPositions() {
    return chasers.map((c) => ({ x: c.x, z: c.z, state: c.state }));
  }

  // Remote Teammates with tall Light Beacon Beam + Live Distance Label!
  function upsertRemotePlayer(peerId, data, colorIdx = 1) {
    let av = remoteAvatars.get(peerId);
    if (!av) {
      const g = new THREE.Group();
      const col = PLAYER_COLORS[colorIdx % PLAYER_COLORS.length];
      const bodyMat = new THREE.MeshLambertMaterial({ color: col });

      const body = new THREE.Mesh(shared.box, bodyMat);
      body.scale.set(0.68, 1.05, 0.48);
      body.position.y = 0.72;
      g.add(body);

      const head = new THREE.Mesh(shared.box, bodyMat);
      head.scale.set(0.48, 0.48, 0.48);
      head.position.y = 1.52;
      g.add(head);

      const visor = new THREE.Mesh(shared.box, shared.darkMat);
      visor.scale.set(0.38, 0.16, 0.08);
      visor.position.set(0, 1.54, -0.24);
      g.add(visor);

      // Tall beacon beam so friends NEVER lose each other!
      const beaconMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const beacon = new THREE.Mesh(shared.beaconGeo, beaconMat);
      beacon.position.y = 10;
      g.add(beacon);

      // Always visible name + distance sprite
      const lbl = makeLabelSprite(data.name || 'Kanka', 'rgba(0,0,0,0.75)', PLAYER_HEX_CSS[colorIdx % PLAYER_HEX_CSS.length], false);
      lbl.position.y = 2.45;
      g.add(lbl);

      scene.add(g);
      av = {
        id: peerId,
        group: g,
        lbl,
        tx: data.x || 12,
        tz: data.z || 12,
        tyaw: data.yaw || 0,
        crouch: !!data.crouch,
        hidden: !!data.hidden,
        name: data.name || 'Kanka',
        colorCss: PLAYER_HEX_CSS[colorIdx % PLAYER_HEX_CSS.length]
      };
      remoteAvatars.set(peerId, av);
    }

    av.tx = data.x;
    av.tz = data.z;
    av.tyaw = data.yaw;
    av.crouch = !!data.crouch;
    av.hidden = !!data.hidden;
    av.name = data.name || av.name;
  }

  function removeRemotePlayer(peerId) {
    const av = remoteAvatars.get(peerId);
    if (!av) return;
    scene.remove(av.group);
    remoteAvatars.delete(peerId);
  }

  function updateRemotePlayersVisual(dt, localX, localZ) {
    const lerp = Math.min(1, dt * 14);
    const list = [];
    for (const av of remoteAvatars.values()) {
      av.group.position.x += (av.tx - av.group.position.x) * lerp;
      av.group.position.z += (av.tz - av.group.position.z) * lerp;
      av.group.rotation.y = av.tyaw;
      const targetScaleY = av.crouch ? 0.52 : 1.0;
      av.group.scale.y += (targetScaleY - av.group.scale.y) * lerp;

      const dist = Math.round(Math.hypot(av.tx - localX, av.tz - localZ));
      updateLabelText(av.lbl, `${av.name} (${dist}m)`);
      list.push({
        name: av.name,
        x: av.tx,
        z: av.tz,
        dist,
        colorCss: av.colorCss,
        hidden: av.hidden
      });
    }
    return list;
  }

  return {
    init,
    registerChaserImage,
    spawnChasers,
    onChunkLoaded,
    onChunkUnloaded,
    updateProps,
    updateChasersHost,
    applyRemoteChasers,
    serializeChasers,
    getNearestChaserTo,
    getChaserPositions,
    upsertRemotePlayer,
    removeRemotePlayer,
    updateRemotePlayersVisual
  };
})();
