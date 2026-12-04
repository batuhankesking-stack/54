// Clean, crystal-clear 3-story Granny Mansion (Ground + Upper Floor + Basement + Front Yard)
window.GRANNY_MAP = (function () {
  const walls = [];
  const floors = [];
  const props = [];
  const hideSpots = [];
  const lights = [];

  const H1 = 4.2;
  const Y2 = 4.2;
  const H2 = 4.0;
  const YB = -4.0;
  const HB = 4.0;

  function addWall(x, y, z, w, h, d, tex = "wall") {
    walls.push({ x, y, z, w, h, d, tex });
  }

  function addWallDoor(x1, z1, x2, z2, y, h, thick, dc, dw, dh, tex = "wall") {
    if (Math.abs(z1 - z2) < 0.01) {
      const z = z1;
      const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
      const dl = dc - dw / 2, dr = dc + dw / 2;
      if (dl > minX + 0.05) addWall((minX + dl) / 2, y + h / 2, z, dl - minX, h, thick, tex);
      if (maxX > dr + 0.05) addWall((dr + maxX) / 2, y + h / 2, z, maxX - dr, h, thick, tex);
      if (h - dh > 0.05) addWall(dc, y + dh + (h - dh) / 2, z, dw, h - dh, thick, tex);
    } else {
      const x = x1;
      const minZ = Math.min(z1, z2), maxZ = Math.max(z1, z2);
      const dt = dc - dw / 2, db = dc + dw / 2;
      if (dt > minZ + 0.05) addWall(x, y + h / 2, (minZ + dt) / 2, thick, h, dt - minZ, tex);
      if (maxZ > db + 0.05) addWall(x, y + h / 2, (db + maxZ) / 2, thick, h, maxZ - db, tex);
      if (h - dh > 0.05) addWall(x, y + dh + (h - dh) / 2, dc, thick, h - dh, dw, tex);
    }
  }

  // ===== FRONT YARD & DRIVEWAY (Z: 6..20) =====
  floors.push({ x: 0, y: -0.05, z: 14, w: 36, d: 18, tex: "grass" });
  floors.push({ x: 0, y: 0.01, z: 13, w: 5.5, d: 14, tex: "stone" });
  addWall(-16, 1.5, 13, 0.5, 3.0, 14, "fence");
  addWall(16, 1.5, 13, 0.5, 3.0, 14, "fence");
  addWallDoor(-16, 20, 16, 20, 0, 3.0, 0.5, 0, 5.5, 3.0, "fence");

  // ===== GROUND FLOOR (X: -15..15, Z: -16..6, Y: 0..4.2) =====
  // Leave hole at X: 11..14, Z: -14..-7 for Basement Stairs!
  floors.push({ x: -2.0, y: 0.02, z: -5, w: 26, d: 22, tex: "wood" });
  floors.push({ x: 12.5, y: 0.02, z: 0, w: 5.0, d: 14, tex: "wood" });
  floors.push({ x: 12.5, y: 0.02, z: -15, w: 5.0, d: 2.0, tex: "wood" });
  floors.push({ x: 14.5, y: 0.02, z: -10.5, w: 1.0, d: 7.0, tex: "wood" });

  // Outer walls 1F (Front Exit Door at Z=6, X=0, width 3.2)
  addWallDoor(-15, 6, 15, 6, 0, H1, 0.4, 0, 3.2, 3.2, "brick");
  addWall(-15, H1 / 2, -5, 0.4, H1, 22, "brick");
  addWall(15, H1 / 2, -5, 0.4, H1, 22, "brick");
  addWall(0, H1 / 2, -16, 30.4, H1, 0.4, "brick");

  // Interior walls 1F
  addWallDoor(-5, -6, -5, 6, 0, H1, 0.3, 0.5, 2.8, 3.0); // Salon door
  addWallDoor(5, -6, 5, 6, 0, H1, 0.3, 0.5, 2.8, 3.0);   // Kitchen door
  addWallDoor(-5, -16, -5, -6, 0, H1, 0.3, -11, 2.8, 3.0); // Study door
  addWallDoor(5, -16, 5, -6, 0, H1, 0.3, -11, 2.8, 3.0);   // Basement Hall door
  addWallDoor(-15, -6, -5, -6, 0, H1, 0.3, -10, 2.8, 3.0); // Salon <-> Study
  addWallDoor(5, -6, 15, -6, 0, H1, 0.3, 8.2, 2.8, 3.0);   // Kitchen <-> Basement Hall
  // Under-stair enclosure 1F
  addWall(0, 1.4, -4.5, 3.6, 2.8, 3.2, "wood_dark");

  // ===== SECOND FLOOR (X: -15..15, Z: -16..6, Y: 4.2..8.2) =====
  // Hole at X: -2..2, Z: -6.2..-0.8 for main stairs
  floors.push({ x: -8.5, y: Y2, z: -5, w: 13, d: 22, tex: "wood" });
  floors.push({ x: 8.5, y: Y2, z: -5, w: 13, d: 22, tex: "wood" });
  floors.push({ x: 0, y: Y2, z: -11.1, w: 4, d: 9.8, tex: "wood" });
  floors.push({ x: 0, y: Y2, z: 2.6, w: 4, d: 6.8, tex: "wood" });
  floors.push({ x: 0, y: Y2 + H2, z: -5, w: 30.6, d: 22.6, tex: "roof" });

  // Railings around stairwell 2F
  addWall(-2.0, Y2 + 0.55, -3.5, 0.16, 1.1, 5.4, "wood_dark");
  addWall(2.0, Y2 + 0.55, -3.5, 0.16, 1.1, 5.4, "wood_dark");
  addWall(0, Y2 + 0.55, -0.8, 4.0, 1.1, 0.16, "wood_dark");

  // Outer & inner walls 2F
  addWall(0, Y2 + H2 / 2, 6, 30.4, H2, 0.4, "brick");
  addWall(0, Y2 + H2 / 2, -16, 30.4, H2, 0.4, "brick");
  addWall(-15, Y2 + H2 / 2, -5, 0.4, H2, 22, "brick");
  addWall(15, Y2 + H2 / 2, -5, 0.4, H2, 22, "brick");
  addWallDoor(-5, -16, -5, 6, Y2, H2, 0.3, -10.5, 2.8, 3.0);
  addWallDoor(5, -16, 5, 6, Y2, H2, 0.3, -10.5, 2.8, 3.0);

  // ===== BASEMENT (X: -12..15, Z: -16..4, Y: -4.0..0) =====
  floors.push({ x: 1.5, y: YB, z: -6, w: 27, d: 20, tex: "stone" });
  addWall(-12, YB + HB / 2, -6, 0.4, HB, 20, "stone");
  addWall(15, YB + HB / 2, -6, 0.4, HB, 20, "stone");
  addWall(1.5, YB + HB / 2, -16, 27.4, HB, 0.4, "stone");
  addWall(1.5, YB + HB / 2, 4, 27.4, HB, 0.4, "stone");
  // Basement divider wall with doorway + Rescue Cage Room at X: -12..-5, Z: -6..4!
  addWallDoor(-5, -16, -5, -6, YB, HB, 0.3, -11, 2.8, 3.0, "stone");
  addWall(-5, YB + HB / 2, -1, 0.3, HB, 10, "stone"); // Cage side wall
  // Cage front gate wall at Z=-6, X=-12..-5 (visual bars + collidable when player locked!)
  // Left open at X=-8.5..-6.5 for rescue door handled dynamically!
  addWall(-10.25, YB + HB / 2, -6, 3.5, HB, 0.3, "stone");
  addWall(-5.75, YB + HB / 2, -6, 1.5, HB, 0.3, "stone");

  // ===== STAIRS =====
  const stairs = [
    { id: "up", xMin: -1.8, xMax: 1.8, zStart: -0.8, zEnd: -6.2, yStart: 0.0, yEnd: Y2 },
    { id: "down", xMin: 11.0, xMax: 14.0, zStart: -7.0, zEnd: -14.0, yStart: 0.0, yEnd: YB },
  ];

  // ===== PROPS =====
  props.push(
    { type: "sofa", x: -10, y: 0, z: 2.5, ry: Math.PI },
    { type: "tv", x: -10, y: 0, z: -2.2, ry: 0 },
    { type: "counter", x: 12.2, y: 0, z: 2.0, ry: -Math.PI / 2 },
    { type: "table", x: 9.2, y: 0, z: -1.8, ry: 0 },
    { type: "desk", x: -10.5, y: 0, z: -12.0, ry: 0 },
    { type: "bed", x: -11.5, y: Y2, z: -10.5, ry: Math.PI / 2 },
    { type: "crates", x: 11.0, y: Y2, z: -2.0, ry: 0.2 },
    { type: "table", x: 1.0, y: YB, z: 1.0, ry: 0 },
    { type: "tree", x: -10, y: 0, z: 13 },
    { type: "tree", x: 10, y: 0, z: 13 }
  );

  // ===== HIDING SPOTS (Closets + Master Bed) =====
  hideSpots.push(
    { id: "hide_salon", label: "Dolaba Saklan", x: -13.6, y: 0, z: 4.3, ry: Math.PI / 2 },
    { id: "hide_kitchen", label: "Dolaba Saklan", x: 13.6, y: 0, z: -4.4, ry: -Math.PI / 2 },
    { id: "hide_bed", label: "Yatak Altına Saklan", x: -11.5, y: Y2, z: -10.5, ry: 0, isBed: true },
    { id: "hide_attic", label: "Dolaba Saklan", x: 13.6, y: Y2, z: 3.8, ry: -Math.PI / 2 },
    { id: "hide_basement", label: "Dolaba Saklan", x: 6.5, y: YB, z: -14.2, ry: 0 }
  );

  // ===== LIGHTS =====
  lights.push(
    { x: 0, y: 3.6, z: 1.5, color: 0xffb36b, i: 1.4, d: 15, f: true },
    { x: -10, y: 3.6, z: 0, color: 0x99bbff, i: 1.0, d: 14, f: true },
    { x: 10, y: 3.6, z: 0, color: 0xffdd99, i: 1.1, d: 14, f: false },
    { x: -10, y: 3.6, z: -11, color: 0xff7755, i: 1.0, d: 13, f: true },
    { x: 0, y: 7.7, z: -8, color: 0xffaa66, i: 1.1, d: 15, f: true },
    { x: -10, y: 7.7, z: -4, color: 0xff5544, i: 0.9, d: 14, f: true },
    { x: 10, y: 7.7, z: -4, color: 0xffcc88, i: 0.9, d: 14, f: false },
    { x: 1, y: -0.6, z: -6, color: 0xff4433, i: 1.2, d: 16, f: true },
    { x: -8, y: -0.6, z: -2, color: 0x88ffaa, i: 0.9, d: 12, f: true },
    { x: 0, y: 3.5, z: 12, color: 0x6688cc, i: 1.0, d: 16, f: false }
  );

  // ===== ITEMS (Simple & Clear!) =====
  const items = [
    { id: "hammer", name: "🔨 Çekiç", hint: "Ön Kapı tahtalarını söker", x: 11.0, y: Y2 + 1.0, z: -2.0, color: 0xf59e0b },
    { id: "pliers", name: "✂️ Kerpeten", hint: "Ön Kapı alarm telini keser", x: -10.5, y: 0.95, z: -12.0, color: 0xef4444 },
    { id: "padlock_key", name: "🗝️ Asma Kilit Anahtarı", hint: "Ön Kapı asma kilidini açar", x: -11.5, y: Y2 + 0.9, z: -10.5, color: 0x38bdf8 },
    { id: "master_key", name: "🔑 Ana Kapı Anahtarı", hint: "Ön Kapıyı açıp kaç!", x: 1.0, y: YB + 0.95, z: 1.0, color: 0xfacc15 },
    { id: "pan", name: "🍳 Kızartma Tavası", hint: "Granny'nin kafasına vur (BONK!)", x: 12.2, y: 1.1, z: 2.0, color: 0xa1a1aa },
  ];

  // ===== WAYPOINT GRAPH FOR GRANNY AI =====
  const rawWps = {
    foyer: [0, 0, 2.5],
    foyer_w: [-3.5, 0, 0.5],
    foyer_e: [3.5, 0, 0.5],
    salon: [-10, 0, 0.5],
    study: [-10, 0, -11],
    hall_n: [0, 0, -11],
    kitchen: [9.5, 0, 0.5],
    base_top: [12.5, 0, -6.5],
    base_mid: [12.5, (YB) / 2, -10.5],
    base_bot: [12.5, YB, -14.3],
    base_hall: [2.0, YB, -11],
    base_cage_out: [-7.5, YB, -11],
    base_work: [1.0, YB, -2.0],
    stair_bot: [0, 0, -0.4],
    stair_mid: [0, Y2 / 2, -3.5],
    stair_top: [0, Y2, -6.8],
    f2_hall: [0, Y2, -10.5],
    f2_west: [-10, Y2, -10.5],
    f2_west_s: [-10, Y2, 0],
    f2_east: [10, Y2, -10.5],
    f2_east_s: [10, Y2, 0],
  };

  const edges = [
    ["foyer", "foyer_w"], ["foyer", "foyer_e"], ["foyer", "stair_bot"],
    ["foyer_w", "salon"], ["foyer_w", "hall_n"],
    ["foyer_e", "kitchen"], ["foyer_e", "hall_n"],
    ["salon", "study"], ["study", "hall_n"],
    ["kitchen", "base_top"], ["hall_n", "base_top"],
    ["base_top", "base_mid"], ["base_mid", "base_bot"],
    ["base_bot", "base_hall"], ["base_hall", "base_cage_out"], ["base_hall", "base_work"],
    ["stair_bot", "stair_mid"], ["stair_mid", "stair_top"], ["stair_top", "f2_hall"],
    ["f2_hall", "f2_west"], ["f2_west", "f2_west_s"],
    ["f2_hall", "f2_east"], ["f2_east", "f2_east_s"],
  ];

  const adj = {};
  Object.keys(rawWps).forEach((k) => (adj[k] = []));
  edges.forEach(([a, b]) => {
    if (!adj[a].includes(b)) adj[a].push(b);
    if (!adj[b].includes(a)) adj[b].push(a);
  });

  const waypoints = Object.entries(rawWps).map(([id, [x, y, z]]) => ({
    id, x, y, z, neighbors: adj[id],
  }));

  return {
    walls, floors, props, hideSpots, lights, items, stairs, waypoints,
    frontDoor: { x: 0, y: 0, z: 6.0, width: 3.2 },
    cageDoor: { x: -7.5, y: YB, z: -6.0, width: 2.0 },
    cageInside: { x: -8.5, y: YB, z: -2.0 },
  };
})();
