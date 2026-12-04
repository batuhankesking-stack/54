// Absurd 3D Entities (Dancing Pigs, Singing Dogs, America War Chaos) & Nextbot Chasers
window.BackroomsEntities = (function () {
  let scene = null;
  const chunkProps = new Map(); // chunkKey -> array of { mesh, kind, baseY, phase, extra }
  const chasers = [];           // Nextbot chasers
  const chaserCatalog = [];     // { name, src, tex, speed, taunt }
  const remoteAvatars = new Map(); // peerId -> { group, body, head, labelSprite, bubbleSprite, bubbleTimer }

  // Shared lightweight low-poly geometries & materials
  let shared = null;

  function initShared() {
    if (shared) return;
    shared = {
      box: new THREE.BoxGeometry(1, 1, 1),
      sphere: new THREE.SphereGeometry(0.45, 8, 6),
      cone: new THREE.ConeGeometry(0.8, 2.8, 8, 1, true),
      plane: new THREE.PlaneGeometry(1.75, 2.15),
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
      duckMat: new THREE.MeshLambertMaterial({ color: 0xffe100 }),
      cheeseMat: new THREE.MeshLambertMaterial({ color: 0xffb703 }),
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

  function makeLabelSprite(text, bgColor = 'rgba(0,0,0,0.72)', textColor = '#fff') {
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
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.slice(0, 18), 128, 33);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(2.1, 0.52, 1);
    return sp;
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

    // Sunglasses for comedic vibe
    const shades = new THREE.Mesh(shared.box, shared.darkMat);
    shades.scale.set(0.54, 0.14, 0.1);
    shades.position.set(0, 1.12, 0.99);
    g.add(shades);

    // 4 legs
    const legOffsets = [[-0.3, -0.4], [0.3, -0.4], [-0.3, 0.4], [0.3, 0.4]];
    for (const [lx, lz] of legOffsets) {
      const leg = new THREE.Mesh(shared.box, shared.pigSnoutMat);
      leg.scale.set(0.2, 0.45, 0.2);
      leg.position.set(lx, 0.22, lz);
      g.add(leg);
    }

    // Disco light cone overhead
    const cone = new THREE.Mesh(shared.cone, shared.discoConeMat);
    cone.position.y = 2.1;
    g.add(cone);

    const lbl = makeLabelSprite('🐷 DANSÇI DOMUZ', 'rgba(255,0,160,0.75)', '#fff');
    lbl.position.y = 2.05;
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

    const lbl = makeLabelSprite('🐶 ♪ LA LA LAAA ♫', 'rgba(30,90,220,0.8)', '#fff');
    lbl.position.y = 1.88;
    g.add(lbl);

    return { group: g, head, jaw };
  }

  function createWarChopper() {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(shared.box, shared.chopperMat);
    hull.scale.set(1.2, 1.0, 2.8);
    g.add(hull);

    const tail = new THREE.Mesh(shared.box, shared.chopperMat);
    tail.scale.set(0.35, 0.35, 2.2);
    tail.position.set(0, 0.2, -2.2);
    g.add(tail);

    const rotor = new THREE.Mesh(shared.box, shared.bladeMat);
    rotor.scale.set(4.5, 0.08, 0.25);
    rotor.position.y = 0.65;
    g.add(rotor);

    const lbl = makeLabelSprite('🚁 FREEDOM CHOPPER', 'rgba(180,30,30,0.82)', '#fff');
    lbl.position.y = 1.4;
    g.add(lbl);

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
    wingL.scale.set(1.3, 0.09, 0.55);
    wingL.position.set(-0.9, 0.1, 0);
    g.add(wingL);

    const wingR = wingL.clone();
    wingR.position.x = 0.9;
    g.add(wingR);

    const lbl = makeLabelSprite('🦅 AMERİKA KARTALI!', 'rgba(15,60,160,0.82)', '#fff');
    lbl.position.y = 0.95;
    g.add(lbl);

    return { group: g, wingL, wingR };
  }

  function createAbsurdProp(kind) {
    const g = new THREE.Group();
    if (kind === 'duck') {
      const body = new THREE.Mesh(shared.box, shared.duckMat);
      body.scale.set(0.9, 0.7, 1.1);
      g.add(body);
      const head = new THREE.Mesh(shared.box, shared.duckMat);
      head.scale.set(0.5, 0.5, 0.5);
      head.position.set(0, 0.55, 0.35);
      g.add(head);
      const beak = new THREE.Mesh(shared.box, shared.pigSnoutMat);
      beak.scale.set(0.32, 0.14, 0.3);
      beak.position.set(0, 0.45, 0.72);
      g.add(beak);
    } else {
      // Giant floating meme cheese wedge / cube
      const cheese = new THREE.Mesh(shared.box, shared.cheeseMat);
      cheese.scale.set(1.25, 0.85, 1.25);
      g.add(cheese);
      const lbl = makeLabelSprite('🧀 UÇAN PEYNİR', 'rgba(180,120,0,0.78)', '#fff');
      lbl.position.y = 1.1;
      g.add(lbl);
    }
    return { group: g };
  }

  function init(threeScene) {
    scene = threeScene;
    initShared();
  }

  function registerChaserImage(name, srcOrDataUrl, speed = 5.5, taunt = 'KAÇ!') {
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
            tex: window.BackroomsTextures.makeFallbackChaserTexture(),
            speed,
            taunt
          };
          chaserCatalog.push(item);
          resolve(item);
        }
      );
    });
  }

  function getCatalog() {
    return chaserCatalog;
  }

  function clearChasers() {
    for (const c of chasers) {
      scene.remove(c.group);
    }
    chasers.length = 0;
  }

  function spawnChasers(count = 3, centerX = 8, centerZ = 8) {
    clearChasers();
    if (chaserCatalog.length === 0) {
      chaserCatalog.push({
        name: 'Nextbot',
        src: '',
        tex: window.BackroomsTextures.makeFallbackChaserTexture(),
        speed: 5.5,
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

      const statusLabel = makeLabelSprite(`😈 ${cat.name}`, 'rgba(200,20,20,0.82)', '#fff');
      statusLabel.position.y = 2.65;
      g.add(statusLabel);

      const angle = (i / Math.max(1, count)) * Math.PI * 2 + 0.7;
      const dist = 26 + i * 7;
      const sx = centerX + Math.cos(angle) * dist;
      const sz = centerZ + Math.sin(angle) * dist;
      g.position.set(sx, 0, sz);
      scene.add(g);

      chasers.push({
        id: i,
        catalogIndex: i % chaserCatalog.length,
        name: cat.name,
        src: cat.src,
        group: g,
        card,
        statusLabel,
        x: sx,
        z: sz,
        vx: 0,
        vz: 0,
        speed: cat.speed + (i % 2) * 0.45,
        state: 'CHASE', // CHASE | CONFUSED
        wanderAngle: angle,
        wanderTimer: 0
      });
    }
  }

  function refreshChaserAppearances() {
    for (let i = 0; i < chasers.length; i++) {
      const c = chasers[i];
      const cat = chaserCatalog[i % chaserCatalog.length];
      if (!cat) continue;
      c.catalogIndex = i % chaserCatalog.length;
      c.name = cat.name;
      c.src = cat.src;
      c.card.material.map = cat.tex;
      c.card.material.needsUpdate = true;
    }
  }

  function onChunkLoaded(chunk, rng) {
    const list = [];
    const ox = chunk.cx * window.BackroomsWorld.CHUNK_SIZE;
    const oz = chunk.cz * window.BackroomsWorld.CHUNK_SIZE;
    const biome = chunk.biome;

    // Guaranteed early comedy in spawn/adjacent chunks + biome entities everywhere
    if (biome === 'disco' || (chunk.cx === 0 && chunk.cz === 0)) {
      const count = biome === 'disco' ? (1 + (rng() > 0.45 ? 1 : 0)) : 1;
      for (let i = 0; i < count; i++) {
        const pig = createDancingPig();
        const px = ox + 3 + rng() * 10;
        const pz = oz + 3 + rng() * 10;
        pig.group.position.set(px, 0, pz);
        scene.add(pig.group);
        list.push({
          kind: 'pig',
          group: pig.group,
          head: pig.head,
          cone: pig.cone,
          baseX: px,
          baseZ: pz,
          phase: rng() * Math.PI * 2
        });
      }
    }

    if (biome === 'choir' || (chunk.cx === 1 && chunk.cz === 0)) {
      const count = biome === 'choir' ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const dog = createSingingDog();
        const dx = ox + 3 + rng() * 10;
        const dz = oz + 3 + rng() * 10;
        dog.group.position.set(dx, 0, dz);
        scene.add(dog.group);
        list.push({
          kind: 'dog',
          group: dog.group,
          head: dog.head,
          jaw: dog.jaw,
          baseX: dx,
          baseZ: dz,
          phase: rng() * Math.PI * 2
        });
      }
    }

    if (biome === 'war') {
      const chopper = createWarChopper();
      chopper.group.position.set(ox + 8, 4.3, oz + 8);
      scene.add(chopper.group);
      list.push({
        kind: 'chopper',
        group: chopper.group,
        rotor: chopper.rotor,
        baseX: ox + 8,
        baseZ: oz + 8,
        phase: rng() * Math.PI * 2
      });

      const eagle = createFreedomEagle();
      eagle.group.position.set(ox + 6, 2.7, oz + 6);
      scene.add(eagle.group);
      list.push({
        kind: 'eagle',
        group: eagle.group,
        wingL: eagle.wingL,
        wingR: eagle.wingR,
        baseX: ox + 8,
        baseZ: oz + 8,
        phase: rng() * Math.PI * 2
      });
    }

    if (biome === 'glitch') {
      const prop = createAbsurdProp(rng() > 0.5 ? 'duck' : 'cheese');
      const gx = ox + 8;
      const gz = oz + 8;
      prop.group.position.set(gx, 1.8, gz);
      scene.add(prop.group);
      list.push({
        kind: 'glitchProp',
        group: prop.group,
        baseX: gx,
        baseZ: gz,
        phase: rng() * Math.PI * 2
      });
    }

    chunkProps.set(chunk.key, list);
  }

  function onChunkUnloaded(chunkKey) {
    const list = chunkProps.get(chunkKey);
    if (!list) return;
    for (const item of list) {
      scene.remove(item.group);
    }
    chunkProps.delete(chunkKey);
  }

  function updateProps(timeSec, px, pz) {
    let nearestPigDist = 999;
    let nearestDogDist = 999;

    for (const list of chunkProps.values()) {
      for (const item of list) {
        const t = timeSec + item.phase;
        if (item.kind === 'pig') {
          item.group.rotation.y = t * 4.5;
          item.group.position.y = Math.abs(Math.sin(t * 7)) * 0.55;
          item.head.rotation.z = Math.sin(t * 10) * 0.28;
          const hue = (t * 0.6) % 1;
          item.cone.material.color.setHSL(hue, 1, 0.55);
          const d = Math.hypot(item.baseX - px, item.baseZ - pz);
          if (d < nearestPigDist) nearestPigDist = d;
        } else if (item.kind === 'dog') {
          item.group.rotation.y = Math.sin(t * 1.6) * 0.5;
          item.jaw.position.y = 0.82 - Math.abs(Math.sin(t * 11)) * 0.14;
          item.head.rotation.x = -0.15 - Math.abs(Math.sin(t * 5)) * 0.2;
          const d = Math.hypot(item.baseX - px, item.baseZ - pz);
          if (d < nearestDogDist) nearestDogDist = d;
        } else if (item.kind === 'chopper') {
          item.rotor.rotation.y = t * 18;
          item.group.position.x = item.baseX + Math.cos(t * 0.9) * 5.2;
          item.group.position.z = item.baseZ + Math.sin(t * 0.9) * 5.2;
          item.group.rotation.y = -t * 0.9;
        } else if (item.kind === 'eagle') {
          item.group.position.x = item.baseX + Math.sin(t * 1.4) * 5.5;
          item.group.position.z = item.baseZ + Math.cos(t * 1.4) * 5.5;
          item.group.position.y = 2.6 + Math.sin(t * 3) * 0.4;
          item.group.rotation.y = t * 1.4;
          const flap = Math.sin(t * 12) * 0.5;
          item.wingL.rotation.z = flap;
          item.wingR.rotation.z = -flap;
        } else if (item.kind === 'glitchProp') {
          item.group.rotation.y = t * 2.5;
          item.group.rotation.x = Math.sin(t * 1.7) * 0.35;
          item.group.position.y = 1.7 + Math.sin(t * 3.2) * 0.45;
        }
      }
    }

    return { nearestPigDist, nearestDogDist };
  }

  // Host AI update: chases nearest VISIBLE (non-hidden) player; confused when players hide under tables!
  function updateChasersHost(dt, timeSec, playersList, chaosBoost) {
    let nearestToLocal = 999;
    const localPlayer = playersList[0];

    for (const c of chasers) {
      // Find closest visible (not hidden under a table) player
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

      // Keep chasers relevant in an endless map: if way too far (>48m) from all players, reposition ahead!
      let minAnyDist = 999;
      let anchor = localPlayer;
      for (const p of playersList) {
        const d = Math.hypot(p.x - c.x, p.z - c.z);
        if (d < minAnyDist) {
          minAnyDist = d;
          anchor = p;
        }
      }
      if (minAnyDist > 48 && anchor) {
        const ang = Math.random() * Math.PI * 2;
        c.x = anchor.x + Math.cos(ang) * 26;
        c.z = anchor.z + Math.sin(ang) * 26;
      }

      if (target) {
        if (c.state !== 'CHASE') {
          c.state = 'CHASE';
        }
        const dx = target.x - c.x;
        const dz = target.z - c.z;
        const len = Math.hypot(dx, dz) || 1;
        const spd = c.speed + Math.min(2.2, chaosBoost * 1.4);
        c.vx = (dx / len) * spd;
        c.vz = (dz / len) * spd;
      } else {
        // ALL players are hidden under tables (or invulnerable)! Monster CANNOT see them!
        c.state = 'CONFUSED';
        c.wanderTimer -= dt;
        if (c.wanderTimer <= 0) {
          c.wanderTimer = 1.4 + Math.random() * 1.8;
          c.wanderAngle += (Math.random() - 0.5) * 2.8;
        }
        const wanderSpd = c.speed * 0.55;
        c.vx = Math.cos(c.wanderAngle) * wanderSpd;
        c.vz = Math.sin(c.wanderAngle) * wanderSpd;
      }

      const nextX = c.x + c.vx * dt;
      const nextZ = c.z + c.vz * dt;
      // Chasers glide around walls (crouched=true so tables don't block them, they walk past tables!)
      const res = window.BackroomsWorld.resolveCollision(nextX, nextZ, 0.52, true);
      if (Math.hypot(res.x - nextX, res.z - nextZ) > 0.05 && c.state === 'CONFUSED') {
        c.wanderAngle += Math.PI * 0.7;
      }
      c.x = res.x;
      c.z = res.z;

      c.group.position.set(c.x, 0, c.z);
      // Funny jitter bounce while chasing
      c.card.position.y = 1.25 + Math.abs(Math.sin(timeSec * 12 + c.id)) * 0.14;
      c.card.lookAt(localPlayer.x, 1.25, localPlayer.z);
      c.statusLabel.visible = (c.state === 'CONFUSED' || bestDist < 18);

      const dLocal = Math.hypot(localPlayer.x - c.x, localPlayer.z - c.z);
      if (dLocal < nearestToLocal) nearestToLocal = dLocal;
    }

    return nearestToLocal;
  }

  // Guest visual sync for chasers driven by Host
  function applyRemoteChasers(remoteList, localX, localZ, timeSec) {
    let nearest = 999;
    for (let i = 0; i < remoteList.length && i < chasers.length; i++) {
      const r = remoteList[i];
      const c = chasers[i];
      c.x += (r.x - c.x) * 0.45;
      c.z += (r.z - c.z) * 0.45;
      c.state = r.s === 1 ? 'CONFUSED' : 'CHASE';
      c.group.position.set(c.x, 0, c.z);
      c.card.position.y = 1.25 + Math.abs(Math.sin(timeSec * 12 + c.id)) * 0.14;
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

  // Remote Co-op Players (up to 3 partners = 4 players total!)
  const PLAYER_COLORS = [0x38e57c, 0x00d4ff, 0xff4fd8, 0xf5d142];

  function upsertRemotePlayer(peerId, data, colorIdx = 1) {
    let av = remoteAvatars.get(peerId);
    if (!av) {
      const g = new THREE.Group();
      const col = PLAYER_COLORS[colorIdx % PLAYER_COLORS.length];
      const bodyMat = new THREE.MeshLambertMaterial({ color: col });
      const body = new THREE.Mesh(shared.box, bodyMat);
      body.scale.set(0.65, 1.05, 0.48);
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

      const lbl = makeLabelSprite(data.name || 'Kanka', 'rgba(0,0,0,0.72)', '#fff');
      lbl.position.y = 2.15;
      g.add(lbl);

      scene.add(g);
      av = {
        group: g,
        body,
        head,
        visor,
        lbl,
        tx: data.x || 0,
        tz: data.z || 0,
        tyaw: data.yaw || 0,
        crouch: !!data.crouch,
        hidden: !!data.hidden,
        name: data.name || 'Kanka'
      };
      remoteAvatars.set(peerId, av);
    }

    av.tx = data.x;
    av.tz = data.z;
    av.tyaw = data.yaw;
    av.crouch = !!data.crouch;
    av.hidden = !!data.hidden;
  }

  function removeRemotePlayer(peerId) {
    const av = remoteAvatars.get(peerId);
    if (!av) return;
    scene.remove(av.group);
    remoteAvatars.delete(peerId);
  }

  function clearRemotePlayers() {
    for (const id of Array.from(remoteAvatars.keys())) {
      removeRemotePlayer(id);
    }
  }

  function updateRemotePlayersVisual(dt) {
    const lerp = Math.min(1, dt * 14);
    for (const av of remoteAvatars.values()) {
      av.group.position.x += (av.tx - av.group.position.x) * lerp;
      av.group.position.z += (av.tz - av.group.position.z) * lerp;
      av.group.rotation.y = av.tyaw;
      // Visually duck under tables!
      const targetScaleY = av.crouch ? 0.52 : 1.0;
      av.group.scale.y += (targetScaleY - av.group.scale.y) * lerp;
    }
  }

  return {
    init,
    registerChaserImage,
    getCatalog,
    spawnChasers,
    refreshChaserAppearances,
    onChunkLoaded,
    onChunkUnloaded,
    updateProps,
    updateChasersHost,
    applyRemoteChasers,
    serializeChasers,
    getNearestChaserTo,
    upsertRemotePlayer,
    removeRemotePlayer,
    clearRemotePlayers,
    updateRemotePlayersVisual
  };
})();
