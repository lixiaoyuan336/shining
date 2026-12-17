/* Font studio: CDN webfonts with system fallbacks, role fonts and live type controls. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});
  const PRESETS = [
    { id: 'hand', name: '可爱手写体', note: '像随手写在便签上', stack: '"Ma Shan Zheng","Caveat","LXGW WenKai","KaiTi","STKaiti",cursive' },
    { id: 'sans', name: '简约无衬线', note: '干净、克制、耐看', stack: '"Noto Sans SC","Nunito","PingFang SC","Microsoft YaHei",sans-serif' },
    { id: 'serif', name: '复古衬线', note: '像旧书与博物馆', stack: '"Noto Serif SC","Songti SC","STSong",Georgia,serif' },
    { id: 'round', name: '圆润卡通体', note: '软乎乎的小朋友', stack: '"ZCOOL KuaiLe","Nunito","Noto Sans SC","PingFang SC",sans-serif' },
    { id: 'thin', name: '文艺细体', note: '轻盈的手帐感', stack: '"LXGW WenKai","ZCOOL XiaoWei","Caveat","KaiTi",serif' },
    { id: 'bold', name: '粗体标题', note: '醒目的海报标题', stack: '"ZCOOL QingKe HuangYou","Noto Sans SC","Nunito",sans-serif' }
  ];
  const DEFAULTS = {
    global: 'sans',
    role: { title: '', body: '', button: '', card: '' },
    size: 15, weight: 400, lineHeight: 1.6, color: 'auto'
  };
  const ROLES = [
    { id: 'title', name: '标题' }, { id: 'body', name: '正文' },
    { id: 'button', name: '按钮' }, { id: 'card', name: '卡片文字' }
  ];
  let els = {};
  let initialized = false;

  function byId(id) { return PRESETS.find(function (p) { return p.id === id; }) || PRESETS[1]; }
  function normalize(f) {
    const out = Object.assign({}, DEFAULTS, f || {});
    out.role = Object.assign({ title: '', body: '', button: '', card: '' }, out.role || {});
    out.size = Math.max(12, Math.min(22, Number(out.size) || 15));
    out.weight = Math.max(300, Math.min(800, Number(out.weight) || 400));
    out.lineHeight = Math.max(1.2, Math.min(2.3, Number(out.lineHeight) || 1.6));
    if (out.color === '#191e1a') out.color = 'auto';
    if (out.color !== 'auto' && !/^#[0-9a-f]{6}$/i.test(out.color || '')) out.color = 'auto';
    if (!PRESETS.some(function (p) { return p.id === out.global; })) out.global = 'sans';
    ROLES.forEach(function (r) { if (out.role[r.id] && !PRESETS.some(function (p) { return p.id === out.role[r.id]; })) out.role[r.id] = ''; });
    return out;
  }
  function get() { return normalize(B.state && B.state.font); }
  function set(f) { if (!B.state) return; B.state.font = normalize(f); B.save(); apply(); }

  function apply() {
    const f = get();
    const root = document.documentElement;
    const title = byId(f.role.title || f.global).stack;
    const body = byId(f.role.body || f.global).stack;
    const button = byId(f.role.button || f.global).stack;
    const card = byId(f.role.card || f.global).stack;
    root.style.setProperty('--font-title', title);
    root.style.setProperty('--font-body', body);
    root.style.setProperty('--font-button', button);
    root.style.setProperty('--font-card', card);
    root.style.setProperty('--serif', title);
    root.style.setProperty('--sans', body);
    root.style.setProperty('--font-scale', String(f.size / 15));
    root.style.setProperty('--font-weight-base', String(f.weight));
    root.style.setProperty('--font-line-height', String(f.lineHeight));
    if (f.color === 'auto') root.style.removeProperty('--font-color-base');
    else root.style.setProperty('--font-color-base', f.color);
    updatePreviewText();
  }

  function updatePreviewText() {
    if (!els.preview) return;
    els.preview.innerHTML = '<span class="font-preview-label">PREVIEW / 字体预览</span>' +
      '<b>欢迎来到时光储藏馆</b>' +
      '<p>今天也把生活，收进馆里。时藏 · 24°C · 2026</p>' +
      '<div class="font-preview-row"><button type="button">保存这一刻</button><span>A a 1234</span></div>';
  }

  function renderPanel() {
    if (!els.modal) return;
    const f = get();
    els.presets.innerHTML = PRESETS.map(function (p) {
      return '<button type="button" class="font-preset' + (p.id === f.global ? ' is-active' : '') + '" data-font-preset="' + p.id + '" style="font-family:' + p.stack.replace(/"/g, '&quot;') + '"><b>时藏 Aa</b><span>' + p.name + '</span><small>' + p.note + '</small></button>';
    }).join('');
    els.roles.querySelectorAll('select').forEach(function (sel) {
      const role = sel.dataset.fontRole;
      sel.innerHTML = '<option value="">跟随全局 · ' + byId(f.global).name + '</option>' + PRESETS.map(function (p) {
        return '<option value="' + p.id + '"' + (f.role[role] === p.id ? ' selected' : '') + '>' + p.name + '</option>';
      }).join('');
      sel.value = f.role[role] || '';
    });
    els.size.value = f.size; els.sizeValue.textContent = f.size + 'px';
    els.weight.value = f.weight; els.weightValue.textContent = f.weight;
    els.lineHeight.value = f.lineHeight; els.lineHeightValue.textContent = Number(f.lineHeight).toFixed(1);
    els.color.value = f.color === 'auto' ? '#191e1a' : f.color;
    if (els.colorLabel) els.colorLabel.textContent = f.color === 'auto' ? '跟随主题' : '自定义颜色';
    updatePreviewText();
  }

  function open() {
    init();
    renderPanel();
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }
  function close() {
    els.modal.classList.remove('is-open');
    els.modal.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal.is-open')) document.body.classList.remove('modal-open');
  }

  function init() {
    if (initialized) return;
    initialized = true;
    els = {
      modal: document.getElementById('fontPanel'),
      presets: document.getElementById('fontPresets'),
      roles: document.getElementById('fontRoles'),
      preview: document.getElementById('fontPreview'),
      size: document.getElementById('fontSize'),
      sizeValue: document.getElementById('fontSizeValue'),
      weight: document.getElementById('fontWeight'),
      weightValue: document.getElementById('fontWeightValue'),
      lineHeight: document.getElementById('fontLineHeight'),
      lineHeightValue: document.getElementById('fontLineHeightValue'),
      color: document.getElementById('fontColor'),
      colorLabel: document.getElementById('fontColorLabel'),
      reset: document.getElementById('fontReset')
    };
    if (!els.modal) return;
    els.presets.addEventListener('click', function (e) {
      const b = e.target.closest('[data-font-preset]');
      if (!b) return;
      const f = get();
      f.global = b.dataset.fontPreset;
      f.role = { title: '', body: '', button: '', card: '' };
      set(f); renderPanel();
    });
    els.roles.addEventListener('change', function (e) {
      const sel = e.target.closest('[data-font-role]');
      if (!sel) return;
      const f = get();
      f.role[sel.dataset.fontRole] = sel.value;
      set(f);
    });
    els.size.addEventListener('input', function () { const f = get(); f.size = Number(els.size.value); els.sizeValue.textContent = f.size + 'px'; set(f); });
    els.weight.addEventListener('input', function () { const f = get(); f.weight = Number(els.weight.value); els.weightValue.textContent = f.weight; set(f); });
    els.lineHeight.addEventListener('input', function () { const f = get(); f.lineHeight = Number(els.lineHeight.value); els.lineHeightValue.textContent = Number(f.lineHeight).toFixed(1); set(f); });
    els.color.addEventListener('input', function () { const f = get(); f.color = els.color.value; set(f); if (els.colorLabel) els.colorLabel.textContent = '自定义颜色'; });
    els.reset.addEventListener('click', function () { B.state.font = normalize(DEFAULTS); B.save(); apply(); renderPanel(); B.toast('字体设置已恢复默认'); });
    els.modal.addEventListener('click', function (e) { if (e.target.closest('[data-close-fonts]')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && els.modal.classList.contains('is-open')) close(); });
    apply();
  }

  B.Fonts = { init: init, apply: apply, open: open, close: close, presets: PRESETS };
})();
