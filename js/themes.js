/* Nine colour families, each with a low-saturation day and high-saturation night theme. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});
  const THEMES = [{"id":"pool-day","name":"晴水","family":"泳池水青","mode":"day","note":"泳池水青 · 低饱和白天","colors":["#F8FBFB","#C6DBDE","#90B1B8","#57757D","#2B454C"],"style":"--paper:#F8FBFB;--paper-soft:#FCFDFD;--ink:#2B454C;--ink-rgb:43,69,76;--red:#2B454C;--gold:#57757D;--gold-soft:#C6DBDE;--night-a:#283F46;--night-b:#1D2F34","paper":"#F8FBFB"},{"id":"pool-night","name":"夜泳","family":"泳池水青","mode":"night","note":"泳池水青 · 高饱和夜间","colors":["#EEFBFE","#A6EBF6","#5FCAE1","#2D879F","#085468"],"style":"--paper:#0B4A5B;--paper-soft:#1D5868;--ink:#EEFBFE;--ink-rgb:238,251,254;--red:#5FCAE1;--gold:#A6EBF6;--gold-soft:#A6EBF6;--night-a:#0A4454;--night-b:#083542","paper":"#0B4A5B"},{"id":"moss-day","name":"苔笺","family":"古籍苔绿","mode":"day","note":"古籍苔绿 · 低饱和白天","colors":["#EFEDE5","#CDCBB9","#A5A994","#717968","#40453C"],"style":"--paper:#EFEDE5;--paper-soft:#F9F8F5;--ink:#40453C;--ink-rgb:64,69,60;--red:#40453C;--gold:#717968;--gold-soft:#CDCBB9;--night-a:#3B3F37;--night-b:#2C2F29","paper":"#EFEDE5"},{"id":"moss-night","name":"夜读","family":"古籍苔绿","mode":"night","note":"古籍苔绿 · 高饱和夜间","colors":["#F8EFD5","#E0D89F","#ADBC7A","#708554","#3C4A30"],"style":"--paper:#323F27;--paper-soft:#424D35;--ink:#F8EFD5;--ink-rgb:248,239,213;--red:#ADBC7A;--gold:#E0D89F;--gold-soft:#E0D89F;--night-a:#2E3A24;--night-b:#242D1C","paper":"#323F27"},{"id":"navy-day","name":"藏青","family":"藏青校服","mode":"day","note":"藏青校服 · 低饱和白天","colors":["#F7F8F9","#B8C0C7","#717F8C","#424F5E","#212934"],"style":"--paper:#F7F8F9;--paper-soft:#FCFCFD;--ink:#212934;--ink-rgb:33,41,52;--red:#212934;--gold:#424F5E;--gold-soft:#B8C0C7;--night-a:#1E2630;--night-b:#161C23","paper":"#F7F8F9"},{"id":"navy-night","name":"晚自习","family":"藏青校服","mode":"night","note":"藏青校服 · 高饱和夜间","colors":["#EFF4F9","#A3BCD4","#527CA3","#234975","#0B2342"],"style":"--paper:#112F55;--paper-soft:#233F62;--ink:#EFF4F9;--ink-rgb:239,244,249;--red:#527CA3;--gold:#A3BCD4;--gold-soft:#A3BCD4;--night-a:#102B4E;--night-b:#0C223D","paper":"#112F55"},{"id":"sakura-day","name":"樱道","family":"樱粉步道","mode":"day","note":"樱粉步道 · 低饱和白天","colors":["#FBF8F9","#EDDBE1","#D8B2BE","#BD8596","#996172"],"style":"--paper:#FBF8F9;--paper-soft:#FDFCFD;--ink:#996172;--ink-rgb:153,97,114;--red:#996172;--gold:#BD8596;--gold-soft:#EDDBE1;--night-a:#8D5969;--night-b:#68424E","paper":"#FBF8F9"},{"id":"sakura-night","name":"夜樱","family":"樱粉步道","mode":"night","note":"樱粉步道 · 高饱和夜间","colors":["#FEEDF2","#FFC1D6","#FF83AB","#F74478","#CD2658"],"style":"--paper:#541226;--paper-soft:#622436;--ink:#FEEDF2;--ink-rgb:254,237,242;--red:#FF83AB;--gold:#FFC1D6;--gold-soft:#FFC1D6;--night-a:#4D1123;--night-b:#3C0D1B","paper":"#541226"},{"id":"orange-day","name":"橘汽","family":"橘子汽水","mode":"day","note":"橘子汽水 · 低饱和白天","colors":["#F8F5EE","#E7D9C6","#D1B698","#BF936C","#AE7653"],"style":"--paper:#F8F5EE;--paper-soft:#FCFBF9;--ink:#AE7653;--ink-rgb:174,118,83;--red:#AE7653;--gold:#BF936C;--gold-soft:#E7D9C6;--night-a:#A06D4C;--night-b:#765038","paper":"#F8F5EE"},{"id":"orange-night","name":"霓虹","family":"橘子汽水","mode":"night","note":"橘子汽水 · 高饱和夜间","colors":["#FFF4E0","#FFD9A6","#FFB363","#FF8B24","#FA5F00"],"style":"--paper:#662700;--paper-soft:#723712;--ink:#FFF4E0;--ink-rgb:255,244,224;--red:#FFB363;--gold:#FFD9A6;--gold-soft:#FFD9A6;--night-a:#5E2400;--night-b:#491C00","paper":"#662700"},{"id":"red-day","name":"幕红","family":"礼堂幕红","mode":"day","note":"礼堂幕红 · 低饱和白天","colors":["#F6F2F2","#D5BEBE","#A78181","#764E56","#43272B"],"style":"--paper:#F6F2F2;--paper-soft:#FCFAFA;--ink:#43272B;--ink-rgb:67,39,43;--red:#43272B;--gold:#764E56;--gold-soft:#D5BEBE;--night-a:#3E2428;--night-b:#2E1B1D","paper":"#F6F2F2"},{"id":"red-night","name":"夜场","family":"礼堂幕红","mode":"night","note":"礼堂幕红 · 高饱和夜间","colors":["#F9E7E7","#EBA0A0","#CD5454","#992439","#5A0914"],"style":"--paper:#5A0C16;--paper-soft:#671E27;--ink:#F9E7E7;--ink-rgb:249,231,231;--red:#CD5454;--gold:#EBA0A0;--gold-soft:#EBA0A0;--night-a:#530B14;--night-b:#410910","paper":"#5A0C16"},{"id":"sky-day","name":"晴场","family":"晴空球场","mode":"day","note":"晴空球场 · 低饱和白天","colors":["#FAFCFD","#CCDFEB","#A0BCD9","#7095B8","#47668A"],"style":"--paper:#FAFCFD;--paper-soft:#FDFEFE;--ink:#47668A;--ink-rgb:71,102,138;--red:#47668A;--gold:#7095B8;--gold-soft:#CCDFEB;--night-a:#415E7F;--night-b:#30455E","paper":"#FAFCFD"},{"id":"sky-night","name":"夜球","family":"晴空球场","mode":"night","note":"晴空球场 · 高饱和夜间","colors":["#F0F9FF","#B0E0FF","#73B8FF","#2193FF","#025DC8"],"style":"--paper:#052F61;--paper-soft:#183F6E;--ink:#F0F9FF;--ink-rgb:240,249,255;--red:#73B8FF;--gold:#B0E0FF;--gold-soft:#B0E0FF;--night-a:#052B59;--night-b:#042246","paper":"#052F61"},{"id":"brown-day","name":"旧书","family":"旧书纸棕","mode":"day","note":"旧书纸棕 · 低饱和白天","colors":["#F8F6F4","#E1DDD5","#C8C0B5","#A49B8E","#807367"],"style":"--paper:#F8F6F4;--paper-soft:#FCFCFB;--ink:#807367;--ink-rgb:128,115,103;--red:#807367;--gold:#A49B8E;--gold-soft:#E1DDD5;--night-a:#766A5F;--night-b:#574E46","paper":"#F8F6F4"},{"id":"brown-night","name":"夜灯","family":"旧书纸棕","mode":"night","note":"旧书纸棕 · 高饱和夜间","colors":["#FAF5EA","#EBDEC3","#DAC09B","#B99D71","#946E4B"],"style":"--paper:#443222;--paper-soft:#534232;--ink:#FAF5EA;--ink-rgb:250,245,234;--red:#DAC09B;--gold:#EBDEC3;--gold-soft:#EBDEC3;--night-a:#3F2E1F;--night-b:#312418","paper":"#443222"},{"id":"purple-day","name":"紫藤","family":"紫藤花廊","mode":"day","note":"紫藤花廊 · 低饱和白天","colors":["#F7F5F8","#E4DDEA","#C3B3CF","#9B82AE","#745A89"],"style":"--paper:#F7F5F8;--paper-soft:#FCFBFC;--ink:#745A89;--ink-rgb:116,90,137;--red:#745A89;--gold:#9B82AE;--gold-soft:#E4DDEA;--night-a:#6B537E;--night-b:#4F3D5D","paper":"#F7F5F8"},{"id":"purple-night","name":"夜廊","family":"紫藤花廊","mode":"night","note":"紫藤花廊 · 高饱和夜间","colors":["#F6ECFA","#E1CAF5","#C390EB","#9F4EDA","#7528B4"],"style":"--paper:#361452;--paper-soft:#45255F;--ink:#F6ECFA;--ink-rgb:246,236,250;--red:#C390EB;--gold:#E1CAF5;--gold-soft:#E1CAF5;--night-a:#32124B;--night-b:#270E3B","paper":"#361452"}];
  let els = {};
  let initialized = false;

  const SCENE = '<svg viewBox="0 0 320 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
    '<circle cx="244" cy="38" r="23" fill="var(--red)" opacity=".32"/>' +
    '<path d="M0 105 C 34 86 67 84 98 96 C 133 109 158 83 196 89 C 235 96 260 80 320 96 L320 140 L0 140Z" fill="var(--gold)" opacity=".38"/>' +
    '<path d="M0 119 C 45 103 77 111 110 120 C 150 131 183 107 224 114 C 264 121 291 106 320 115 L320 140 L0 140Z" fill="var(--ink)" opacity=".56"/>' +
    '<path d="M0 132 C 50 121 91 132 134 134 C 179 137 216 123 266 130 L320 128 L320 140 L0 140Z" fill="var(--ink)" opacity=".82"/>' +
    '<g fill="var(--ink)" opacity=".8"><path d="M66 119v-13l9-13 9 13v13Z"/><path d="M58 106h49v3H58Z"/><path d="M78 99v-11h4v11Z"/><path d="M103 122v-19l8-12 8 12v19Z"/><path d="M244 120v-16l10-15 10 15v16Z"/></g>' +
    '<path d="M84 53q10-11 20 0q10-11 20 0M160 37q7-8 14 0q7-8 14 0" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round" opacity=".42"/>' +
    '</svg>';

  function current() {
    const id = (B.state && B.state.theme) || 'moss-day';
    return THEMES.find(function (t) { return t.id === id; }) || THEMES[2];
  }
  function apply() {
    const theme = current();
    document.documentElement.dataset.theme = theme.id;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme.paper);
  }
  function renderGrid() {
    if (!els.grid) return;
    const active = current().id;
    els.grid.innerHTML = THEMES.map(function (t) {
      const c = t.colors;
      return '<button type="button" class="theme-card' + (t.id === active ? ' is-active' : '') + '" data-theme-pick="' + t.id + '" style="' + t.style + '" aria-pressed="' + (t.id === active) + '" aria-label="' + t.name + '（' + t.note + '）">' +
        '<span class="theme-scene">' + SCENE + '</span>' +
        '<span class="theme-card-copy"><span class="theme-card-title"><b>' + t.name + '</b>' + (t.id === active ? '<i>当前</i>' : '') + '</span><small>' + t.note + '</small></span>' +
        '<span class="theme-swatches">' + c.map(function (color) { return '<i style="background:' + color + '"></i>'; }).join('') + '</span>' +
      '</button>';
    }).join('');
  }
  function open() {
    init();
    renderGrid();
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }
  function close() {
    if (!els.modal) return;
    els.modal.classList.remove('is-open');
    els.modal.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal.is-open')) document.body.classList.remove('modal-open');
  }
  function init() {
    if (initialized) return;
    initialized = true;
    els = {
      modal: document.getElementById('themePanel'),
      grid: document.getElementById('themeGrid')
    };
    if (!els.modal) return;
    els.grid.addEventListener('click', function (e) {
      const b = e.target.closest('[data-theme-pick]');
      if (!b) return;
      if (!B.state) return;
      B.state.theme = b.dataset.themePick;
      B.save();
      apply();
      renderGrid();
      B.toast('已切换为「' + current().name + '」');
    });
    els.modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-close-themes]')) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && els.modal.classList.contains('is-open')) close();
    });
    apply();
  }

  B.Themes = { init: init, apply: apply, open: open, close: close, themes: THEMES, current: current };
})();
