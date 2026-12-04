// 3D Granny Mansion Renderer, 3D Granny Model, Traps, Items, and 3-Floor Physics
window.GrannyWorld = class GrannyWorld {
  constructor(scene, map, quality = "medium") {
    this.scene = scene;
    this.map = map;
    this.quality = quality;
    this.tex = this._createTextures();
    this.flickerLights = [];
    this.itemMeshes = new Map();
    this.trapMeshes = new Map();
    this.hideDoors = new Map();

    this.frontDoorPanel = null;
    this.plankMeshes = [];
    this.wireMesh = null;
    this.padlockMesh = null;
    this.cageGateMesh = null;
    this.doorState = { planks: true, wire: true, padlock: true, master: true };
    this.doorOpenAnim = 0;

    this._buildArchitecture();
  }

  _makeTex(w, h, fn, rx = 1, ry = 1) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    fn(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    return t;
  }

  _createTextures() {
    const wood = this._makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#362318";
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        ctx.fillStyle = y % 64 === 0 ? "#2d1d13" : "#402a1d";
        ctx.fillRect(0, y, w, 30);
        ctx.fillStyle = "#160e08";
        ctx.fillRect(0, y + 30, w, 2);
      }
    }, 6, 6);

    const wall = this._makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#38342b";
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) {
        ctx.fillStyle = x % 64 === 0 ? "#2c2821" : "#403b31";
        ctx.fillRect(x, 0, 26, h);
      }
      for (let i = 0; i < 30; i++) {
        ctx.fillStyle = "rgba(18, 10, 8, 0.25)";
        ctx.beginPath();
        ctx.arc((i * 71) % w, (i * 93) % h, 10 + (i % 16), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#1e1612";
      ctx.fillRect(0, h - 38, w, 38);
    }, 2, 1);

    const brick = this._makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#241918";
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 24) {
        const off = (y / 24) % 2 ? 24 : 0;
        for (let x = -24; x < w; x += 48) {
          ctx.fillStyle = (x + y) % 3 === 0 ? "#35211f" : "#2c1b19";
          ctx.fillRect(x + off + 2, y + 2, 44, 20);
        }
      }
    }, 3, 2);

    const stone = this._makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#25262a";
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        for (let x = 0; x < w; x += 32) {
          ctx.fillStyle = (x + y) % 64 === 0 ? "#34363c" : "#2b2c31";
          ctx.fillRect(x + 2, y + 2, 28, 28);
        }
      }
    }, 4, 4);

    const grass = this._makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#122113";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 250; i++) {
        ctx.fillStyle = i % 2 ? "#1a301b" : "#0b150c";
        ctx.fillRect((i * 47) % w, (i * 83) % h, 4, 7);
      }
    }, 10, 10);

    const grannyFace = this._makeTex(256, 256, (ctx, w, h) => {
      // Pale corpse skin + wrinkles
      ctx.fillStyle = "#c8beb4";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(60, 48, 42, 0.4)";
      ctx.lineWidth = 3;
      for (let y = 30; y < 90; y += 14) {
        ctx.beginPath();
        ctx.moveTo(45, y);
        ctx.quadraticCurveTo(128, y + 6, 211, y);
        ctx.stroke();
      }
      // Sunken eye sockets
      ctx.fillStyle = "#140c0c";
      ctx.beginPath(); ctx.ellipse(82, 108, 26, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(174, 108, 26, 20, 0, 0, Math.PI * 2); ctx.fill();
      // Glowing white eerie eyes
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(82, 108, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(174, 108, 7, 0, Math.PI * 2); ctx.fill();
      // Creepy wide dark mouth with teeth
      ctx.fillStyle = "#180404";
      ctx.beginPath(); ctx.ellipse(128, 192, 48, 28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#d6cbb5";
      for (let tx = 92; tx <= 160; tx += 14) {
        ctx.fillRect(tx, 168, 8, 12);
        ctx.fillRect(tx + 2, 204, 8, 10);
      }
    });

    const grannyDress = this._makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#4b4642";
      ctx.fillRect(0, 0, w, h);
      // Blood splatters!
      ctx.fillStyle = "#6e0d0d";
      for (let i = 0; i < 18; i++) {
        ctx.beginPath();
        ctx.arc((i * 59) % w, (i * 87) % h, 8 + (i % 16), 0, Math.PI * 2);
        ctx.fill();
      }
    });

    return {
      wood: new THREE.MeshStandardMaterial({ map: wood, roughness: 0.85 }),
      wall: new THREE.MeshStandardMaterial({ map: wall, roughness: 0.9 }),
      brick: new THREE.MeshStandardMaterial({ map: brick, roughness: 0.92 }),
      stone: new THREE.MeshStandardMaterial({ map: stone, roughness: 0.9 }),
      grass: new THREE.MeshStandardMaterial({ map: grass, roughness: 1.0 }),
      fence: new THREE.MeshStandardMaterial({ color: 0x1b1b20, roughness: 0.7, metalness: 0.4 }),
      wood_dark: new THREE.MeshStandardMaterial({ color: 0x26170e, roughness: 0.85 }),
      roof: new THREE.MeshStandardMaterial({ color: 0x110e14, roughness: 0.95 }),
      grannyFace: new THREE.MeshStandardMaterial({ map: grannyFace, roughness: 0.65 }),
      grannyDress: new THREE.MeshStandardMaterial({ map: grannyDress, roughness: 0.85 }),
    };
  }

  _buildArchitecture() {
    for (const f of this.map.floors) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(f.w, 0.14, f.d),
        this.tex[f.tex] || this.tex.wood
      );
      m.position.set(f.x, f.y - 0.07, f.z);
      m.receiveShadow = true;
      this.scene.add(m);
    }

    for (const w of this.map.walls) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w.w, w.h, w.d),
        this.tex[w.tex] || this.tex.wall
      );
      m.position.set(w.x, w.y, w.z);
      this.scene.add(m);
    }

    // Build Stairs (both Up and Down!)
    for (const st of this.map.stairs) {
      const steps = 14;
      const w = st.xMax - st.xMin;
      const dz = (st.zEnd - st.zStart) / steps;
      const dy = (st.yEnd - st.yStart) / steps;
      for (let i = 0; i < steps; i++) {
        const step = new THREE.Mesh(
          new THREE.BoxGeometry(w, Math.abs(dy) + 0.06, Math.abs(dz) + 0.08),
          this.tex.wood_dark
        );
        step.position.set(
          (st.xMin + st.xMax) / 2,
          st.yStart + (i + 0.5) * dy,
          st.zStart + (i + 0.5) * dz
        );
        this.scene.add(step);
      }
    }

    // Front Escape Door + Locks
    const fd = this.map.frontDoor;
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-fd.width / 2, 0, fd.z);
    const doorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(fd.width, 3.15, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x3f2314, roughness: 0.8 })
    );
    doorLeaf.position.set(fd.width / 2, 1.58, 0);
    doorPivot.add(doorLeaf);
    this.scene.add(doorPivot);
    this.frontDoorPanel = doorPivot;

    // Wooden planks blocking front door
    for (const py of [1.1, 2.2]) {
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(3.1, 0.24, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x784b26 })
      );
      plank.position.set(0, py, fd.z - 0.16);
      this.scene.add(plank);
      this.plankMeshes.push(plank);
    }
    // Red Alarm Wire
    this.wireMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.06, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    this.wireMesh.position.set(0, 1.65, fd.z - 0.18);
    this.scene.add(this.wireMesh);

    // Padlock
    this.padlockMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.38, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.3 })
    );
    this.padlockMesh.position.set(1.1, 1.45, fd.z - 0.18);
    this.scene.add(this.padlockMesh);

    // Basement Cage Bars Gate
    const cd = this.map.cageDoor;
    const cageGrp = new THREE.Group();
    cageGrp.position.set(cd.x, cd.y, cd.z);
    for (let bx = -0.8; bx <= 0.8; bx += 0.32) {
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 3.0, 6),
        new THREE.MeshStandardMaterial({ color: 0x52525b, metalness: 0.8 })
      );
      bar.position.set(bx, 1.5, 0);
      cageGrp.add(bar);
    }
    this.scene.add(cageGrp);
    this.cageGateMesh = cageGrp;

    // Props
    for (const p of this.map.props) this._buildProp(p);

    // Hiding spots
    for (const h of this.map.hideSpots) {
      if (h.isBed) continue;
      const grp = new THREE.Group();
      grp.position.set(h.x, h.y, h.z);
      grp.rotation.y = h.ry;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 1.0), this.tex.wood_dark);
      body.position.y = 1.2;
      grp.add(body);
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(1.26, 2.2, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x3b2114 })
      );
      door.position.set(0, 1.2, 0.52);
      grp.add(door);
      this.scene.add(grp);
      this.hideDoors.set(h.id, door);
    }

    // Lights
    const skipFlicker = this.quality === "low";
    for (const l of this.map.lights) {
      const pt = new THREE.PointLight(l.color, l.i, l.d, 1.7);
      pt.position.set(l.x, l.y, l.z);
      this.scene.add(pt);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 6, 6),
        new THREE.MeshBasicMaterial({ color: l.color })
      );
      bulb.position.copy(pt.position);
      this.scene.add(bulb);
      if (l.f && !skipFlicker) {
        this.flickerLights.push({ light: pt, base: l.i, phase: Math.random() * 10 });
      }
    }
  }

  _buildProp(p) {
    const grp = new THREE.Group();
    grp.position.set(p.x, p.y, p.z);
    if (p.ry) grp.rotation.y = p.ry;
    if (p.type === "sofa") {
      const s = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.7, 1.0), new THREE.MeshStandardMaterial({ color: 0x451a1a }));
      s.position.y = 0.35; grp.add(s);
    } else if (p.type === "tv") {
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.7), this.tex.wood_dark);
      c.position.y = 0.4; grp.add(c);
      const tv = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.75, 0.5), new THREE.MeshStandardMaterial({ color: 0x18181b }));
      tv.position.y = 1.18; grp.add(tv);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
      scr.position.set(0, 1.18, 0.26); grp.add(scr);
    } else if (p.type === "counter") {
      const c = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.95, 1.1), this.tex.wood_dark);
      c.position.y = 0.48; grp.add(c);
    } else if (p.type === "table") {
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.2), this.tex.wood_dark);
      top.position.y = 0.85; grp.add(top);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.85, 0.7), this.tex.wood_dark);
      leg.position.y = 0.42; grp.add(leg);
    } else if (p.type === "desk") {
      const d = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 1.0), this.tex.wood_dark);
      d.position.y = 0.42; grp.add(d);
    } else if (p.type === "bed") {
      const f = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.55, 1.7), this.tex.wood_dark);
      f.position.y = 0.35; grp.add(f);
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 1.55), new THREE.MeshStandardMaterial({ color: 0x6b1d1d }));
      m.position.y = 0.74; grp.add(m);
    } else if (p.type === "crates") {
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.2), this.tex.wood_dark);
      c.position.y = 0.5; grp.add(c);
    } else if (p.type === "tree") {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 4.0, 7), this.tex.wood_dark);
      tr.position.y = 2.0; grp.add(tr);
      const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(2.0, 1), new THREE.MeshStandardMaterial({ color: 0x102914 }));
      cr.position.y = 4.4; grp.add(cr);
    }
    this.scene.add(grp);
  }

  buildGrannyMesh() {
    const root = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: 0xbcb2a8, roughness: 0.75 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x8f8c88, roughness: 0.9 });

    // Dress & legs
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 1.25, 10), this.tex.grannyDress);
    skirt.position.y = 0.72;
    root.add(skirt);

    const legGeo = new THREE.BoxGeometry(0.2, 0.5, 0.2);
    const legL = new THREE.Mesh(legGeo, skin); legL.position.set(-0.15, 0.25, 0); root.add(legL);
    const legR = new THREE.Mesh(legGeo, skin); legR.position.set(0.15, 0.25, 0); root.add(legR);

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.7, 0.36), this.tex.grannyDress);
    torso.position.y = 1.55;
    torso.rotation.x = 0.16; // Hunchback Granny posture!
    root.add(torso);

    // Arms + Bloody Baseball Bat
    const armGeo = new THREE.BoxGeometry(0.16, 0.72, 0.16);
    const armL = new THREE.Mesh(armGeo, skin);
    armL.position.set(-0.42, 1.5, 0.12);
    root.add(armL);

    const armR = new THREE.Mesh(armGeo, skin);
    armR.position.set(0.42, 1.5, 0.15);
    const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 0.95, 8), this.tex.wood_dark);
    bat.rotation.x = Math.PI / 2;
    bat.position.set(0, -0.32, 0.42);
    armR.add(bat);
    const bloodTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.055, 0.25, 8),
      new THREE.MeshStandardMaterial({ color: 0x991b1b })
    );
    bloodTip.rotation.x = Math.PI / 2;
    bloodTip.position.set(0, -0.32, 0.8);
    armR.add(bloodTip);
    root.add(armR);

    // Scary Granny Head + Gray Hair Bun
    const headMats = [skin, skin, hair, skin, this.tex.grannyFace, hair];
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.56, 0.5), headMats);
    head.position.set(0, 2.15, 0.08);
    root.add(head);

    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), hair);
    bun.position.set(0, 2.34, -0.2);
    root.add(bun);

    // Dizzy stars ring for BONK stun
    const stunRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.03, 6, 16),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    stunRing.rotation.x = Math.PI / 2;
    stunRing.position.set(0, 2.65, 0.08);
    stunRing.visible = false;
    root.add(stunRing);

    const aura = new THREE.PointLight(0xff1a1a, 1.0, 8);
    aura.position.set(0, 2.0, 0.5);
    root.add(aura);

    root.userData = { legL, legR, armL, armR, head, stunRing, aura };
    return root;
  }

  buildTeammateMesh(name, slot) {
    const grp = new THREE.Group();
    const shirt = new THREE.MeshStandardMaterial({ color: slot === 0 ? 0x2563eb : 0x16a34a });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.9, 0.32), shirt);
    body.position.y = 1.2;
    grp.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), new THREE.MeshStandardMaterial({ color: 0xf1c27d }));
    head.position.y = 1.88;
    grp.add(head);

    const c = document.createElement("canvas");
    c.width = 256; c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(0, 10, 256, 44);
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(name, 128, 42);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
    sp.scale.set(1.5, 0.38, 1);
    sp.position.y = 2.38;
    grp.add(sp);

    const flash = new THREE.SpotLight(0xfff1d6, 1.4, 15, Math.PI / 5, 0.5, 1.5);
    flash.position.set(0, 1.45, 0.22);
    const tgt = new THREE.Object3D();
    tgt.position.set(0, 1.2, 6);
    grp.add(flash); grp.add(tgt);
    flash.target = tgt;
    grp.userData = { flash };
    return grp;
  }

  syncItems(itemsState) {
    for (const it of itemsState) {
      let node = this.itemMeshes.get(it.id);
      if (!node) {
        node = new THREE.Group();
        const def = this.map.items.find((x) => x.id === it.id);
        const col = def ? def.color : 0xfacc15;
        const core = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.22, 0),
          new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.65 })
        );
        node.add(core);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.36, 0.035, 6, 18),
          new THREE.MeshBasicMaterial({ color: col })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -0.22;
        node.add(ring);
        this.scene.add(node);
        this.itemMeshes.set(it.id, node);
      }
      node.visible = it.carrier === null;
      if (node.visible) node.position.set(it.x, it.y, it.z);
    }
  }

  syncTraps(traps) {
    const activeIds = new Set(traps.map((t) => t.id));
    for (const [id, mesh] of this.trapMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.trapMeshes.delete(id);
      }
    }
    for (const tr of traps) {
      let mesh = this.trapMeshes.get(tr.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.TorusGeometry(0.35, 0.06, 6, 12),
          new THREE.MeshStandardMaterial({ color: 0x7f1d1d, metalness: 0.7 })
        );
        mesh.rotation.x = Math.PI / 2;
        this.scene.add(mesh);
        this.trapMeshes.set(tr.id, mesh);
      }
      mesh.position.set(tr.x, tr.y + 0.05, tr.z);
    }
  }

  syncDoorAndCage(doorState, anyCaged) {
    this.doorState = doorState;
    for (const pm of this.plankMeshes) pm.visible = doorState.planks;
    if (this.wireMesh) this.wireMesh.visible = doorState.wire;
    if (this.padlockMesh) this.padlockMesh.visible = doorState.padlock;
    if (this.cageGateMesh) this.cageGateMesh.visible = anyCaged;
  }

  updateAnims(dt, elapsed) {
    for (const fl of this.flickerLights) {
      const w = Math.sin(elapsed * 8.5 + fl.phase) * Math.cos(elapsed * 21.0 + fl.phase);
      fl.light.intensity = fl.base * (w > 0.76 ? 0.22 : 0.9 + w * 0.18);
    }
    for (const m of this.itemMeshes.values()) {
      if (m.visible) {
        m.children[0].rotation.y += dt * 2.4;
        m.children[0].position.y = Math.sin(elapsed * 3.2) * 0.1;
      }
    }
    const unlocked = !this.doorState.planks && !this.doorState.wire && !this.doorState.padlock && !this.doorState.master;
    if (unlocked && this.doorOpenAnim < 1 && this.frontDoorPanel) {
      this.doorOpenAnim = Math.min(1, this.doorOpenAnim + dt * 0.8);
      this.frontDoorPanel.rotation.y = -this.doorOpenAnim * (Math.PI * 0.52);
    }
  }

  moveWithCollisions(pos, dx, dz, anyCaged) {
    const r = 0.42;
    let nx = Math.max(-14.4, Math.min(14.4, pos.x + dx));
    let nz = Math.max(-15.4, Math.min(19.4, pos.z + dz));
    let ny = pos.y;

    // Handle Up Stair & Down Stair cleanly
    const stUp = this.map.stairs[0];
    const stDn = this.map.stairs[1];

    const onUp = nx >= stUp.xMin - 0.1 && nx <= stUp.xMax + 0.1 && nz <= stUp.zStart + 0.4 && nz >= stUp.zEnd - 0.4;
    const onDn = nx >= stDn.xMin - 0.1 && nx <= stDn.xMax + 0.1 && nz <= stDn.zStart + 0.4 && nz >= stDn.zEnd - 0.4;

    if (onUp && (
      (pos.y > 0.15 && pos.y < stUp.yEnd - 0.15) ||
      (pos.y >= -0.2 && pos.y <= 0.2 && nz > -2.5 && nz < stUp.zStart + 0.1) ||
      (pos.y >= stUp.yEnd - 0.2 && nz > stUp.zEnd - 0.3 && nz < -4.2)
    )) {
      const t = Math.max(0, Math.min(1, (stUp.zStart - nz) / (stUp.zStart - stUp.zEnd)));
      ny = stUp.yStart + t * (stUp.yEnd - stUp.yStart);
    } else if (onDn && (
      (pos.y < -0.15 && pos.y > stDn.yEnd + 0.15) ||
      (pos.y >= -0.2 && pos.y <= 0.2 && nz < -6.9 && nz > -9.2) ||
      (pos.y <= stDn.yEnd + 0.2 && nz < -12.0 && nz > stDn.zEnd - 0.3)
    )) {
      const t = Math.max(0, Math.min(1, (stDn.zStart - nz) / (stDn.zStart - stDn.zEnd)));
      ny = stDn.yStart + t * (stDn.yEnd - stDn.yStart);
    } else if (pos.y > 2.1) {
      ny = 4.2;
    } else if (pos.y < -2.0) {
      ny = -4.0;
    } else {
      ny = 0.0;
    }

    const pFoot = ny + 0.25;
    const pHead = ny + 1.68;

    const collides = (tx, tz) => {
      for (const w of this.map.walls) {
        const wyMin = w.y - w.h * 0.5;
        const wyMax = w.y + w.h * 0.5;
        if (pHead < wyMin || pFoot > wyMax) continue;
        if (Math.abs(tx - w.x) < w.w * 0.5 + r && Math.abs(tz - w.z) < w.d * 0.5 + r) {
          return true;
        }
      }
      // Front Door blocks exit if any lock remains
      const locked = this.doorState.planks || this.doorState.wire || this.doorState.padlock || this.doorState.master;
      if (locked && ny < 3.0 && ny > -1.0) {
        const fd = this.map.frontDoor;
        if (Math.abs(tx - fd.x) < fd.width * 0.5 + r && Math.abs(tz - fd.z) < 0.3 + r) return true;
      }
      // Cage door blocks exit when someone is caged
      if (anyCaged && ny < -1.0) {
        const cd = this.map.cageDoor;
        if (Math.abs(tx - cd.x) < cd.width * 0.5 + r && Math.abs(tz - cd.z) < 0.3 + r) return true;
      }
      return false;
    };

    let fx = pos.x, fz = pos.z;
    if (!collides(nx, fz)) fx = nx;
    if (!collides(fx, nz)) fz = nz;
    return { x: fx, y: ny, z: fz };
  }
};
