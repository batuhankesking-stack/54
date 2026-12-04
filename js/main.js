// Main Game Loop, Lighting/Blackout System, Lobby & 60 FPS Mobile Renderer
(function () {
  window.BackroomsGameStarted = false;

  const container = document.getElementById('game-container');
  const lobbyScreen = document.getElementById('lobby-screen');
  const hudEl = document.getElementById('hud');
  const blackoutEl = document.getElementById('blackout-overlay');
  const caughtEl = document.getElementById('caught-overlay');
  const caughtImg = document.getElementById('caught-img');
  const caughtText = document.getElementById('caught-text');

  // HUD elements
  const statDistEl = document.getElementById('stat-distance');
  const statChaosEl = document.getElementById('stat-chaos');
  const statCaughtEl = document.getElementById('stat-caught');
  const biomeBanner = document.getElementById('biome-banner');
  const lightBanner = document.getElementById('light-banner');
  const hideBanner = document.getElementById('hide-banner');
  const tableHint = document.getElementById('table-hint');
  const coopBadge = document.getElementById('coop-badge');
  const staminaBar = document.getElementById('stamina-bar');
  const crouchBtn = document.getElementById('btn-crouch');
  const memeToast = document.getElementById('meme-toast');

  // Lobby elements
  const playerNameInput = document.getElementById('player-name');
  const joinCodeInput = document.getElementById('join-code-input');
  const roomPanel = document.getElementById('room-panel');
  const roomCodeDisplay = document.getElementById('room-code-display');
  const netStatusEl = document.getElementById('net-status');
  const btnStartCoop = document.getElementById('btn-start-coop');
  const btnCopyLink = document.getElementById('btn-copy-link');
  const qualitySelect = document.getElementById('quality-select');
  const sensSlider = document.getElementById('sens-slider');
  const customChaserInput = document.getElementById('custom-chaser-input');
  const chaserChipsEl = document.getElementById('chaser-chips');
  const chaserPreview = document.getElementById('chaser-preview');

  // Three.js core
  let scene, camera, renderer, hemiLight, dirLight;
  let worldSeed = Math.floor(Math.random() * 999999) + 1;
  const extraChasers = [];

  // Local player state
  const player = {
    x: 8,
    y: 1.65,
    z: 8,
    vy: 0,
    onGround: true,
    stamina: 100,
    hidden: false,
    invuln: 0,
    caughtCount: 0,
    maxDist: 0
  };

  // Light blackout cycle (driven by host or solo)
  let lightTimer = 18;
  let lightOff = false;
  let lightFlicker = false;
  let lightLevel = 1;
  let lastNetSync = 0;
  let lastFrameTime = performance.now();
  let totalTime = 0;
  let toastTimeout = null;

  const BIOME_LABELS = {
    classic: '🟨 Sarı Koridorlar',
    disco: '🐷 Domuz Diskosu',
    choir: '🐶 Şarkıcı Köpekler',
    war: '🦅 Amerika Savaşı Bölgesi',
    glitch: '🌀 Matrix Kaos'
  };

  const CAUGHT_QUOTES = [
    'YAKALANDIN! 💀',
    'MASANIN ALTINA GİRSEYDİN KANKA! 🪑',
    'ÖLDÜN AMA DEVAM! 😂',
    'BU NE HIZ LAN?! 🏃💨'
  ];

  function initThree() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd8cc8a);
    scene.fog = new THREE.Fog(0xd8cc8a, 14, 44);

    camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.1, 60);
    camera.rotation.order = 'YXZ';

    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    applyQuality();
    renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(renderer.domElement);

    // Bright default lighting (NO dark flashlight-only mode!)
    hemiLight = new THREE.HemisphereLight(0xfffbe6, 0x9c8b4e, 1.35);
    scene.add(hemiLight);

    dirLight = new THREE.DirectionalLight(0xfffdf0, 0.85);
    dirLight.position.set(12, 24, 8);
    scene.add(dirLight);

    window.BackroomsWorld.init(scene, worldSeed);
    window.BackroomsEntities.init(scene);
    window.BackroomsControls.init(container);

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  function applyQuality() {
    if (!renderer) return;
    const isHigh = qualitySelect.value === 'high';
    const maxPR = isHigh ? 2 : 1.25;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));
  }

  function renderChaserChips() {
    const cat = window.BackroomsEntities.getCatalog();
    chaserChipsEl.innerHTML = '';
    if (cat.length > 0 && cat[0].src) {
      chaserPreview.src = cat[0].src;
    }
    cat.forEach((item) => {
      const chip = document.createElement('div');
      chip.className = 'chaser-chip';
      const img = document.createElement('img');
      img.src = item.src || '';
      const span = document.createElement('span');
      span.textContent = item.name;
      chip.appendChild(img);
      chip.appendChild(span);
      chaserChipsEl.appendChild(chip);
    });
  }

  async function loadDefaultChasers() {
    try {
      const res = await fetch('assets/chasers/manifest.json');
      const data = await res.json();
      if (Array.isArray(data.chasers)) {
        for (const c of data.chasers) {
          await window.BackroomsEntities.registerChaserImage(c.name, c.src, c.speed || 5.5, c.taunt || 'KAÇ!');
        }
      }
    } catch (_) {
      await window.BackroomsEntities.registerChaserImage('Gizemli Takipçi', 'assets/chasers/chaser-1.jpg', 5.5, 'BURAYA GEL!');
    }
    renderChaserChips();
  }

  // Compress uploaded phone photos so PeerJS shares them fast
  function handleCustomImageUpload(files) {
    for (const file of files) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement('canvas');
          const size = 256;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, size, size);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
          const name = (file.name || 'Özel Canavar').replace(/\.[^.]+$/, '').slice(0, 14);
          extraChasers.push({ name, dataUrl });
          await window.BackroomsEntities.registerChaserImage(name, dataUrl, 5.7, 'YAKALADIM!');
          window.BackroomsEntities.refreshChaserAppearances();
          window.BackroomsNet.sendCustomChaser(name, dataUrl);
          renderChaserChips();
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    }
  }

  function showToast(text) {
    memeToast.textContent = text;
    memeToast.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => memeToast.classList.add('hidden'), 2400);
  }

  function triggerCaught(chaser) {
    player.caughtCount++;
    player.invuln = 3.5;
    statCaughtEl.textContent = '💀 ' + player.caughtCount;
    window.BackroomsAudio.playCaught();

    caughtImg.src = (chaser && chaser.src) ? chaser.src : 'assets/chasers/chaser-1.jpg';
    caughtText.textContent = CAUGHT_QUOTES[Math.floor(Math.random() * CAUGHT_QUOTES.length)];
    caughtEl.classList.remove('hidden');

    // Nudge player slightly away so they keep running in endless chaos
    const ang = Math.random() * Math.PI * 2;
    const res = window.BackroomsWorld.resolveCollision(
      player.x + Math.cos(ang) * 7,
      player.z + Math.sin(ang) * 7,
      0.38,
      false
    );
    player.x = res.x;
    player.z = res.z;

    setTimeout(() => {
      caughtEl.classList.add('hidden');
    }, 950);
  }

  function startGame(seedToUse) {
    if (seedToUse) worldSeed = seedToUse;
    window.BackroomsGameStarted = true;
    window.BackroomsAudio.ensure();

    window.BackroomsWorld.setSeed(worldSeed);
    player.x = 8;
    player.z = 8;
    player.y = 1.65;
    player.vy = 0;
    player.stamina = 100;
    player.invuln = 2.0;

    window.BackroomsWorld.updateAround(player.x, player.z);
    window.BackroomsEntities.spawnChasers(3, player.x, player.z);

    lobbyScreen.classList.add('hidden');
    hudEl.classList.remove('hidden');

    const role = window.BackroomsNet.getRole();
    if (role === 'solo') {
      coopBadge.classList.add('hidden');
    } else {
      coopBadge.classList.remove('hidden');
      coopBadge.textContent = `👥 ${window.BackroomsNet.getPlayerCount()}/4 • ${window.BackroomsNet.getRoomCode()}`;
    }

    showToast('🏃 Kaç! Masaların altına girersen canavarlar seni GÖREMEZ!');
  }

  function updateLights(dt, role) {
    if (role !== 'guest') {
      lightTimer -= dt;
      if (!lightOff && lightTimer <= 0.9 && lightTimer > 0) {
        if (!lightFlicker) {
          lightFlicker = true;
          window.BackroomsAudio.playLightFlicker(true);
        }
      }
      if (!lightOff && lightTimer <= 0) {
        lightOff = true;
        lightFlicker = false;
        lightTimer = 3.5 + Math.random() * 2.5; // Dark for 3.5-6s
        window.BackroomsAudio.playLightFlicker(true);
      } else if (lightOff && lightTimer <= 0) {
        lightOff = false;
        lightFlicker = false;
        lightTimer = 18 + Math.random() * 14; // Bright for 18-32s
        window.BackroomsAudio.playLightFlicker(false);
      }
    }

    let targetLight = 1.0;
    if (lightOff) {
      targetLight = 0.12;
    } else if (lightFlicker) {
      targetLight = Math.random() > 0.45 ? 0.25 : 1.0;
    }
    lightLevel += (targetLight - lightLevel) * Math.min(1, dt * 16);

    hemiLight.intensity = 1.35 * lightLevel;
    dirLight.intensity = 0.85 * lightLevel;
    window.BackroomsWorld.setCeilingGlow(lightLevel);
    window.BackroomsAudio.setLightLevel(lightLevel);

    // Fog & sky darken during blackout, stay bright otherwise!
    const r = Math.round(0xd8 * lightLevel + 0x0a * (1 - lightLevel));
    const g = Math.round(0xcc * lightLevel + 0x08 * (1 - lightLevel));
    const b = Math.round(0x8a * lightLevel + 0x06 * (1 - lightLevel));
    const colHex = (r << 16) | (g << 8) | b;
    scene.background.setHex(colHex);
    scene.fog.color.setHex(colHex);

    blackoutEl.classList.toggle('dark', lightOff);
    lightBanner.classList.toggle('hidden', !lightOff);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;
    totalTime += dt;

    if (!window.BackroomsGameStarted) {
      renderer.render(scene, camera);
      return;
    }

    const input = window.BackroomsControls.sampleInput();
    const role = window.BackroomsNet.getRole();

    // Sprint & Stamina
    const moving = Math.hypot(input.moveX, input.moveZ) > 0.1;
    const canSprint = input.sprint && !input.crouch && moving && player.stamina > 3;
    if (canSprint) {
      player.stamina = Math.max(0, player.stamina - dt * 28);
    } else {
      player.stamina = Math.min(100, player.stamina + dt * 18);
    }
    staminaBar.style.width = player.stamina + '%';

    const speed = input.crouch ? 3.4 : (canSprint ? 8.2 : 5.4);

    // Move relative to camera yaw
    if (moving) {
      const sin = Math.sin(input.yaw);
      const cos = Math.cos(input.yaw);
      const forwardX = -sin;
      const forwardZ = -cos;
      const rightX = cos;
      const rightZ = -sin;

      let vx = (forwardX * -input.moveZ + rightX * input.moveX);
      let vz = (forwardZ * -input.moveZ + rightZ * input.moveX);
      const vLen = Math.hypot(vx, vz);
      if (vLen > 1) {
        vx /= vLen;
        vz /= vLen;
      }

      const nextX = player.x + vx * speed * dt;
      const nextZ = player.z + vz * speed * dt;
      const res = window.BackroomsWorld.resolveCollision(nextX, nextZ, 0.36, input.crouch);
      player.x = res.x;
      player.z = res.z;

      if (player.onGround) {
        window.BackroomsAudio.playStep(input.crouch, canSprint);
      }
    }

    // Jump & Crouch camera height
    const baseEye = input.crouch ? 0.62 : 1.65;
    if (input.jump && player.onGround && !input.crouch) {
      player.vy = 5.8;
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

    // Table Hiding Check!
    const tStatus = window.BackroomsWorld.checkTableStatus(player.x, player.z, input.crouch);
    player.hidden = tStatus.underTable;
    hideBanner.classList.toggle('hidden', !player.hidden);
    tableHint.classList.toggle('hidden', !(tStatus.nearTable && !input.crouch));
    crouchBtn.classList.toggle('near-table', tStatus.nearTable && !input.crouch);

    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);

    // Camera transform + subtle walk bob
    const bob = (moving && player.onGround) ? Math.sin(totalTime * (canSprint ? 15 : 10)) * 0.045 : 0;
    camera.position.set(player.x, player.y + bob, player.z);
    camera.rotation.y = input.yaw;
    camera.rotation.x = input.pitch;

    // Infinite chunks & stats
    const curBiome = window.BackroomsWorld.updateAround(player.x, player.z);
    biomeBanner.textContent = BIOME_LABELS[curBiome] || '🟨 Sarı Koridorlar';

    const distOrigin = Math.floor(Math.hypot(player.x - 8, player.z - 8));
    if (distOrigin > player.maxDist) player.maxDist = distOrigin;
    const chaosPct = Math.floor(player.maxDist * 0.8 + totalTime * 0.5);
    statDistEl.textContent = `📏 ${player.maxDist}m`;
    statChaosEl.textContent = `🌀 Kaos %${chaosPct}`;

    // Update props (dancing pigs, singing dogs, war choppers, eagles)
    const propInfo = window.BackroomsEntities.updateProps(totalTime, player.x, player.z);

    // Update Lights & Blackouts
    updateLights(dt, role);

    // Update Chasers (Host or Solo runs AI; Guest interpolates)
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
        chaosPct / 100
      );
    } else {
      const nInfo = window.BackroomsEntities.getNearestChaserTo(player.x, player.z);
      nearestChaserDist = nInfo.dist;
    }

    // Check catch collision for local player (ONLY if NOT hidden under a table!)
    if (!player.hidden && player.invuln <= 0) {
      const nInfo = window.BackroomsEntities.getNearestChaserTo(player.x, player.z);
      if (nInfo.chaser && nInfo.dist < 1.15) {
        triggerCaught(nInfo.chaser);
      }
    }

    // Remote co-op avatars smooth movement
    window.BackroomsEntities.updateRemotePlayersVisual(dt);

    // Proximity audio
    window.BackroomsAudio.updateProximity(
      nearestChaserDist,
      propInfo.nearestPigDist,
      propInfo.nearestDogDist,
      curBiome === 'war',
      player.hidden
    );

    // Network sync ~20Hz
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

  // Wire UI Events
  function bindUI() {
    qualitySelect.addEventListener('change', applyQuality);
    sensSlider.addEventListener('input', () => {
      window.BackroomsControls.setSensitivity(parseFloat(sensSlider.value));
    });

    customChaserInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        handleCustomImageUpload(e.target.files);
      }
    });

    document.getElementById('btn-solo').addEventListener('click', () => {
      window.BackroomsNet.cleanup();
      worldSeed = Math.floor(Math.random() * 999999) + 1;
      startGame(worldSeed);
    });

    document.getElementById('btn-host').addEventListener('click', () => {
      window.BackroomsAudio.ensure();
      worldSeed = Math.floor(Math.random() * 999999) + 1;
      const code = window.BackroomsNet.hostRoom(playerNameInput.value.trim() || 'Host', worldSeed, extraChasers);
      roomCodeDisplay.textContent = code;
      roomPanel.classList.remove('hidden');
      btnStartCoop.classList.remove('hidden');
    });

    document.getElementById('btn-join').addEventListener('click', () => {
      window.BackroomsAudio.ensure();
      const code = joinCodeInput.value.trim();
      if (!code) return;
      roomPanel.classList.remove('hidden');
      btnStartCoop.classList.add('hidden');
      roomCodeDisplay.textContent = code.toUpperCase();
      window.BackroomsNet.joinRoom(code, playerNameInput.value.trim() || 'Kanka');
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
        setTimeout(() => (btnCopyLink.textContent = 'Linki Kopyala'), 1500);
      }).catch(() => {
        prompt('Bu linki arkadaşlarına at:', url);
      });
    });

    // Sound mute & Menu
    const soundBtn = document.getElementById('btn-sound-toggle');
    soundBtn.addEventListener('click', () => {
      const next = !window.BackroomsAudio.isMuted();
      window.BackroomsAudio.setMuted(next);
      soundBtn.textContent = next ? '🔇' : '🔊';
    });

    document.getElementById('btn-menu').addEventListener('click', () => {
      document.exitPointerLock?.();
      window.BackroomsGameStarted = false;
      hudEl.classList.add('hidden');
      lobbyScreen.classList.remove('hidden');
    });

    // Quick Emote Sound Buttons
    const EMOTE_TEXT = {
      run: '🏃 KAÇIN LAN!',
      table: '🪑 MASANIN ALTINA GİR!',
      bruh: '🗿 BRUH...',
      boom: '💥 BOOM!'
    };
    document.querySelectorAll('.emote-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const kind = btn.dataset.emote;
        window.BackroomsAudio.playEmote(kind);
        window.BackroomsNet.sendEmote(kind);
        showToast(`${playerNameInput.value || 'Sen'}: ${EMOTE_TEXT[kind] || kind}`);
      });
    });

    // Keyboard shortcuts 1-4 for emotes
    window.addEventListener('keydown', (e) => {
      if (!window.BackroomsGameStarted) return;
      const map = { Digit1: 'run', Digit2: 'table', Digit3: 'bruh', Digit4: 'boom' };
      const kind = map[e.code];
      if (kind) {
        window.BackroomsAudio.playEmote(kind);
        window.BackroomsNet.sendEmote(kind);
        showToast(`${playerNameInput.value || 'Sen'}: ${EMOTE_TEXT[kind]}`);
      }
    });

    // Network Callbacks
    window.BackroomsNet.setCallbacks({
      onStatus: (msg) => {
        netStatusEl.textContent = msg;
      },
      onPlayerCount: (count, max) => {
        coopBadge.textContent = `👥 ${count}/${max} • ${window.BackroomsNet.getRoomCode()}`;
      },
      onGameStart: (seed) => {
        startGame(seed);
      },
      onRemotePlayers: (others) => {
        for (const p of others) {
          window.BackroomsEntities.upsertRemotePlayer(p.id, p, p.colorIdx || 1);
        }
      },
      onRemoteLeft: (peerId) => {
        window.BackroomsEntities.removeRemotePlayer(peerId);
      },
      onHostWorldState: (st) => {
        if (st.chasers) {
          window.BackroomsEntities.applyRemoteChasers(st.chasers, player.x, player.z, totalTime);
        }
        if (typeof st.lightOff === 'boolean') {
          if (st.lightOff !== lightOff) {
            window.BackroomsAudio.playLightFlicker(st.lightOff);
          }
          lightOff = st.lightOff;
          lightFlicker = !!st.flicker;
        }
        if (st.playerCount) {
          coopBadge.textContent = `👥 ${st.playerCount}/4 • ${window.BackroomsNet.getRoomCode()}`;
        }
      },
      onEmote: (sender, kind) => {
        window.BackroomsAudio.playEmote(kind);
        showToast(`${sender}: ${EMOTE_TEXT[kind] || kind}`);
      },
      onCustomChaser: async (name, dataUrl) => {
        await window.BackroomsEntities.registerChaserImage(name, dataUrl, 5.7, 'YAKALADIM!');
        window.BackroomsEntities.refreshChaserAppearances();
        renderChaserChips();
      }
    });

    // Check URL ?room=CODE
    const params = new URLSearchParams(location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      joinCodeInput.value = roomParam.toUpperCase();
    }
  }

  initThree();
  bindUI();
  loadDefaultChasers();
  requestAnimationFrame(loop);
})();
