// PeerJS 2-4 Player Co-op Networking (Star Topology: Host + up to 3 Guests)
window.BackroomsNet = (function () {
  const MAX_PLAYERS = 4;
  const PREFIX = 'brkaos26-';

  let peer = null;
  let role = 'solo'; // 'solo' | 'host' | 'guest'
  let roomCode = '';
  let myId = 'local';
  let myName = 'Kanka';
  let myColorIdx = 0;

  // Host holds map of guestConn -> { conn, id, name, colorIdx, state }
  const guests = new Map();
  let hostConn = null;
  let nextColorIdx = 1;

  const callbacks = {
    onStatus: () => {},
    onPlayerCount: () => {},
    onGameStart: () => {},
    onRemotePlayers: () => {},
    onRemoteLeft: () => {},
    onHostWorldState: () => {},
    onEmote: () => {},
    onCustomChaser: () => {}
  };

  function setCallbacks(cb) {
    Object.assign(callbacks, cb);
  }

  function makeCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  function cleanup() {
    if (peer) {
      try { peer.destroy(); } catch (_) {}
      peer = null;
    }
    guests.clear();
    hostConn = null;
    role = 'solo';
    roomCode = '';
    nextColorIdx = 1;
  }

  function hostRoom(playerName, worldSeed, extraChasers) {
    cleanup();
    role = 'host';
    myName = playerName || 'Host';
    myColorIdx = 0;
    roomCode = makeCode();
    callbacks.onStatus('Oda oluşturuluyor...', false);

    peer = new Peer(PREFIX + roomCode, { debug: 0 });
    peer.on('open', (id) => {
      myId = id;
      callbacks.onStatus(`Hazır! Arkadaşların katılabilir (1/${MAX_PLAYERS})`, true);
      callbacks.onPlayerCount(1, MAX_PLAYERS);
    });

    peer.on('connection', (conn) => {
      if (guests.size >= MAX_PLAYERS - 1) {
        conn.on('open', () => {
          conn.send({ type: 'full' });
          setTimeout(() => conn.close(), 200);
        });
        return;
      }

      const assignedColor = nextColorIdx++;
      const gInfo = {
        conn,
        id: conn.peer,
        name: 'Kanka ' + assignedColor,
        colorIdx: assignedColor,
        state: { x: 8, z: 8, yaw: 0, crouch: false, hidden: false, name: 'Kanka ' + assignedColor, colorIdx: assignedColor }
      };
      guests.set(conn.peer, gInfo);

      conn.on('open', () => {
        const count = 1 + guests.size;
        callbacks.onStatus(`${count}/${MAX_PLAYERS} oyuncu odada!`, true);
        callbacks.onPlayerCount(count, MAX_PLAYERS);
        conn.send({
          type: 'welcome',
          seed: worldSeed,
          colorIdx: assignedColor,
          started: window.BackroomsGameStarted === true,
          extraChasers: extraChasers || []
        });
      });

      conn.on('data', (msg) => handleHostMessage(conn.peer, msg));

      const onDrop = () => {
        if (!guests.has(conn.peer)) return;
        guests.delete(conn.peer);
        callbacks.onRemoteLeft(conn.peer);
        const count = 1 + guests.size;
        callbacks.onStatus(`${count}/${MAX_PLAYERS} oyuncu odada`, true);
        callbacks.onPlayerCount(count, MAX_PLAYERS);
      };
      conn.on('close', onDrop);
      conn.on('error', onDrop);
    });

    peer.on('error', (err) => {
      callbacks.onStatus('Bağlantı hatası: ' + (err.type || err.message), false);
    });

    return roomCode;
  }

  function joinRoom(code, playerName) {
    cleanup();
    role = 'guest';
    myName = playerName || 'Kanka';
    roomCode = code.trim().toUpperCase();
    callbacks.onStatus(`${roomCode} odasına bağlanılıyor...`, false);

    peer = new Peer(undefined, { debug: 0 });
    peer.on('open', (id) => {
      myId = id;
      hostConn = peer.connect(PREFIX + roomCode, { reliable: false });
      hostConn.on('open', () => {
        callbacks.onStatus('Odaya bağlandı! Host başlatması bekleniyor...', true);
        hostConn.send({ type: 'hello', name: myName });
      });
      hostConn.on('data', handleGuestMessage);
      hostConn.on('close', () => {
        callbacks.onStatus('Host bağlantısı kesildi.', false);
      });
      hostConn.on('error', () => {
        callbacks.onStatus('Odaya bağlanılamadı!', false);
      });
    });

    peer.on('error', (err) => {
      callbacks.onStatus('Oda bulunamadı / Hata: ' + (err.type || err.message), false);
    });
  }

  function handleHostMessage(peerId, msg) {
    const g = guests.get(peerId);
    if (!g || !msg || !msg.type) return;

    if (msg.type === 'hello') {
      g.name = (msg.name || g.name).slice(0, 14);
      g.state.name = g.name;
      callbacks.onStatus(`${g.name} katıldı! (${1 + guests.size}/${MAX_PLAYERS})`, true);
    } else if (msg.type === 'p') {
      g.state.x = msg.x;
      g.state.z = msg.z;
      g.state.yaw = msg.yaw;
      g.state.crouch = !!msg.crouch;
      g.state.hidden = !!msg.hidden;
      g.state.name = (msg.name || g.name).slice(0, 14);
    } else if (msg.type === 'emote') {
      callbacks.onEmote(g.name, msg.kind);
      // Relay emote to all other guests
      broadcast({ type: 'emote', sender: g.name, kind: msg.kind }, peerId);
    } else if (msg.type === 'customChaser') {
      callbacks.onCustomChaser(msg.name, msg.dataUrl);
      broadcast(msg, peerId);
    }
  }

  function handleGuestMessage(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'full') {
      callbacks.onStatus('Oda dolu! (Max 4 kişi)', false);
      cleanup();
    } else if (msg.type === 'welcome') {
      myColorIdx = msg.colorIdx || 1;
      if (Array.isArray(msg.extraChasers)) {
        for (const ch of msg.extraChasers) {
          callbacks.onCustomChaser(ch.name, ch.dataUrl);
        }
      }
      if (msg.started) {
        callbacks.onGameStart(msg.seed);
      }
    } else if (msg.type === 'start') {
      callbacks.onGameStart(msg.seed);
    } else if (msg.type === 'world') {
      // msg.players = array of { id, name, colorIdx, x, z, yaw, crouch, hidden }
      const others = (msg.players || []).filter((p) => p.id !== myId);
      callbacks.onRemotePlayers(others);
      callbacks.onHostWorldState({
        chasers: msg.chasers,
        lightOff: msg.lightOff,
        flicker: msg.flicker,
        playerCount: (msg.players || []).length
      });
    } else if (msg.type === 'emote') {
      callbacks.onEmote(msg.sender || 'Kanka', msg.kind);
    } else if (msg.type === 'customChaser') {
      callbacks.onCustomChaser(msg.name, msg.dataUrl);
    }
  }

  function broadcast(payload, excludePeerId = null) {
    for (const [pid, g] of guests.entries()) {
      if (pid === excludePeerId) continue;
      if (g.conn && g.conn.open) {
        try { g.conn.send(payload); } catch (_) {}
      }
    }
  }

  function startHostGame(seed) {
    if (role !== 'host') return;
    broadcast({ type: 'start', seed });
  }

  function syncTick(localPlayerState, chasersSerialized, lightOff, flicker) {
    if (role === 'host') {
      const allPlayers = [
        {
          id: myId,
          name: myName,
          colorIdx: 0,
          x: Math.round(localPlayerState.x * 100) / 100,
          z: Math.round(localPlayerState.z * 100) / 100,
          yaw: Math.round(localPlayerState.yaw * 100) / 100,
          crouch: localPlayerState.crouch,
          hidden: localPlayerState.hidden
        }
      ];
      const remoteOnly = [];
      for (const g of guests.values()) {
        allPlayers.push({
          id: g.id,
          name: g.state.name,
          colorIdx: g.colorIdx,
          x: g.state.x,
          z: g.state.z,
          yaw: g.state.yaw,
          crouch: g.state.crouch,
          hidden: g.state.hidden
        });
        remoteOnly.push({
          id: g.id,
          ...g.state,
          colorIdx: g.colorIdx
        });
      }
      callbacks.onRemotePlayers(remoteOnly);
      broadcast({
        type: 'world',
        players: allPlayers,
        chasers: chasersSerialized,
        lightOff,
        flicker
      });
    } else if (role === 'guest' && hostConn && hostConn.open) {
      try {
        hostConn.send({
          type: 'p',
          name: myName,
          x: Math.round(localPlayerState.x * 100) / 100,
          z: Math.round(localPlayerState.z * 100) / 100,
          yaw: Math.round(localPlayerState.yaw * 100) / 100,
          crouch: localPlayerState.crouch,
          hidden: localPlayerState.hidden
        });
      } catch (_) {}
    }
  }

  function sendEmote(kind) {
    if (role === 'host') {
      broadcast({ type: 'emote', sender: myName, kind });
    } else if (role === 'guest' && hostConn && hostConn.open) {
      hostConn.send({ type: 'emote', kind });
    }
  }

  function sendCustomChaser(name, dataUrl) {
    if (role === 'host') {
      broadcast({ type: 'customChaser', name, dataUrl });
    } else if (role === 'guest' && hostConn && hostConn.open) {
      hostConn.send({ type: 'customChaser', name, dataUrl });
    }
  }

  function getRemoteStatesForHostAI() {
    const arr = [];
    for (const g of guests.values()) {
      arr.push({
        x: g.state.x,
        z: g.state.z,
        hidden: g.state.hidden,
        invuln: 0
      });
    }
    return arr;
  }

  function getPlayerCount() {
    if (role === 'solo') return 1;
    if (role === 'host') return 1 + guests.size;
    return 2;
  }

  return {
    MAX_PLAYERS,
    setCallbacks,
    hostRoom,
    joinRoom,
    startHostGame,
    syncTick,
    sendEmote,
    sendCustomChaser,
    getRemoteStatesForHostAI,
    getPlayerCount,
    getRole: () => role,
    getRoomCode: () => roomCode,
    cleanup
  };
})();
