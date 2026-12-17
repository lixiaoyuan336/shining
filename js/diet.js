/* Diet archive: food photo → local estimate → calendar and daily/weekly/monthly totals. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});
  let els = {};
  let initialized = false;
  let selectedDate = B.todayKey();
  let viewMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  let photo = null;      // {canvas, fullUrl, cutoutFull, cutoutUrl}
  let stickerUrl = '';
  let sticker = false;
  let stickerToken = 0;
  let busy = false;
  let currentKey = 'luosifen';
  let portion = 1;

  const MEALS = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' };
  const WEEK_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

  function foods() { return (B.state.foods || []).slice(); }
  function byDate(key) {
    return foods().filter(function (f) { return B.dateKey(f.createdAt) === key; })
      .sort(function (a, b) { return new Date(a.createdAt) - new Date(b.createdAt); });
  }
  function sum(list, key) {
    return list.reduce(function (n, f) { return n + (Number(f[key]) || 0); }, 0);
  }
  function round(n) { return Math.round(n * 10) / 10; }
  function mealLabel(m) { return MEALS[m] || '加餐'; }
  function goal() { return B.state.dietGoal || 2000; }
  function currentMonthKey() { return viewMonth.getFullYear() + '-' + B.pad(viewMonth.getMonth() + 1); }
  function foodsInMonth() {
    return foods().filter(function (f) { return B.dateKey(f.createdAt).slice(0, 7) === currentMonthKey(); });
  }
  function weekDates(dateKey) {
    const start = B.weekStart(B.fromKey(dateKey));
    return Array.from({ length: 7 }, function (_, i) {
      const d = new Date(start.getTime() + i * 86400000);
      return { key: B.dateKey(d), date: d };
    });
  }
  function foodsInWeek(dateKey) {
    const keys = weekDates(dateKey).map(function (d) { return d.key; });
    return foods().filter(function (f) { return keys.indexOf(B.dateKey(f.createdAt)) >= 0; });
  }
  function defaultKeyForMeal(meal) {
    if (meal === 'breakfast') return 'toast-egg';
    if (meal === 'lunch') return 'chicken-rice';
    if (meal === 'dinner') return 'luosifen';
    return 'yogurt';
  }
  function currentMealForTime() {
    const h = new Date().getHours();
    if (h < 10) return 'breakfast';
    if (h < 15) return 'lunch';
    if (h < 21) return 'dinner';
    return 'snack';
  }

  /* ---------------- food modal ---------------- */
  function updatePortionLabel() {
    const labels = { 0.25: '¼ 份', 0.5: '½ 份', 0.75: '¾ 份', 1: '全部 · 1 份' };
    els.foodPortionLabel.textContent = labels[portion] || (portion + ' 份');
    els.foodPortions.querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('is-active', Number(b.dataset.portion) === portion);
    });
  }

  function fillNutrition(base, p, keepName) {
    els.foodKcal.value = Math.round(Number(base.kcal) * p);
    els.foodCarbs.value = round(Number(base.carbs) * p);
    els.foodProtein.value = round(Number(base.protein) * p);
    els.foodFat.value = round(Number(base.fat) * p);
    els.foodFiber.value = round(Number(base.fiber) * p);
    els.foodSugar.value = round(Number(base.sugar) * p);
    els.foodSodium.value = Math.round(Number(base.sodium) * p);
    if (!keepName) els.foodName.value = base.name;
  }

  function applyFood(key, p, keepName) {
    const base = B.foodByKey(key);
    currentKey = base.key;
    portion = p;
    els.foodSelect.value = base.key;
    fillNutrition(base, p, keepName);
    updatePortionLabel();
  }

  function resetFoodModal() {
    photo = null;
    stickerUrl = '';
    sticker = false;
    busy = false;
    portion = 1;
    currentKey = 'yogurt';
    els.foodPhotoInput.value = '';
    els.foodStageEmpty.hidden = false;
    els.foodStagePreview.hidden = true;
    els.foodPreviewImg.src = '';
    els.foodStickerToggle.checked = false;
    els.foodStickerToggle.disabled = true;
    els.foodName.value = '';
    els.foodNote.value = '';
    const now = new Date();
    els.foodTime.value = B.pad(now.getHours()) + ':' + B.pad(now.getMinutes());
    els.foodMeal.value = currentMealForTime();
    els.foodDate.value = selectedDate || B.todayKey();
    els.foodRecog.textContent = '拍一张食物照片，营养会在这里出现。';
    updateFoodCutoutActions();
    applyFood(defaultKeyForMeal(els.foodMeal.value), 1);
    els.saveFood.disabled = false;
  }

  function openFood(dateKey) {
    selectedDate = dateKey || selectedDate || B.todayKey();
    resetFoodModal();
    els.foodDate.value = selectedDate;
    els.foodModal.classList.add('is-open');
    els.foodModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeFood() {
    if (busy) return;
    els.foodModal.classList.remove('is-open');
    els.foodModal.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal.is-open')) document.body.classList.remove('modal-open');
  }

  function guessFood(canvas) {
    const c = document.createElement('canvas');
    c.width = 48; c.height = 48;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(canvas, 0, 0, 48, 48);
    const d = x.getImageData(0, 0, 48, 48).data;
    let r = 0, g = 0, b = 0, n = 0, warm = 0, green = 0, brightPx = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 20) continue;
      const pr = d[i], pg = d[i + 1], pb = d[i + 2];
      r += pr; g += pg; b += pb; n++;
      if (pr > 132 && pg > 72 && pb < 132 && pr > pg * 1.06) warm++;
      if (pg > pr * 1.06 && pg > pb * 1.04) green++;
      if ((pr + pg + pb) / 3 > 186) brightPx++;
    }
    if (!n) return 'chicken-rice';
    r /= n; g /= n; b /= n;
    const bright = (r + g + b) / 3;
    const warmPct = warm / n, greenPct = green / n, brightPct = brightPx / n;
    if (greenPct > 0.1) return 'salad';
    if (warmPct > 0.18) return 'luosifen';
    if (warmPct > 0.07) return 'toast-egg';
    if (bright < 100 && warmPct < 0.06 && greenPct < 0.05) return 'coffee';
    if (brightPct > 0.28) return 'yogurt';
    if (bright > 150) return 'sandwich';
    return 'chicken-rice';
  }

  function guessFromName(name) {
    const n = (name || '').toLowerCase();
    if (/noodle|luosi|螺蛳|粉|面/.test(n)) return 'luosifen';
    if (/yogurt|blueberr|酸奶|蓝莓/.test(n)) return 'yogurt';
    if (/rice|chicken|饭|鸡/.test(n)) return 'chicken-rice';
    if (/toast|egg|bread|吐司|面包|蛋/.test(n)) return 'toast-egg';
    if (/salad|蔬菜|沙拉/.test(n)) return 'salad';
    if (/strawberr|草莓/.test(n)) return 'strawberry';
    if (/coffee|latte|咖啡|拿铁/.test(n)) return 'latte';
    return '';
  }

  async function useFoodFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { B.toast('请选择一张食物照片'); return; }
    try {
      const dataUrl = await B.ImageTools.readFile(file);
      const img = await B.ImageTools.loadImage(dataUrl);
      const canvas = B.ImageTools.makeWorkCanvas(img);
      photo = { canvas: canvas, fullUrl: B.ImageTools.compressedCopy(canvas), cutoutFull: null, cutoutUrl: '' };
      sticker = false;
      stickerUrl = '';
      els.foodPhotoInput.value = '';
      els.foodStageEmpty.hidden = true;
      els.foodStagePreview.hidden = false;
      els.foodStickerToggle.disabled = false;
      els.foodStickerToggle.checked = false;
      els.foodPreviewImg.classList.remove('is-cutout');
      els.foodPreviewImg.src = photo.fullUrl;
      updateFoodCutoutActions();
      const hinted = guessFromName(file.name);
      const key = hinted || guessFood(canvas);
      applyFood(key, 1);
      els.foodRecog.textContent = '本地识别为「' + B.foodByKey(key).name + '」 · ' + Math.round(B.foodByKey(key).kcal) + ' kcal · 可修改';
    } catch (e) {
      B.toast('这张照片读取失败了');
    }
  }

  function processSticker() {
    const token = ++stickerToken;
    if (!photo) { els.foodStickerToggle.checked = false; B.toast('先选一张食物照片'); return; }
    if (!sticker) {
      stickerUrl = '';
      busy = false;
      els.saveFood.disabled = false;
      els.foodPreviewImg.src = photo.fullUrl;
      els.foodRecog.textContent = '原图模式 · 也可以手动修改营养';
      updateFoodCutoutActions();
      return;
    }
    if (photo.cutoutUrl) {
      stickerUrl = photo.cutoutUrl;
      busy = false;
      els.saveFood.disabled = false;
      els.foodPreviewImg.src = stickerUrl;
      els.foodPreviewImg.classList.add('is-cutout');
      els.foodRecog.textContent = '透明底 PNG · 可导出';
      updateFoodCutoutActions();
      return;
    }
    busy = true;
    els.saveFood.disabled = true;
    els.foodRecog.textContent = '正在抠出透明主体…';
    setTimeout(function () {
      if (token !== stickerToken) return;
      try {
        const result = B.ImageTools.cutout(photo.canvas, 52);
        photo.cutoutFull = result.fullCanvas;
        photo.cutoutUrl = result.png || result.url;
        stickerUrl = photo.cutoutUrl;
        els.foodPreviewImg.src = stickerUrl;
        els.foodPreviewImg.classList.add('is-cutout');
        els.foodRecog.textContent = '已抠出主体 · 透明底 PNG，可直接导出';
      } catch (e) {
        sticker = false;
        els.foodStickerToggle.checked = false;
        els.foodPreviewImg.src = photo ? photo.fullUrl : '';
        els.foodPreviewImg.classList.remove('is-cutout');
        els.foodRecog.textContent = '抠图失败，将保存原图';
      }
      if (token !== stickerToken) return;
      busy = false;
      els.saveFood.disabled = false;
      updateFoodCutoutActions();
    }, 40);
  }

  function saveFood() {
    if (busy) { B.toast('正在处理贴纸，稍等一下'); return; }
    const name = (els.foodName.value || B.foodByKey(currentKey).name || '').trim() || '一餐';
    const date = els.foodDate.value || selectedDate || B.todayKey();
    const time = els.foodTime.value || '12:00';
    const when = new Date(date + 'T' + time + ':00');
    if (isNaN(when.getTime())) { B.toast('日期或时间不对'); return; }
    const src = photo ? (sticker && photo.cutoutUrl ? photo.cutoutUrl : photo.fullUrl) : null;
    const food = {
      id: B.uid(),
      foodKey: currentKey,
      name: name,
      meal: els.foodMeal.value || 'lunch',
      portion: portion,
      kcal: Math.max(0, Number(els.foodKcal.value) || 0),
      carbs: Math.max(0, Number(els.foodCarbs.value) || 0),
      protein: Math.max(0, Number(els.foodProtein.value) || 0),
      fat: Math.max(0, Number(els.foodFat.value) || 0),
      fiber: Math.max(0, Number(els.foodFiber.value) || 0),
      sugar: Math.max(0, Number(els.foodSugar.value) || 0),
      sodium: Math.max(0, Number(els.foodSodium.value) || 0),
      note: els.foodNote.value.trim(),
      createdAt: when.toISOString(),
      src: src,
      cutout: !!(sticker && src),
      sticker: !!(sticker && src),
      demo: false
    };
    B.addFood(food);
    selectedDate = date;
    viewMonth = new Date(when.getFullYear(), when.getMonth(), 1);
    els.foodModal.classList.remove('is-open');
    els.foodModal.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal.is-open')) document.body.classList.remove('modal-open');
    render();
    B.toast('已记一餐 · ' + Math.round(food.kcal) + ' kcal');
  }

  /* ---------------- diet view ---------------- */
  function dayTotal(key) { return sum(byDate(key), 'kcal'); }
  function macroLine(list) {
    return '碳水 ' + Math.round(sum(list, 'carbs')) + 'g · 蛋白质 ' + Math.round(sum(list, 'protein')) + 'g · 脂肪 ' + Math.round(sum(list, 'fat')) + 'g';
  }

  function renderSummary() {
    const day = byDate(selectedDate);
    const week = foodsInWeek(selectedDate);
    const month = foodsInMonth();
    const dayKcal = sum(day, 'kcal');
    const weekKcal = sum(week, 'kcal');
    const monthKcal = sum(month, 'kcal');
    const weekDays = weekDates(selectedDate).filter(function (d) { return byDate(d.key).length; }).length;
    const monthDays = new Set(month.map(function (f) { return B.dateKey(f.createdAt); })).size;
    const target = goal();
    const pct = Math.min(100, Math.round(dayKcal / target * 100));
    const demoCount = foods().filter(function (f) { return f.demo; }).length;
    els.dietSummary.innerHTML =
      '<div class="diet-hero-stat">' +
        '<div class="diet-hero-top"><div><p class="mini-label">' + (selectedDate === B.todayKey() ? 'TODAY / 今日' : 'SELECTED / 当日') + '</p><b>' + dayKcal + '<small>kcal</small></b></div><div class="diet-ring" style="--p:' + pct + '"><span>' + pct + '%</span></div></div>' +
        '<div class="diet-goal-bar"><div class="progress-track"><i style="width:' + pct + '%"></i></div><div><span>目标 ' + target + ' kcal</span><b>剩余 ' + Math.max(0, target - dayKcal) + '</b></div></div>' +
        '<p class="diet-macros">' + macroLine(day) + '</p>' +
        (demoCount ? '<p class="diet-demo-note">含 ' + demoCount + ' 条示例饮食 · <button type="button" data-action="clear-demo">清空示例</button></p>' : '') +
      '</div>' +
      '<div class="diet-stat"><span>这一周</span><b>' + weekKcal + '<small>kcal</small></b><i>' + weekDays + ' 天有记录</i></div>' +
      '<div class="diet-stat"><span>这个月</span><b>' + monthKcal + '<small>kcal</small></b><i>' + monthDays + ' 天 · 日均 ' + (monthDays ? Math.round(monthKcal / monthDays) : 0) + ' kcal</i></div>' +
      '<div class="diet-stat"><span>这一天的餐数</span><b>' + day.length + '<small>餐</small></b><i>' + (day.length ? Object.keys(day.reduce(function (o, f) { o[f.meal] = 1; return o; }, {})).map(mealLabel).join(' · ') : '还没有记录') + '</i></div>';
  }

  function thumb(f) {
    if (f.src) return '<img class="' + (f.sticker ? 'is-sticker' : '') + '" src="' + B.escape(f.src) + '" alt="">';
    return '<span class="diet-emoji">' + B.foodByKey(f.foodKey).emoji + '</span>';
  }

  function renderCalendar() {
    const y = viewMonth.getFullYear(), m = viewMonth.getMonth();
    els.dietMonthLabel.textContent = y + '年' + (m + 1) + '月';
    const first = new Date(y, m, 1);
    const offset = (first.getDay() + 6) % 7;
    const days = new Date(y, m + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < offset; i++) cells.push('<span class="diet-day is-blank"></span>');
    for (let d = 1; d <= days; d++) {
      const date = new Date(y, m, d);
      const key = B.dateKey(date);
      const list = byDate(key);
      const total = sum(list, 'kcal');
      const cls = ['diet-day'];
      if (key === selectedDate) cls.push('is-selected');
      if (key === B.todayKey()) cls.push('is-today');
      if (list.length) cls.push('has-food');
      const pics = list.slice(0, 2).map(function (f) { return thumb(f); }).join('');
      const more = list.length > 2 ? '<span class="diet-more">+' + (list.length - 2) + '</span>' : '';
      cells.push('<button type="button" class="' + cls.join(' ') + '" data-date="' + key + '" aria-label="' + (m + 1) + '月' + d + '日，' + list.length + ' 餐">' +
        '<span class="diet-day-num">' + d + '</span>' +
        (list.length ? '<span class="diet-day-thumbs">' + pics + more + '</span><span class="diet-day-kcal">' + Math.round(total) + ' kcal</span>' : '') +
      '</button>');
    }
    const remainder = (7 - cells.length % 7) % 7;
    for (let i = 0; i < remainder; i++) cells.push('<span class="diet-day is-blank"></span>');
    els.dietCalendar.innerHTML = cells.join('');
  }

  function renderDay() {
    const list = byDate(selectedDate);
    const total = sum(list, 'kcal');
    const target = goal();
    const pct = Math.min(100, Math.round(total / target * 100));
    const date = B.fromKey(selectedDate);
    const isToday = selectedDate === B.todayKey();
    let html = '<div class="diet-day-head"><div><p class="mini-label">' + (isToday ? 'TODAY / 今天' : 'DAY / 当天') + '</p><h2>' + (date.getMonth() + 1) + '月' + date.getDate() + '日 <span>' + B.weekday(date) + '</span></h2></div><button type="button" class="btn btn-primary diet-add" data-open-food><svg><use href="#i-plus"/></svg>记一餐</button></div>' +
      '<div class="diet-day-total"><b>' + total + '<small>kcal</small></b><span>' + (list.length ? list.length + ' 餐 · 目标 ' + target : '还没有饮食记录') + '</span></div>' +
      '<div class="diet-goal-bar"><div class="progress-track"><i style="width:' + pct + '%"></i></div><div><span>目标 ' + target + ' kcal</span><b>' + pct + '%</b></div></div>' +
      '<p class="diet-macros">' + macroLine(list) + '</p>';
    if (!list.length) {
      html += '<div class="diet-day-empty"><p>这一天还没有记录。<br>拍一张照片，或者手动记一餐。</p><button class="btn btn-primary" data-open-food>记下这一餐</button></div>';
    } else {
      html += '<div class="diet-meals">' + list.map(function (f) {
        return '<div class="diet-meal">' +
          '<div class="diet-meal-art">' + thumb(f) + '</div>' +
          '<div class="diet-meal-info"><b>' + B.escape(f.name) + '</b><span>' + mealLabel(f.meal) + ' · ' + B.timeHM(f.createdAt) + (f.demo ? ' · 示例' : '') + '</span><div class="diet-meal-macros">碳水 ' + Math.round(f.carbs) + 'g · 蛋白 ' + Math.round(f.protein) + 'g · 脂肪 ' + Math.round(f.fat) + 'g</div></div>' +
          '<div class="diet-meal-kcal">' + Math.round(f.kcal) + '<small>kcal</small></div>' +
          '<button type="button" class="diet-meal-del" data-remove-food="' + B.escape(f.id) + '" aria-label="删除这餐">×</button>' +
        '</div>';
      }).join('') + '</div>';
    }
    els.dietDayPanel.innerHTML = html;
  }

  function renderWeek() {
    const week = weekDates(selectedDate);
    const totals = week.map(function (d) { return sum(byDate(d.key), 'kcal'); });
    const weekKcal = totals.reduce(function (a, b) { return a + b; }, 0);
    const target = goal();
    const max = Math.max(target, Math.max.apply(null, totals), 1);
    const goalPct = Math.min(98, target / max * 100);
    els.dietWeekTotal.innerHTML = weekKcal + ' kcal <span>· 目标 ' + target + ' · 日均 ' + Math.round(weekKcal / 7) + ' kcal</span>';
    els.dietWeekChart.innerHTML = week.map(function (d, i) {
      const total = totals[i];
      const h = total ? Math.max(4, Math.round(total / max * 100)) : 0;
      const cls = ['diet-week-col'];
      if (d.key === selectedDate) cls.push('is-selected');
      if (d.key === B.todayKey()) cls.push('is-today');
      return '<button type="button" class="' + cls.join(' ') + '" data-week-date="' + d.key + '">' +
        '<span class="diet-week-bar">' + (total ? '<b>' + Math.round(total) + '</b><i style="height:' + h + '%"></i>' : '') + '</span>' +
        '<span class="diet-week-name">' + WEEK_NAMES[i] + '</span><small>' + (d.date.getMonth() + 1) + '/' + d.date.getDate() + '</small>' +
      '</button>';
    }).join('');
  }

  function render() {
    if (!initialized) return;
    renderSummary();
    renderCalendar();
    renderDay();
    renderWeek();
  }

  function selectDate(key) {
    selectedDate = key;
    const d = B.fromKey(key);
    viewMonth = new Date(d.getFullYear(), d.getMonth(), 1);
    render();
  }

  function removeFood(id) {
    const f = foods().find(function (x) { return x.id === id; });
    if (!f) return;
    const run = function () {
      B.removeFood(id);
      render();
        B.toast('已删除这一餐');
    };
    if (B.askConfirm) {
      B.askConfirm({
        title: '删除这条饮食记录？',
        text: '「' + f.name + ' · ' + Math.round(f.kcal) + ' kcal」会从饮食档案里移除，无法恢复。',
        label: '删除',
        danger: true,
        onYes: run
      });
    } else if (window.confirm('删除这条饮食记录？')) run();
  }

  function updateFoodCutoutActions() {
    const on = !!(photo && sticker && photo.cutoutUrl);
    if (els.foodEdit) els.foodEdit.hidden = !on;
    if (els.foodExport) els.foodExport.hidden = !on;
  }

  function editFoodCutout() {
    if (!photo || !photo.cutoutFull || !window.SHICANG.Editor) return;
    B.Editor.open({
      fullCanvas: photo.cutoutFull,
      originalCanvas: photo.canvas,
      onApply: function (edited) {
        photo.cutoutFull = edited;
        photo.cutoutUrl = B.ImageTools.png(B.ImageTools.center(edited));
        stickerUrl = photo.cutoutUrl;
        els.foodPreviewImg.src = photo.cutoutUrl;
        els.foodRecog.textContent = '精修已应用 · 透明底 PNG';
        updateFoodCutoutActions();
      }
    });
  }

  function init() {
    if (initialized) return;
    initialized = true;
    els = {
      view: document.querySelector('.view-diet'),
      dietSummary: document.getElementById('dietSummary'),
      dietMonthLabel: document.getElementById('dietMonthLabel'),
      dietCalendar: document.getElementById('dietCalendar'),
      dietDayPanel: document.getElementById('dietDayPanel'),
      dietWeekChart: document.getElementById('dietWeekChart'),
      dietWeekTotal: document.getElementById('dietWeekTotal'),
      prev: document.getElementById('dietPrev'),
      next: document.getElementById('dietNext'),
      today: document.getElementById('dietToday'),
      foodModal: document.getElementById('foodModal'),
      foodStageEmpty: document.getElementById('foodStageEmpty'),
      foodStagePreview: document.getElementById('foodStagePreview'),
      foodPhotoInput: document.getElementById('foodPhotoInput'),
      foodDrop: document.getElementById('foodDrop'),
      foodManualBtn: document.getElementById('foodManualBtn'),
      foodPreviewImg: document.getElementById('foodPreviewImg'),
      foodRecog: document.getElementById('foodRecog'),
      foodStickerToggle: document.getElementById('foodStickerToggle'),
      foodRechoose: document.getElementById('foodRechoose'),
      foodEdit: document.getElementById('foodEdit'),
      foodExport: document.getElementById('foodExport'),
      foodSelect: document.getElementById('foodSelect'),
      foodName: document.getElementById('foodName'),
      foodPortions: document.getElementById('foodPortions'),
      foodPortionLabel: document.getElementById('foodPortionLabel'),
      foodKcal: document.getElementById('foodKcal'),
      foodCarbs: document.getElementById('foodCarbs'),
      foodProtein: document.getElementById('foodProtein'),
      foodFat: document.getElementById('foodFat'),
      foodFiber: document.getElementById('foodFiber'),
      foodSugar: document.getElementById('foodSugar'),
      foodSodium: document.getElementById('foodSodium'),
      foodMeal: document.getElementById('foodMeal'),
      foodDate: document.getElementById('foodDate'),
      foodTime: document.getElementById('foodTime'),
      foodNote: document.getElementById('foodNote'),
      saveFood: document.getElementById('saveFood')
    };
    if (!els.foodModal) return;
    els.foodSelect.innerHTML = B.FOODS.map(function (f) {
      return '<option value="' + f.key + '">' + f.name + '</option>';
    }).join('');
    els.foodDate.max = B.todayKey();
    els.foodPhotoInput.addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) useFoodFile(e.target.files[0]);
    });
    els.foodRechoose.addEventListener('click', function () { els.foodPhotoInput.click(); });
    if (els.foodEdit) els.foodEdit.addEventListener('click', editFoodCutout);
    if (els.foodExport) els.foodExport.addEventListener('click', function () {
      if (photo && photo.cutoutUrl) B.ImageTools.download(photo.cutoutUrl, '时藏-食物抠图.png');
    });
    els.foodManualBtn.addEventListener('click', function () {
      els.foodRecog.textContent = '手动记录 · 选择食物，填写份量即可';
      els.foodName.focus();
    });
    els.foodSelect.addEventListener('change', function () { applyFood(els.foodSelect.value, portion); });
    els.foodPortions.addEventListener('click', function (e) {
      const b = e.target.closest('[data-portion]');
      if (!b) return;
      applyFood(currentKey, Number(b.dataset.portion), true);
    });
    els.foodStickerToggle.addEventListener('change', function () {
      sticker = els.foodStickerToggle.checked;
      processSticker();
    });
    els.saveFood.addEventListener('click', saveFood);
    els.foodModal.addEventListener('click', function (e) {
      if (e.target.closest('[data-close-food]')) closeFood();
    });
    els.dietCalendar.addEventListener('click', function (e) {
      const b = e.target.closest('[data-date]');
      if (b) selectDate(b.dataset.date);
    });
    els.dietDayPanel.addEventListener('click', function (e) {
      const del = e.target.closest('[data-remove-food]');
      if (del) removeFood(del.dataset.removeFood);
    });
    els.dietWeekChart.addEventListener('click', function (e) {
      const b = e.target.closest('[data-week-date]');
      if (b) selectDate(b.dataset.weekDate);
    });
    els.prev.addEventListener('click', function () {
      viewMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1);
      selectedDate = B.dateKey(viewMonth);
      render();
    });
    els.next.addEventListener('click', function () {
      viewMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1);
      selectedDate = B.dateKey(viewMonth);
      render();
    });
    els.today.addEventListener('click', function () {
      selectedDate = B.todayKey();
      viewMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
      render();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && els.foodModal.classList.contains('is-open')) closeFood();
    });
    render();
  }

  B.Diet = {
    init: init,
    open: openFood,
    close: closeFood,
    render: render,
    refresh: function () { if (initialized) render(); },
    onShow: function () { init(); render(); },
    selectedDate: function () { return selectedDate; }
  };
})();
