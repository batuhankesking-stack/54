(function () {
  const $ = (id) => document.getElementById(id);

  // Menu & Panels
  const menuOverlay = $("menu-overlay");
  const panelPlay = $("panel-play");
  const panelSettings = $("panel-settings");
  const panelHowto = $("panel-howto");
  const diffBadge = $("diff-badge");
  const authBox = $("auth-box");
  const lobbyBox = $("lobby-box");
  const menuErr = $("menu-err");

  const playerNameIn = $("player-name");
  const roomCodeIn = $("room-code-in");
  const lobbyCodeEl = $("lobby-code");
  const slot0El = $("slot-0");
  const slot1El = $("slot-1");
  const shareLinkOut = $("share-link-out");
  const btnStart = $("btn-start");

  // Settings
  const setDiff = $("set-difficulty");
  const setQual = $("set-quality");
  const setSens = $("set-sens");
  const setMusic = $("set-music");
  const setSfx = $("set-sfx");
  const setHumor = $("set-humor");
  const setVhs = $("set-vhs");

  // HUD
  const dayScreen = $("day-screen");
  const dayTitle = $("day-title");
  const daySub = $("day-sub");
  const hud = $("hud");
  const hudDay = $("hud-day");
  const hudTeammates = $("hud-teammates");
  const staminaFill = $("stamina-fill");
  const handPill = $("hand-pill");
  const btnDropItem = $("btn-drop-item");
  const btnMic = $("btn-mic");
  const hudObjective = $("hud-objective");
  const hudGrannyState = $("hud-granny-state");
  const interactBanner = $("interact-banner");
  const humorToast = $("humor-toast");
  const dangerVignette = $("danger-vignette");
  const touchControls = $("touch-controls");
  const jumpscareOverlay = $("jumpscare-overlay");
  const jumpscareCaption = $("jumpscare-caption");
  const endOverlay = $("end-overlay");
  const endTitle = $("end-title");
  const endDesc = $("end-desc");

  // Settings state
  const settings = {
    difficulty: "normal",
    quality: "medium",
    sensitivity: 1.0,
    musicVol: 0.55,
    sfxVol: 0.8,
    humor: "on",
    vhs: "on",
  };

  function applySettings() {
    settings.difficulty = setDiff.value;
    settings.quality = setQual.value;
    settings.sensitivity = parseFloat(setSens.value);
    settings.musicVol = parseFloat(setMusic.value);
    settings.sfxVol = parseFloat(setSfx.value);
    settings.humor = setHumor.value;
    settings.vhs = setVhs.value;

    diffBadge.textContent = "Zorluk: " + setDiff.options[setDiff.selectedIndex].text.split(" ")[0];
    document.body.classList.toggle("horror-filter", settings.vhs === "on");
    window.grannyAudio.setVolumes(settings.musicVol, settings.sfxVol, settings.humor === "on");
  }
  [setDiff, setQual, setSens, setMusic, setSfx, setHumor, setVhs].forEach((el) =>
    el.addEventListener("change", applySettings)
  );
  applySettings();

  // Menu Navigation
  function showTab(tab) {
    panelPlay.classList.toggle("hidden", tab !== "play");
    panelSettings.classList.toggle("hidden", tab !== "settings");
    panelHowto.classList.toggle("hidden", tab !== "howto");
  }
  $("nav-play").addEventListener("click", () => showTab("play"));
  $("nav-settings").addEventListener("click", () => showTab("settings"));
  $("nav-howto").addEventListener("click", () => showTab("howto"));

  async function goFullscreen() {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock("landscape").catch(() => {});
      }
    } catch (_) {}
  }
  $("btn-fs-menu").addEventListener("click", goFullscreen);
  $("tbtn-fs").addEventListener("click", goFullscreen);
  $("btn-restart-menu").addEventListener("click", () => location.reload());

  $("btn-copy-link").addEventListener("click", () => {
    navigator.clipboard?.writeText(shareLinkOut.value);
    $("btn-copy-link").textContent = "Kopyalandı!";
    setTimeout(() => ($("btn-copy-link").textContent = "Kopyala"), 1500);
  });

  // Start menu music on first user gesture
  window.addEventListener("pointerdown", () => {
    if (!gameRunning) {
      window.grannyAudio.init();
      window.grannyAudio.startMenuMusic();
    }
  }, { once: true });

  // 3D Scene (Runs in background on Main Menu too!)
  const canvas = $("game-canvas");
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040306);
  scene.fog = new THREE.FogExp2(0x060409, 0.052);

  const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 80);
  camera.rotation.order = "YXZ";

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);

  scene.add(new THREE.HemisphereLight(0x3a3245, 0x100c12, 0.42));
  const flashlight = new THREE.SpotLight(0xfff1d6, 3.0, 30, Math.PI / 4.8, 0.48, 1.35);
  const flashTarget = new THREE.Object3D();
  flashTarget.position.set(0, 0, -10);
  camera.add(flashlight);
  camera.add(flashTarget);
  flashlight.target = flashTarget;
  scene.add(camera);

  const world = new window.GrannyWorld(scene, window.GRANNY_MAP, settings.quality);
  const grannyMesh = world.buildGrannyMesh();
  scene.add(grannyMesh);

  // Networking (PeerJS P2P)
  let peer = null;
  let guestConn = null;
  let hostConn = null;
  let isHost = false;
  let hostEngine = null;
  let mySlot = 0;
  let roomCode = "";
  let remotePeerId = null;
  let micEnabled = false;
  let localStream = null;

  let gameRunning = false;
  let latestItems = [];
  let latestTraps = [];
  let latestDoor = { planks: true, wire: true, padlock: true, master: true };
  let anyCaged = false;
  const teammateMeshes = new Map();

  const player = {
    x: -1.8, y: 0, z: 3.2,
    yaw: Math.PI, pitch: 0,
    stamina: 100,
    flashlight: true,
    hiding: false,
    hidingId: null,
    crouching: false,
    sprinting: false,
    caged: false,
    trapped: false,
    escaped: false,
  };

  const grannyNet = { x: 0, y: 4.2, z: -10.5, yaw: 0, mode: "patrol", tx: 0, ty: 4.2, tz: -10.5, tyaw: 0, stunLeft: 0 };

  const keys = {};
  let joyVec = { x: 0, y: 0 };
  let touchSprint = false;
  let isTouch = ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
  let lastNetSend = 0;
  let toastTimer = null;

  // Auto-fill ?oda=CODE
  const invite = (new URLSearchParams(location.search).get("oda") || "").trim().toUpperCase();
  if (invite) {
    roomCodeIn.value = invite;
    playerNameIn.value = "Oyuncu 2";
  }

  function makeCode() {
    const ch = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    for (let i = 0; i < 4; i++) s += ch[Math.floor(Math.random() * ch.length)];
    return s;
  }

  function showToast(txt) {
    humorToast.textContent = txt;
    humorToast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => humorToast.classList.remove("show"), 3200);
  }

  function sendNet(payload) {
    if (isHost && hostEngine) hostEngine.handleMessage(0, payload);
    else if (hostConn && hostConn.open) hostConn.send(payload);
  }

  const PEER_CFG = {
    config: {
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
      ],
    },
  };

  function setupVoiceReceiver(p) {
    p.on("call", (call) => {
      if (localStream) call.answer(localStream);
      else call.answer();
      call.on("stream", (remStream) => {
        const audio = new Audio();
        audio.srcObject = remStream;
        audio.play().catch(() => {});
      });
    });
  }

  btnMic.addEventListener("click", async () => {
    if (micEnabled) {
      localStream?.getTracks().forEach((t) => t.stop());
      localStream = null;
      micEnabled = false;
      btnMic.textContent = "🎤 Ses: Kapalı";
      return;
    }
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micEnabled = true;
      btnMic.textContent = "🎤 Ses: AÇIK";
      if (peer && remotePeerId) {
        const call = peer.call(remotePeerId, localStream);
        call?.on("stream", (remStream) => {
          const audio = new Audio();
          audio.srcObject = remStream;
          audio.play().catch(() => {});
        });
      }
    } catch (_) {
      showToast("Mikrofon izni verilmedi — sessiz devam!");
    }
  });

  $("btn-create").addEventListener("click", async () => {
    menuErr.textContent = "Oda kuruluyor...";
    window.grannyAudio.init();
    await window.grannyAudio.preload();

    isHost = true;
    mySlot = 0;
    roomCode = makeCode();
    const myName = playerNameIn.value.trim() || "Oyuncu 1";

    peer = new Peer("granny2p-" + roomCode, PEER_CFG);
    setupVoiceReceiver(peer);

    peer.on("open", () => {
      menuErr.textContent = "";
      authBox.classList.add("hidden");
      lobbyBox.classList.remove("hidden");
      lobbyCodeEl.textContent = roomCode;
      shareLinkOut.value = `${location.origin}${location.pathname}?oda=${roomCode}`;

      hostEngine = new window.GrannyHostEngine(window.GRANNY_MAP, settings, (target, msg) => {
        if (target === "all" || target === 0) handleNetMsg(msg);
        if ((target === "all" || target === 1) && guestConn && guestConn.open) guestConn.send(msg);
      });
      hostEngine.addPlayer(0, myName);
    });

    peer.on("connection", (conn) => {
      if (guestConn && guestConn.open) {
        conn.on("open", () => {
          conn.send({ type: "error", message: "Oda dolu (2 kişi)!" });
          setTimeout(() => conn.close(), 300);
        });
        return;
      }
      if (hostEngine && hostEngine.started) {
        conn.on("open", () => {
          conn.send({ type: "error", message: "Oyun zaten başladı!" });
          setTimeout(() => conn.close(), 300);
        });
        return;
      }
      guestConn = conn;
      remotePeerId = conn.peer;
      conn.on("data", (data) => {
        if (data && data.type === "hello") {
          const gn = String(data.name || "Oyuncu 2").trim().slice(0, 14) || "Oyuncu 2";
          conn.send({ type: "joined", code: roomCode, slot: 1, hostPeerId: peer.id });
          hostEngine.addPlayer(1, gn);
        } else if (hostEngine && data) {
          hostEngine.handleMessage(1, data);
        }
      });
      conn.on("close", () => {
        guestConn = null;
        remotePeerId = null;
        hostEngine?.removePlayer(1);
      });
    });

    peer.on("error", (err) => {
      menuErr.textContent = "Oda kurulamadı: " + (err.type || err.message);
    });
  });

  $("btn-join").addEventListener("click", async () => {
    const code = roomCodeIn.value.trim().toUpperCase();
    if (code.length < 3) {
      menuErr.textContent = "4 haneli oda kodunu gir!";
      return;
    }
    menuErr.textContent = `'${code}' odasına bağlanılıyor...`;
    window.grannyAudio.init();
    await window.grannyAudio.preload();

    isHost = false;
    roomCode = code;
    const myName = playerNameIn.value.trim() || "Oyuncu 2";

    peer = new Peer(PEER_CFG);
    setupVoiceReceiver(peer);

    peer.on("open", () => {
      hostConn = peer.connect("granny2p-" + code, { reliable: true });
      hostConn.on("open", () => {
        menuErr.textContent = "";
        hostConn.send({ type: "hello", name: myName });
      });
      hostConn.on("data", handleNetMsg);
      hostConn.on("close", () => {
        if (gameRunning) showToast("Oda kurucusuyla bağlantı koptu!");
        else menuErr.textContent = "Oda bağlantısı kesildi.";
      });
      hostConn.on("error", () => (menuErr.textContent = "Bağlantı hatası!"));
    });

    peer.on("error", (err) => {
      menuErr.textContent = `'${code}' bulunamadı (${err.type || err.message})`;
    });
  });

  btnStart.addEventListener("click", () => {
    window.grannyAudio.init();
    goFullscreen();
    if (isHost && hostEngine) hostEngine.startGame();
  });

  function showDayBanner(dayNum, subText) {
    dayTitle.textContent = `DAY ${dayNum}`;
    daySub.textContent = subText;
    dayScreen.classList.remove("hidden");
    setTimeout(() => dayScreen.classList.add("hidden"), 2500);
  }

  function handleNetMsg(msg) {
    if (msg.type === "error") {
      menuErr.textContent = msg.message;
    } else if (msg.type === "joined") {
      roomCode = msg.code;
      mySlot = msg.slot;
      remotePeerId = msg.hostPeerId;
      player.x = mySlot === 0 ? -1.8 : 1.8;
      player.z = 3.2;
      authBox.classList.add("hidden");
      lobbyBox.classList.remove("hidden");
      lobbyCodeEl.textContent = roomCode;
      shareLinkOut.value = `${location.origin}${location.pathname}?oda=${roomCode}`;
    } else if (msg.type === "lobby_state") {
      const p0 = msg.players.find((p) => p.slot === 0);
      const p1 = msg.players.find((p) => p.slot === 1);
      slot0El.textContent = p0 ? `1. Oyuncu: ${p0.name} ✅` : "1. Oyuncu: ...";
      slot0El.classList.toggle("ok", !!p0);
      slot1El.textContent = p1 ? `2. Oyuncu: ${p1.name} ✅` : "2. Oyuncu: Bekleniyor (Tek de başlar)";
      slot1El.classList.toggle("ok", !!p1);
      btnStart.classList.toggle("hidden", mySlot !== msg.host_slot);
    } else if (msg.type === "game_started") {
      if (msg.settings) {
        Object.assign(settings, msg.settings);
        if (settings.difficulty === "extreme") scene.fog.density = 0.082;
        document.body.classList.toggle("horror-filter", settings.vhs === "on");
      }
      window.grannyAudio.stopMenuMusic();
      menuOverlay.classList.add("hidden");
      hud.classList.remove("hidden");
      if (isTouch || window.innerWidth <= 1024) touchControls.classList.remove("hidden");
      gameRunning = true;
      setupControls();
      showDayBanner(msg.day || 1, "Büyükanne uyanıyor... Eşyaları bul ve ön kapıdan kaç!");
    } else if (msg.type === "world_state") {
      onWorldState(msg);
    } else if (msg.type === "toast" || msg.type === "humor_toast") {
      showToast(msg.text);
    } else if (msg.type === "door_updated") {
      window.grannyAudio.playLockOpen();
      showToast(msg.text);
    } else if (msg.type === "granny_bonked") {
      window.grannyAudio.playPanBonk();
      showToast(msg.text);
    } else if (msg.type === "granny_spot") {
      window.grannyAudio.playSpotStinger();
    } else if (msg.type === "trap_snapped") {
      window.grannyAudio.playTrapSnap();
      if (msg.slot === mySlot) showToast("🪤 AYI KAPANINA BASTIN! (3 sn kilitlendin)");
      else showToast(`🪤 ${msg.name} kapana bastı!`);
    } else if (msg.type === "humor_shout") {
      window.grannyAudio.playHumorNoise();
      showToast(`😂 ${msg.by}: ${msg.text}`);
    } else if (msg.type === "player_caged") {
      if (msg.victim_slot === mySlot) {
        window.grannyAudio.playJumpscare();
        jumpscareCaption.textContent = "BÜYÜKANNE SENİ BODRUM KAFESİNE ATTI!";
        jumpscareOverlay.classList.remove("hidden");
        setTimeout(() => jumpscareOverlay.classList.add("hidden"), 1700);
        player.x = window.GRANNY_MAP.cageInside.x;
        player.y = window.GRANNY_MAP.cageInside.y;
        player.z = window.GRANNY_MAP.cageInside.z;
        player.caged = true;
        player.hiding = false;
      } else {
        showToast(`⛓️ ${msg.victim_name} BODRUM KAFESİNE ATILDI! KOŞ KURTAR!`);
      }
    } else if (msg.type === "player_rescued") {
      window.grannyAudio.playLockOpen();
      player.caged = false;
      showToast(`🔓 ${msg.rescuer} kafesi açtı! KAÇIN!`);
    } else if (msg.type === "next_day") {
      window.grannyAudio.playJumpscare();
      jumpscareCaption.textContent = "HERKES YAKALANDI!";
      jumpscareOverlay.classList.remove("hidden");
      player.x = mySlot === 0 ? -1.8 : 1.8;
      player.y = 0; player.z = 3.2;
      player.caged = false; player.hiding = false;
      setTimeout(() => {
        jumpscareOverlay.classList.add("hidden");
        showDayBanner(msg.day, "Yeni gün... Dikkatli olun, kan lekeleri çoğalıyor!");
      }, 1700);
    } else if (msg.type === "player_escaped") {
      showToast(`🏃 ${msg.name} ÖN KAPIDAN KAÇTI!`);
    } else if (msg.type === "victory") {
      gameRunning = false;
      document.exitPointerLock?.();
      endTitle.textContent = "🎉 KAÇTINIZ! BÜYÜKANNE ŞOKTA!";
      endTitle.style.color = "#4ade80";
      endDesc.textContent = `${msg.day}. Günde (${msg.elapsed} sn) büyükannenin elinden kurtuldunuz!`;
      endOverlay.classList.remove("hidden");
    } else if (msg.type === "jumpscare_end") {
      gameRunning = false;
      document.exitPointerLock?.();
      window.grannyAudio.playJumpscare();
      endTitle.textContent = "💀 5 GÜN DOLDU! OYUN BİTTİ!";
      endTitle.style.color = "#ef4444";
      endDesc.textContent = "Büyükanne sizi bodrumda ömür boyu kısır yemeye mahkum etti!";
      endOverlay.classList.remove("hidden");
    }
  }

  function onWorldState(st) {
    hudDay.textContent = `📅 GÜN ${st.day} / 5`;
    latestItems = st.items || [];
    latestTraps = st.traps || [];
    latestDoor = st.door || latestDoor;

    world.syncItems(latestItems);
    world.syncTraps(latestTraps);

    if (st.granny) {
      grannyNet.tx = st.granny.x;
      grannyNet.ty = st.granny.y;
      grannyNet.tz = st.granny.z;
      grannyNet.tyaw = st.granny.yaw;
      grannyNet.mode = st.granny.mode;
      grannyNet.stunLeft = st.granny.stunLeft || 0;
    }

    // Update Door Progress Pills
    $("dp-planks").textContent = latestDoor.planks ? "⬜ Tahta" : "✅ Tahta";
    $("dp-planks").classList.toggle("done", !latestDoor.planks);
    $("dp-wire").textContent = latestDoor.wire ? "⬜ Alarm" : "✅ Alarm";
    $("dp-wire").classList.toggle("done", !latestDoor.wire);
    $("dp-padlock").textContent = latestDoor.padlock ? "⬜ Asma Kilit" : "✅ Asma Kilit";
    $("dp-padlock").classList.toggle("done", !latestDoor.padlock);
    $("dp-master").textContent = latestDoor.master ? "⬜ Ana Kilit" : "✅ Ana Kilit";
    $("dp-master").classList.toggle("done", !latestDoor.master);

    // Held item display
    const held = latestItems.find((it) => it.carrier === mySlot);
    if (held) {
      handPill.textContent = `✋ Elinde: ${held.name} (${held.hint})`;
      btnDropItem.classList.remove("hidden");
    } else {
      handPill.textContent = "✋ Elin Boş — Eşya Ara";
      btnDropItem.classList.add("hidden");
    }

    // Teammates & cage state
    anyCaged = (st.players || []).some((p) => p.caged);
    world.syncDoorAndCage(latestDoor, anyCaged);

    const statusBits = [];
    for (const p of st.players || []) {
      if (p.slot === mySlot) {
        player.caged = p.caged;
        player.trapped = p.trapped;
        player.escaped = p.escaped;
        statusBits.push(`Sen: ${p.caged ? "⛓️ Kafeste!" : p.escaped ? "🏃 Kaçtı" : "✅"}`);
        continue;
      }
      statusBits.push(`${p.name}: ${p.caged ? "⛓️ KAFESTE!" : p.escaped ? "🏃 Kaçtı" : "✅"}`);
      let tm = teammateMeshes.get(p.slot);
      if (!tm) {
        tm = world.buildTeammateMesh(p.name, p.slot);
        scene.add(tm);
        teammateMeshes.set(p.slot, tm);
      }
      tm.visible = !p.hiding;
      tm.position.lerp(new THREE.Vector3(p.x, p.y, p.z), 0.35);
      tm.rotation.y = p.yaw + Math.PI;
      tm.userData.flash.visible = !!p.flashlight;
    }
    hudTeammates.textContent = statusBits.join(" • ");

    // Objective helper
    const doorOpen = !latestDoor.planks && !latestDoor.wire && !latestDoor.padlock && !latestDoor.master;
    if (player.caged) {
      hudObjective.textContent = "⛓️ Bodrum kafesindesin! Arkadaşına seslen!";
    } else if (anyCaged) {
      hudObjective.textContent = "🆘 Arkadaşın Bodrum Kafesinde! İn ve kurtar!";
    } else if (doorOpen) {
      hudObjective.textContent = "🚪 ÖN KAPI AÇIK! Bahçeye çık ve kaç!";
    } else if (held && held.id !== "pan") {
      hudObjective.textContent = "🚪 Zemin Kat Ön Kapıya git ve kilidi aç!";
    } else {
      hudObjective.textContent = "🔍 Çekiç, Kerpeten, Anahtarları bul!";
    }

    hudGrannyState.textContent = grannyNet.mode === "stunned"
      ? `💫 Granny Baygın (${grannyNet.stunLeft}s)`
      : grannyNet.mode === "chase"
        ? "🚨 GRANNY KOVALIYOR!"
        : settings.difficulty === "practice"
          ? "😴 Practice (Granny Yok)"
          : "👵 Granny evi geziyor...";
  }

  function findInteractable() {
    if (player.caged) return null;
    if (player.hiding) return { kind: "exit_hide", label: "Saklandığın Yerden Çık" };

    const held = latestItems.find((it) => it.carrier === mySlot);

    // 1. BONK Granny with Frying Pan!
    if (held && held.id === "pan" && grannyNet.mode !== "stunned") {
      const dg = Math.hypot(grannyNet.x - player.x, grannyNet.z - player.z);
      if (dg < 3.6 && Math.abs(grannyNet.y - player.y) < 2.2) {
        return { kind: "bonk", label: "🍳 [BONK!] Büyükanneyi Bayılt!" };
      }
    }

    // 2. Rescue caged teammate
    if (anyCaged) {
      const cd = window.GRANNY_MAP.cageDoor;
      if (Math.hypot(cd.x - player.x, cd.z - player.z) < 3.4 && Math.abs(cd.y - player.y) < 2.2) {
        return { kind: "rescue", label: "🔓 Arkadaşını Kafesten Çıkar!" };
      }
    }

    // 3. Use held tool on Front Door
    if (held && held.id !== "pan") {
      const fd = window.GRANNY_MAP.frontDoor;
      if (Math.hypot(fd.x - player.x, fd.z - player.z) < 3.6 && Math.abs(player.y) < 1.5) {
        return { kind: "door", label: `🔓 Ön Kapıda Kullan (${held.name})` };
      }
    }

    // 4. Pick up nearby item
    for (const it of latestItems) {
      if (it.carrier !== null) continue;
      if (Math.hypot(it.x - player.x, it.z - player.z) < 2.6 && Math.abs(it.y - (player.y + 0.8)) < 2.0) {
        return { kind: "item", item: it, label: `Al: ${it.name}` };
      }
    }

    // 5. Hide in closet / under bed
    for (const h of window.GRANNY_MAP.hideSpots) {
      if (Math.hypot(h.x - player.x, h.z - player.z) < 2.5 && Math.abs(h.y - player.y) < 1.8) {
        return { kind: "hide", spot: h, label: h.label };
      }
    }
    return null;
  }

  function doInteract() {
    const act = findInteractable();
    if (!act) return;
    if (act.kind === "bonk") sendNet({ type: "bonk_granny" });
    else if (act.kind === "rescue") sendNet({ type: "rescue_cage" });
    else if (act.kind === "door") sendNet({ type: "use_door" });
    else if (act.kind === "item") sendNet({ type: "pickup_item", item_id: act.item.id });
    else if (act.kind === "hide") {
      player.hiding = true;
      player.hidingId = act.spot.id;
      player.flashlight = false;
      flashlight.visible = false;
      const d = world.hideDoors.get(act.spot.id);
      if (d) d.rotation.y = 1.05;
    } else if (act.kind === "exit_hide") {
      const d = world.hideDoors.get(player.hidingId);
      if (d) d.rotation.y = 0;
      player.hiding = false;
      player.hidingId = null;
    }
  }

  btnDropItem.addEventListener("click", () => sendNet({ type: "drop_item" }));

  let controlsBound = false;
  function setupControls() {
    if (controlsBound) return;
    controlsBound = true;

    window.addEventListener("keydown", (e) => {
      keys[e.code] = true;
      if (!gameRunning) return;
      if (e.code === "KeyE") doInteract();
      if (e.code === "KeyG") sendNet({ type: "drop_item" });
      if (e.code === "KeyF") {
        player.flashlight = !player.flashlight;
        flashlight.visible = player.flashlight;
      }
      if (e.code === "KeyC") player.crouching = !player.crouching;
      if (e.code === "KeyQ") sendNet({ type: "humor_noise" });
    });
    window.addEventListener("keyup", (e) => (keys[e.code] = false));

    canvas.addEventListener("click", () => {
      if (gameRunning && !isTouch && document.pointerLockElement !== canvas) {
        canvas.requestPointerLock?.();
      }
    });

    window.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement === canvas && gameRunning) {
        const s = 0.0023 * settings.sensitivity;
        player.yaw -= e.movementX * s;
        player.pitch = Math.max(-1.25, Math.min(1.25, player.pitch - e.movementY * s));
      }
    });

    window.addEventListener("touchstart", () => {
      isTouch = true;
      if (gameRunning) touchControls.classList.remove("hidden");
    }, { once: true, passive: true });

    const joyZone = $("joy-zone"), joyKnob = $("joy-knob");
    let joyId = null;
    joyZone.addEventListener("touchstart", (e) => {
      e.preventDefault();
      window.grannyAudio.init();
      joyId = e.changedTouches[0].identifier;
      updJoy(e.changedTouches[0]);
    }, { passive: false });
    joyZone.addEventListener("touchmove", (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === joyId) updJoy(t);
    }, { passive: false });
    const endJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          joyId = null; joyVec = { x: 0, y: 0 };
          joyKnob.style.transform = "translate(0px,0px)";
        }
      }
    };
    joyZone.addEventListener("touchend", endJoy);
    joyZone.addEventListener("touchcancel", endJoy);

    function updJoy(t) {
      const r = joyZone.getBoundingClientRect();
      const maxR = r.width * 0.4;
      let dx = t.clientX - (r.left + r.width / 2);
      let dy = t.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy);
      if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      joyVec.x = dx / maxR; joyVec.y = dy / maxR;
    }

    const lookZone = $("look-zone");
    let lookId = null, lx = 0, ly = 0;
    lookZone.addEventListener("touchstart", (e) => {
      window.grannyAudio.init();
      const t = e.changedTouches[0];
      lookId = t.identifier; lx = t.clientX; ly = t.clientY;
    });
    lookZone.addEventListener("touchmove", (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === lookId) {
          const dx = t.clientX - lx, dy = t.clientY - ly;
          lx = t.clientX; ly = t.clientY;
          const s = 0.005 * settings.sensitivity;
          player.yaw -= dx * s;
          player.pitch = Math.max(-1.25, Math.min(1.25, player.pitch - dy * s));
        }
      }
    }, { passive: false });
    const endLook = (e) => { for (const t of e.changedTouches) if (t.identifier === lookId) lookId = null; };
    lookZone.addEventListener("touchend", endLook);
    lookZone.addEventListener("touchcancel", endLook);

    const bSp = $("tbtn-sprint");
    bSp.addEventListener("touchstart", (e) => { e.preventDefault(); touchSprint = true; bSp.classList.add("active"); });
    bSp.addEventListener("touchend", () => { touchSprint = false; bSp.classList.remove("active"); });

    const bFl = $("tbtn-flash");
    bFl.addEventListener("click", () => {
      player.flashlight = !player.flashlight;
      flashlight.visible = player.flashlight;
      bFl.classList.toggle("active", player.flashlight);
    });

    const bCr = $("tbtn-crouch");
    bCr.addEventListener("click", () => {
      player.crouching = !player.crouching;
      bCr.classList.toggle("active", player.crouching);
    });

    $("tbtn-act").addEventListener("click", doInteract);
    $("tbtn-humor").addEventListener("click", () => sendNet({ type: "humor_noise" }));
  }

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Main Animation Loop (Menu background + In-Game)
  let prev = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    const elapsed = now / 1000;

    if (!gameRunning) {
      // Spooky Granny Main Menu 3D Backdrop!
      camera.position.set(Math.sin(elapsed * 0.25) * 2.2, 1.8, 3.6);
      camera.rotation.set(-0.04, Math.sin(elapsed * 0.2) * 0.25, 0);
      grannyMesh.position.set(0.6, 0, -0.8);
      grannyMesh.rotation.y = Math.sin(elapsed * 0.6) * 0.35;
      world.updateAnims(dt, elapsed);
      renderer.render(scene, camera);
      return;
    }

    // Movement
    let mf = 0, mr = 0;
    if (keys["KeyW"] || keys["ArrowUp"]) mf += 1;
    if (keys["KeyS"] || keys["ArrowDown"]) mf -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) mr += 1;
    if (keys["KeyA"] || keys["ArrowLeft"]) mr -= 1;
    if (Math.abs(joyVec.x) > 0.1 || Math.abs(joyVec.y) > 0.1) { mf -= joyVec.y; mr += joyVec.x; }

    const canMove = !player.hiding && !player.caged && !player.trapped;
    const moving = canMove && Math.hypot(mf, mr) > 0.12;
    const wantSprint = (keys["ShiftLeft"] || keys["ShiftRight"] || touchSprint) && moving && !player.crouching;
    player.sprinting = wantSprint && player.stamina > 4;

    if (player.sprinting) player.stamina = Math.max(0, player.stamina - dt * 26);
    else player.stamina = Math.min(100, player.stamina + dt * 16);
    staminaFill.style.width = `${player.stamina}%`;

    if (moving) {
      const len = Math.hypot(mf, mr); mf /= len; mr /= len;
      const spd = player.sprinting ? 7.2 : player.crouching ? 2.7 : 4.7;
      const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
      const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
      const nxt = world.moveWithCollisions(
        player,
        (fx * mf + rx * mr) * spd * dt,
        (fz * mf + rz * mr) * spd * dt,
        anyCaged
      );
      player.x = nxt.x; player.y = nxt.y; player.z = nxt.z;
      window.grannyAudio.playFootstep(player.sprinting);
    }

    const eyeH = player.hiding ? 0.65 : player.crouching ? 1.0 : 1.62;
    const bob = moving ? Math.sin(elapsed * (player.sprinting ? 13 : 8)) * 0.045 : 0;
    camera.position.set(player.x, player.y + eyeH + bob, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);

    // Granny Interpolation & Animation
    grannyNet.x += (grannyNet.tx - grannyNet.x) * Math.min(1, 10 * dt);
    grannyNet.y += (grannyNet.ty - grannyNet.y) * Math.min(1, 10 * dt);
    grannyNet.z += (grannyNet.tz - grannyNet.z) * Math.min(1, 10 * dt);
    grannyMesh.position.set(grannyNet.x, grannyNet.y, grannyNet.z);
    grannyMesh.rotation.y = grannyNet.tyaw;

    const gud = grannyMesh.userData;
    if (grannyNet.mode === "stunned") {
      gud.stunRing.visible = true;
      gud.stunRing.rotation.z += dt * 4;
      grannyMesh.rotation.z = 0.28;
    } else {
      gud.stunRing.visible = false;
      grannyMesh.rotation.z = 0;
      const freq = grannyNet.mode === "chase" ? 13 : 6;
      const sw = Math.sin(elapsed * freq) * 0.55;
      gud.legL.rotation.x = sw; gud.legR.rotation.x = -sw;
      gud.armL.rotation.x = grannyNet.mode === "chase" ? -1.1 + sw * 0.4 : -sw * 0.4;
      gud.armR.rotation.x = grannyNet.mode === "chase" ? -1.3 - sw * 0.4 : sw * 0.4;
      gud.head.rotation.z = grannyNet.mode === "chase" ? Math.sin(elapsed * 15) * 0.15 : 0;
    }

    // Spatial Granny Audio & Heartbeat
    if (settings.difficulty !== "practice" && grannyNet.mode !== "stunned") {
      const dx = grannyNet.x - player.x, dz = grannyNet.z - player.z;
      const gDist = Math.hypot(dx, grannyNet.y - player.y, dz);
      const danger = Math.max(0, Math.min(1, (15 - gDist) / 13));
      dangerVignette.style.boxShadow = `inset 0 0 ${60 + danger * 95}px rgba(220, 20, 20, ${danger * 0.68})`;
      if (danger > 0.15) window.grannyAudio.playHeartbeat(danger);

      const relAngle = Math.atan2(dx, dz) - (-player.yaw);
      const pan = Math.sin(relAngle);
      window.grannyAudio.playGrannyFootstep(gDist, pan);
    } else {
      dangerVignette.style.boxShadow = "none";
    }

    const near = findInteractable();
    if (near) {
      interactBanner.textContent = isTouch ? `✋ [AL/YAP] ${near.label}` : `[E] ${near.label}`;
      interactBanner.classList.remove("hidden");
    } else {
      interactBanner.classList.add("hidden");
    }

    world.updateAnims(dt, elapsed);

    if (now - lastNetSend > 50) {
      lastNetSend = now;
      sendNet({
        type: "player_update",
        x: player.x, y: player.y, z: player.z,
        yaw: player.yaw, pitch: player.pitch,
        flashlight: player.flashlight, hiding: player.hiding,
        crouching: player.crouching, sprinting: player.sprinting,
      });
    }

    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
})();
