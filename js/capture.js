/* The developing room: photo → cutout → fragment. Everything stays in the browser. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});
  const MAX_WORK = 1100;
  const MAX_OUT = 920;

  let els = {};
  let source = null;          // { fullUrl, canvas, width, height }
  let mode = 'photo';         // photo | text
  let shape = 'a';
  let mood = 'calm';
  let cutout = true;
  let sticker = false;
  let strength = 52;
  let cutoutFullCanvas = null;
  let editedFullCanvas = null;
  let processedUrl = '';
  let processToken = 0;
  let processTimer = null;
  let busy = false;
  let onSaved = null;
  let initialized = false;
  let placedStickers = [];
  let selectedSticker = -1;
  let dragSticker = null;
  let expressionCache = {};

  /* ---------------- image helpers ---------------- */
  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('图片读取失败')); };
      img.src = src;
    });
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error('文件读取失败')); };
      reader.readAsDataURL(file);
    });
  }

  function canvasToUrl(canvas, quality) {
    let url = canvas.toDataURL('image/webp', quality == null ? .86 : quality);
    if (!url || url.indexOf('data:image/webp') !== 0) {
      url = canvas.toDataURL('image/png');
    }
    return url;
  }

  function canvasToPNG(canvas) {
    return canvas.toDataURL('image/png');
  }

  function cloneCanvas(src) {
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    c.getContext('2d').drawImage(src, 0, 0);
    return c;
  }

  // Trim to the subject, add an even margin, and center it on a transparent square.
  function centerSubject(src, marginRatio) {
    const w = src.width, h = src.height;
    const ctx = src.getContext('2d', { willReadFrequently: true });
    const d = ctx.getImageData(0, 0, w, h).data;
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] > 8) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) return cloneCanvas(src);
    const cw = maxX - minX + 1, ch = maxY - minY + 1;
    const pad = Math.max(8, Math.round(Math.max(cw, ch) * (marginRatio == null ? .08 : marginRatio)));
    const size = Math.max(cw, ch) + pad * 2;
    const out = document.createElement('canvas');
    out.width = size; out.height = size;
    const octx = out.getContext('2d');
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(src, minX, minY, cw, ch, Math.round((size - cw) / 2), Math.round((size - ch) / 2), cw, ch);
    return out;
  }

  function downloadPNG(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || '时藏-抠图.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function makeWorkCanvas(img) {
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    const scale = Math.min(1, MAX_WORK / Math.max(w, h));
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    return c;
  }

  function compressedCopy(canvas) {
    let c = canvas;
    if (Math.max(canvas.width, canvas.height) > MAX_OUT) {
      const s = MAX_OUT / Math.max(canvas.width, canvas.height);
      c = document.createElement('canvas');
      c.width = Math.round(canvas.width * s);
      c.height = Math.round(canvas.height * s);
      const cx = c.getContext('2d');
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(canvas, 0, 0, c.width, c.height);
    }
    return canvasToUrl(c, .84);
  }

  /* ---------------- background cutout ---------------- */
  // Edge-seeded flood fill against a small palette sampled from the photo border.
  // Not magic, but surprisingly good on tables, skies, walls and floors.
  function cutoutFromCanvas(canvas, level) {
    const w = canvas.width, h = canvas.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const img = ctx.getImageData(0, 0, w, h);
    const data = img.data;
    const px = w * h;

    // 1. sample the border palette
    const strip = Math.max(2, Math.round(Math.min(w, h) * .022));
    const samples = [];
    const step = Math.max(1, Math.round((w + h) / 500));
    for (let x = 0; x < w; x += step) {
      for (let d = 0; d < strip; d += 2) {
        let i = (d * w + x) * 4; samples.push([data[i], data[i + 1], data[i + 2]]);
        i = ((h - 1 - d) * w + x) * 4; samples.push([data[i], data[i + 1], data[i + 2]]);
      }
    }
    for (let y = 0; y < h; y += step) {
      for (let d = 0; d < strip; d += 2) {
        let i = (y * w + d) * 4; samples.push([data[i], data[i + 1], data[i + 2]]);
        i = (y * w + (w - 1 - d)) * 4; samples.push([data[i], data[i + 1], data[i + 2]]);
      }
    }

    // 2. k-means, k=4
    const k = 4;
    const centers = [];
    for (let i = 0; i < k; i++) {
      centers.push(samples[Math.floor(samples.length * (i + .5) / k)].slice());
    }
    for (let iter = 0; iter < 7; iter++) {
      const sum = centers.map(function () { return [0, 0, 0, 0]; });
      for (let s = 0; s < samples.length; s++) {
        const p = samples[s];
        let best = 0, bd = Infinity;
        for (let c = 0; c < k; c++) {
          const dr = p[0] - centers[c][0], dg = p[1] - centers[c][1], db = p[2] - centers[c][2];
          const dd = dr * dr + dg * dg + db * db;
          if (dd < bd) { bd = dd; best = c; }
        }
        sum[best][0] += p[0]; sum[best][1] += p[1]; sum[best][2] += p[2]; sum[best][3]++;
      }
      for (let c = 0; c < k; c++) {
        if (sum[c][3]) {
          centers[c][0] = sum[c][0] / sum[c][3];
          centers[c][1] = sum[c][1] / sum[c][3];
          centers[c][2] = sum[c][2] / sum[c][3];
        }
      }
    }

    // 3. distance of every pixel to the nearest border colour
    const dist = new Float32Array(px);
    for (let i = 0, p = 0; i < px; i++, p += 4) {
      const r = data[p], g = data[p + 1], b = data[p + 2];
      let best = Infinity;
      for (let c = 0; c < k; c++) {
        const dr = r - centers[c][0], dg = g - centers[c][1], db = b - centers[c][2];
        const dd = dr * dr + dg * dg + db * db;
        if (dd < best) best = dd;
      }
      dist[i] = Math.sqrt(best);
    }

    const threshold = 24 + level * .92; // level 18 → 40, level 92 → 109
    const bg = new Uint8Array(px);
    const queue = new Int32Array(px);
    let head = 0, tail = 0;

    function seed(i) {
      if (!bg[i] && dist[i] < threshold) { bg[i] = 1; queue[tail++] = i; }
    }
    for (let x = 0; x < w; x++) {
      seed(x);
      seed((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      seed(y * w);
      seed(y * w + w - 1);
    }
    while (head < tail) {
      const i = queue[head++];
      const x = i % w;
      const y = (i / w) | 0;
      if (x > 0 && !bg[i - 1] && dist[i - 1] < threshold) { bg[i - 1] = 1; queue[tail++] = i - 1; }
      if (x < w - 1 && !bg[i + 1] && dist[i + 1] < threshold) { bg[i + 1] = 1; queue[tail++] = i + 1; }
      if (y > 0 && !bg[i - w] && dist[i - w] < threshold) { bg[i - w] = 1; queue[tail++] = i - w; }
      if (y < h - 1 && !bg[i + w] && dist[i + w] < threshold) { bg[i + w] = 1; queue[tail++] = i + w; }
    }

    // 4. alpha mask: erode one pixel before feathering to cut background fringe
    let alpha = new Float32Array(px);
    for (let i = 0; i < px; i++) alpha[i] = bg[i] ? 0 : 255;
    const eroded = new Float32Array(px);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (alpha[i] === 255 && alpha[i - 1] === 255 && alpha[i + 1] === 255 && alpha[i - w] === 255 && alpha[i + w] === 255) eroded[i] = 255;
      }
    }
    alpha = boxBlur(eroded, w, h, 1);
    const out = ctx.createImageData(w, h);
    const od = out.data;
    let minX = w, minY = h, maxX = 0, maxY = 0, solid = 0;
    for (let i = 0, p = 0; i < px; i++, p += 4) {
      let a = alpha[i];
      if (a > 246) a = 255; else if (a < 12) a = 0;
      a = Math.round(a);
      od[p] = data[p]; od[p + 1] = data[p + 1]; od[p + 2] = data[p + 2]; od[p + 3] = a;
      if (a > 140) {
        solid++;
        const x = i % w, y = (i / w) | 0;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }

    const found = solid > px * .025 && (maxX - minX) > w * .08 && (maxY - minY) > h * .08;
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = w; fullCanvas.height = h;
    fullCanvas.getContext('2d').putImageData(out, 0, 0);
    let centered = found ? centerSubject(fullCanvas) : fullCanvas;
    if (Math.max(centered.width, centered.height) > MAX_OUT) {
      const scale = MAX_OUT / Math.max(centered.width, centered.height);
      const small = document.createElement('canvas');
      small.width = Math.round(centered.width * scale);
      small.height = Math.round(centered.height * scale);
      const sx = small.getContext('2d');
      sx.imageSmoothingQuality = 'high';
      sx.drawImage(centered, 0, 0, small.width, small.height);
      centered = small;
    }
    const png = canvasToPNG(centered);
    return { url: png, png: png, found: found, width: centered.width, height: centered.height, canvas: centered, fullCanvas: fullCanvas };
  }

  function boxBlur(src, w, h, r) {
    const tmp = new Float32Array(src.length);
    const out = new Float32Array(src.length);
    const div = r * 2 + 1;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += src[row + B.clamp(x, 0, w - 1)];
      for (let x = 0; x < w; x++) {
        tmp[row + x] = sum / div;
        sum -= src[row + B.clamp(x - r, 0, w - 1)];
        sum += src[row + B.clamp(x + r + 1, 0, w - 1)];
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += tmp[B.clamp(y, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) {
        out[y * w + x] = sum / div;
        sum -= tmp[B.clamp(y - r, 0, h - 1) * w + x];
        sum += tmp[B.clamp(y + r + 1, 0, h - 1) * w + x];
      }
    }
    return out;
  }

  /* ---------------- UI ---------------- */
  function status(text, on) {
    els.previewStatus.textContent = text;
    els.previewStatus.classList.toggle('is-on', !!on);
  }

  function setStep(text) { els.captureStep.textContent = text; }

  function setSaveState() {
    const hasContent = (source && source.fullUrl) || els.caption.value.trim();
    els.saveFragment.disabled = !hasContent || busy;
    els.captureEmptyNote.style.display = (mode === 'photo' && !source && !els.caption.value.trim()) ? 'block' : 'none';
    els.captureEmptyNote.textContent = '先选一张照片，或者写一句话也可以。';
  }

  function renderMoods() {
    els.moodPicker.innerHTML = B.MOODS.map(function (m) {
      return '<button type="button" class="mood-opt' + (m.id === mood ? ' is-active' : '') + '" data-mood="' + m.id + '" title="' + m.name + '" aria-label="' + m.name + '">' +
        '<img class="mood-face" src="' + m.face + '" alt="' + m.name + '"></button>';
    }).join('');
  }

  function renderTagSuggestions() {
    const base = ['日常', '一人食', '散步', '深夜', '猫', '咖啡', '雨', '朋友', '旅行', '工作'];
    const used = (B.state.fragments || []).reduce(function (arr, f) {
      (f.tags || []).forEach(function (t) { if (arr.indexOf(t) === -1) arr.push(t); });
      return arr;
    }, []).slice(0, 4);
    const list = used.concat(base.filter(function (t) { return used.indexOf(t) === -1; })).slice(0, 8);
    els.tagSuggest.innerHTML = list.map(function (t) { return '<button type="button" data-tag="' + B.escape(t) + '">#' + B.escape(t) + '</button>'; }).join('');
  }

  function updateCutoutActions() {
    const can = !!(source && cutout && processedUrl && mode === 'photo');
    if (els.editCutout) els.editCutout.hidden = !can;
    if (els.exportCutout) els.exportCutout.hidden = !can;
  }

  /* ---------------- expression stickers ---------------- */
  function expressionById(id) {
    return B.EXPRESSIONS.find(function (e) { return e.id === id; }) || null;
  }

  function renderExpressionTray() {
    if (!els.stickerTray || !B.EXPRESSION_PACKS) return;
    els.stickerTray.innerHTML = B.EXPRESSION_PACKS.map(function (pack) {
      return '<div class="sticker-pack"><span class="sticker-pack-name">' + pack.name + '</span>' +
        pack.items.map(function (item) {
          return '<button type="button" class="sticker-pick" data-expression="' + item.id + '" title="' + B.escape(item.label) + '" aria-label="' + B.escape(item.label) + '"><img src="' + item.src + '" alt=""></button>';
        }).join('') + '</div>';
    }).join('');
  }

  function positionStickerLayer() {
    if (!els.stickerLayer || !els.previewImg || !els.previewObject) return;
    const ir = els.previewImg.getBoundingClientRect();
    const pr = els.previewObject.getBoundingClientRect();
    if (!ir.width || !ir.height) { els.stickerLayer.style.display = 'none'; return; }
    els.stickerLayer.style.display = 'block';
    els.stickerLayer.style.left = (ir.left - pr.left) + 'px';
    els.stickerLayer.style.top = (ir.top - pr.top) + 'px';
    els.stickerLayer.style.width = ir.width + 'px';
    els.stickerLayer.style.height = ir.height + 'px';
  }

  function renderStickerLayer() {
    if (!els.stickerLayer) return;
    positionStickerLayer();
    els.stickerLayer.innerHTML = placedStickers.map(function (s, i) {
      const ex = expressionById(s.id);
      if (!ex) return '';
      return '<img class="placed-sticker' + (i === selectedSticker ? ' is-selected' : '') + '" data-index="' + i + '" src="' + ex.src + '" alt="" draggable="false" style="left:' + (s.x * 100) + '%;top:' + (s.y * 100) + '%;width:' + s.size + '%;transform:translate(-50%,-50%) rotate(' + s.rot + 'deg)">';
    }).join('');
    if (els.stickerSelected) {
      els.stickerSelected.hidden = selectedSticker < 0;
      if (selectedSticker >= 0) els.stickerSize.value = placedStickers[selectedSticker].size;
    }
  }

  function updateStickerField() {
    if (!els.stickerField) return;
    const show = !!(source && mode === 'photo');
    els.stickerField.hidden = !show;
    if (!show) { selectedSticker = -1; if (els.stickerSelected) els.stickerSelected.hidden = true; }
    else positionStickerLayer();
  }

  function selectSticker(i) {
    selectedSticker = i;
    renderStickerLayer();
  }

  function addSticker(id) {
    if (!source) { B.toast('先选一张照片，再把表情贴上去'); return; }
    const ex = expressionById(id);
    if (!ex) return;
    placedStickers.push({ id: id, x: .5, y: .5, size: 18, rot: 0 });
    selectedSticker = placedStickers.length - 1;
    renderStickerLayer();
  }

  function expressionImage(ex) {
    if (!expressionCache[ex.id]) expressionCache[ex.id] = loadImage(ex.src);
    return expressionCache[ex.id];
  }

  async function composeStickers(baseUrl, items) {
    if (!items || !items.length) return baseUrl;
    try {
      const base = await loadImage(baseUrl);
      const canvas = document.createElement('canvas');
      canvas.width = base.naturalWidth;
      canvas.height = base.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(base, 0, 0);
      for (const s of items) {
        const ex = expressionById(s.id);
        if (!ex) continue;
        const img = await expressionImage(ex);
        const w = canvas.width * s.size / 100;
        const h = w * img.naturalHeight / img.naturalWidth;
        ctx.save();
        ctx.translate(canvas.width * s.x, canvas.height * s.y);
        ctx.rotate(s.rot * Math.PI / 180);
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.restore();
      }
      return B.ImageTools.png(canvas);
    } catch (e) {
      if (B.toast) B.toast('表情贴纸合成失败，请用单文件版或本地服务器打开');
      return baseUrl;
    }
  }

  function reset() {
    source = null;
    mode = 'photo';
    shape = 'a';
    mood = 'calm';
    cutout = true;
    sticker = false;
    strength = 52;
    cutoutFullCanvas = null;
    editedFullCanvas = null;
    placedStickers = [];
    selectedSticker = -1;
    dragSticker = null;
    processedUrl = '';
    busy = false;
    processToken++;
    clearTimeout(processTimer);
    els.photoInput.value = '';
    els.caption.value = '';
    els.captionCount.textContent = '0 / 80';
    els.tagInput.value = '';
    els.fragmentDate.value = B.dateKey(new Date());
    els.cutoutToggle.checked = true;
    if (els.stickerToggle) els.stickerToggle.checked = false;
    els.cutoutStrength.value = 52;
    els.strengthValue.textContent = '52';
    els.strengthWrap.style.opacity = '1';
    els.strengthWrap.style.pointerEvents = 'auto';
    els.stageEmpty.hidden = false;
    els.stagePreview.hidden = true;
    els.textStage.hidden = true;
    els.previewImg.src = '';
    els.previewImg.className = '';
    els.previewImg.classList.remove('is-photo');
    updateCutoutActions();
    if (els.stickerLayer) els.stickerLayer.innerHTML = '';
    if (els.stickerSelected) els.stickerSelected.hidden = true;
    updateStickerField();
    els.saveFragment.disabled = true;
    els.saveFragment.innerHTML = '<svg><use href="#i-check"/></svg>封存这枚碎片';
    setStep('01 选择照片');
    renderMoods();
    renderExpressionTray();
    renderTagSuggestions();
    if (els.previewImg) els.previewImg.addEventListener('load', positionStickerLayer);
    window.addEventListener('resize', positionStickerLayer);
    updateShapes();
    status('', false);
    setSaveState();
  }

  function updateShapes() {
    const buttons = els.shapePicker.querySelectorAll('button');
    buttons.forEach(function (b) { b.classList.toggle('is-active', b.dataset.shape === shape); });
    if (source) {
      els.previewImg.className = '';
      if (shape !== 'rect' && !sticker) els.previewImg.classList.add('shape-' + shape);
      if (!cutout) els.previewImg.classList.add('is-photo');
    }
  }

  function recomputePreviewClass() {
    els.previewImg.classList.remove('is-photo');
    els.previewImg.className = '';
    if (shape !== 'rect' && !sticker) els.previewImg.classList.add('shape-' + shape);
    if (!cutout) els.previewImg.classList.add('is-photo');
  }

  function processNow() {
    if (!source || !cutout || mode !== 'photo') { setSaveState(); return; }
    const token = ++processToken;
    busy = true;
    setSaveState();
    status('正在显影…', true);
    els.previewStatus.classList.add('is-on');
    setTimeout(function () {
      try {
        const result = cutoutFromCanvas(source.canvas, strength);
        if (token !== processToken) return;
        cutoutFullCanvas = result.fullCanvas;
        editedFullCanvas = null;
        processedUrl = result.png || result.url;
        els.previewImg.src = processedUrl;
        els.previewImg.classList.remove('is-photo');
        positionStickerLayer();
        if (shape !== 'rect' && !sticker) els.previewImg.classList.add('shape-' + shape);
        busy = false;
        updateCutoutActions();
        if (sticker) status('透明抠图已生成 · 可直接导出 PNG', true);
        else if (result.found) status('已抠出主体 · 可继续调整边缘', true);
        else status('没有找到明确主体 · 试试调低强度或关闭抠图', true);
        setStep('02 显影 / 配文');
      } catch (err) {
        if (token !== processToken) return;
        busy = false;
        processedUrl = '';
        cutoutFullCanvas = null;
        editedFullCanvas = null;
        updateCutoutActions();
        status('抠图未完成，将使用原图', true);
        els.previewImg.src = source.fullUrl;
      }
      setSaveState();
    }, 60);
  }

  async function useFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { B.toast('请选择一张图片'); return; }
    if (file.size > 24 * 1024 * 1024) { B.toast('这张照片太大了，换一张试试'); return; }
    mode = 'photo';
    els.stageEmpty.hidden = true;
    els.textStage.hidden = true;
    els.stagePreview.hidden = false;
    setStep('02 显影 / 配文');
    status('正在显影…', true);
    try {
      const dataUrl = await readFile(file);
      const img = await loadImage(dataUrl);
      const canvas = makeWorkCanvas(img);
      source = { fullUrl: compressedCopy(canvas), canvas: canvas, width: canvas.width, height: canvas.height };
      els.previewImg.className = '';
      els.previewImg.src = source.fullUrl;
      updateStickerField();
      if (cutout) {
        els.cutoutToggle.checked = true;
        processNow();
      } else {
        els.previewImg.classList.add('is-photo');
        status('原图 · 未抠图', true);
        busy = false;
      }
      setSaveState();
    } catch (err) {
      busy = false;
      status('照片读取失败，换一张试试', true);
      B.toast('照片读取失败');
    }
  }

  function enterTextMode() {
    mode = 'text';
    source = null;
    updateStickerField();
    busy = false;
    processToken++;
    els.stageEmpty.hidden = true;
    els.stagePreview.hidden = true;
    els.textStage.hidden = false;
    setStep('02 配文 / 封存');
    els.caption.focus();
    setSaveState();
  }

  function backToPhoto() {
    mode = 'photo';
    updateStickerField();
    els.textStage.hidden = true;
    els.stageEmpty.hidden = false;
    setStep('01 选择照片');
    setSaveState();
  }

  function open() {
    reset();
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    setTimeout(function () { els.caption.focus({ preventScroll: true }); }, 380);
  }

  function close() {
    if (els.stampOverlay.classList.contains('is-on')) return;
    els.modal.classList.remove('is-open');
    els.modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    processToken++;
  }

  async function save() {
    if (busy) { B.toast('正在显影，稍等一下'); return; }
    const caption = els.caption.value.trim();
    if (!source && !caption) {
      els.captureEmptyNote.style.display = 'block';
      els.captureEmptyNote.textContent = '照片和一句话，至少留下一样。';
      return;
    }
    const dateVal = els.fragmentDate.value || B.dateKey(new Date());
    const when = new Date(dateVal + 'T12:00:00');
    if (dateVal === B.dateKey(new Date())) {
      const now = new Date();
      when.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), 0);
    }
    const isPhoto = mode === 'photo' && !!source;
    let src = null;
    if (isPhoto) {
      src = (cutout && processedUrl) ? processedUrl : source.fullUrl;
      if (placedStickers.length) src = await composeStickers(src, placedStickers);
    }
    const isSticker = !!(isPhoto && sticker && cutout && processedUrl);
    const stickerMeta = isPhoto ? placedStickers.map(function (s) { return { id: s.id, x: s.x, y: s.y, size: s.size, rot: s.rot }; }) : [];
    const fragment = {
      id: B.uid(),
      caption: caption || '未命名的一刻。',
      mood: mood,
      tags: B.parseTags(els.tagInput.value),
      createdAt: when.toISOString(),
      src: src,
      shape: isPhoto && !isSticker ? shape : 'rect',
      cutout: isPhoto ? !!(cutout && processedUrl) : false,
      sticker: isSticker,
      stickers: stickerMeta,
      demo: false
    };
    els.stampOverlay.classList.add('is-on');
    els.stampOverlay.setAttribute('aria-hidden', 'false');
    els.saveFragment.disabled = true;
    setTimeout(function () {
      B.addFragment(fragment);
      els.stampOverlay.classList.remove('is-on');
      els.stampOverlay.setAttribute('aria-hidden', 'true');
      els.modal.classList.remove('is-open');
      els.modal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('modal-open');
      if (typeof onSaved === 'function') onSaved(fragment);
      reset();
    }, 1050);
  }

  function init(options) {
    if (initialized) return;
    initialized = true;
    onSaved = options && options.onSaved;
    els = {
      modal: document.getElementById('captureModal'),
      stageEmpty: document.getElementById('stageEmpty'),
      stagePreview: document.getElementById('stagePreview'),
      previewImg: document.getElementById('previewImg'),
      previewObject: document.getElementById('previewObject'),
      stickerLayer: document.getElementById('stickerLayer'),
      stickerField: document.getElementById('stickerField'),
      stickerTray: document.getElementById('stickerTray'),
      stickerSelected: document.getElementById('stickerSelected'),
      stickerSize: document.getElementById('stickerSize'),
      stickerRotate: document.getElementById('stickerRotate'),
      stickerDelete: document.getElementById('stickerDelete'),
      previewStatus: document.getElementById('previewStatus'),
      photoInput: document.getElementById('photoInput'),
      dropzone: document.getElementById('dropzone'),
      textOnlyBtn: document.getElementById('textOnlyBtn'),
      rechooseBtn: document.getElementById('rechooseBtn'),
      cutoutToggle: document.getElementById('cutoutToggle'),
      stickerToggle: document.getElementById('stickerToggle'),
      cutoutStrength: document.getElementById('cutoutStrength'),
      strengthValue: document.getElementById('strengthValue'),
      strengthWrap: document.getElementById('strengthWrap'),
      shapePicker: document.getElementById('shapePicker'),
      editCutout: document.getElementById('editCutout'),
      exportCutout: document.getElementById('exportCutout'),
      caption: document.getElementById('captionInput'),
      captionCount: document.getElementById('captionCount'),
      moodPicker: document.getElementById('moodPicker'),
      tagInput: document.getElementById('tagInput'),
      tagSuggest: document.getElementById('tagSuggest'),
      fragmentDate: document.getElementById('fragmentDate'),
      saveFragment: document.getElementById('saveFragment'),
      captureStep: document.getElementById('captureStep'),
      stampOverlay: document.getElementById('stampOverlay'),
      captureStage: document.querySelector('.capture-stage'),
      captureEmptyNote: document.getElementById('captureEmptyNote')
    };

    const textStage = document.createElement('div');
    textStage.className = 'text-stage';
    textStage.id = 'textStage';
    textStage.hidden = true;
    textStage.innerHTML = '<span class="text-stage-mark">“</span>' +
      '<p>有些记忆，<br>不需要照片。</p>' +
      '<small>一句话，也是完整的显影。</small>' +
      '<button type="button" class="text-stage-back">还是选一张照片 <svg><use href="#i-arrow"/></svg></button>';
    els.captureStage.insertBefore(textStage, els.stagePreview);
    els.textStage = textStage;
    textStage.querySelector('.text-stage-back').addEventListener('click', backToPhoto);

    els.photoInput.addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) useFile(e.target.files[0]);
    });
    els.textOnlyBtn.addEventListener('click', enterTextMode);
    els.rechooseBtn.addEventListener('click', function () { els.photoInput.click(); });
    els.caption.addEventListener('input', function () {
      els.captionCount.textContent = els.caption.value.length + ' / 80';
      setSaveState();
    });
    els.moodPicker.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-mood]');
      if (!btn) return;
      mood = btn.dataset.mood;
      renderMoods();
    });
    els.tagSuggest.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-tag]');
      if (!btn) return;
      const tag = btn.dataset.tag;
      const current = B.parseTags(els.tagInput.value);
      if (current.indexOf(tag) === -1) current.push(tag);
      els.tagInput.value = current.join(' ');
    });
    els.shapePicker.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-shape]');
      if (!btn) return;
      shape = btn.dataset.shape;
      updateShapes();
      recomputePreviewClass();
      if (sticker) status('透明抠图使用原始轮廓，不使用碎片形状', true);
    });
    if (els.stickerToggle) {
      els.stickerToggle.addEventListener('change', function () {
        sticker = els.stickerToggle.checked;
        if (sticker) {
          cutout = true;
          els.cutoutToggle.checked = true;
          els.strengthWrap.style.opacity = '1';
          els.strengthWrap.style.pointerEvents = 'auto';
        }
        if (!source) { setSaveState(); return; }
        if (sticker && !cutout) processNow();
        else {
          recomputePreviewClass();
          status(sticker ? '透明抠图 · 透明底 PNG' : '已抠出主体 · 可继续调整边缘', true);
          updateCutoutActions();
          setSaveState();
        }
      });
    }
    els.cutoutToggle.addEventListener('change', function () {
      cutout = els.cutoutToggle.checked;
      els.strengthWrap.style.opacity = cutout ? '1' : '.4';
      els.strengthWrap.style.pointerEvents = cutout ? 'auto' : 'none';
      if (!source) return;
      if (cutout) {
        processNow();
      } else {
        processToken++;
        busy = false;
        sticker = false;
        if (els.stickerToggle) els.stickerToggle.checked = false;
        els.previewImg.src = source.fullUrl;
        els.previewImg.className = '';
        if (shape !== 'rect') els.previewImg.classList.add('shape-' + shape);
        els.previewImg.classList.add('is-photo');
        cutoutFullCanvas = null;
        editedFullCanvas = null;
        updateCutoutActions();
        status('原图 · 未抠图', true);
        setSaveState();
      }
    });
    els.cutoutStrength.addEventListener('input', function () {
      strength = Number(els.cutoutStrength.value);
      els.strengthValue.textContent = strength;
      if (!source || !cutout) return;
      clearTimeout(processTimer);
      status('调整边缘…', true);
      processTimer = setTimeout(processNow, 260);
    });
    function editCurrent() {
      if (!source || !cutoutFullCanvas || !window.SHICANG.Editor) return;
      B.Editor.open({
        fullCanvas: cutoutFullCanvas,
        originalCanvas: source.canvas,
        onApply: function (edited) {
          editedFullCanvas = edited;
          cutoutFullCanvas = edited;
          processedUrl = B.ImageTools.png(B.ImageTools.center(edited));
          els.previewImg.src = processedUrl;
          els.previewImg.className = '';
          els.previewImg.classList.remove('is-photo');
          status('精修已应用 · 透明底 PNG', true);
          updateCutoutActions();
          setSaveState();
        }
      });
    }
    if (els.editCutout) els.editCutout.addEventListener('click', editCurrent);
    if (els.exportCutout) els.exportCutout.addEventListener('click', async function () {
      if (!processedUrl) return;
      const url = placedStickers.length ? await composeStickers(processedUrl, placedStickers) : processedUrl;
      B.ImageTools.download(url, '时藏-抠图.png');
    });
    if (els.stickerTray) els.stickerTray.addEventListener('click', function (e) {
      const b = e.target.closest('[data-expression]');
      if (b) addSticker(b.dataset.expression);
    });
    if (els.stickerLayer) {
      els.stickerLayer.addEventListener('pointerdown', function (e) {
        const img = e.target.closest('.placed-sticker');
        if (!img) return;
        const i = Number(img.dataset.index);
        if (selectedSticker !== i) {
          selectedSticker = i;
          els.stickerLayer.querySelectorAll('.placed-sticker').forEach(function (el) {
            el.classList.toggle('is-selected', Number(el.dataset.index) === i);
          });
          if (els.stickerSelected) {
            els.stickerSelected.hidden = false;
            els.stickerSize.value = placedStickers[i].size;
          }
        }
        const rect = els.stickerLayer.getBoundingClientRect();
        dragSticker = { index: i, el: img, rect: rect, sx: e.clientX, sy: e.clientY, x: placedStickers[i].x, y: placedStickers[i].y };
        try { img.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault();
      });
      els.stickerLayer.addEventListener('pointermove', function (e) {
        if (!dragSticker) return;
        const s = placedStickers[dragSticker.index];
        if (!s) return;
        s.x = B.clamp(dragSticker.x + (e.clientX - dragSticker.sx) / dragSticker.rect.width, .02, .98);
        s.y = B.clamp(dragSticker.y + (e.clientY - dragSticker.sy) / dragSticker.rect.height, .02, .98);
        dragSticker.el.style.left = (s.x * 100) + '%';
        dragSticker.el.style.top = (s.y * 100) + '%';
        e.preventDefault();
      });
      var endDrag = function () { if (dragSticker) { dragSticker = null; renderStickerLayer(); } };
      els.stickerLayer.addEventListener('pointerup', endDrag);
      els.stickerLayer.addEventListener('pointercancel', endDrag);
    }
    if (els.previewObject) els.previewObject.addEventListener('pointerdown', function (e) {
      if (e.target === els.previewImg) selectSticker(-1);
    });
    if (els.stickerSize) els.stickerSize.addEventListener('input', function () {
      if (selectedSticker >= 0 && placedStickers[selectedSticker]) {
        placedStickers[selectedSticker].size = Number(els.stickerSize.value);
        renderStickerLayer();
      }
    });
    if (els.stickerRotate) els.stickerRotate.addEventListener('click', function () {
      if (selectedSticker >= 0 && placedStickers[selectedSticker]) {
        placedStickers[selectedSticker].rot = (placedStickers[selectedSticker].rot + 15) % 360;
        renderStickerLayer();
      }
    });
    if (els.stickerDelete) els.stickerDelete.addEventListener('click', function () {
      if (selectedSticker >= 0) {
        placedStickers.splice(selectedSticker, 1);
        selectedSticker = -1;
        renderStickerLayer();
      }
    });
    els.saveFragment.addEventListener('click', save);
    els.modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-close-capture]')) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && els.modal.classList.contains('is-open')) close();
    });
    // drag & drop
    ['dragenter', 'dragover'].forEach(function (ev) {
      els.dropzone.addEventListener(ev, function (e) { e.preventDefault(); els.dropzone.style.background = 'rgba(255,252,246,.85)'; });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      els.dropzone.addEventListener(ev, function (e) { e.preventDefault(); els.dropzone.style.background = ''; });
    });
    els.dropzone.addEventListener('drop', function (e) {
      e.preventDefault();
      if (e.dataTransfer.files && e.dataTransfer.files[0]) useFile(e.dataTransfer.files[0]);
    });
    els.fragmentDate.max = B.dateKey(new Date());
    renderMoods();
    renderExpressionTray();
    renderTagSuggestions();
    if (els.previewImg) els.previewImg.addEventListener('load', positionStickerLayer);
    window.addEventListener('resize', positionStickerLayer);
    setSaveState();
  }

  B.ImageTools = { cutout: cutoutFromCanvas, center: centerSubject, png: canvasToPNG, download: downloadPNG, clone: cloneCanvas, makeWorkCanvas: makeWorkCanvas, canvasToUrl: canvasToUrl, loadImage: loadImage, readFile: readFile, compressedCopy: compressedCopy };
  B.Capture = { init: init, open: open, close: close };
})();
