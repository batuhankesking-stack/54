// 54KAÇIŞ - Main Engine: Pro Lobby, Live 3D Backdrop, Landscape Fullscreen, Mini-Radar & Loop
(function () {
  window.BackroomsGameStarted = false;

  const container = document.getElementById('game-container');
  const lobbyScreen = document.getElementById('lobby-screen');
  const menuMainFields = document.getElementById('menu-main-fields');
  const hudEl = document.getElementById('hud');
  const blackoutEl = document.getElementById('blackout-overlay');
  const caughtEl = document.getElementById('caught-overlay');
  const caughtImg = document.getElementById('caught-img');
  const caughtText = document.getElementById('caught-text');
  const rotateOverlay = document.getElementById('rotate-overlay');

  // HUD
  const radarCanvas = document.getElementById('radar-canvas');
  const radarCtx = radarCanvas.getContext('2d');
  const statScoreEl = document.getElementById('stat-score');
  const statDistEl = document.getElementById('stat-distance');
  const statBuffEl = document.getElementById('stat-speed-buff');
  const biomeBanner = document.getElementById('biome-banner');
  const eventBanner = document.getElementById('event-banner');
  const hideBanner = document.getElementById('hide-banner');
  const tableHint = document.getElementById('table-hint');
  const friendsChip = document.getElementById('friends-chip');
  const staminaBar = document.getElementById('stamina-bar');
  const crouchBtn = document.getElementById('btn-crouch');
  const memeToast = document.getElementById('meme-toast');

  // Lobby
  const playerNameInput = document.getElementById('player-name');
  const joinCodeInput = document.getElementById('join-code-input');
  const roomPanel = document.getElementById('room-panel');
  const roomCodeDisplay = document.getElementById('room-code-display');
  const netStatusEl = document.getElementById('net-status');
  const btnStartCoop = document.getElementById('btn-start-coop');
  const btnCopyLink = document.getElementById('btn-copy-link');
  const btnLeaveRoom = document.getElementById('btn-leave-room');

  let scene, camera, renderer, hemiLight, dirLight;
  let worldSeed = 5454;

  const player = {
    x: 12,
    y: 1.65,
    z: 12,
    vy: 0,
    onGround: true,
    stamina: 100,
    hidden: false,
    invuln: 0,
    speedBuff: 0,
    score: 0,
    maxDist: 0
  };

  let lightTimer = 24;
  let lightOff = false;
  let lightFlicker = false;
  let lightLevel = 1;
  let lastNetSync = 0;
  let lastFrameTime = performance.now();
  let totalTime = 0;
  let toastTimeout = null;
  let skyR = 0xd8, skyG = 0xcc, skyB = 0x8a;

  const ZONE_LABELS = {
    indoor: '🏢 Sarı Ofisler',
    courtyard: '🌳 Dışarı — Havuzlu Avlu',
    warzone: '🦅 Dışarı — Savaş Meydanı',
    stage: '🐷 Dışarı — Parti Sahnesi'
  };

  const CAUGHT_QUOTES = [
    'YAKALANDIN! 💀',
    'MASANIN ALTINA GİRSEYDİN! 🪑',
    'BÖYLEMİŞ KARA YAZIMIZ 😂',
    'YİNE YAKALADI! 🏃💨'
  ];

  function requestLandscapeFullscreen() {
    const el = document.documentElement;
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    } else if (el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
    }
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock('landscape').catch(() => {});
    }
  }

  function checkOrientation() {
    if (!window.BackroomsGameStarted) {
      rotateOverlay.classList.add('hidden');
      return;
    }
    const isMobilePortrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
    rotateOverlay.classList.toggle('hidden', !isMobilePortrait);
  }

  function initThree() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd8cc8a);
    scene.fog = new THREE.Fog(0xd8cc8a, 18, 56);

    camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.1, 75);
    camera.rotation.order = 'YXZ';

    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
    renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(renderer.domElement);

    hemiLight = new THREE.HemisphereLight(0xfffbe6, 0x8a7d4a, 1.35);
    scene.add(hemiLight);

    dirLight = new THREE.DirectionalLight(0xfffdf0, 0.85);
    dirLight.position.set(16, 28, 12);
    scene.add(dirLight);

    window.BackroomsWorld.init(scene, worldSeed);
    window.BackroomsEntities.init(scene);
    window.BackroomsControls.init(container);

    // Preload initial world around spawn for live 3D menu backdrop
    window.BackroomsWorld.updateAround(12, 12, 0);

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      checkOrientation();
    });
  }

  async function loadDefaultChasers() {
    await window.BackroomsEntities.registerChaserImage('Takipçi', 'assets/chasers/chaser-1.jpg', 5.3, 'BURAYA GEL!');
  }

  function showToast(text) {
    memeToast.textContent = text;
    memeToast.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => memeToast.classList.add('hidden'), 2400);
  }

  function triggerCaught(chaser) {
    player.invuln = 3.5;
    player.score = Math.max(0, player.score - 25);
    window.BackroomsAudio.playCaught();

    caughtImg.src = (chaser && chaser.src) ? chaser.src : 'assets/chasers/chaser-1.jpg';
    caughtText.textContent = CAUGHT_QUOTES[Math.floor(Math.random() * CAUGHT_QUOTES.length)];
    caughtEl.classList.remove('hidden');

    const ang = Math.random() * Math.PI * 2;
    const res = window.BackroomsWorld.resolveCollision(
      player.x + Math.cos(ang) * 9,
      player.z + Math.sin(ang) * 9,
      0.38,
      false
    );
    player.x = res.x;
    player.z = res.z;

    setTimeout(() => caughtEl.classList.add('hidden'), 950);
  }

  function startGame(seedToUse) {
    if (seedToUse) worldSeed = seedToUse;
    window.BackroomsGameStarted = true;
    window.BackroomsAudio.ensure();
    window.BackroomsAudio.startMusic();
    requestLandscapeFullscreen();

    window.BackroomsWorld.setSeed(worldSeed);
    player.x = 12;
    player.z = 12;
    player.y = 1.65;
    player.vy = 0;
    player.stamina = 100;
    player.invuln = 3.0;
    player.speedBuff = 0;
    player.score = 0;
    player.maxDist = 0;

    window.BackroomsWorld.updateAround(player.x, player.z, 0);
    window.BackroomsEntities.spawnChasers(2, player.x, player.z);

    lobbyScreen.classList.add('hidden');
    hudEl.classList.remove('hidden');
    checkOrientation();

    showToast('🏃 Kaç! Masaların altına girersen canavarlar seni GÖREMEZ!');
  }

  function updateLightsAndSky(dt, role, zone) {
    if (role !== 'guest') {
      lightTimer -= dt;
      if (!lightOff && lightTimer <= 0.85 && lightTimer > 0) {
        if (!lightFlicker) {
          lightFlicker = true;
          window.BackroomsAudio.playLightFlicker(true);
        }
      }
      if (!lightOff && lightTimer <= 0) {
        lightOff = true;
        lightFlicker = false;
        lightTimer = 3.8 + Math.random() * 2.2;
        window.BackroomsAudio.playLightFlicker(true);
      } else if (lightOff && lightTimer <= 0) {
        lightOff = false;
        lightFlicker = false;
        lightTimer = 22 + Math.random() * 14;
        window.BackroomsAudio.playLightFlicker(false);
      }
    }

    let targetLight = 1.0;
    if (lightOff) targetLight = 0.14;
    else if (lightFlicker) targetLight = Math.random() > 0.45 ? 0.25 : 1.0;

    lightLevel += (targetLight - lightLevel) * Math.min(1, dt * 16);
    hemiLight.intensity = 1.35 * lightLevel;
    dirLight.intensity = 0.85 * lightLevel;
    window.BackroomsWorld.setCeilingGlow(lightLevel);
    window.BackroomsAudio.setLightLevel(lightLevel);

    // Smooth atmospheric sky shift between Indoor Yellow and Outdoor Dusk Sky!
    let tR = 0xd8, tG = 0xcc, tB = 0x8a;
    if (zone === 'courtyard' || zone === 'stage') {
      tR = 0x42; tG = 0x5c; tB = 0x87; // Twilight blue sky
    } else if (zone === 'warzone') {
      tR = 0x78; tG = 0x4b; tB = 0x3b; // Dramatic war dusk sky
    }
    const lerpSky = Math.min(1, dt * 2.5);
    skyR += (tR - skyR) * lerpSky;
    skyG += (tG - skyG) * lerpSky;
    skyB += (tB - skyB) * lerpSky;

    const r = Math.round(skyR * lightLevel + 8 * (1 - lightLevel));
    const g = Math.round(skyG * lightLevel + 8 * (1 - lightLevel));
    const b = Math.round(skyB * lightLevel + 10 * (1 - lightLevel));
    const colHex = (r << 16) | (g << 8) | b;
    scene.background.setHex(colHex);
    scene.fog.color.setHex(colHex);

    blackoutEl.classList.toggle('dark', lightOff);
    eventBanner.classList.toggle('hidden', !lightOff);
  }

  // Draw rotating Mini-Radar so friends NEVER lose each other & can always spot nearby tables!
  function drawRadar(yaw, friendsList) {
    const w = radarCanvas.width;
    const h = radarCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const R = w / 2 - 4;
    const range = 36; // 36m visible radius

    radarCtx.clearRect(0, 0, w, h);

    // Grid rings
    radarCtx.strokeStyle = 'rgba(245, 196, 61, 0.2)';
    radarCtx.lineWidth = 1;
    radarCtx.beginPath();
    radarCtx.arc(cx, cy, R * 0.5, 0, Math.PI * 2);
    radarCtx.stroke();

    const cos = Math.cos(-yaw);
    const sin = Math.sin(-yaw);

    function toRadar(wx, wz) {
      const dx = wx - player.x;
      const dz = wz - player.z;
      const rx = dx * cos - dz * sin;
      const rz = dx * sin + dz * cos;
      return { x: (rx / range) * R, y: (rz / range) * R };
    }

    // Nearby Tables (brown squares)
    const tables = window.BackroomsWorld.getNearbyTables(player.x, player.z);
    radarCtx.fillStyle = 'rgba(180, 120, 60, 0.85)';
    for (const tb of tables) {
      const p = toRadar(tb.x, tb.z);
      if (Math.hypot(p.x, p.y) <= R - 3) {
        radarCtx.fillRect(cx + p.x - 2.5, cy + p.y - 2.5, 5, 5);
      }
    }

    // Chasers (red warning blips)
    const cList = window.BackroomsEntities.getChaserPositions();
    for (const ch of cList) {
      const p = toRadar(ch.x, ch.z);
      const d = Math.hypot(p.x, p.y);
      if (d <= R - 3) {
        radarCtx.fillStyle = '#ff3b30';
        radarCtx.beginPath();
        radarCtx.arc(cx + p.x, cy + p.y, 4, 0, Math.PI * 2);
        radarCtx.fill();
      }
    }

    // Friends (bright colored dots, clamped to radar ring if far away so you ALWAYS know direction!)
    for (const f of friendsList) {
      const p = toRadar(f.x, f.z);
      const d = Math.hypot(p.x, p.y);
      let px = p.x;
      let py = p.y;
      if (d > R - 5) {
        px = (p.x / d) * (R - 5);
        py = (p.y / d) * (R - 5);
      }
      radarCtx.fillStyle = f.colorCss || '#38e57c';
      radarCtx.beginPath();
      radarCtx.arc(cx + px, cy + py, 4.5, 0, Math.PI * 2);
      radarCtx.fill();
      radarCtx.strokeStyle = '#fff';
      radarCtx.lineWidth = 1.2;
      radarCtx.stroke();
    }

    // Local player arrow in center
    radarCtx.fillStyle = '#ffffff';
    radarCtx.beginPath();
    radarCtx.moveTo(cx, cy - 6);
    radarCtx.lineTo(cx - 4.5, cy + 4);
    radarCtx.lineTo(cx + 4.5, cy + 4);
    radarCtx.closePath();
    radarCtx.fill();
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;
    totalTime += dt;

    // Live 3D animated background behind Main Menu
    if (!window.BackroomsGameStarted) {
      const ang = totalTime * 0.14;
      camera.position.set(12 + Math.cos(ang) * 4.5, 2.2, 12 + Math.sin(ang) * 4.5);
      camera.rotation.y = -ang + Math.PI * 0.5;
      camera.rotation.x = -0.06;
      window.BackroomsEntities.updateProps(totalTime, 12, 12);
      renderer.render(scene, camera);
      return;
    }

    const input = window.BackroomsControls.sampleInput();
    const role = window.BackroomsNet.getRole();

    if (player.speedBuff > 0) {
      player.speedBuff = Math.max(0, player.speedBuff - dt);
      statBuffEl.style.display = 'block';
    } else {
      statBuffEl.style.display = 'none';
    }

    const moving = Math.hypot(input.moveX, input.moveZ) > 0.08;
    const hasTurbo = player.speedBuff > 0;
    const canSprint = (input.sprint || hasTurbo) && !input.crouch && moving && (hasTurbo || player.stamina > 3);
    if (canSprint && !hasTurbo) {
      player.stamina = Math.max(0, player.stamina - dt * 24);
    } else {
      player.stamina = Math.min(100, player.stamina + dt * 20);
    }
    staminaBar.style.width = player.stamina + '%';

    const baseSpeed = input.crouch ? 3.6 : (canSprint ? 8.6 : 5.6);
    const speed = hasTurbo ? baseSpeed * 1.38 : baseSpeed;

    if (moving) {
      const sin = Math.sin(input.yaw);
      const cos = Math.cos(input.yaw);
      const fx = -sin, fz = -cos;
      const rx = cos, rz = -sin;
      let vx = fx * -input.moveZ + rx * input.moveX;
      let vz = fz * -input.moveZ + rz * input.moveX;
      const vLen = Math.hypot(vx, vz);
      if (vLen > 1) { vx /= vLen; vz /= vLen; }

      const res = window.BackroomsWorld.resolveCollision(player.x + vx * speed * dt, player.z + vz * speed * dt, 0.36, input.crouch);
      player.x = res.x;
      player.z = res.z;
      if (player.onGround) window.BackroomsAudio.playStep(input.crouch, canSprint);
    }

    const baseEye = input.crouch ? 0.62 : 1.65;
    if (input.jump && player.onGround && !input.crouch) {
      player.vy = 5.9;
      player.onGround = false;
    }
    if (!player.onGround) {
      player.vy -= 16 * dt;
      player.y += player.vy * dt;
      if (player.y <= baseEye) {
        player.y = baseEye;
        player.vy = 0;
        player.onGround = true;
      }
    } else {
      player.y += (baseEye - player.y) * Math.min(1, dt * 14);
    }

    // Table Hiding Check
    const tStatus = window.BackroomsWorld.checkTableStatus(player.x, player.z, input.crouch);
    player.hidden = tStatus.underTable;
    hideBanner.classList.toggle('hidden', !player.hidden);
    tableHint.classList.toggle('hidden', !(tStatus.nearTable && !input.crouch));
    crouchBtn.classList.toggle('near-table', tStatus.nearTable && !input.crouch);

    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);

    const bob = (moving && player.onGround) ? Math.sin(totalTime * (canSprint ? 15 : 10)) * 0.04 : 0;
    camera.position.set(player.x, player.y + bob, player.z);
    camera.rotation.y = input.yaw;
    camera.rotation.x = input.pitch;

    // Infinite chunks & collectibles
    const worldRes = window.BackroomsWorld.updateAround(player.x, player.z, totalTime);
    biomeBanner.textContent = ZONE_LABELS[worldRes.zone] || '🏢 Sarı Ofisler';
    if (worldRes.picked === 'speed') {
      player.speedBuff = 12;
      player.score += 50;
      window.BackroomsAudio.playPickup('speed');
      showToast('⚡ ENERJİ İÇECEĞİ! 12sn Turbo Hız (+50)');
    } else if (worldRes.picked === 'gold') {
      player.score += 100;
      window.BackroomsAudio.playPickup('gold');
      showToast('🏆 ALTIN ESER BULUNDU! (+100 Puan)');
    }

    const distOrigin = Math.floor(Math.hypot(player.x - 12, player.z - 12));
    if (distOrigin > player.maxDist) {
      player.score += (distOrigin - player.maxDist);
      player.maxDist = distOrigin;
    }
    statDistEl.textContent = `📏 ${player.maxDist}m`;
    statScoreEl.textContent = `🏆 ${player.score}`;

    const propInfo = window.BackroomsEntities.updateProps(totalTime, player.x, player.z);
    updateLightsAndSky(dt, role, worldRes.zone);

    let nearestChaserDist = 999;
    if (role !== 'guest') {
      const playersList = [
        { x: player.x, z: player.z, hidden: player.hidden, invuln: player.invuln },
        ...window.BackroomsNet.getRemoteStatesForHostAI()
      ];
      nearestChaserDist = window.BackroomsEntities.updateChasersHost(
        dt,
        totalTime,
        playersList,
        Math.min(1.8, totalTime * 0.008)
      );
    } else {
      nearestChaserDist = window.BackroomsEntities.getNearestChaserTo(player.x, player.z).dist;
    }

    if (!player.hidden && player.invuln <= 0) {
      const nInfo = window.BackroomsEntities.getNearestChaserTo(player.x, player.z);
      if (nInfo.chaser && nInfo.dist < 1.15) triggerCaught(nInfo.chaser);
    }

    const friendsList = window.BackroomsEntities.updateRemotePlayersVisual(dt, player.x, player.z);
    if (friendsList.length > 0) {
      friendsChip.classList.remove('hidden');
      friendsChip.textContent = friendsList.map((f) => `${f.name}: ${f.dist}m`).join(' • ');
    } else {
      friendsChip.classList.add('hidden');
    }

    drawRadar(input.yaw, friendsList);

    window.BackroomsAudio.updateProximity(
      nearestChaserDist,
      propInfo.nearestPigDist,
      propInfo.nearestDogDist,
      worldRes.zone === 'warzone',
      player.hidden
    );

    if (role !== 'solo' && now - lastNetSync > 50) {
      lastNetSync = now;
      window.BackroomsNet.syncTick(
        {
          x: player.x,
          z: player.z,
          yaw: input.yaw,
          crouch: input.crouch,
          hidden: player.hidden
        },
        role === 'host' ? window.BackroomsEntities.serializeChasers() : null,
        lightOff,
        lightFlicker
      );
    }

    renderer.render(scene, camera);
  }

  function bindUI() {
    document.getElementById('btn-solo').addEventListener('click', () => {
      window.BackroomsNet.cleanup();
      worldSeed = Math.floor(Math.random() * 999999) + 1;
      startGame(worldSeed);
    });

    document.getElementById('btn-host').addEventListener('click', () => {
      window.BackroomsAudio.ensure();
      window.BackroomsAudio.startMusic();
      worldSeed = Math.floor(Math.random() * 999999) + 1;
      const code = window.BackroomsNet.hostRoom(playerNameInput.value.trim() || 'Host', worldSeed, []);
      roomCodeDisplay.textContent = code;
      menuMainFields.classList.add('hidden');
      roomPanel.classList.remove('hidden');
      btnStartCoop.classList.remove('hidden');
    });

    document.getElementById('btn-join').addEventListener('click', () => {
      window.BackroomsAudio.ensure();
      window.BackroomsAudio.startMusic();
      const code = joinCodeInput.value.trim();
      if (!code) return;
      menuMainFields.classList.add('hidden');
      roomPanel.classList.remove('hidden');
      btnStartCoop.classList.add('hidden');
      roomCodeDisplay.textContent = code.toUpperCase();
      window.BackroomsNet.joinRoom(code, playerNameInput.value.trim() || 'Oyuncu');
    });

    btnLeaveRoom.addEventListener('click', () => {
      window.BackroomsNet.cleanup();
      roomPanel.classList.add('hidden');
      menuMainFields.classList.remove('hidden');
    });

    btnStartCoop.addEventListener('click', () => {
      window.BackroomsNet.startHostGame(worldSeed);
      startGame(worldSeed);
    });

    btnCopyLink.addEventListener('click', () => {
      const code = window.BackroomsNet.getRoomCode();
      const url = `${location.origin}${location.pathname}?room=${code}`;
      navigator.clipboard?.writeText(url).then(() => {
        btnCopyLink.textContent = 'Kopyalandı!';
        setTimeout(() => (btnCopyLink.textContent = 'Link Kopyala'), 1500);
      }).catch(() => prompt('Link:', url));
    });

    document.getElementById('btn-force-landscape').addEventListener('click', requestLandscapeFullscreen);
    document.getElementById('btn-fullscreen').addEventListener('click', (e) => {
      e.stopPropagation();
      requestLandscapeFullscreen();
    });

    const soundBtn = document.getElementById('btn-sound-toggle');
    soundBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = !window.BackroomsAudio.isMuted();
      window.BackroomsAudio.setMuted(next);
      soundBtn.textContent = next ? '🔇' : '🔊';
    });

    document.getElementById('btn-menu').addEventListener('click', (e) => {
      e.stopPropagation();
      document.exitPointerLock?.();
      window.BackroomsGameStarted = false;
      hudEl.classList.add('hidden');
      rotateOverlay.classList.add('hidden');
      lobbyScreen.classList.remove('hidden');
    });

    const EMOTE_TEXT = {
      run: '🏃 KAÇIN!',
      table: '🪑 MASANIN ALTINA!',
      bruh: '🗿 BRUH...',
      boom: '💥 BOOM!'
    };
    document.querySelectorAll('.emote-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const kind = btn.dataset.emote;
        window.BackroomsAudio.playEmote(kind);
        window.BackroomsNet.sendEmote(kind);
        showToast(`${playerNameInput.value || 'Sen'}: ${EMOTE_TEXT[kind]}`);
      });
    });

    window.addEventListener('keydown', (e) => {
      if (!window.BackroomsGameStarted) return;
      const map = { Digit1: 'run', Digit2: 'table', Digit3: 'bruh', Digit4: 'boom' };
      if (map[e.code]) {
        const kind = map[e.code];
        window.BackroomsAudio.playEmote(kind);
        window.BackroomsNet.sendEmote(kind);
        showToast(`${playerNameInput.value || 'Sen'}: ${EMOTE_TEXT[kind]}`);
      }
    });

    window.BackroomsNet.setCallbacks({
      onStatus: (msg) => { netStatusEl.textContent = msg; },
      onGameStart: (seed) => startGame(seed),
      onRemotePlayers: (others) => {
        for (const p of others) {
          window.BackroomsEntities.upsertRemotePlayer(p.id, p, p.colorIdx || 1);
        }
      },
      onRemoteLeft: (peerId) => window.BackroomsEntities.removeRemotePlayer(peerId),
      onHostWorldState: (st) => {
        if (st.chasers) window.BackroomsEntities.applyRemoteChasers(st.chasers, player.x, player.z, totalTime);
        if (typeof st.lightOff === 'boolean') {
          if (st.lightOff !== lightOff) window.BackroomsAudio.playLightFlicker(st.lightOff);
          lightOff = st.lightOff;
          lightFlicker = !!st.flicker;
        }
      },
      onEmote: (sender, kind) => {
        window.BackroomsAudio.playEmote(kind);
        showToast(`${sender}: ${EMOTE_TEXT[kind] || kind}`);
      }
    });

    const params = new URLSearchParams(location.search);
    const roomParam = params.get('room');
    if (roomParam) joinCodeInput.value = roomParam.toUpperCase();
  }

  initThree();
  bindUI();
  loadDefaultChasers();
  requestAnimationFrame(loop);
})();
