/* Cutout studio: erase leftovers, restore soft details, export a clean transparent PNG. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});
  let els = {};
  let initialized = false;
  let base = null, working = null, original = null;
  let display = null, dctx = null;
  let scale = 1, offsetX = 0, offsetY = 0;
  let mode = 'erase', brush = 60, soft = 55, opacity = 100;
  let drawing = false, last = null;
  let undo = [];
  let onApply = null;

  function clone(src) { return B.ImageTools.clone(src); }

  function fit() {
    if (!working || !display) return;
    const size = 700;
    display.width = size; display.height = size;
    dctx = display.getContext('2d');
    scale = Math.min((size - 36) / working.width, (size - 36) / working.height);
    offsetX = (size - working.width * scale) / 2;
    offsetY = (size - working.height * scale) / 2;
    render();
  }

  function render() {
    if (!dctx) return;
    dctx.clearRect(0, 0, display.width, display.height);
    dctx.fillStyle = '#20261f';
    dctx.fillRect(0, 0, display.width, display.height);
    dctx.save();
    dctx.imageSmoothingQuality = 'high';
    dctx.drawImage(working, offsetX, offsetY, working.width * scale, working.height * scale);
    dctx.restore();
  }

  function pos(e) {
    const r = display.getBoundingClientRect();
    const dx = (e.clientX - r.left) / r.width * display.width;
    const dy = (e.clientY - r.top) / r.height * display.height;
    return { x: dx, y: dy };
  }

  function brushRadius() { return Math.max(1.5, (brush / 2) / scale); }

  function paintErase(ctx, x, y, r) {
    const a = opacity / 100;
    const inner = Math.max(0.02, 1 - soft / 100);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,' + a + ')');
    g.addColorStop(inner, 'rgba(0,0,0,' + a + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function paintRestore(ctx, x, y, r) {
    const a = opacity / 100;
    const inner = Math.max(0.02, 1 - soft / 100);
    const b = document.createElement('canvas');
    const s = Math.ceil(r * 2);
    b.width = s; b.height = s;
    const bx = b.getContext('2d');
    bx.imageSmoothingQuality = 'high';
    bx.drawImage(original, x - r, y - r, s, s, 0, 0, s, s);
    bx.globalCompositeOperation = 'destination-in';
    const g = bx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, 'rgba(255,255,255,' + a + ')');
    g.addColorStop(inner, 'rgba(255,255,255,' + a + ')');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    bx.fillStyle = g;
    bx.fillRect(0, 0, s, s);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(b, x - r, y - r);
    ctx.restore();
  }

  function dab(x, y) {
    if (!working) return;
    const ctx = working.getContext('2d');
    const r = brushRadius();
    if (mode === 'restore') paintRestore(ctx, x, y, r);
    else paintErase(ctx, x, y, r);
    render();
  }

  function down(e) {
    if (!working) return;
    e.preventDefault();
    drawing = true;
    last = null;
    undo.push(clone(working));
    if (undo.length > 8) undo.shift();
    display.setPointerCapture(e.pointerId);
    const p = pos(e);
    const f = { x: (p.x - offsetX) / scale, y: (p.y - offsetY) / scale };
    dab(f.x, f.y);
    last = f;
  }

  function move(e) {
    if (!drawing) return;
    e.preventDefault();
    const p = pos(e);
    const f = { x: (p.x - offsetX) / scale, y: (p.y - offsetY) / scale };
    if (!last) { dab(f.x, f.y); last = f; return; }
    const dist = Math.hypot(f.x - last.x, f.y - last.y);
    const step = Math.max(1, brushRadius() * .35);
    const n = Math.max(1, Math.ceil(dist / step));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      dab(last.x + (f.x - last.x) * t, last.y + (f.y - last.y) * t);
    }
    last = f;
  }

  function up(e) {
    if (!drawing) return;
    drawing = false;
    last = null;
    try { display.releasePointerCapture(e.pointerId); } catch (err) {}
  }

  function updateToolLabels() {
    els.sizeValue.textContent = brush;
    els.softValue.textContent = soft;
    els.opacityValue.textContent = opacity;
  }

  function open(opts) {
    init();
    base = clone(opts.fullCanvas);
    working = clone(opts.fullCanvas);
    original = clone(opts.originalCanvas);
    undo = [];
    onApply = opts.onApply || null;
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    requestAnimationFrame(function () { fit(); });
  }

  function close() {
    els.modal.classList.remove('is-open');
    els.modal.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal.is-open')) document.body.classList.remove('modal-open');
  }

  function apply() {
    if (!working) return;
    const result = clone(working);
    if (onApply) onApply(result);
    close();
    B.toast('精修已应用 · 可以导出透明 PNG');
  }

  function init() {
    if (initialized) return;
    initialized = true;
    els = {
      modal: document.getElementById('cutoutEditor'),
      title: document.getElementById('editTitle'),
      display: document.getElementById('cutoutEditCanvas'),
      modes: document.getElementById('editModes'),
      size: document.getElementById('editSize'),
      sizeValue: document.getElementById('editSizeValue'),
      soft: document.getElementById('editSoft'),
      softValue: document.getElementById('editSoftValue'),
      opacity: document.getElementById('editOpacity'),
      opacityValue: document.getElementById('editOpacityValue'),
      undo: document.getElementById('editUndo'),
      reset: document.getElementById('editReset'),
      apply: document.getElementById('editApply'),
      export: document.getElementById('editExport')
    };
    if (!els.modal) return;
    display = els.display;
    els.modes.addEventListener('click', function (e) {
      const b = e.target.closest('[data-edit-mode]');
      if (!b) return;
      mode = b.dataset.editMode;
      els.modes.querySelectorAll('button').forEach(function (x) { x.classList.toggle('is-active', x === b); });
    });
    els.size.addEventListener('input', function () { brush = Number(els.size.value); updateToolLabels(); });
    els.soft.addEventListener('input', function () { soft = Number(els.soft.value); updateToolLabels(); });
    els.opacity.addEventListener('input', function () { opacity = Number(els.opacity.value); updateToolLabels(); });
    els.undo.addEventListener('click', function () {
      if (!undo.length) return;
      working = undo.pop();
      render();
    });
    els.reset.addEventListener('click', function () {
      if (!base) return;
      working = clone(base);
      undo = [];
      render();
      B.toast('已恢复到自动抠图版本');
    });
    els.apply.addEventListener('click', apply);
    els.export.addEventListener('click', function () {
      if (!working) return;
      const centered = B.ImageTools.center(working);
      B.ImageTools.download(B.ImageTools.png(centered), '时藏-抠图.png');
    });
    els.modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-close-edit]')) close();
    });
    display.addEventListener('pointerdown', down);
    display.addEventListener('pointermove', move);
    display.addEventListener('pointerup', up);
    display.addEventListener('pointercancel', up);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && els.modal.classList.contains('is-open')) close();
    });
    updateToolLabels();
  }

  B.Editor = { init: init, open: open, close: close };
})();
