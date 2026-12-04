// Procedural Lightweight Canvas Textures (Mobile GPU friendly)
window.BackroomsTextures = (function () {
  const cache = {};

  function makeCanvasTex(key, size, drawFn, repeatX = 1, repeatY = 1) {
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

  function wallClassic() {
    return makeCanvasTex('wallClassic', 128, (ctx, s) => {
      ctx.fillStyle = '#d8c86a';
      ctx.fillRect(0, 0, s, s);
      // Vertical Backrooms stripes
      ctx.fillStyle = '#cdb955';
      for (let x = 0; x < s; x += 16) {
        ctx.fillRect(x, 0, 5, s);
      }
      // Subtle damp grunge dots
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(130,110,35,0.12)' : 'rgba(255,245,190,0.08)';
        ctx.fillRect((i * 37) % s, (i * 53) % s, 6, 10);
      }
      // Baseboard
      ctx.fillStyle = '#736535';
      ctx.fillRect(0, s - 10, s, 10);
    }, 1, 1);
  }

  function wallDisco() {
    return makeCanvasTex('wallDisco', 128, (ctx, s) => {
      ctx.fillStyle = '#251442';
      ctx.fillRect(0, 0, s, s);
      const colors = ['#ff3df0', '#00f0ff', '#ffe600', '#38ff7a'];
      for (let y = 0; y < s; y += 32) {
        for (let x = 0; x < s; x += 32) {
          ctx.fillStyle = colors[((x + y) / 32) % colors.length];
          ctx.globalAlpha = 0.35;
          ctx.fillRect(x + 3, y + 3, 26, 26);
        }
      }
      ctx.globalAlpha = 1;
    });
  }

  function wallWar() {
    return makeCanvasTex('wallWar', 128, (ctx, s) => {
      // Camo / War bunker wall
      ctx.fillStyle = '#5f6348';
      ctx.fillRect(0, 0, s, s);
      const camo = ['#454a32', '#7a7554', '#333626'];
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = camo[i % camo.length];
        ctx.beginPath();
        ctx.arc((i * 41) % s, (i * 29) % s, 16, 0, Math.PI * 2);
        ctx.fill();
      }
      // Funny hazard stripe at bottom
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, s - 14, s, 14);
      ctx.fillStyle = '#18181b';
      for (let x = -16; x < s + 16; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, s);
        ctx.lineTo(x + 10, s);
        ctx.lineTo(x + 18, s - 14);
        ctx.lineTo(x + 8, s - 14);
        ctx.closePath();
        ctx.fill();
      }
    });
  }

  function wallGlitch() {
    return makeCanvasTex('wallGlitch', 128, (ctx, s) => {
      ctx.fillStyle = '#091522';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#00ffa6';
      ctx.lineWidth = 2;
      for (let i = 0; i <= s; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0); ctx.lineTo(i, s);
        ctx.moveTo(0, i); ctx.lineTo(s, i);
        ctx.stroke();
      }
      ctx.fillStyle = '#ff2a85';
      ctx.fillRect(20, 44, 48, 8);
      ctx.fillRect(68, 88, 36, 10);
    });
  }

  function floorCarpet() {
    return makeCanvasTex('floorCarpet', 128, (ctx, s) => {
      ctx.fillStyle = '#9c8a47';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 260; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(70,58,20,0.18)' : 'rgba(220,200,120,0.12)';
        ctx.fillRect((i * 19) % s, (i * 31) % s, 3, 3);
      }
    }, 4, 4);
  }

  function ceilingTiles() {
    return makeCanvasTex('ceilingTiles', 128, (ctx, s) => {
      ctx.fillStyle = '#d8d5c2';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#9e9b89';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, s - 4, s - 4);
      // Glowing fluorescent panel
      ctx.fillStyle = '#fffef0';
      ctx.fillRect(22, 22, s - 44, s - 44);
    }, 4, 4);
  }

  function tableWood() {
    return makeCanvasTex('tableWood', 128, (ctx, s) => {
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#6e431c';
      for (let y = 0; y < s; y += 16) {
        ctx.fillRect(0, y, s, 3);
      }
    });
  }

  function makeFallbackChaserTexture() {
    return makeCanvasTex('fallbackChaser', 128, (ctx, s) => {
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#ffe100';
      ctx.beginPath();
      ctx.arc(64, 64, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(46, 52, 9, 0, Math.PI * 2);
      ctx.arc(82, 52, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(64, 78, 22, 0, Math.PI);
      ctx.stroke();
    });
  }

  return {
    wallClassic,
    wallDisco,
    wallWar,
    wallGlitch,
    floorCarpet,
    ceilingTiles,
    tableWood,
    makeFallbackChaserTexture
  };
})();
