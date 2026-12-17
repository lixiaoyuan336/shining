/* Memory notes: hand-drawn photo + torn paper + a small companion. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});
  const W = 900, H = 1200;
  const MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.'];
  const PAPER = '#f3e9d7';
  const PAPER_LIGHT = '#faf3e4';
  const INK = '#4b4033';
  const RED = '#b94f3b';

  let els = {};
  let current = null;
  let source = null;
  let sourceFor = '';
  let token = 0;
  let captionTimer = null;
  let sketchTimer = null;
  let lastSketchKey = '';
  let lastSketchCanvas = null;
  let modalOpen = false;

  const opt = { template: 'mood', sketch: 72, caption: '', mascot: true, stamp: true };
  let moodImg = null;

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('image load failed')); };
      img.src = src;
    });
  }

  /* ---------------- hand-drawn filter ---------------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function kuwahara(data, w, h, r) {
    const out = new Uint8ClampedArray(data.length);
    const r2 = r * r;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        let bestVar = Infinity, br = 0, bg = 0, bb = 0;
        for (let q = 0; q < 4; q++) {
          const x0 = Math.max(0, q % 2 === 0 ? x - r : x);
          const x1 = Math.min(w - 1, q % 2 === 0 ? x : x + r);
          const y0 = Math.max(0, q < 2 ? y - r : y);
          const y1 = Math.min(h - 1, q < 2 ? y : y + r);
          let sr = 0, sg = 0, sb = 0, sl = 0, sl2 = 0, n = 0;
          for (let yy = y0; yy <= y1; yy++) {
            let row = yy * w * 4;
            for (let xx = x0; xx <= x1; xx++) {
              const p = row + xx * 4;
              const rr = data[p], gg = data[p + 1], bb2 = data[p + 2];
              const l = 0.299 * rr + 0.587 * gg + 0.114 * bb2;
              sr += rr; sg += gg; sb += bb2; sl += l; sl2 += l * l; n++;
            }
          }
          if (!n) continue;
          const mean = sl / n;
          const variance = sl2 / n - mean * mean;
          if (variance < bestVar) {
            bestVar = variance;
            br = sr / n; bg = sg / n; bb = sb / n;
          }
        }
        out[i] = br; out[i + 1] = bg; out[i + 2] = bb; out[i + 3] = data[i + 3];
      }
    }
    return out;
  }

  function handDrawn(srcCanvas, amount, cutout) {
    const w = srcCanvas.width, h = srcCanvas.height;
    const work = document.createElement('canvas');
    work.width = w; work.height = h;
    const wc = work.getContext('2d');
    if (cutout) { wc.fillStyle = '#efe2ca'; wc.fillRect(0, 0, w, h); }
    wc.drawImage(srcCanvas, 0, 0);
    if (amount < 3) return srcCanvas;
    const orig = wc.getImageData(0, 0, w, h);
    const data = orig.data;
    const alpha = cutout ? srcCanvas.getContext('2d').getImageData(0, 0, w, h).data : null;

    const painterly = kuwahara(data, w, h, amount > 88 ? 2 : 1);
    const t = 0.32 + (amount / 100) * 0.5;
    const levels = Math.max(12, Math.round(18 - amount / 20));
    const step = 255 / (levels - 1);

    // luma for pencil edges
    const lum = new Float32Array(w * h);
    for (let i = 0, p = 0; i < w * h; i++, p += 4) {
      lum[i] = 0.299 * painterly[p] + 0.587 * painterly[p + 1] + 0.114 * painterly[p + 2];
    }
    const out = new Uint8ClampedArray(data.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x, p = i * 4;
        let r = painterly[p] * t + data[p] * (1 - t);
        let g = painterly[p + 1] * t + data[p + 1] * (1 - t);
        let b = painterly[p + 2] * t + data[p + 2] * (1 - t);
        // posterised colour wash
        r = Math.round(r / step) * step;
        g = Math.round(g / step) * step;
        b = Math.round(b / step) * step;
        // pencil edge
        if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
          const gx = -lum[i - w - 1] - 2 * lum[i - 1] - lum[i + w - 1] + lum[i - w + 1] + 2 * lum[i + 1] + lum[i + w + 1];
          const gy = -lum[i - w - 1] - 2 * lum[i - w] - lum[i - w + 1] + lum[i + w - 1] + 2 * lum[i + w] + lum[i + w + 1];
          const mag = Math.sqrt(gx * gx + gy * gy);
          const e = Math.min(.22, mag / 720) * (amount / 100);
          if (e > .012) {
            r = r * (1 - e) + 74 * e;
            g = g * (1 - e) + 56 * e;
            b = b * (1 - e) + 44 * e;
          }
        }
        // warm paper tint + grain
        const grain = (Math.random() - .5) * 4.5;
        out[p] = r + 2 + grain;
        out[p + 1] = g + 1 + grain;
        out[p + 2] = b - 2 + grain;
        out[p + 3] = alpha ? alpha[p + 3] : data[p + 3];
      }
    }
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').putImageData(new ImageData(out, w, h), 0, 0);
    return c;
  }

  /* ---------------- drawing helpers ---------------- */
  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function tornPath(ctx, x, y, w, h, seed, amp) {
    const rng = mulberry32(seed);
    const step = 26;
    const pts = [];
    for (let px = x; px < x + w; px += step) pts.push([px + (rng() - .5) * amp, y + (rng() - .5) * amp]);
    for (let py = y; py < y + h; py += step) pts.push([x + w + (rng() - .5) * amp, py + (rng() - .5) * amp]);
    for (let px = x + w; px > x; px -= step) pts.push([px + (rng() - .5) * amp, y + h + (rng() - .5) * amp]);
    for (let py = y + h; py > y; py -= step) pts.push([x + (rng() - .5) * amp, py + (rng() - .5) * amp]);
    ctx.beginPath();
    pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.closePath();
  }

  function paper(ctx, x, y, w, h, seed, rotate) {
    ctx.save();
    if (rotate) {
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(rotate);
      ctx.translate(-x - w / 2, -y - h / 2);
    }
    ctx.save();
    ctx.shadowColor = 'rgba(65,45,27,.28)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 16;
    tornPath(ctx, x - 7, y - 4, w + 14, h + 9, seed + 1, 13);
    ctx.fillStyle = '#d8c6aa';
    ctx.fill();
    ctx.restore();
    tornPath(ctx, x, y, w, h, seed, 11);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,92,55,.12)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // inner paper texture
    ctx.save();
    tornPath(ctx, x + 5, y + 5, w - 10, h - 10, seed + 8, 7);
    ctx.clip();
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, 'rgba(255,251,240,.36)');
    g.addColorStop(.55, 'rgba(235,220,195,.05)');
    g.addColorStop(1, 'rgba(177,145,101,.12)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    ctx.restore();
  }

  function tape(ctx, x, y, w, h, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(214,192,154,.62)';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = 'rgba(255,250,236,.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4);
    ctx.restore();
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    const chars = Array.from(String(text || '').trim());
    if (!chars.length) return ['一枚没有写字的碎片。'];
    const lines = [];
    let line = '';
    for (let i = 0; i < chars.length; i++) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = chars[i];
        if (lines.length === maxLines) {
          line = '';
          break;
        }
      } else {
        line = test;
      }
    }
    if (line && lines.length < maxLines) lines.push(line);
    if (lines.length === maxLines && chars.join('').length > lines.join('').length) {
      lines[maxLines - 1] = lines[maxLines - 1].replace(/[，。,.、；;：:]?$/, '') + '…';
    }
    return lines;
  }

  function wrapClauses(ctx, text, maxWidth, maxLines) {
    const source = String(text || '').trim();
    if (!source) return ['一枚没有写字的碎片。'];
    const clauses = source.match(/[^，。！？；,.!?;]+[，。！？；,.!?;]?/g) || [source];
    const lines = [];
    let line = '';
    for (let ci = 0; ci < clauses.length; ci++) {
      let clause = clauses[ci];
      if (ctx.measureText(line + clause).width <= maxWidth) {
        line += clause;
        continue;
      }
      if (line) { lines.push(line.trim()); line = ''; if (lines.length >= maxLines) break; }
      // a single clause wider than one line: split by characters
      while (ctx.measureText(clause).width > maxWidth) {
        let cut = clause.length - 1;
        while (cut > 1 && ctx.measureText(clause.slice(0, cut)).width > maxWidth) cut--;
        lines.push(clause.slice(0, cut).trim());
        clause = clause.slice(cut);
        if (lines.length >= maxLines) break;
      }
      if (lines.length >= maxLines) break;
      line = clause;
    }
    if (line && lines.length < maxLines) lines.push(line.trim());
    if (!lines.length) lines.push(source);
    const joined = lines.join('');
    if (joined.length < source.length) {
      lines[lines.length - 1] = lines[lines.length - 1].replace(/[，。,.、；;：:]?$/, '') + '…';
    }
    return lines;
  }

  function drawText(ctx, lines, x, y, font, color, lineHeight, align) {
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    lines.forEach(function (line, i) { ctx.fillText(line, x, y + i * lineHeight); });
    ctx.restore();
  }

  function drawStars(ctx, seed, count, color) {
    const rng = mulberry32(seed);
    ctx.save();
    for (let i = 0; i < count; i++) {
      const x = rng() * W, y = rng() * H, r = rng() * 1.6 + .4;
      ctx.globalAlpha = rng() * .55 + .15;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBokeh(ctx, x, y, w, h, seed) {
    const rng = mulberry32(seed);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, '#4e5a74');
    bg.addColorStop(.55, '#926f78');
    bg.addColorStop(1, '#c79370');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    for (let i = 0; i < 18; i++) {
      const bx = x + rng() * w, by = y + rng() * h * .82, br = 8 + rng() * 32;
      const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      g.addColorStop(0, 'rgba(255,204,138,' + (.25 + rng() * .35) + ')');
      g.addColorStop(1, 'rgba(255,204,138,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    }
    // soft dusk horizon, no sharp skyline
    const horizon = ctx.createLinearGradient(x, y + h * .5, x, y + h);
    horizon.addColorStop(0, 'rgba(41,41,57,0)');
    horizon.addColorStop(.55, 'rgba(41,41,57,.2)');
    horizon.addColorStop(1, 'rgba(28,27,35,.58)');
    ctx.fillStyle = horizon;
    ctx.fillRect(x, y + h * .5, w, h * .5);
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = 'rgba(246,205,134,' + (.08 + rng() * .12) + ')';
      ctx.fillRect(x + 18 + rng() * (w - 36), y + h * .64 + rng() * (h * .2), 2 + rng() * 3, 2 + rng() * 4);
    }
    // shelf
    ctx.fillStyle = 'rgba(92,60,37,.68)';
    ctx.fillRect(x, y + h - 64, w, 34);
    ctx.fillStyle = 'rgba(55,36,24,.4)';
    ctx.fillRect(x, y + h - 30, w, 30);
    // a few window lights
    ctx.strokeStyle = 'rgba(246,224,186,.45)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 40, y + 20); ctx.lineTo(x + 40, y + h - 90); ctx.moveTo(x + w - 52, y + 20); ctx.lineTo(x + w - 52, y + h - 90); ctx.stroke();
    ctx.restore();
  }

  function coverDraw(ctx, img, x, y, w, h) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const s = Math.max(w / iw, h / ih);
    const dw = iw * s, dh = ih * s;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  function containDraw(ctx, img, x, y, w, h) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const s = Math.min(w / iw, h / ih);
    const dw = iw * s, dh = ih * s;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  function drawPhoto(ctx, img, cutout, x, y, w, h, seed) {
    ctx.save();
    tornPath(ctx, x, y, w, h, seed, 10);
    ctx.clip();
    if (cutout) {
      drawBokeh(ctx, x, y, w, h, seed + 4);
      ctx.save();
      ctx.shadowColor = 'rgba(34,22,13,.45)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 14;
      const box = Math.min(w * .76, h * .9);
      containDraw(ctx, img, x + (w - box) / 2, y + (h - box) / 2, box, box);
      ctx.restore();
      // light leaks
      const lg = ctx.createRadialGradient(x + w * .15, y + h * .2, 0, x + w * .15, y + h * .2, w * .35);
      lg.addColorStop(0, 'rgba(255,218,164,.22)');
      lg.addColorStop(1, 'rgba(255,218,164,0)');
      ctx.fillStyle = lg; ctx.fillRect(x, y, w, h);
    } else {
      coverDraw(ctx, img, x, y, w, h);
      const vg = ctx.createLinearGradient(x, y, x, y + h);
      vg.addColorStop(0, 'rgba(255,247,230,.08)');
      vg.addColorStop(.7, 'rgba(255,247,230,0)');
      vg.addColorStop(1, 'rgba(55,35,20,.2)');
      ctx.fillStyle = vg; ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
    tornPath(ctx, x, y, w, h, seed, 10);
    ctx.strokeStyle = 'rgba(255,250,238,.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function drawLeaf(ctx, x, y, s, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.strokeStyle = 'rgba(117,133,99,.75)';
    ctx.fillStyle = 'rgba(139,156,117,.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(12 * s, -26 * s, 28 * s, -34 * s); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(8 * s + i * 6 * s, -12 * s - i * 6 * s, 8 * s, 3.4 * s, -0.6 - i * .12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSeal(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-.1);
    ctx.strokeStyle = 'rgba(185,79,59,.72)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(185,79,59,.3)';
    ctx.strokeRect(3, 3, s - 6, s - 6);
    // hourglass mark
    const cx = s / 2, cy = s / 2 + .5, g = s * .56, top = (s - g) / 2, bottom = top + g;
    ctx.strokeStyle = 'rgba(185,79,59,.8)';
    ctx.lineWidth = Math.max(1.3, s * .045);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - g / 2, top); ctx.lineTo(cx + g / 2, top); ctx.lineTo(cx, cy); ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - g / 2, bottom); ctx.lineTo(cx + g / 2, bottom); ctx.lineTo(cx, cy); ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(185,79,59,.8)';
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, s * .035), 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = .7;
    [0.35, 0.65, 0.8].forEach(function (k) {
      ctx.beginPath(); ctx.arc(cx, top + g * k, Math.max(.7, s * .018), 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }

  function dateParts(iso) {
    const d = new Date(iso);
    return { day: String(d.getDate()).padStart(2, '0'), month: MONTHS[d.getMonth()], year: d.getFullYear() };
  }

  function drawDateBadge(ctx, x, y, w, h, dt) {
    ctx.save();
    ctx.shadowColor = 'rgba(50,35,20,.18)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = 'rgba(255,252,243,.94)';
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(140,112,75,.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '400 38px Georgia, "Times New Roman", serif';
    ctx.fillText(dt.day, x + w / 2, y + h * .4);
    ctx.font = '400 16px Georgia, "Times New Roman", serif';
    ctx.fillStyle = 'rgba(75,64,51,.6)';
    ctx.fillText(dt.month, x + w / 2, y + h * .72);
    ctx.strokeStyle = 'rgba(185,79,59,.5)';
    ctx.beginPath(); ctx.moveTo(x + w * .22, y + h * .56); ctx.lineTo(x + w * .78, y + h * .56); ctx.stroke();
    ctx.restore();
  }

  function drawMiniDate(ctx, x, y, dt) {
    ctx.save();
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '400 64px Georgia, "Times New Roman", serif';
    ctx.fillText(dt.day, x, y);
    ctx.font = '400 18px Georgia, "Times New Roman", serif';
    ctx.fillStyle = 'rgba(75,64,51,.6)';
    ctx.fillText(dt.month + '  ' + dt.year, x + 2, y + 27);
    ctx.strokeStyle = 'rgba(185,79,59,.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 17, y - 56); ctx.lineTo(x - 17, y + 27); ctx.stroke();
    ctx.restore();
  }

  function drawFooter(ctx, f, dt, y) {
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(75,64,51,.55)';
    ctx.font = '10px "PingFang SC","Helvetica Neue",sans-serif';
    ctx.fillText('SHICANG · 时光储藏馆', 92, y);
    ctx.textAlign = 'right';
    ctx.font = '9px "SFMono-Regular",Menlo,monospace';
    const right = opt.stamp
      ? 'MEMORY NOTE / ' + dt.year + '.' + String(new Date(f.createdAt).getMonth() + 1).padStart(2, '0') + '.' + String(new Date(f.createdAt).getDate()).padStart(2, '0')
      : 'MEMORY NOTE / SHICANG';
    ctx.fillText(right, W - 92, y);
    ctx.restore();
  }

  function drawTag(ctx, f, x, y) {
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.font = '11px "PingFang SC","Helvetica Neue",sans-serif';
    if (moodImg) {
      ctx.drawImage(moodImg, x - 4, y - 12, 24, 24);
    } else {
      ctx.fillStyle = 'rgba(75,64,51,.5)';
      ctx.beginPath(); ctx.arc(x + 4, y, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(75,64,51,.6)';
    const text = (f.tags || []).length ? f.tags.slice(0, 3).join(' / ') : '';
    if (text) ctx.fillText(text, x + (moodImg ? 27 : 14), y + 1);
    ctx.restore();
  }

  function drawBotanical(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(115,130,96,.7)';
    ctx.fillStyle = 'rgba(135,151,111,.5)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-8, -50 * s, 18, -105 * s, 2, -160 * s); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const yy = -34 - i * 25;
      ctx.beginPath();
      ctx.ellipse(-12 * s - i * 2, yy * s, 19 * s, 7 * s, -.5, 0, Math.PI * 2);
      ctx.fill();
      if (i < 3) {
        ctx.beginPath();
        ctx.ellipse(16 * s + i * 2, (yy - 9) * s, 16 * s, 6 * s, .5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawMascot(ctx, img, x, y, s) {
    if (!img) return;
    const iw = img.naturalWidth || img.width || s, ih = img.naturalHeight || img.height || s;
    const k = Math.min(s / iw, s / ih), dw = iw * k, dh = ih * k;
    ctx.drawImage(img, x + (s - dw) / 2, y + (s - dh), dw, dh);
  }

  function paperGrain(ctx) {
    const n = document.createElement('canvas');
    n.width = 220; n.height = 290;
    const nc = n.getContext('2d');
    const id = nc.createImageData(220, 290);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = 120 + Math.random() * 100;
      id.data[i] = v; id.data[i + 1] = v; id.data[i + 2] = v; id.data[i + 3] = 18;
    }
    nc.putImageData(id, 0, 0);
    const p = ctx.createPattern(n, 'repeat');
    ctx.save();
    ctx.globalAlpha = .18;
    ctx.fillStyle = p;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  /* ---------------- composition ---------------- */
  async function renderPoster(image, cutout, mascotImg) {
    const cv = els.canvas;
    const ctx = cv.getContext('2d');
    const f = current;
    const dt = dateParts(f.createdAt);
    const cap = opt.caption || f.caption || '一枚没有写字的碎片。';

    ctx.clearRect(0, 0, W, H);

    if (opt.template === 'note') {
      ctx.fillStyle = '#f8f2e6';
      ctx.fillRect(0, 0, W, H);
      const g = ctx.createRadialGradient(240, 100, 0, 240, 100, 900);
      g.addColorStop(0, 'rgba(255,251,239,.9)');
      g.addColorStop(1, 'rgba(232,218,194,.25)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      drawStars(ctx, 27, 26, 'rgba(176,138,83,.5)');

      // header
      ctx.save();
      ctx.fillStyle = 'rgba(75,64,51,.55)';
      ctx.font = '10px "PingFang SC",sans-serif';
      ctx.fillText('SHICANG · 时光储藏馆', 90, 55);
      ctx.textAlign = 'right';
      ctx.font = '9px "SFMono-Regular",Menlo,monospace';
      ctx.fillText('MEMORY NOTE / 手绘札记', W - 90, 55);
      ctx.restore();

      // photo card
      const cx = 92, cy = 98, cw = 716, ch = 614;
      ctx.save();
      ctx.translate(W / 2, cy + ch / 2);
      ctx.rotate(-.008);
      ctx.translate(-W / 2, -cy - ch / 2);
      paper(ctx, cx, cy, cw, ch, 78, 0);
      if (image) {
        drawPhoto(ctx, image, cutout, cx + 22, cy + 20, cw - 44, ch - 40, 91);
      } else {
        drawNoPhoto(ctx, cx + 34, cy + 28, cw - 68, ch - 56, cap, dt);
      }
      tape(ctx, cx + 16, cy + 8, 104, 28, -.14);
      tape(ctx, cx + cw - 22, cy + ch - 6, 93, 27, .12);
      ctx.restore();

      // caption
      ctx.save();
      ctx.font = '500 43px "Songti SC","STSong","SimSun",serif';
      ctx.fillStyle = INK;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const lines = wrapClauses(ctx, cap, 700, 2);
      lines.forEach(function (line, i) { ctx.fillText(line, 92, 770 + i * 58); });
      ctx.restore();

      if (opt.stamp) drawMiniDate(ctx, 96, 932, dt);
      drawTag(ctx, f, 96, 994);
      drawFooter(ctx, f, dt, 1150);
      if (opt.mascot) drawMascot(ctx, mascotImg, 642, 864, 188);
      drawSeal(ctx, 798, 1076, 40);
      drawLeaf(ctx, 800, 720, 1, -.2);
      paperGrain(ctx);
    } else {
      // mood poster
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#f4e8f1');
      bg.addColorStop(.42, '#d8d2eb');
      bg.addColorStop(.74, '#f2e3e2');
      bg.addColorStop(1, '#f8efe3');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      const glow = ctx.createRadialGradient(W * .72, 120, 0, W * .72, 120, 460);
      glow.addColorStop(0, 'rgba(255,249,235,.55)');
      glow.addColorStop(1, 'rgba(255,249,235,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
      drawStars(ctx, 14, 44, 'rgba(255,250,238,.8)');

      // title
      ctx.save();
      ctx.font = '500 43px "Songti SC","STSong","SimSun",serif';
      ctx.fillStyle = '#443b33';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const lines = wrapClauses(ctx, cap, 750, 2);
      const startY = lines.length > 1 ? 84 : 112;
      lines.forEach(function (line, i) { ctx.fillText(line, W / 2, startY + i * 59); });
      const subY = startY + lines.length * 59 + 12;
      ctx.font = '10px "PingFang SC",sans-serif';
      ctx.fillStyle = 'rgba(68,59,51,.45)';
      ctx.fillText('· 一枚生活碎片 ·', W / 2, subY);
      ctx.restore();

      const cx = 82, cy = 320, cw = 736, ch = 594;
      paper(ctx, cx, cy, cw, ch, 41, 0);
      if (image) drawPhoto(ctx, image, cutout, cx + 26, cy + 54, cw - 52, ch - 90, 55);
      else drawNoPhoto(ctx, cx + 30, cy + 50, cw - 60, ch - 80, cap, dt);
      if (opt.stamp) drawDateBadge(ctx, 105, 344, 92, 102, dt);
      tape(ctx, cx + 22, cy - 8, 110, 29, -.12);
      tape(ctx, cx + cw - 32, cy + ch - 4, 92, 27, .12);
      drawLeaf(ctx, 820, 850, 1.15, .2);
      if (opt.mascot) drawMascot(ctx, mascotImg, 620, 802, 194);
      drawTag(ctx, f, 106, 962);
      drawFooter(ctx, f, dt, 1108);
      drawSeal(ctx, 770, 1020, 48);
      paperGrain(ctx);
    }
  }

  function drawNoPhoto(ctx, x, y, w, h, cap, dt) {
    ctx.save();
    tornPath(ctx, x, y, w, h, 771, 12);
    ctx.clip();
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, 'rgba(255,251,241,.8)');
    g.addColorStop(1, 'rgba(225,209,184,.5)');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.restore();
    drawBotanical(ctx, x + w * .1, y + h * .82, 1.0);
    ctx.save();
    ctx.fillStyle = 'rgba(185,79,59,.28)';
    ctx.font = '500 150px "Songti SC","STSong",serif';
    ctx.textAlign = 'left';
    ctx.fillText('“', x + w * .12, y + h * .28);
    ctx.fillStyle = 'rgba(75,64,51,.7)';
    ctx.font = '500 37px "Songti SC","STSong",serif';
    ctx.textAlign = 'center';
    const note = '有些记忆，不需要照片。';
    const lines = wrapClauses(ctx, note, w * .62, 3);
    lines.forEach(function (line, i) { ctx.fillText(line, x + w / 2, y + h * .5 + i * 44); });
    ctx.restore();
    tornPath(ctx, x, y, w, h, 771, 12);
    ctx.strokeStyle = 'rgba(255,250,238,.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /* ---------------- source, render loop ---------------- */
  async function prepareSource() {
    if (!current) return null;
    if (sourceFor === current.id + '|' + (current.src || '')) return source;
    source = null;
    if (!current.src) { sourceFor = current.id + '|'; return null; }
    try {
      const img = await loadImage(current.src);
      const max = 640;
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const cx = c.getContext('2d');
      if (!current.cutout) { cx.fillStyle = '#efe2ca'; cx.fillRect(0, 0, c.width, c.height); }
      cx.drawImage(img, 0, 0, c.width, c.height);
      source = c;
      sourceFor = current.id + '|' + (current.src || '');
    } catch (e) {
      source = null;
      sourceFor = current.id + '|' + (current.src || '');
    }
    return source;
  }

  async function render() {
    if (!current) return;
    const my = ++token;
    els.loading.classList.add('is-on');
    try {
      const src = await prepareSource();
      if (my !== token) return;
      let sketched = null;
      if (src) {
        const key = current.id + '|' + opt.sketch;
        if (lastSketchKey === key && lastSketchCanvas) sketched = lastSketchCanvas;
        else {
          sketched = handDrawn(src, opt.sketch, !!current.cutout);
          lastSketchCanvas = sketched;
          lastSketchKey = key;
        }
      }
      let mascotImg = null;
      if (opt.mascot) {
        try { mascotImg = await loadImage(B.avatarDataURL(B.state.profile.avatar)); } catch (e) { mascotImg = null; }
      }
      try { moodImg = await loadImage(B.mood(current.mood).face); } catch (e) { moodImg = null; }
      if (my !== token) return;
      await renderPoster(sketched, !!current.cutout, mascotImg);
      if (my !== token) return;
    } catch (e) {
      console.error(e);
      B.toast('这张札记没有画出来，换一张照片试试');
    } finally {
      if (my === token) els.loading.classList.remove('is-on');
    }
  }

  function debounceRender(delay) {
    clearTimeout(sketchTimer);
    sketchTimer = setTimeout(render, delay || 220);
  }

  function syncControls() {
    els.caption.value = opt.caption;
    els.sketch.value = opt.sketch;
    els.sketchValue.textContent = opt.sketch;
    els.mascot.checked = opt.mascot;
    els.stamp.checked = opt.stamp;
    els.templates.querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.template === opt.template);
    });
  }

  function open(fragmentId) {
    const f = B.state.fragments.find(function (x) { return x.id === fragmentId; });
    if (!f) { B.toast('这枚碎片找不到了'); return; }
    current = f;
    source = null;
    sourceFor = '';
    lastSketchKey = '';
    lastSketchCanvas = null;
    opt.template = 'mood';
    opt.sketch = 72;
    opt.caption = f.caption || '';
    opt.mascot = true;
    opt.stamp = true;
    syncControls();
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    modalOpen = true;
    render();
  }

  function close() {
    token++;
    modalOpen = false;
    els.modal.classList.remove('is-open');
    els.modal.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal.is-open')) document.body.classList.remove('modal-open');
  }

  function download() {
    try {
      els.canvas.toBlob(function (blob) {
        if (!blob) { B.toast('下载失败了，请用本地服务器打开再试'); return; }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const d = new Date(current.createdAt);
        a.href = url;
        a.download = '时藏-手绘札记-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1600);
        B.toast('札记已下载，收进你的相册吧');
      }, 'image/png');
    } catch (e) {
      B.toast('下载失败了，请用本地服务器打开再试');
    }
  }

  function init() {
    els = {
      modal: document.getElementById('journalModal'),
      canvas: document.getElementById('journalCanvas'),
      loading: document.getElementById('journalLoading'),
      templates: document.getElementById('journalTemplates'),
      sketch: document.getElementById('journalSketch'),
      sketchValue: document.getElementById('journalSketchValue'),
      caption: document.getElementById('journalCaption'),
      mascot: document.getElementById('journalMascot'),
      stamp: document.getElementById('journalStamp'),
      download: document.getElementById('journalDownload')
    };
    if (!els.modal) return;
    els.templates.addEventListener('click', function (e) {
      const b = e.target.closest('[data-template]');
      if (!b) return;
      opt.template = b.dataset.template;
      els.templates.querySelectorAll('button').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      debounceRender(80);
    });
    els.sketch.addEventListener('input', function () {
      opt.sketch = Number(els.sketch.value);
      els.sketchValue.textContent = opt.sketch;
      debounceRender(260);
    });
    els.caption.addEventListener('input', function () {
      opt.caption = els.caption.value;
      clearTimeout(captionTimer);
      captionTimer = setTimeout(render, 320);
    });
    els.mascot.addEventListener('change', function () { opt.mascot = els.mascot.checked; debounceRender(60); });
    els.stamp.addEventListener('change', function () { opt.stamp = els.stamp.checked; debounceRender(60); });
    els.download.addEventListener('click', download);
    els.modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-close-journal]')) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modalOpen) close();
    });
  }

  B.Journal = { init: init, open: open, close: close };
})();
