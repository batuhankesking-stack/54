// Detailed Lightweight Procedural Textures for 54KAÇIŞ (Mobile GPU Friendly)
window.BackroomsTextures = (function () {
  const cache = {};

  function makeTex(key, size, drawFn, repeatX = 1, repeatY = 1) {
    if (cache[key]) return cache[key];
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    drawFn(ctx, size);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    cache[key] = tex;
    return tex;
  }

  function wallIndoor() {
    return makeTex('wallIndoor', 256, (ctx, s) => {
      // Warm classic Backrooms wallpaper
      ctx.fillStyle = '#ddd078';
      ctx.fillRect(0, 0, s, s);
      // Subtle diamond/stripe pattern
      ctx.fillStyle = '#d1c264';
      for (let x = 0; x < s; x += 32) {
        ctx.fillRect(x, 0, 10, s);
      }
      ctx.fillStyle = 'rgba(120, 100, 35, 0.08)';
      for (let y = 0; y < s; y += 32) {
        ctx.fillRect(0, y, s, 2);
      }
      // Subtle damp watermark at bottom
      const grad = ctx.createLinearGradient(0, s - 64, 0, s);
      grad.addColorStop(0, 'rgba(90,75,25,0)');
      grad.addColorStop(1, 'rgba(70,58,20,0.28)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, s - 64, s, 64);
      // Clean dark wood baseboard
      ctx.fillStyle = '#5c4b23';
      ctx.fillRect(0, s - 16, s, 16);
      ctx.fillStyle = '#786332';
      ctx.fillRect(0, s - 18, s, 3);
    });
  }

  function wallWar() {
    return makeTex('wallWar', 128, (ctx, s) => {
      ctx.fillStyle = '#4e543b';
      ctx.fillRect(0, 0, s, s);
      const camo = ['#3c422c', '#686b4c', '#2d3020'];
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = camo[i % camo.length];
        ctx.fillRect((i * 37) % s, (i * 53) % s, 26, 18);
      }
      ctx.fillStyle = '#d97706';
      ctx.fillRect(0, s - 12, s, 12);
    });
  }

  function floorCarpet() {
    return makeTex('floorCarpet', 256, (ctx, s) => {
      ctx.fillStyle = '#a3904c';
      ctx.fillRect(0, 0, s, s);
      // Office carpet tile grid
      ctx.strokeStyle = 'rgba(65, 55, 20, 0.22)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= s; i += 64) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke();
      }
      for (let i = 0; i < 220; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(60,50,18,0.12)' : 'rgba(235,218,140,0.1)';
        ctx.fillRect((i * 43) % s, (i * 61) % s, 4, 4);
      }
    }, 4, 4);
  }

  function floorOutdoorGrass() {
    return makeTex('floorGrass', 256, (ctx, s) => {
      ctx.fillStyle = '#2d5a34';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 320; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#386e40' : (i % 3 === 1 ? '#234729' : '#437c4a');
        ctx.fillRect((i * 29) % s, (i * 47) % s, 6, 8);
      }
      // Stone patio path cross
      ctx.fillStyle = '#6f7378';
      ctx.fillRect(s * 0.36, 0, s * 0.28, s);
      ctx.fillRect(0, s * 0.36, s, s * 0.28);
      ctx.strokeStyle = '#52565a';
      ctx.lineWidth = 2;
      ctx.strokeRect(s * 0.36, 0, s * 0.28, s);
    }, 3, 3);
  }

  function floorWarGround() {
    return makeTex('floorWar', 128, (ctx, s) => {
      ctx.fillStyle = '#665b44';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#554b37' : '#786c52';
        ctx.fillRect((i * 23) % s, (i * 41) % s, 5, 5);
      }
    }, 4, 4);
  }

  function floorPool() {
    return makeTex('floorPool', 128, (ctx, s) => {
      ctx.fillStyle = '#14b8d4';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= s; i += 32) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke();
      }
    }, 2, 2);
  }

  function ceilingTiles() {
    return makeTex('ceilingTiles', 256, (ctx, s) => {
      ctx.fillStyle = '#d8d4be';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#999582';
      ctx.lineWidth = 4;
      for (let i = 0; i <= s; i += 128) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke();
      }
      // Fluorescent ceiling fixture
      ctx.fillStyle = '#fffef5';
      ctx.fillRect(28, 28, 72, 72);
      ctx.fillRect(156, 156, 72, 72);
    }, 3, 3);
  }

  function tableWood() {
    return makeTex('tableWood', 128, (ctx, s) => {
      ctx.fillStyle = '#7c4d25';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#5e3818';
      for (let y = 0; y < s; y += 14) {
        ctx.fillRect(0, y, s, 3);
      }
      ctx.strokeStyle = '#47280e';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, s - 4, s - 4);
    });
  }

  function posterTex(idx) {
    return makeTex('poster_' + idx, 128, (ctx, s) => {
      const titles = ['54KAÇIŞ', 'MASAYA GİR!', 'DOMUZA BAK', 'KOŞ KANKA!'];
      const subs = ['ÇIKIŞ YOK', 'CANAVAR GÖRMEZ', 'DANS EDİYOR', 'ARKANA BAKMA'];
      const colors = ['#b91c1c', '#15803d', '#9333ea', '#b45309'];
      ctx.fillStyle = '#f8f5e6';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = colors[idx % colors.length];
      ctx.fillRect(10, 10, s - 20, 42);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(titles[idx % titles.length], s / 2, 37);
      ctx.fillStyle = '#18181b';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(subs[idx % subs.length], s / 2, 86);
      ctx.strokeStyle = '#27272a';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, s - 8, s - 8);
    });
  }

  function fallbackChaser() {
    return makeTex('fallbackChaser', 128, (ctx, s) => {
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(64, 64, 50, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(46, 52, 8, 0, Math.PI * 2);
      ctx.arc(82, 52, 8, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  return {
    wallIndoor,
    wallWar,
    floorCarpet,
    floorOutdoorGrass,
    floorWarGround,
    floorPool,
    ceilingTiles,
    tableWood,
    posterTex,
    fallbackChaser
  };
})();
