// Authoritative Browser Host Engine for Granny 2-Player Co-Op
window.GrannyHostEngine = class GrannyHostEngine {
  constructor(map, settings, emitFn) {
    this.map = map;
    this.settings = settings;
    this.emit = emitFn; // emit(slotOrAll, msg)
    this.wps = new Map(map.waypoints.map((w) => [w.id, w]));

    this.players = new Map();
    this.started = false;
    this.day = 1;
    this.maxDays = 5;
    this.gameOver = false;
    this.victory = false;

    this.door = { planks: true, wire: true, padlock: true, master: true };
    this.items = map.items.map((it) => ({
      id: it.id, name: it.name, hint: it.hint,
      x: it.x, y: it.y, z: it.z, carrier: null,
    }));
    this.traps = [];
    this.nextTrapId = 1;

    this.granny = {
      x: 0, y: 4.2, z: -10.5, yaw: 0,
      mode: "patrol", // patrol, chase, investigate, stunned
      targetWp: "f2_west",
      investigatePos: null, investigateUntil: 0,
      stunnedUntil: 0, lastTrapTime: 0,
    };

    this.humorQuotes = {
      spot: [
        "GEL BURAYA TERLİĞİMİ YEMEK İSTEYEN!",
        "KİMDİR OOO?! KISIR YİYEN Mİ VAR?!",
        "AKŞAM NAMAZINA KALDIN EVLAT!",
        "SENİ GÖRDÜM ÇAKAL, KAÇAMAZSIN!",
      ],
      noise: [
        "O SES NEYDİ LEN?! KEDİ Mİ DÜŞTÜ?!",
        "TABAK ÇANAK KIRDINIZ YİNE GELİYORUM!",
        "DUYDUM SENİ HAYIRSIZ TORUN!",
      ],
      bonk: [
        "🍳 ÇAT DİYE TAVAYI YEDİ! BÜYÜKANNE BAYILDI!",
        "💥 KAFA GİTTİ! BÜYÜKANNE YILDIZ SAYIYOR!",
      ],
      door: [
        "🔨 TAHTALARI SÖKTÜNÜZ! BÜYÜKANNE SİNİRLENDİ!",
        "✂️ ALARM KESİLDİ! BÖBREKLERİME SANCILAR GİRDİ!",
        "🗝️ ASMA KİLİT AÇILDI! KOMŞULAR YETİŞİN!",
        "🔑 ANA KAPI AÇIK!! KOŞUN EVLATLARIM KAÇIN!!",
      ],
      troll: [
        "KEVSER YANIMA GEL - BÜYÜKANNE ARKANDA!",
        "YASEMİN BİZE GEL - TAVA ÇALINDI!",
        "HÜLYA AVŞAR SPOR KOMPLEKSLERİ AÇILDI!",
        "BÖYLE İŞİN İÇİNE TURŞU SUYU!",
        "TRABZON GOL ATTI SANDIM BÜYÜKANNEYMİŞ!",
      ],
    };

    this.trollIdx = 0;
    this.startTime = 0;
    this.tickTimer = null;
  }

  _diffCfg() {
    const d = this.settings.difficulty || "normal";
    const table = {
      practice: { active: false, patrol: 0, chase: 0, maxTraps: 0, stun: 30 },
      easy:     { active: true, patrol: 2.8, chase: 3.6, maxTraps: 2, stun: 45 },
      normal:   { active: true, patrol: 3.4, chase: 4.5, maxTraps: 3, stun: 30 },
      hard:     { active: true, patrol: 4.0, chase: 5.2, maxTraps: 4, stun: 20 },
      extreme:  { active: true, patrol: 4.6, chase: 5.8, maxTraps: 5, stun: 12 },
    };
    return table[d] || table.normal;
  }

  addPlayer(slot, name) {
    this.players.set(slot, {
      slot, name,
      x: slot === 0 ? -1.8 : 1.8, y: 0, z: 3.2,
      yaw: Math.PI, pitch: 0,
      flashlight: true, hiding: false, crouching: false, sprinting: false,
      caged: false, trappedUntil: 0, invulnUntil: 0, escaped: false,
    });
    this.broadcastLobby();
  }

  removePlayer(slot) {
    // Drop any item held by disconnected player
    for (const it of this.items) {
      if (it.carrier === slot) it.carrier = null;
    }
    this.players.delete(slot);
    if (this.players.size === 0 && this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    } else {
      this.broadcastLobby();
    }
  }

  broadcastLobby() {
    const players = Array.from(this.players.values())
      .sort((a, b) => a.slot - b.slot)
      .map((p) => ({ slot: p.slot, name: p.name }));
    this.emit("all", {
      type: "lobby_state",
      host_slot: 0,
      difficulty: this.settings.difficulty,
      players,
    });
  }

  startGame() {
    if (this.started) return;
    this.started = true;
    const now = performance.now() / 1000;
    this.startTime = now;
    this.granny.lastTrapTime = now;
    this.emit("all", {
      type: "game_started",
      day: this.day,
      settings: this.settings,
    });
    this.tickTimer = setInterval(() => this._tick(0.05), 50);
  }

  _sayHumor(category, fallback) {
    if (this.settings.humor !== "on") return;
    const arr = this.humorQuotes[category];
    if (!arr || !arr.length) return;
    const text = arr[Math.floor(Math.random() * arr.length)] || fallback;
    this.emit("all", { type: "humor_toast", text });
  }

  handleMessage(slot, msg) {
    const p = this.players.get(slot);
    if (!p) return;
    const now = performance.now() / 1000;

    if (msg.type === "player_update") {
      if (!p.caged && now >= p.trappedUntil) {
        p.x = Number(msg.x) || 0;
        p.y = Number(msg.y) || 0;
        p.z = Number(msg.z) || 0;
      }
      p.yaw = Number(msg.yaw) || 0;
      p.pitch = Number(msg.pitch) || 0;
      p.flashlight = !!msg.flashlight;
      p.hiding = !!msg.hiding;
      p.crouching = !!msg.crouching;
      p.sprinting = !!msg.sprinting;
    } else if (msg.type === "pickup_item") {
      if (p.caged || now < p.trappedUntil) return;
      const target = this.items.find((it) => it.id === msg.item_id && it.carrier === null);
      if (!target) return;
      if (Math.hypot(p.x - target.x, p.y - target.y, p.z - target.z) > 3.8) return;
      // Drop current held item if any (makes noise!)
      this._dropHeldItem(slot, p.x, p.y, p.z, now);
      target.carrier = slot;
      this.emit(slot, { type: "toast", text: `Alındı: ${target.name} — ${target.hint}` });
    } else if (msg.type === "drop_item") {
      this._dropHeldItem(slot, p.x, p.y, p.z, now);
    } else if (msg.type === "use_door") {
      if (p.caged) return;
      const fd = this.map.frontDoor;
      if (Math.hypot(p.x - fd.x, p.z - fd.z) > 4.2 || Math.abs(p.y) > 1.5) return;
      const held = this.items.find((it) => it.carrier === slot);
      if (!held) return;

      let unlockedMsg = "";
      if (held.id === "hammer" && this.door.planks) {
        this.door.planks = false;
        held.carrier = -1; // consumed
        unlockedMsg = this.humorQuotes.door[0];
      } else if (held.id === "pliers" && this.door.wire) {
        this.door.wire = false;
        held.carrier = -1;
        unlockedMsg = this.humorQuotes.door[1];
      } else if (held.id === "padlock_key" && this.door.padlock) {
        this.door.padlock = false;
        held.carrier = -1;
        unlockedMsg = this.humorQuotes.door[2];
      } else if (held.id === "master_key" && this.door.master) {
        if (this.door.planks || this.door.wire || this.door.padlock) {
          this.emit(slot, { type: "toast", text: "Önce tahta, alarm ve asma kilidi çöz!" });
          return;
        }
        this.door.master = false;
        held.carrier = -1;
        unlockedMsg = this.humorQuotes.door[3];
      } else {
        this.emit(slot, { type: "toast", text: "Bu eşya kapının bu kilidine uymuyor!" });
        return;
      }

      this._alertGranny(fd.x, 0, fd.z, now, 10);
      this.emit("all", {
        type: "door_updated",
        door: this.door,
        text: this.settings.humor === "on" ? unlockedMsg : "Kilit açıldı!",
      });
    } else if (msg.type === "bonk_granny") {
      const held = this.items.find((it) => it.carrier === slot && it.id === "pan");
      if (!held) return;
      const g = this.granny;
      if (Math.hypot(p.x - g.x, p.y - g.y, p.z - g.z) > 4.0) return;
      const cfg = this._diffCfg();
      g.mode = "stunned";
      g.stunnedUntil = now + cfg.stun;
      // Put Frying Pan back in kitchen after 20s or right away at spot
      held.carrier = null;
      held.x = 12.2; held.y = 1.1; held.z = 2.0;
      const msgTxt = this.settings.humor === "on"
        ? this.humorQuotes.bonk[Math.floor(Math.random() * this.humorQuotes.bonk.length)]
        : `Büyükanne ${cfg.stun} saniye bayıldı!`;
      this.emit("all", { type: "granny_bonked", stun: cfg.stun, text: msgTxt });
    } else if (msg.type === "rescue_cage") {
      if (p.caged) return;
      const cd = this.map.cageDoor;
      if (Math.hypot(p.x - cd.x, p.y - cd.y, p.z - cd.z) > 4.0) return;
      let freed = false;
      for (const other of this.players.values()) {
        if (other.caged) {
          other.caged = false;
          other.invulnUntil = now + 4.0;
          other.x = cd.x; other.y = cd.y; other.z = cd.z - 1.4;
          freed = true;
        }
      }
      if (freed) {
        this.emit("all", { type: "player_rescued", rescuer: p.name });
      }
    } else if (msg.type === "humor_noise") {
      this._alertGranny(p.x, p.y, p.z, now, 9);
      const quote = this.humorQuotes.troll[this.trollIdx % this.humorQuotes.troll.length];
      this.trollIdx++;
      this.emit("all", {
        type: "humor_shout",
        by: p.name,
        text: this.settings.humor === "on" ? quote : `🔊 ${p.name} ses çıkardı!`,
      });
    }
  }

  _dropHeldItem(slot, x, y, z, now) {
    const held = this.items.find((it) => it.carrier === slot);
    if (!held) return;
    held.carrier = null;
    held.x = x;
    held.y = y + 0.6;
    held.z = z;
    this._alertGranny(x, y, z, now, 8);
    this.emit("all", { type: "toast", text: `💥 Eşya yere düştü (${held.name}) — Granny duydu!` });
  }

  _alertGranny(x, y, z, now, dur) {
    const g = this.granny;
    if (g.mode === "stunned" || g.mode === "chase") return;
    g.mode = "investigate";
    g.investigatePos = [x, y, z];
    g.investigateUntil = now + dur;
    if (Math.random() < 0.65) this._sayHumor("noise");
  }

  _tick(dt) {
    if (!this.started || this.gameOver || this.victory) {
      clearInterval(this.tickTimer);
      return;
    }
    const now = performance.now() / 1000;
    const cfg = this._diffCfg();

    if (cfg.active) {
      this._updateGranny(now, dt, cfg);
    }

    // Bear traps check & spawn
    if (cfg.active && this.granny.mode === "patrol" && now - this.granny.lastTrapTime > 16.0) {
      this.granny.lastTrapTime = now;
      const onFlatFloor = Math.abs(this.granny.y) < 0.3 || Math.abs(this.granny.y - 4.2) < 0.3 || Math.abs(this.granny.y + 4.0) < 0.3;
      if (this.traps.length < cfg.maxTraps && onFlatFloor) {
        this.traps.push({
          id: this.nextTrapId++,
          x: this.granny.x, y: this.granny.y, z: this.granny.z,
        });
      }
    }

    for (const p of this.players.values()) {
      if (p.caged || p.escaped) continue;
      // Bear trap step check
      if (now >= p.trappedUntil && now >= p.invulnUntil) {
        const hitIdx = this.traps.findIndex(
          (tr) => Math.hypot(tr.x - p.x, tr.z - p.z) < 0.72 && Math.abs(tr.y - p.y) < 0.8
        );
        if (hitIdx !== -1) {
          this.traps.splice(hitIdx, 1);
          p.trappedUntil = now + 3.2;
          this._alertGranny(p.x, p.y, p.z, now, 11);
          this.emit("all", { type: "trap_snapped", slot: p.slot, name: p.name });
        }
      }

      // Granny Catch Check
      if (cfg.active && this.granny.mode !== "stunned" && !p.hiding && now >= p.invulnUntil) {
        const d = Math.hypot(this.granny.x - p.x, this.granny.y - p.y, this.granny.z - p.z);
        if (d < 1.55) {
          this._onPlayerCaught(p, now);
          break;
        }
      }

      // Escape Victory Check (outside front yard Z > 14)
      const doorUnlocked = !this.door.planks && !this.door.wire && !this.door.padlock && !this.door.master;
      if (doorUnlocked && p.z > 14.5 && p.y > -1.0) {
        p.escaped = true;
        this.emit("all", { type: "player_escaped", slot: p.slot, name: p.name });
      }
    }

    const activePlayers = Array.from(this.players.values());
    if (activePlayers.length > 0 && activePlayers.every((p) => p.escaped)) {
      this.victory = true;
      this.emit("all", { type: "victory", day: this.day, elapsed: (now - this.startTime).toFixed(1) });
      return;
    }

    // Broadcast world state
    this.emit("all", {
      type: "world_state",
      day: this.day,
      granny: {
        x: +this.granny.x.toFixed(3), y: +this.granny.y.toFixed(3), z: +this.granny.z.toFixed(3),
        yaw: +this.granny.yaw.toFixed(3), mode: this.granny.mode,
        stunLeft: Math.max(0, Math.ceil(this.granny.stunnedUntil - now)),
      },
      players: activePlayers.map((p) => ({
        slot: p.slot, name: p.name,
        x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(3),
        yaw: +p.yaw.toFixed(3), flashlight: p.flashlight,
        hiding: p.hiding, caged: p.caged, trapped: now < p.trappedUntil, escaped: p.escaped,
      })),
      items: this.items,
      traps: this.traps,
      door: this.door,
    });
  }

  _onPlayerCaught(p, now) {
    // Drop held item where caught
    this._dropHeldItem(p.slot, p.x, p.y, p.z, now);

    const freeTeammates = Array.from(this.players.values()).filter(
      (other) => other.slot !== p.slot && !other.caged && !other.escaped
    );

    if (freeTeammates.length > 0) {
      // Lock caught player in Basement Cage for rescue!
      p.caged = true;
      p.hiding = false;
      p.x = this.map.cageInside.x;
      p.y = this.map.cageInside.y;
      p.z = this.map.cageInside.z;
      this.granny.x = 0; this.granny.y = 4.2; this.granny.z = -10.5;
      this.granny.mode = "patrol";
      this.emit("all", {
        type: "player_caged",
        victim_slot: p.slot,
        victim_name: p.name,
      });
    } else {
      // Everyone caught -> Next Day or Game Over!
      this.day += 1;
      if (this.day > this.maxDays) {
        this.gameOver = true;
        this.emit("all", { type: "jumpscare_end" });
        return;
      }
      for (const pl of this.players.values()) {
        pl.caged = false;
        pl.hiding = false;
        pl.trappedUntil = 0;
        pl.invulnUntil = now + 6.0;
        pl.x = pl.slot === 0 ? -1.8 : 1.8;
        pl.y = 0; pl.z = 3.2;
      }
      this.granny.x = 0; this.granny.y = 4.2; this.granny.z = -10.5;
      this.granny.mode = "patrol";
      this.emit("all", { type: "next_day", day: this.day });
    }
  }

  _updateGranny(now, dt, cfg) {
    const g = this.granny;
    if (g.mode === "stunned") {
      if (now >= g.stunnedUntil) {
        g.mode = "patrol";
        this.emit("all", { type: "toast", text: "😱 BÜYÜKANNE AYILDI! KAÇIN!" });
      }
      return;
    }

    let targetP = null;
    let bestD = 1e9;
    for (const p of this.players.values()) {
      if (p.caged || p.escaped || p.hiding || now < p.invulnUntil) continue;
      const d = Math.hypot(g.x - p.x, g.y - p.y, g.z - p.z);
      const sight = p.flashlight ? 20 : 12;
      if (d < sight && this._hasLOS(g.x, g.y, g.z, p.x, p.y, p.z)) {
        if (d < bestD) { bestD = d; targetP = p; }
      } else if (d < 4.5 && p.sprinting && Math.abs(g.y - p.y) < 2.0) {
        if (d < bestD) { bestD = d; targetP = p; }
      }
    }

    let tx, ty, tz, speed;
    if (targetP) {
      if (g.mode !== "chase") {
        this.emit("all", { type: "granny_spot", target: targetP.slot });
        this._sayHumor("spot");
      }
      g.mode = "chase";
      tx = targetP.x; ty = targetP.y; tz = targetP.z;
      speed = cfg.chase;
    } else if (g.mode === "investigate" && g.investigatePos && now < g.investigateUntil) {
      [tx, ty, tz] = g.investigatePos;
      speed = cfg.patrol + 0.5;
      if (Math.abs(g.y - ty) > 2.0 || !this._hasLOS(g.x, g.y, g.z, tx, ty, tz)) {
        const nxt = this.wps.get(this._bfsNext(this._nearestWp(g.x, g.y, g.z), this._nearestWp(tx, ty, tz)));
        tx = nxt.x; ty = nxt.y; tz = nxt.z;
      }
    } else {
      g.mode = "patrol";
      let wp = this.wps.get(g.targetWp);
      tx = wp.x; ty = wp.y; tz = wp.z;
      speed = cfg.patrol;
      if (Math.hypot(tx - g.x, tz - g.z) < 1.1 && Math.abs(ty - g.y) < 1.5) {
        g.targetWp = wp.neighbors[Math.floor(Math.random() * wp.neighbors.length)];
        wp = this.wps.get(g.targetWp);
        tx = wp.x; ty = wp.y; tz = wp.z;
      }
    }

    const dx = tx - g.x, dz = tz - g.z;
    const horiz = Math.hypot(dx, dz);
    if (horiz > 0.05) {
      const step = Math.min(horiz, speed * dt);
      g.x += (dx / horiz) * step;
      g.z += (dz / horiz) * step;
      g.yaw = Math.atan2(dx, dz);
    }

    // Track stairs Y smoothly
    const stUp = this.map.stairs[0], stDn = this.map.stairs[1];
    if (g.x >= stUp.xMin - 0.5 && g.x <= stUp.xMax + 0.5 && g.z <= stUp.zStart + 0.5 && g.z >= stUp.zEnd - 0.5 && g.y >= -0.5) {
      const t = Math.max(0, Math.min(1, (stUp.zStart - g.z) / (stUp.zStart - stUp.zEnd)));
      g.y += ((stUp.yStart + t * (stUp.yEnd - stUp.yStart)) - g.y) * Math.min(1, 10 * dt);
    } else if (g.x >= stDn.xMin - 0.5 && g.x <= stDn.xMax + 0.5 && g.z <= stDn.zStart + 0.5 && g.z >= stDn.zEnd - 0.5 && g.y <= 0.5) {
      const t = Math.max(0, Math.min(1, (stDn.zStart - g.z) / (stDn.zStart - stDn.zEnd)));
      g.y += ((stDn.yStart + t * (stDn.yEnd - stDn.yStart)) - g.y) * Math.min(1, 10 * dt);
    } else {
      g.y += (ty - g.y) * Math.min(1, 8 * dt);
    }
  }

  _nearestWp(x, y, z) {
    let bestId = "foyer", bestD = 1e9;
    for (const [id, w] of this.wps.entries()) {
      const pen = Math.abs(w.y - y) > 2.0 ? 14.0 : 0.0;
      const d = Math.hypot(w.x - x, w.z - z) + pen;
      if (d < bestD) { bestD = d; bestId = id; }
    }
    return bestId;
  }

  _bfsNext(startId, goalId) {
    if (startId === goalId) return goalId;
    const q = [[startId]], vis = new Set([startId]);
    while (q.length > 0) {
      const path = q.shift(), cur = path[path.length - 1];
      for (const nb of this.wps.get(cur).neighbors) {
        if (nb === goalId) return path.length > 1 ? path[1] : nb;
        if (!vis.has(nb)) { vis.add(nb); q.push([...path, nb]); }
      }
    }
    return startId;
  }

  _hasLOS(x1, y1, z1, x2, y2, z2) {
    if (Math.abs(y1 - y2) > 2.0) return false;
    const yMid = (y1 + y2) * 0.5 + 1.0;
    for (const w of this.map.walls) {
      if (yMid < w.y - w.h * 0.5 || yMid > w.y + w.h * 0.5) continue;
      if (this._segAABB(x1, z1, x2, z2, w.x, w.z, w.w * 0.5 + 0.15, w.d * 0.5 + 0.15)) return false;
    }
    return true;
  }

  _segAABB(x1, z1, x2, z2, cx, cz, hw, hd) {
    const dx = x2 - x1, dz = z2 - z1;
    const p = [-dx, dx, -dz, dz];
    const q = [x1 - (cx - hw), (cx + hw) - x1, z1 - (cz - hd), (cz + hd) - z1];
    let u1 = 0, u2 = 1;
    for (let i = 0; i < 4; i++) {
      if (Math.abs(p[i]) < 1e-8) { if (q[i] < 0) return false; }
      else {
        const t = q[i] / p[i];
        if (p[i] < 0) { if (t > u2) return false; if (t > u1) u1 = t; }
        else { if (t < u1) return false; if (t < u2) u2 = t; }
      }
    }
    return u1 <= u2;
  }
};
