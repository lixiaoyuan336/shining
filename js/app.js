/* Museum operations: routing, rendering, small rituals. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});
  const VIEWS = ['home', 'archive', 'diet', 'ledger', 'insights', 'chat', 'fortune', 'profile'];
  const TITLES = {
    home: '时藏 · 时光储藏馆',
    archive: '编年史 · 时藏',
    ledger: '生活记账 · 时藏',
    diet: '饮食档案 · 时藏',
    insights: 'AI 个性洞察 · 时藏',
    chat: '对话 · 时藏',
    fortune: '趣味占卜 · 时藏',
    profile: '数字档案 · 时藏'
  };
  let archivePeriod = 'day';
  let archiveMood = 'all';
  let archiveQuery = '';
  let confirmCallback = null;
  let promptCallback = null;
  let insightTimer = null;
  let currentFragmentId = null;
  let toastTimer = null;
  let importInput = null;

  const $ = function (id) { return document.getElementById(id); };
  function expressionSrc(id) { const e = (B.EXPRESSIONS || []).find(function (x) { return x.id === id; }); return e ? e.src : ''; }

  /* ---------------- toast + modal helpers ---------------- */
  B.toast = function (message) {
    const el = $('toast');
    el.innerHTML = '<span class="toast-dot"></span>' + B.escape(message);
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2600);
  };
  B.onStorageError = function () {
    B.toast('浏览器本地空间不足，最近一枚碎片可能没有保存');
  };

  function openModal(el) {
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }
  function closeModal(el) {
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal.is-open')) document.body.classList.remove('modal-open');
  }
  function askConfirm(opts) {
    opts = opts || {};
    $('confirmTitle').textContent = opts.title || '确认操作';
    $('confirmText').textContent = opts.text || '这一步无法撤回。';
    const btn = $('confirmYes');
    btn.textContent = opts.label || '确认';
    btn.className = 'btn ' + (opts.danger ? 'btn-danger' : 'btn-primary');
    confirmCallback = opts.onYes || null;
    openModal($('confirmModal'));
  }
  function askPrompt(opts) {
    opts = opts || {};
    $('promptTitle').textContent = opts.title || '改个名字';
    document.querySelector('.prompt-desc').textContent = opts.desc || '';
    const input = $('promptInput');
    input.value = opts.value || '';
    input.maxLength = opts.max || 12;
    input.placeholder = opts.placeholder || '';
    input.setAttribute('aria-label', opts.title || '改个名字');
    const eyebrow = document.querySelector('#promptModal .eyebrow');
    if (eyebrow) eyebrow.textContent = opts.eyebrow || 'NAME';
    promptCallback = opts.onYes || null;
    openModal($('promptModal'));
    setTimeout(function () { input.focus(); input.select(); }, 100);
  }
  function askName() {
    askPrompt({
      title: '怎么称呼你？',
      desc: '这个名字会出现在你的专属档案上。',
      value: B.state.profile.name || '馆长',
      max: 12,
      eyebrow: "CURATOR'S NAME",
      onYes: function (value) {
        const fallback = B.state.profile.name || '馆长';
        const name = value.trim().replace(/\s+/g, ' ').slice(0, 12) || fallback;
        B.state.profile.name = name;
        B.save();
        renderHome();
        renderProfile();
        B.toast('馆名已更新');
      }
    });
  }
  function askCompanionName() {
    askPrompt({
      title: '给你的馆灵起个名字',
      desc: '它会出现在首页、聊天、札记和你的档案里。最多 10 个字。',
      value: B.companionName(),
      max: 10,
      eyebrow: "COMPANION'S NAME",
      onYes: function (value) {
        const oldName = B.companionName();
        const name = value.trim().replace(/\s+/g, ' ').slice(0, 10) || oldName;
        B.state.profile.companionName = name;
        B.state.insight.report = null;
        if (oldName !== name) {
          B.state.chats.forEach(function (m) {
            if (m.role === 'ai' && m.text) m.text = m.text.split(oldName).join(name);
          });
        }
        B.save();
        applyCompanionName();
        updateAvatarElements();
        renderHome();
        renderProfile();
        B.Chat.refresh();
        if (document.body.dataset.view === 'insights') renderInsights(false);
        B.toast('它现在叫「' + name + '」');
      }
    });
  }
  function applyCompanionName() {
    const name = B.companionName();
    document.querySelectorAll('[data-companion-name]').forEach(function (el) { el.textContent = name; });
    const pet = $('pet');
    if (pet) pet.setAttribute('aria-label', '戳一戳小馆灵' + name);
    if (document.body.dataset.view === 'chat') document.title = '和' + name + '说说话 · 时藏';
    const title = $('avatarTitle');
    if (title && $('avatarModal').classList.contains('is-open')) {
      title.textContent = '今天，' + name + '想用哪个样子见你？';
    }
  }

  /* ---------------- pet ---------------- */
  let petLineIndex = 0;
  function injectPets() {
    document.querySelectorAll('[data-pet]').forEach(function (el) {
      el.innerHTML = B.currentAvatarSVG();
    });
  }
  function updateAvatarElements() {
    document.querySelectorAll('[data-pet]').forEach(function (el) {
      el.innerHTML = B.currentAvatarSVG();
    });
  }
  function renderAvatarPicker() {
    const current = B.state.profile.avatar || 'cloud';
    const title = $('avatarTitle');
    if (title) title.textContent = '今天，' + B.companionName() + '想用哪个样子见你？';
    $('avatarGrid').innerHTML = B.AVATARS.map(function (a) {
      return '<button type="button" class="avatar-option' + (a.id === current ? ' is-active' : '') + '" data-avatar-id="' + a.id + '" style="--av-bg:' + a.bg + '">' +
        '<span class="avatar-option-art">' + B.avatarSVG(a.id) + '</span>' +
        '<span class="avatar-option-copy"><b>' + a.name + '</b><small>' + a.tag + ' · ' + a.note + '</small></span>' +
        '<span class="avatar-option-check"><svg><use href="#i-check"/></svg></span>' +
        '</button>';
    }).join('');
  }
  function openAvatarPicker() {
    renderAvatarPicker();
    openModal($('avatarModal'));
  }
  function chooseAvatar(id) {
    const meta = B.avatarMeta(id);
    if (!B.AVATARS.some(function (a) { return a.id === id; })) return;
    B.state.profile.avatar = id;
    B.save();
    updateAvatarElements();
    renderAvatarPicker();
    if (document.body.dataset.view === 'profile') renderProfile();
    if (document.body.dataset.view === 'home') renderHome();
    B.Chat.refresh();
    B.toast(B.companionName() + '换成了「' + meta.name + '」');
  }
  function renderBallPicker() {
    const current = B.state.profile.ball || 'B01';
    const title = $('ballTitle');
    if (title) title.textContent = '今天，阿黑想用哪个形态陪你？';
    $('ballGrid').innerHTML = B.BALLS.map(function (b) {
      return '<button type="button" class="ball-option' + (b.id === current ? ' is-active' : '') + '" data-ball-id="' + b.id + '" aria-pressed="' + (b.id === current) + '">' +
        '<span class="avatar-option-art"><img class="avatar-svg avatar-img" src="' + b.src + '" alt="" draggable="false"></span>' +
        '<span class="avatar-option-copy"><b>' + b.name + '</b><small>' + b.note + '</small></span>' +
        '<span class="avatar-option-check"><svg><use href="#i-check"/></svg></span>' +
        '</button>';
    }).join('');
  }
  function updateBallElements() {
    const meta = B.ballMeta(B.state.profile.ball);
    const img = $('ballImage');
    const ball = $('stressBall');
    if (img) img.src = meta.src;
    if (ball) {
      ball.dataset.ball = meta.id;
      ball.setAttribute('aria-label', '戳一下解压' + meta.name + '阿黑');
    }
    const note = $('ballFormNote');
    if (note) note.textContent = meta.name + ' · ' + meta.note;
    const quip = $('ballQuip');
    if (quip) {
      const current = B.Ball && B.Ball.currentQuip ? B.Ball.currentQuip() : '';
      if (!current) quip.textContent = meta.quip;
    }
  }
  function openBallPicker() {
    renderBallPicker();
    openModal($('ballModal'));
  }
  function chooseBall(id) {
    if (!B.BALLS.some(function (b) { return b.id === id; })) return;
    const meta = B.ballMeta(id);
    B.state.profile.ball = meta.id;
    B.save();
    updateBallElements();
    renderBallPicker();
    B.toast('阿黑换成了「' + meta.name + '」');
  }

  function defaultPetLine(s) {
    const h = new Date().getHours();
    if (!s.total) return '馆里还空着。<br>要不要先留下一小块今天？';
    if (h >= 23 || h < 5) return '这么晚还没睡？<br>我陪你一会儿。';
    if (s.todayCount > 0) return '今天的那枚碎片，<br>我放在第一排了。';
    if (s.streak >= 3) return '连续 ' + s.streak + ' 天了。<br>你比你以为的更有恒心。';
    return '今天也辛苦了。<br>不用发生大事，也值得被记下。';
  }
  function petLinePool(s) {
    return [
      defaultPetLine(s),
      '你记录生活，我记录你。<br>这是我们的分工。',
      '阿黑今天已经被戳 ' + B.state.ball.count + ' 次了。<br>你还好吗？',
      '你的碎片我都收在馆里。<br>不会丢，除非你亲手删掉。',
      s.topTags[0] ? '我最近总看到「' + B.escape(s.topTags[0]) + '」。<br>它对你很重要吧。' : '给记忆贴个标签吧，<br>这样我更容易找到它们。',
      '有些日子不需要被总结。<br>留下来就已经很好。'
    ];
  }
  function petSpeak() {
    const s = B.getStats();
    const bubble = $('petBubble');
    const pool = petLinePool(s);
    petLineIndex = (petLineIndex + 1) % pool.length;
    bubble.classList.add('is-changing');
    setTimeout(function () {
      bubble.innerHTML = pool[petLineIndex];
      bubble.classList.remove('is-changing');
    }, 180);
    const wrap = document.querySelector('.pet-wrap');
    if (wrap) {
      const heart = document.createElement('span');
      heart.className = 'pet-heart';
      heart.textContent = '♥';
      wrap.appendChild(heart);
      setTimeout(function () { heart.remove(); }, 1200);
    }
  }

  /* ---------------- fragment cards ---------------- */
  function shapeClass(shape) {
    if (!shape || shape === 'rect') return 'srect';
    return 's' + shape;
  }
  function fragmentNo(id, all) {
    const i = all.findIndex(function (f) { return f.id === id; });
    return 'No.' + String(i >= 0 ? i + 1 : 1).padStart(3, '0');
  }
  function memoryCard(f, compact, all, eager) {
    const mood = B.mood(f.mood);
    const index = all.findIndex(function (x) { return x.id === f.id; });
    const media = f.src
      ? '<div class="memory-object' + (f.cutout ? ' is-cutout' : '') + '"><img src="' + B.escape(f.src) + '" alt="' + B.escape(f.caption) + '" class="' + shapeClass(f.shape) + '" decoding="async"' + (eager ? '' : ' loading="lazy"') + '></div>'
      : '<div class="memory-object text-object"><span class="quote-mark">“</span><p>' + B.escape(f.caption) + '</p></div>';
    const tags = (f.tags || []).slice(0, 2).map(function (t) { return '<span>#' + B.escape(t) + '</span>'; }).join('');
    const stickerIcons = (f.stickers || []).slice(0, 4).map(function (st) { const src = expressionSrc(st.id); return src ? '<img src="' + src + '" alt="">' : ''; }).join('');
    return '<article class="memory-card' + (compact ? ' compact' : '') + (f.src ? '' : ' is-text') + '" data-fragment="' + B.escape(f.id) + '" tabindex="0" role="button" aria-label="查看碎片：' + B.escape(f.caption) + '">' +
      '<div class="memory-art">' +
        '<span class="memory-no">' + fragmentNo(f.id, all) + '</span>' +
        (f.demo ? '<span class="memory-demo">示例</span>' : '') +
        media +
      '</div>' +
      '<p class="memory-caption">' + B.escape(f.caption) + '</p>' +
      '<div class="memory-meta">' +
        '<span class="mood-pill" title="' + mood.name + '" aria-label="' + mood.name + '"><img class="mood-face" src="' + mood.face + '" alt="' + mood.name + '"></span>' +
        '<span>' + B.relativeDay(f.createdAt) + ' · ' + B.timeHM(f.createdAt) + '</span>' +
        (stickerIcons ? '<span class="memory-stickers">' + stickerIcons + '</span>' : '') +
        (tags ? '<span class="memory-tags">' + tags + '</span>' : '') +
      '</div>' +
    '</article>';
  }
  function demoHint() {
    const fragmentCount = B.state.fragments.filter(function (f) { return f.demo; }).length;
    const foodCount = (B.state.foods || []).filter(function (f) { return f.demo; }).length;
    if (!fragmentCount && !foodCount) return '';
    const bit = [];
    if (fragmentCount) bit.push(fragmentCount + ' 枚示例碎片');
    if (foodCount) bit.push(foodCount + ' 条示例饮食');
    return '<p class="demo-hint"><span>馆内有 ' + bit.join(' 和 ') + '，帮你先熟悉这里。</span><button type="button" data-action="clear-demo">清空示例</button></p>';
  }

  /* ---------------- home ---------------- */
  function renderHome() {
    const s = B.getStats();
    const now = new Date();
    $('homeName').textContent = B.state.profile.name || '馆长';
    $('greeting').textContent = B.greeting();
    $('homeDate').textContent = B.dateDot(now) + ' · ' + B.weekday(now);
    $('homeDay').textContent = s.daysSince;
    $('todayCount').textContent = s.todayCount;
    $('todayRing').style.setProperty('--p', Math.min(100, s.todayCount * 40));
    $('sideStreak').textContent = s.streak;
    $('sideYear').textContent = new Date(B.state.profile.createdAt).getFullYear();
    $('petLevel').textContent = 'LV.' + s.level.lv;
    $('petAffinity').textContent = s.affinity + '%';
    $('petProgressBar').style.width = s.affinity + '%';
    $('petBubble').innerHTML = defaultPetLine(s);

    const all = s.frags;
    const recent = all.slice(0, 3);
    $('recentFragments').innerHTML = recent.length
      ? recent.map(function (f, i) { return memoryCard(f, false, all, i === 0); }).join('') + demoHint()
      : '<div class="memory-empty">编年史还是空的。<br><button class="btn btn-primary" data-open-capture>封存第一枚碎片</button></div>';
    updateSoundIcon();
  }

  /* ---------------- archive ---------------- */
  function moodFilterHTML() {
    const counts = B.getStats().moodCounts;
    const present = B.MOODS.filter(function (m) { return counts[m.id]; });
    return '<button class="mood-chip' + (archiveMood === 'all' ? ' is-active' : '') + '" data-mood-filter="all">全部 <b style="font-weight:400;opacity:.55">' + B.getStats().total + '</b></button>' +
      present.map(function (m) {
        return '<button class="mood-chip' + (archiveMood === m.id ? ' is-active' : '') + '" data-mood-filter="' + m.id + '" title="' + m.name + '" aria-label="' + m.name + '"><img class="mood-face" src="' + m.face + '" alt="' + m.name + '"> <b style="font-weight:400;opacity:.55">' + counts[m.id] + '</b></button>';
      }).join('');
  }

  function groupFragments(frags, period) {
    const map = new Map();
    frags.forEach(function (f) {
      const d = new Date(f.createdAt);
      let key, date, big, small, sub;
      if (period === 'week') {
        const start = B.weekStart(d);
        key = B.dateKey(start);
        date = start;
        const week = B.isoWeek(start);
        const end = new Date(start.getTime() + 6 * 86400000);
        big = 'W' + week;
        small = '周';
        sub = (start.getMonth() + 1) + '.' + B.pad(start.getDate()) + ' — ' + (end.getMonth() + 1) + '.' + B.pad(end.getDate());
      } else if (period === 'month') {
        key = B.monthKey(d);
        date = new Date(d.getFullYear(), d.getMonth(), 1);
        big = String(d.getMonth() + 1);
        small = '月';
        sub = String(d.getFullYear());
      } else if (period === 'year') {
        key = String(d.getFullYear());
        date = new Date(d.getFullYear(), 0, 1);
        big = String(d.getFullYear());
        small = '';
        sub = 'YEAR IN REVIEW';
      } else {
        key = B.dateKey(d);
        date = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        const ago = B.diffDays(new Date(), date);
        big = String(d.getDate());
        small = (d.getMonth() + 1) + '月';
        sub = (ago === 0 ? '今天 · ' : ago === 1 ? '昨天 · ' : ago === 2 ? '前天 · ' : '') + B.weekday(d);
      }
      if (!map.has(key)) map.set(key, { key: key, date: date, big: big, small: small, sub: sub, items: [] });
      map.get(key).items.push(f);
    });
    return Array.from(map.values()).sort(function (a, b) { return b.date - a.date; });
  }

  function renderArchive() {
    const s = B.getStats();
    $('archiveTotal').textContent = s.total;
    $('archiveDays').textContent = s.dayCount;
    $('moodFilter').innerHTML = moodFilterHTML();

    const q = archiveQuery.trim().toLowerCase();
    let list = s.frags.filter(function (f) {
      if (archiveMood !== 'all' && f.mood !== archiveMood) return false;
      if (!q) return true;
      const mood = B.mood(f.mood).name.toLowerCase();
      return (f.caption || '').toLowerCase().indexOf(q) >= 0 ||
        (f.tags || []).join(' ').toLowerCase().indexOf(q) >= 0 ||
        mood.indexOf(q) >= 0 || B.dateCN(f.createdAt, true).indexOf(q) >= 0;
    });

    const body = $('archiveBody');
    if (!list.length) {
      if (!s.total) {
        body.innerHTML = '<div class="archive-empty"><div class="empty-seal">空</div><h3>编年史还空着。</h3><p>从今天开始，把生活一枚一枚收进来。</p><button class="btn btn-primary" data-open-capture>封存第一枚碎片</button></div>';
      } else {
        body.innerHTML = '<div class="archive-empty"><div class="empty-seal">寻</div><h3>没有找到符合条件的碎片。</h3><p>换个关键词，或者把筛选放宽一点。</p><button class="btn btn-ghost" data-clear-filters>清除筛选</button></div>';
      }
      return;
    }

    const groups = groupFragments(list, archivePeriod);
    body.innerHTML = groups.map(function (g) {
      return '<section class="timeline-group ' + archivePeriod + '">' +
        '<div class="timeline-date">' +
          '<div class="t-day">' + g.big + (g.small ? '<small>' + g.small + '</small>' : '') + '</div>' +
          '<div class="t-week">' + g.sub + '</div>' +
          '<div class="t-count">' + g.items.length + ' 枚碎片</div>' +
        '</div>' +
        '<div class="timeline-fragments">' + g.items.map(function (f) { return memoryCard(f, true, s.frags); }).join('') + '</div>' +
      '</section>';
    }).join('') +
    '<p class="archive-note">共 ' + list.length + ' 枚碎片 · 按' + ({ day: '日', week: '周', month: '月', year: '年' }[archivePeriod]) + '排列</p>';
  }

  /* ---------------- insights ---------------- */
  function insightLoading(force) {
    return '<div class="insight-loading reveal"><div class="loading-orb"></div>' +
      '<p>' + (force ? '正在重新翻阅你的碎片…' : '正在显影你的生活…') + '</p>' +
      '<small>比对时间、情绪、关键词与那些反复出现的小事</small></div>';
  }
  function renderInsights(force) {
    const body = $('insightsBody');
    const s = B.getStats();
    if (!s.total) {
      body.innerHTML = B.Insights.render(B.state, null);
      return;
    }
    const existing = B.state.insight.report;
    if (!force && existing && existing.fragmentCount === s.total) {
      body.innerHTML = B.Insights.render(B.state, existing);
      return;
    }
    body.innerHTML = insightLoading(force);
    clearTimeout(insightTimer);
    const btn = $('regenInsight');
    btn.disabled = true;
    insightTimer = setTimeout(function () {
      const report = B.Insights.ensure(B.state, force);
      body.innerHTML = B.Insights.render(B.state, report);
      btn.disabled = false;
    }, force ? 950 : 620);
  }

  /* ---------------- profile ---------------- */
  function renderProfile() {
    const s = B.getStats();
    const p = B.state.profile;
    const created = new Date(p.createdAt);
    const no = 'SC-' + created.getFullYear() + B.pad(created.getMonth() + 1) + B.pad(created.getDate());
    const chats = s.userChats;
    const obs = B.clamp(16 + s.total * 3 + s.dayCount * 2, 8, 99);
    const emp = B.clamp(18 + chats * 6 + s.total * 2, 8, 99);
    const mem = B.clamp(15 + s.dayCount * 4 + s.total, 8, 99);
    const sync = s.compat;
    const kept = B.Fortune.kept();
    const demoCount = B.state.fragments.filter(function (f) { return f.demo; }).length +
      (B.state.foods || []).filter(function (f) { return f.demo; }).length;
    const sizeKb = Math.max(1, Math.round(new Blob([JSON.stringify(B.state)]).size / 1024));

    const traits = [
      { name: '观察力', value: obs, note: '从碎片里辨认细节' },
      { name: '共情力', value: emp, note: '接住你的情绪' },
      { name: '记性', value: mem, note: '记住你说过的话' },
      { name: '默契', value: sync, note: '不用说完也能懂' }
    ];
    const traitHTML = traits.map(function (t) {
      return '<div class="growth-row"><div><span>' + t.name + '</span><b>' + t.value + '%</b></div>' +
        '<div class="progress-track"><i style="width:' + t.value + '%"></i></div></div>';
    }).join('');

    const keptHTML = kept.length
      ? '<div class="profile-fortune-list">' + kept.slice(0, 4).map(function (f) {
          return '<div class="profile-fortune"><span class="pf-grade">' + f.slip.grade + '</span><b>' + f.slip.title + '</b>' +
            '<span class="pf-read">' + B.escape(f.slip.read) + '</span><span class="pf-date">' + B.dateDot(f.ts) + '</span></div>';
        }).join('') + '</div>'
      : '<p class="profile-empty-line">还没有收进档案的签。去求一签，如果它说中了你，就留下来。</p>';

    const tagHTML = s.topTags.length
      ? s.topTags.slice(0, 14).map(function (t) { return '<span>' + B.escape(t) + '<b>' + s.tagCounts[t] + '</b></span>'; }).join('')
      : '<span class="tag-placeholder">还没有关键词。下一次记录时，给记忆一个名字。</span>';

    $('profileBody').innerHTML =
      '<div class="profile-layout reveal">' +
        '<article class="id-card">' +
          '<div class="id-top"><span>SHICANG MUSEUM · CURATOR PASS</span><span class="id-seal" aria-hidden="true"><svg><use href="#i-hourglass"/></svg></span></div>' +
          '<div class="id-main"><div class="id-pet">' + B.petSVG() + '</div><div><div class="id-name">' + B.escape(p.name || '馆长') + '</div><div class="id-sub">馆长 / CURATOR</div></div></div>' +
          '<div class="id-meta">' +
            '<div><span>MUSEUM NO.</span><b>' + no + '</b></div>' +
            '<div><span>ESTABLISHED</span><b>' + B.dateDot(p.createdAt) + '</b></div>' +
            '<div><span>DAYS</span><b>第 ' + s.daysSince + ' 天</b></div>' +
            '<div class="id-barcode"></div>' +
          '</div>' +
        '</article>' +
        '<div class="profile-stats">' +
          '<div class="stat-cell"><span>记忆碎片</span><b>' + s.total + '<small>枚</small></b><i>所有被你留下来的瞬间</i></div>' +
          '<div class="stat-cell"><span>记录天数</span><b>' + s.dayCount + '<small>天</small></b><i>有迹可循的日子</i></div>' +
          '<div class="stat-cell"><span>连续记录</span><b>' + s.streak + '<small>天</small></b><i>最长一次是 ' + s.longest + ' 天</i></div>' +
          '<div class="stat-cell"><span>被戳次数</span><b>' + (B.state.ball.total || 0) + '<small>次</small></b><i>阿黑都记着呢</i></div>' +
        '</div>' +
      '</div>' +
      '<section class="profile-card avatar-card reveal">' +
        '<div class="profile-card-head"><div><h3>' + B.escape(B.companionName()) + '的样子</h3><p>CHOOSE A FORM · 八种形态，随时可换</p></div><span class="level-badge">' + B.avatarMeta(p.avatar).name + '</span></div>' +
        '<div class="current-avatar-row">' +
          '<div class="current-avatar-visual">' + B.currentAvatarSVG() + '</div>' +
          '<div class="current-avatar-copy"><b>' + B.escape(B.companionName()) + '<button type="button" class="name-edit-mini" data-action="edit-companion-name" aria-label="给馆灵改名" title="给馆灵改名"><svg><use href="#i-pen"/></svg></button></b><p>' + B.avatarMeta(p.avatar).name + ' · ' + B.avatarMeta(p.avatar).tag + ' · ' + B.avatarMeta(p.avatar).note + '</p></div>' +
          '<button class="btn btn-ghost" data-open-avatar><svg><use href="#i-shuffle"/></svg>更换形态</button>' +
        '</div>' +
        '<div class="avatar-mini-strip">' +
          B.AVATARS.map(function (a) {
            return '<button type="button" class="avatar-mini' + (a.id === (p.avatar || 'cloud') ? ' is-active' : '') + '" data-avatar-id="' + a.id + '" title="' + a.name + '">' +
              '<span>' + B.avatarSVG(a.id) + '</span><small>' + a.name + '</small></button>';
          }).join('') +
        '</div>' +
      '</section>' +
      '<div class="profile-split reveal">' +
        '<section class="profile-card">' +
          '<div class="profile-card-head"><div><h3>AI 成长度</h3><p>它的成长，来自被你允许看见的部分</p></div><span class="level-badge">LV.' + s.level.lv + ' · ' + s.level.title + '</span></div>' +
          traitHTML +
          '<p class="growth-foot">' + (s.level.next ? '再积累 ' + s.level.toNext + ' 点，' + B.escape(B.companionName()) + '会进入「' + s.level.next.title + '」。' + s.level.next.note : '它已经长成了很懂你的样子。但你们还可以继续。') + '</p>' +
        '</section>' +
        '<section class="profile-card">' +
          '<div class="profile-card-head"><div><h3>你们有多契合</h3><p>CHEMISTRY · 不是评分，是一种状态</p></div><span class="level-badge">' + B.compatLabel(sync) + '</span></div>' +
          '<div class="affinity-big"><b>' + sync + '<small>%</small></b><span>' + B.escape(B.companionName()) + '和你的<br>同频程度</span></div>' +
          '<div class="affinity-grid">' +
            '<div class="affinity-line"><span>记录浓度</span><b>' + B.clamp(20 + s.total * 5, 5, 99) + '%</b></div>' +
            '<div class="affinity-line"><span>对话浓度</span><b>' + B.clamp(10 + chats * 8, 5, 99) + '%</b></div>' +
            '<div class="affinity-line"><span>时间浓度</span><b>' + B.clamp(15 + s.dayCount * 5, 5, 99) + '%</b></div>' +
          '</div>' +
          '<p class="growth-foot">契合度会随着记录、对话和相处的时间慢慢变化。它不考核你，只是记录你们一起走了多远。</p>' +
        '</section>' +
      '</div>' +
      '<section class="profile-card reveal">' +
        '<div class="profile-card-head"><div><h3>你的关键词</h3><p>FROM YOUR FRAGMENTS</p></div><span class="level-badge">' + s.topTags.length + ' 个</span></div>' +
        '<div class="tags">' + tagHTML + '</div>' +
      '</section>' +
      '<section class="profile-card reveal">' +
        '<div class="profile-card-head"><div><h3>收进档案的签</h3><p>KEPT FORTUNES</p></div><span class="level-badge">' + kept.length + ' 支</span></div>' +
        keptHTML +
      '</section>' +
      '<section class="profile-card settings-card reveal">' +
        '<div class="profile-card-head"><div><h3>典藏设置</h3><p>DATA & PREFERENCES</p></div><span class="level-badge">LOCAL ONLY</span></div>' +
        '<div class="setting-row"><div><b>馆名</b><small>当前：' + B.escape(p.name || '馆长') + '</small></div><div class="row-action"><button class="btn btn-ghost" data-action="edit-name"><svg><use href="#i-pen"/></svg>修改</button></div></div>' +
        '<div class="setting-row"><div><b>馆灵名字</b><small>当前：' + B.escape(B.companionName()) + ' · 会出现在首页、聊天和札记里</small></div><div class="row-action"><button class="btn btn-ghost" data-action="edit-companion-name"><svg><use href="#i-pen"/></svg>改名</button></div></div>' +
        '<div class="setting-row"><div><b>字体与排版</b><small>全局字体、标题/正文/按钮/卡片字体、字号、字重、行高与颜色</small></div><div class="row-action"><button class="btn btn-ghost" data-open-fonts><span class="font-aa">Aa</span>调整字体</button></div></div>' +
        '<div class="setting-row"><div><b>主题配色</b><small>颗粒质感剪影插画 · 九组色系 × 昼夜 18 套，一键切换全站纸面与墨色</small></div><div class="row-action"><button class="btn btn-ghost" data-open-themes><svg><use href="#i-palette"/></svg>选择主题</button></div></div>' +
        '<div class="setting-row"><div><b>云端账号</b><small id="cloudProfileSummary">' + (B.Cloud && B.Cloud.summary ? B.escape(B.Cloud.summary()) : '未登录 · 数据只保存在本机') + '</small></div><div class="row-action"><button class="btn btn-ghost" data-open-account><svg><use href="#i-cloud"/></svg><span id="cloudProfileButtonLabel">' + (B.Cloud && B.Cloud.isSignedIn && B.Cloud.isSignedIn() ? '账号与同步' : '登录 / 注册') + '</span></button></div></div>' +
        '<div class="setting-row"><div><b>声音</b><small>阿黑的挤压声、签筒的声音</small></div><label class="toggle-pill"><input type="checkbox" id="profileSound"' + (p.sound ? ' checked' : '') + '><i></i><span>' + (p.sound ? '开启' : '关闭') + '</span></label></div>' +
        '<div class="setting-row"><div><b>导出档案</b><small>包含碎片、对话、签文与设置 · 约 ' + sizeKb + ' KB</small></div><div class="row-action"><button class="btn btn-ghost" data-action="export"><svg><use href="#i-download"/></svg>导出 JSON</button><button class="btn btn-ghost" data-action="import"><svg><use href="#i-upload"/></svg>导入</button></div></div>' +
        (demoCount ? '<div class="setting-row"><div><b>示例数据</b><small>馆内还有 ' + demoCount + ' 条示例碎片/饮食，清空后只留下你自己的记录</small></div><div class="row-action"><button class="btn btn-ghost" data-action="clear-demo">清空示例</button></div></div>' : '') +
        '<div class="setting-row"><div><b>清空所有数据</b><small>碎片、照片、对话、签文全部删除，无法恢复</small></div><div class="row-action"><button class="btn danger" data-action="wipe"><svg><use href="#i-trash"/></svg>清空博物馆</button></div></div>' +
        '<div class="setting-row"><div><b>关于数据</b><small>所有内容只保存在这台设备的浏览器里，不上传云端。清理浏览器数据会一并清除，请定期导出备份。</small></div></div>' +
      '</section>' +
      '<p class="profile-copyright">SHICANG · A PRIVATE MUSEUM OF MEMORY · 仅属于你的数字档案</p>';
  }

  /* ---------------- fragment detail ---------------- */
  function openFragment(id) {
    const f = B.state.fragments.find(function (x) { return x.id === id; });
    if (!f) return;
    currentFragmentId = id;
    const all = B.getStats().frags;
    const mood = B.mood(f.mood);
    const art = f.src
      ? '<div class="detail-object"><img src="' + B.escape(f.src) + '" alt="' + B.escape(f.caption) + '" class="' + shapeClass(f.shape) + (f.cutout ? '' : ' is-photo') + '"></div>'
      : '<div class="detail-text-art"><span>“</span><p>' + B.escape(f.caption) + '</p></div>';
    const tags = (f.tags || []).length
      ? f.tags.map(function (t) { return '<span>#' + B.escape(t) + '</span>'; }).join('')
      : '<span>未加标签</span>';
    $('fragmentDetail').innerHTML =
      '<div class="fragment-detail">' +
        '<div class="fragment-detail-art"><span class="detail-no">' + fragmentNo(f.id, all) + ' · SHICANG ARCHIVE</span>' + art + '</div>' +
        '<div class="fragment-detail-copy">' +
          '<p class="eyebrow">FRAGMENT / ' + (f.demo ? 'SAMPLE' : 'COLLECTED') + '</p>' +
          '<h2 class="detail-caption">' + B.escape(f.caption) + '</h2>' +
          '<div class="detail-rule"></div>' +
          '<div class="detail-rows">' +
            '<div class="detail-row"><span>时刻</span><b>' + B.dateCN(f.createdAt, true) + ' · ' + B.weekday(f.createdAt) + ' · ' + B.timeHM(f.createdAt) + '</b></div>' +
            '<div class="detail-row"><span>心情</span><b class="detail-mood" title="' + mood.name + '"><img class="mood-face" src="' + mood.face + '" alt="' + mood.name + '"></b></div>' +
            ((f.stickers || []).length ? '<div class="detail-row"><span>表情</span><b class="detail-stickers">' + f.stickers.map(function (st) { const src = expressionSrc(st.id); return src ? '<img src="' + src + '" alt="">' : ''; }).join('') + '</b></div>' : '') +
            '<div class="detail-row"><span>标签</span><b>' + ((f.tags || []).join(' · ') || '无') + '</b></div>' +
          '</div>' +
          '<div class="detail-tags">' + tags + '</div>' +
          '<div class="detail-actions">' +
            '<button class="btn btn-ghost" data-close-fragment>合上</button>' +
            '<button class="btn btn-ghost" data-journal="' + B.escape(f.id) + '"><svg><use href="#i-spark"/></svg>生成手绘札记</button>' +
            '<button class="btn btn-ghost detail-delete" data-delete-fragment="' + B.escape(f.id) + '"><svg><use href="#i-trash"/></svg>删除</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    openModal($('fragmentModal'));
  }

  /* ---------------- actions ---------------- */
  function clearDemo() {
    const fragments = B.state.fragments.filter(function (f) { return f.demo; }).length;
    const foods = (B.state.foods || []).filter(function (f) { return f.demo; }).length;
    const count = fragments + foods;
    if (!count) { B.toast('馆里没有示例数据了'); return; }
    askConfirm({
      title: '清空示例数据？',
      text: '会移除 ' + fragments + ' 枚示例碎片和 ' + foods + ' 条示例饮食，你自己封存的记录不会受影响。',
      label: '清空示例',
      onYes: function () {
        B.clearDemo();
        refreshEverything();
        B.toast('示例数据已清空，博物馆开始只属于你');
      }
    });
  }

  function wipeAll() {
    askConfirm({
      title: '确定要清空整座博物馆吗？',
      text: '碎片、照片、对话、签文和设置都会被删除，且无法恢复。如果只是不想看到示例，可以选择「清空示例」。',
      label: '全部删除',
      danger: true,
      onYes: function () {
        B.wipe();
        location.hash = 'home';
        refreshEverything();
        B.toast('博物馆已清空。新的故事可以开始了。');
      }
    });
  }

  function exportData() {
    try {
      const json = B.exportJSON();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '时藏-档案-' + B.dateKey(new Date()).replace(/-/g, '') + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      B.toast('档案已导出，请收好');
    } catch (e) {
      B.toast('导出失败了，再试一次');
    }
  }

  function importPrompt() {
    if (importInput) importInput.click();
  }

  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      const text = String(reader.result || '');
      askConfirm({
        title: '导入这份档案？',
        text: '导入会覆盖当前浏览器里的所有记录。如果现在的数据也重要，请先导出备份。',
        label: '覆盖并导入',
        danger: true,
        onYes: function () {
          try {
            B.importJSON(text);
            refreshEverything();
            location.hash = 'home';
            B.toast('档案已迁入，欢迎回来');
          } catch (e) {
            B.toast(e.message || '这份档案读不出来');
          }
        }
      });
    };
    reader.readAsText(file);
  }

  B.refreshEverything = refreshEverything;
  function refreshEverything() {
    B.state.insight.report = null;
    applyCompanionName();
    updateAvatarElements();
    updateBallElements();
    renderHome();
    renderArchive();
    renderProfile();
    B.Chat.refresh();
    B.Fortune.render();
    B.Ball.refresh();
    if (B.Diet) B.Diet.refresh();
    if (B.Ledger) B.Ledger.refresh();
    if (B.Fonts) B.Fonts.apply();
    if (B.Themes) B.Themes.apply();
  }

  /* ---------------- routing ---------------- */
  function activateNav(name) {
    document.querySelectorAll('.side-nav [data-nav]').forEach(function (a) {
      const on = a.dataset.nav === name;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    const tabName = (name === 'insights' || name === 'fortune' || name === 'ledger' || name === 'diet') ? 'home' : name;
    document.querySelectorAll('.tabbar [data-nav]').forEach(function (a) {
      const on = a.dataset.nav === tabName;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  function route() {
    let name = (location.hash || '#home').replace('#', '');
    if (VIEWS.indexOf(name) === -1) name = 'home';
    document.querySelectorAll('.view').forEach(function (v) {
      const on = v.dataset.view === name;
      v.hidden = !on;
      v.classList.toggle('is-active', on);
    });
    activateNav(name);
    document.title = name === 'chat' ? '和' + B.companionName() + '说说话 · 时藏' : (TITLES[name] || TITLES.home);
    document.body.dataset.view = name;
    window.scrollTo({ top: 0, behavior: 'auto' });

    if (name === 'home') renderHome();
    if (name === 'archive') renderArchive();
    if (name === 'diet' && B.Diet) B.Diet.onShow();
    if (name === 'ledger' && B.Ledger) B.Ledger.onShow();
    if (name === 'insights') renderInsights(false);
    if (name === 'chat') B.Chat.onShow();
    if (name === 'fortune') B.Fortune.render();
    if (name === 'profile') renderProfile();
  }

  function go(name, focusBall) {
    if (location.hash === '#' + name) {
      route();
    } else {
      location.hash = name;
    }
    if (focusBall) {
      setTimeout(function () {
        const target = document.querySelector('.ball-exhibit');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 260);
    }
  }

  /* ---------------- bindings ---------------- */
  function updateSoundIcon() {
    const btn = $('soundToggleMobile');
    if (!btn) return;
    const on = !!(B.state && B.state.profile.sound);
    const use = btn.querySelector('use');
    if (use) use.setAttribute('href', on ? '#i-sound' : '#i-mute');
    btn.setAttribute('aria-label', on ? '关闭声音' : '打开声音');
  }

  function bind() {
    document.addEventListener('click', function (e) {
      const capture = e.target.closest('[data-open-capture]');
      if (capture) { B.Capture.open(); return; }
      if (e.target.closest('[data-open-food]')) { if (B.Diet) B.Diet.open(); return; }
      if (e.target.closest('[data-open-fonts]')) { if (B.Fonts) B.Fonts.open(); return; }
      if (e.target.closest('[data-open-themes]')) { if (B.Themes) B.Themes.open(); return; }
      if (e.target.closest('[data-open-avatar]')) { openAvatarPicker(); return; }
      const avatarOpt = e.target.closest('[data-avatar-id]');
      if (avatarOpt) { chooseAvatar(avatarOpt.dataset.avatarId); return; }
      if (e.target.closest('[data-close-avatar]')) { closeModal($('avatarModal')); return; }
      if (e.target.closest('[data-open-ball]')) { openBallPicker(); return; }
      const ballOpt = e.target.closest('[data-ball-id]');
      if (ballOpt) { chooseBall(ballOpt.dataset.ballId); return; }
      if (e.target.closest('[data-close-ball]')) { closeModal($('ballModal')); return; }
      const journalBtn = e.target.closest('[data-journal]');
      if (journalBtn) {
        closeModal($('fragmentModal'));
        if (B.Journal) B.Journal.open(journalBtn.dataset.journal);
        return;
      }
      if (e.target.closest('[data-journal-latest]')) {
        const latest = B.getStats().frags[0];
        if (!latest) { B.toast('先封存一枚碎片，再来做札记'); return; }
        if (B.Journal) B.Journal.open(latest.id);
        return;
      }
      const goEl = e.target.closest('[data-go]');
      if (goEl) { go(goEl.dataset.go, goEl.dataset.focusBall === 'true'); return; }
      const frag = e.target.closest('[data-fragment]');
      if (frag) { openFragment(frag.dataset.fragment); return; }
      const closeFrag = e.target.closest('[data-close-fragment]');
      if (closeFrag) { closeModal($('fragmentModal')); return; }
      const del = e.target.closest('[data-delete-fragment]');
      if (del) {
        const id = del.dataset.deleteFragment;
        const f = B.state.fragments.find(function (x) { return x.id === id; });
        if (!f) return;
        askConfirm({
          title: '删除这枚碎片？',
          text: '「' + (f.caption.length > 28 ? f.caption.slice(0, 28) + '…' : f.caption) + '」会从编年史里消失，无法恢复。',
          label: '删除',
          danger: true,
          onYes: function () {
            B.removeFragment(id);
            closeModal($('fragmentModal'));
            refreshEverything();
            B.toast('碎片已移出编年史');
          }
        });
        return;
      }
      const action = e.target.closest('[data-action]');
      if (action) {
        const a = action.dataset.action;
        if (a === 'clear-demo') clearDemo();
        if (a === 'edit-name') askName();
        if (a === 'edit-companion-name') askCompanionName();
        if (a === 'export') exportData();
        if (a === 'import') importPrompt();
        if (a === 'wipe') wipeAll();
        return;
      }
      if (e.target.closest('[data-regen-insight]')) {
        renderInsights(true);
        return;
      }
      if (e.target.closest('[data-clear-filters]')) {
        archiveMood = 'all';
        archiveQuery = '';
        $('archiveSearch').value = '';
        renderArchive();
        return;
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest && e.target.closest('.memory-card');
      if (card && e.target === card) { e.preventDefault(); openFragment(card.dataset.fragment); }
    });

    document.querySelectorAll('[data-nav]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (location.hash === a.getAttribute('href')) {
          e.preventDefault();
          route();
        }
      });
    });

    const pet = $('pet');
    if (pet) {
      pet.addEventListener('click', petSpeak);
      pet.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); petSpeak(); }
      });
    }

    const periodTabs = $('periodTabs');
    if (periodTabs) {
      periodTabs.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-period]');
        if (!btn) return;
        archivePeriod = btn.dataset.period;
        periodTabs.querySelectorAll('button').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        renderArchive();
      });
    }
    const search = $('archiveSearch');
    if (search) {
      let st = null;
      search.addEventListener('input', function () {
        clearTimeout(st);
        st = setTimeout(function () { archiveQuery = search.value; renderArchive(); }, 140);
      });
    }
    const moodFilter = $('moodFilter');
    if (moodFilter) {
      moodFilter.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-mood-filter]');
        if (!btn) return;
        archiveMood = btn.dataset.moodFilter;
        renderArchive();
      });
    }

    $('regenInsight').addEventListener('click', function () {
      renderInsights(true);
    });

    $('editNameBtn').addEventListener('click', askName);

    $('confirmYes').addEventListener('click', function () {
      const cb = confirmCallback;
      confirmCallback = null;
      closeModal($('confirmModal'));
      if (cb) cb();
    });
    document.querySelectorAll('[data-close-confirm]').forEach(function (el) {
      el.addEventListener('click', function () { confirmCallback = null; closeModal($('confirmModal')); });
    });
    $('promptYes').addEventListener('click', function () {
      const cb = promptCallback;
      promptCallback = null;
      closeModal($('promptModal'));
      if (cb) cb($('promptInput').value);
    });
    document.querySelectorAll('[data-close-prompt]').forEach(function (el) {
      el.addEventListener('click', function () { promptCallback = null; closeModal($('promptModal')); });
    });
    $('promptInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); $('promptYes').click(); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if ($('fragmentModal').classList.contains('is-open')) closeModal($('fragmentModal'));
        if ($('avatarModal').classList.contains('is-open')) closeModal($('avatarModal'));
        if ($('ballModal') && $('ballModal').classList.contains('is-open')) closeModal($('ballModal'));
        if ($('confirmModal').classList.contains('is-open')) { confirmCallback = null; closeModal($('confirmModal')); }
        if ($('promptModal').classList.contains('is-open')) { promptCallback = null; closeModal($('promptModal')); }
      }
    });
    $('fragmentModal').addEventListener('click', function (e) {
      if (e.target.closest('[data-close-fragment]')) closeModal($('fragmentModal'));
    });

    const soundBtn = $('soundToggleMobile');
    if (soundBtn) {
      soundBtn.addEventListener('click', function () {
        B.state.profile.sound = !B.state.profile.sound;
        B.save();
        updateSoundIcon();
        const cb = $('profileSound');
        if (cb) { cb.checked = B.state.profile.sound; const label = cb.closest('.toggle-pill'); if (label) label.querySelector('span').textContent = B.state.profile.sound ? '开启' : '关闭'; }
        B.toast(B.state.profile.sound ? '声音已打开' : '声音已关闭');
      });
    }
    document.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'profileSound') {
        B.state.profile.sound = e.target.checked;
        B.save();
        updateSoundIcon();
        const label = e.target.closest('.toggle-pill');
        if (label) label.querySelector('span').textContent = e.target.checked ? '开启' : '关闭';
        B.toast(e.target.checked ? '声音已打开' : '声音已关闭');
      }
      if (e.target && e.target.id === 'importFile') {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';
        handleImportFile(file);
      }
    });

    importInput = document.createElement('input');
    importInput.type = 'file';
    importInput.id = 'importFile';
    importInput.accept = '.json,application/json';
    importInput.hidden = true;
    document.body.appendChild(importInput);

    window.addEventListener('hashchange', route);
  }

  function init() {
    B.load();
    applyCompanionName();
    injectPets();
    updateBallElements();
    updateSoundIcon();
    B.askConfirm = askConfirm;
    B.Capture.init({
      onSaved: function (fragment) {
        renderHome();
        if (document.body.dataset.view === 'archive') renderArchive();
        if (document.body.dataset.view === 'profile') renderProfile();
        B.Chat.refresh();
        B.Fortune.render();
            if (B.Diet) B.Diet.refresh();
    if (B.Ledger) B.Ledger.refresh();
    if (B.Fonts) B.Fonts.apply();
    if (B.Themes) B.Themes.apply();
        B.toast('已封存第 ' + B.getStats().total + ' 枚碎片');
      }
    });
    B.Ball.init();
    B.Chat.init();
    B.Fortune.init();
    if (B.Journal) B.Journal.init();
    if (B.Editor) B.Editor.init();
    if (B.Diet) B.Diet.init();
    if (B.Ledger) B.Ledger.init();
    if (B.Fonts) B.Fonts.init();
    if (B.Themes) B.Themes.init();
    bind();
    renderHome();
    renderProfile();
    route();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
