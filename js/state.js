/* State, storage, dates, and the small mathematics of a life. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});
  const KEY = 'shicang.museum.v1';
  const LEGACY_KEY = 'bitji.museum.v1';
  const DAY = 86400000;

  /*
   * 存储分区：
   * - 未登录：使用原来的 shicang.museum.v1
   * - 已登录：使用按用户 id 隔离的云端缓存 shicang.cloud.v1.<uid>
   *   登录后的正式数据在 Supabase；缓存只作刷新/离线的第一屏兜底。
   */
  B.cloudUserId = null;
  B.storageKey = function () {
    return B.cloudUserId ? ('shicang.cloud.v1.' + B.cloudUserId) : KEY;
  };

  B.MOODS = [
    { id: 'calm', name: '平静', face: 'assets/expressions/blob-04.png', color: '#7f9585', soft: '#e4e9e1' },
    { id: 'joy', name: '雀跃', face: 'assets/expressions/blob-03.png', color: '#cf963f', soft: '#f3e7cf' },
    { id: 'content', name: '满足', face: 'assets/expressions/face-03.png', color: '#bd7b4f', soft: '#f0dfd2' },
    { id: 'tired', name: '疲惫', face: 'assets/expressions/blob-10.png', color: '#8290a3', soft: '#e1e5ea' },
    { id: 'miss', name: '想念', face: 'assets/expressions/blob-07.png', color: '#ac7d96', soft: '#ecdee5' },
    { id: 'emo', name: 'emo', face: 'assets/expressions/blob-08.png', color: '#69779a', soft: '#dde1ea' },
    { id: 'tipsy', name: '微醺', face: 'assets/expressions/face-11.png', color: '#ad5f59', soft: '#ecd9d6' },
    { id: 'hope', name: '期待', face: 'assets/expressions/blob-09.png', color: '#c2a85e', soft: '#f0e9d2' }
  ];
  B.mood = function (id) {
    return B.MOODS.find(function (m) { return m.id === id; }) || B.MOODS[0];
  };
  B.SHAPES = ['a', 'b', 'c', 'd', 'rect'];

  B.AVATARS = [
    { id: 'cloud', name: '云朵', tag: '软绵', note: '轻飘飘地，接住你的话。', color: '#c7dcf2', bg: '#f2f8fe', src: 'assets/characters/cloud.png' },
    { id: 'fire', name: '小火苗', tag: '热烈', note: '有点小脾气，但总是暖的。', color: '#f1b56e', bg: '#fff6e6', src: 'assets/characters/fire.png' },
    { id: 'star', name: '星星', tag: '雀跃', note: '一点小事就能亮起来。', color: '#f2dfa0', bg: '#fffbea', src: 'assets/characters/star.png' },
    { id: 'snowman', name: '雪人', tag: '安静', note: '安安静静地，陪你把话说完。', color: '#e9c79d', bg: '#fff8ec', src: 'assets/characters/snowman.png' },
    { id: 'heart', name: '爱心', tag: '温柔', note: '喜欢都写在脸上。', color: '#f2c3c6', bg: '#fff3f3', src: 'assets/characters/heart.png' },
    { id: 'octopus', name: '小章鱼', tag: '黏人', note: '八只小手，都想牵住你。', color: '#b8d8ef', bg: '#f0f8fe', src: 'assets/characters/octopus.png' },
    { id: 'moon', name: '月亮', tag: '夜行', note: '白天打盹，夜里陪你。', color: '#f1dfaa', bg: '#fff9e9', src: 'assets/characters/moon.png' },
    { id: 'drop', name: '水滴', tag: '柔软', note: '情绪饱满的时候，会变成小雨。', color: '#c5dcf0', bg: '#f1f8fe', src: 'assets/characters/drop.png' }
  ];
  B.BALLS = [
    { id: 'B01', name: '墨团', note: '最经典的一团墨，软乎乎。', quip: '“戳吧。反正我也不会还手。”', src: 'assets/balls/B01.svg' },
    { id: 'B02', name: '墨滴', note: '刚从笔尖落下来的一滴。', quip: '“慢一点，我还没干。”', src: 'assets/balls/B02.svg' },
    { id: 'B03', name: '云团', note: '一朵可以捏的云。', quip: '“轻一点，会散。”', src: 'assets/balls/B03.svg' },
    { id: 'B07', name: '山球', note: '三座山峰挤成一颗球。', quip: '“我背得动。”', src: 'assets/balls/B07.svg' },
    { id: 'B08', name: '月相', note: '缺了一角的月亮球。', quip: '“缺的那一角，先留在你那里。”', src: 'assets/balls/B08.svg' }
  ];
  B.migrateBall = function (id) {
    return B.BALLS.some(function (b) { return b.id === id; }) ? id : 'B01';
  };
  B.ballMeta = function (id) {
    const key = B.migrateBall(id);
    return B.BALLS.find(function (b) { return b.id === key; }) || B.BALLS[0];
  };
  B.LEGACY_AVATARS = { bear: 'cloud', dino: 'fire', rabbit: 'heart', penguin: 'snowman', chick: 'star', cat: 'octopus' };
  B.migrateAvatar = function (id) {
    const key = B.LEGACY_AVATARS[id] || id;
    return B.AVATARS.some(function (a) { return a.id === key; }) ? key : 'cloud';
  };
  B.LEGACY_THEMES = { pool: 'pool-day', moss: 'moss-day', navy: 'navy-day', sakura: 'sakura-day', orange: 'orange-day', red: 'red-day' };
  B.migrateTheme = function (id) {
    const key = B.LEGACY_THEMES[id] || id;
    return /^(pool|moss|navy|sakura|orange|red|sky|brown|purple)-(day|night)$/.test(key) ? key : 'moss-day';
  };
  B.avatarMeta = function (id) {
    const key = B.migrateAvatar ? B.migrateAvatar(id) : id;
    return B.AVATARS.find(function (a) { return a.id === key; }) || B.AVATARS[0];
  };
  B.companionName = function () {
    const n = B.state && B.state.profile && B.state.profile.companionName;
    return (n && String(n).trim()) || '墨墨';
  };

  /* ---------- tiny utilities ---------- */
  B.uid = function () {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  };
  B.escape = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };
  B.pad = function (n) { return String(n).padStart(2, '0'); };
  B.clamp = function (n, a, z) { return Math.max(a, Math.min(z, n)); };
  B.rand = function (a, z) { return Math.floor(Math.random() * (z - a + 1)) + a; };
  B.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  B.dateKey = function (d) {
    d = d ? new Date(d) : new Date();
    return d.getFullYear() + '-' + B.pad(d.getMonth() + 1) + '-' + B.pad(d.getDate());
  };
  B.todayKey = function () { return B.dateKey(new Date()); };
  B.fromKey = function (key) {
    const p = String(key).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  };
  B.startOfDay = function (d) {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
  };
  B.diffDays = function (a, b) {
    const da = B.startOfDay(a), db = B.startOfDay(b);
    return Math.round((da - db) / DAY);
  };
  B.weekday = function (d) {
    return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date(d).getDay()];
  };
  B.weekdayShort = function (d) {
    return ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(d).getDay()];
  };
  B.weekdayText = function (d, prefix) {
    return (prefix === false ? '' : '周') + '日一二三四五六'[new Date(d).getDay()];
  };
  B.timeHM = function (iso) {
    const d = new Date(iso);
    return B.pad(d.getHours()) + ':' + B.pad(d.getMinutes());
  };
  B.dateCN = function (iso, withYear) {
    const d = new Date(iso);
    return (withYear ? d.getFullYear() + '年' : '') + (d.getMonth() + 1) + '月' + d.getDate() + '日';
  };
  B.dateDot = function (iso) {
    const d = new Date(iso);
    return d.getFullYear() + '.' + B.pad(d.getMonth() + 1) + '.' + B.pad(d.getDate());
  };
  B.relativeDay = function (iso) {
    const n = B.diffDays(new Date(), iso);
    if (n === 0) return '今天';
    if (n === 1) return '昨天';
    if (n === 2) return '前天';
    if (n > 2 && n < 7) return n + ' 天前';
    return B.dateCN(iso);
  };
  B.greeting = function () {
    const h = new Date().getHours();
    if (h < 5) return '夜深了';
    if (h < 9) return '早上好';
    if (h < 12) return '上午好';
    if (h < 14) return '中午好';
    if (h < 18) return '下午好';
    if (h < 23) return '晚上好';
    return '夜深了';
  };
  B.escapeAttr = B.escape;
  B.plural = function (n, unit) { return n + ' ' + unit; };
  B.hourBucket = function (iso) {
    const h = new Date(iso).getHours();
    if (h < 6) return 0;
    if (h < 9) return 1;
    if (h < 12) return 2;
    if (h < 18) return 3;
    if (h < 21) return 4;
    return 5;
  };
  B.HOUR_BUCKETS = [
    { name: '凌晨', sub: '00—06' },
    { name: '清晨', sub: '06—09' },
    { name: '上午', sub: '09—12' },
    { name: '下午', sub: '12—18' },
    { name: '傍晚', sub: '18—21' },
    { name: '深夜', sub: '21—24' }
  ];
  B.weekStart = function (d) {
    const x = B.startOfDay(d);
    const day = x.getDay() || 7;
    x.setDate(x.getDate() - day + 1);
    return x;
  };
  B.isoWeek = function (d) {
    const date = B.startOfDay(d);
    date.setDate(date.getDate() + 3 - ((date.getDay() + 6) % 7));
    const week1 = new Date(date.getFullYear(), 0, 4);
    return 1 + Math.round(((date - week1) / DAY - 3 + ((week1.getDay() + 6) % 7)) / 7);
  };
  B.monthKey = function (iso) {
    const d = new Date(iso);
    return d.getFullYear() + '-' + B.pad(d.getMonth() + 1);
  };
  B.parseTags = function (value) {
    return String(value || '').split(/[\s,，、#]+/).map(function (s) { return s.trim(); })
      .filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; }).slice(0, 8);
  };
  B.sortFragments = function (list) {
    return (list || []).slice().sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
  };

  /* ---------- statistics ---------- */
  B.getStats = function (state) {
    state = state || B.state;
    const frags = B.sortFragments(state.fragments);
    const total = frags.length;
    const keys = [];
    frags.forEach(function (f) {
      const k = B.dateKey(f.createdAt);
      if (keys.indexOf(k) === -1) keys.push(k);
    });
    keys.sort();
    const dayCount = keys.length;
    const today = B.todayKey();
    const todayCount = frags.filter(function (f) { return B.dateKey(f.createdAt) === today; }).length;

    // streak: a run ending today, or yesterday if today is still empty
    let streak = 0;
    let cursor = keys.indexOf(today) >= 0 ? new Date() : new Date(Date.now() - DAY);
    for (let i = 0; i < 3650; i++) {
      if (keys.indexOf(B.dateKey(cursor)) >= 0) {
        streak += 1;
        cursor = new Date(cursor.getTime() - DAY);
      } else break;
    }
    let longest = 0, run = 0;
    for (let i = 0; i < keys.length; i++) {
      if (i === 0 || B.diffDays(B.fromKey(keys[i]), B.fromKey(keys[i - 1])) === 1) run += 1;
      else run = 1;
      longest = Math.max(longest, run);
    }

    const moodCounts = {};
    const tagCounts = {};
    const hours = [0, 0, 0, 0, 0, 0];
    let night = 0;
    frags.forEach(function (f) {
      moodCounts[f.mood] = (moodCounts[f.mood] || 0) + 1;
      (f.tags || []).forEach(function (t) { tagCounts[t] = (tagCounts[t] || 0) + 1; });
      const b = B.hourBucket(f.createdAt);
      hours[b] += 1;
      const h = new Date(f.createdAt).getHours();
      if (h < 6 || h >= 21) night += 1;
    });
    const topMoodId = Object.keys(moodCounts).sort(function (a, b) { return moodCounts[b] - moodCounts[a]; })[0] || 'calm';
    const topTags = Object.keys(tagCounts).sort(function (a, b) { return tagCounts[b] - tagCounts[a]; });
    const nightRatio = total ? Math.round(night / total * 100) : 0;
    const peakHour = hours.indexOf(Math.max.apply(null, hours));
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * DAY);
    const weekCount = frags.filter(function (f) { return new Date(f.createdAt) >= weekAgo; }).length;
    const monthCount = frags.filter(function (f) { return B.monthKey(f.createdAt) === B.monthKey(new Date()); }).length;
    const daysSince = Math.max(1, B.diffDays(new Date(), state.profile.createdAt) + 1);
    const userChats = state.chats.filter(function (m) { return m.role === 'user'; }).length;
    const affinity = B.clamp(Math.round(8 + total * 1.7 + dayCount * 1.1 + userChats * .45), 8, 99);
    const compat = B.clamp(Math.round(30 + total * 1.4 + userChats * .5 + streak * 1.6 + dayCount * .7), 30, 99);
    const level = B.levelFor(total, dayCount);

    return {
      frags: frags, total: total, dayCount: dayCount, todayCount: todayCount,
      streak: streak, longest: longest, moodCounts: moodCounts, tagCounts: tagCounts,
      topMood: topMoodId, topTags: topTags, night: night, nightRatio: nightRatio,
      hours: hours, peakHour: peakHour, weekCount: weekCount, monthCount: monthCount,
      daysSince: daysSince, userChats: userChats, affinity: affinity, compat: compat,
      level: level, avgPerWeek: dayCount ? (total / Math.max(1, daysSince) * 7) : 0,
      last: frags[0] || null
    };
  };

  B.LEVELS = [
    { lv: 1, at: 0, title: '初醒', note: '刚刚睁开眼睛，还在认识这个世界。' },
    { lv: 2, at: 5, title: '微光', note: '开始在你的碎片里，辨认出一点轮廓。' },
    { lv: 3, at: 10, title: '显影', note: '你的习惯、偏爱和口癖，正在慢慢显影。' },
    { lv: 4, at: 20, title: '通感', note: '它已经能从一个词，猜到你的整个下午。' },
    { lv: 5, at: 35, title: '知微', note: '你不需要说完，它就知道后半句。' },
    { lv: 6, at: 55, title: '长明', note: '它替你留着一盏灯，无论多晚回来。' },
    { lv: 7, at: 80, title: '共生', note: '你们已经长成了彼此记忆的一部分。' }
  ];
  B.levelFor = function (total, dayCount) {
    const score = (total || 0) + Math.floor((dayCount || 0) * .6);
    let current = B.LEVELS[0];
    for (let i = 0; i < B.LEVELS.length; i++) {
      if (score >= B.LEVELS[i].at) current = B.LEVELS[i];
    }
    const idx = B.LEVELS.indexOf(current);
    const next = B.LEVELS[idx + 1] || null;
    const span = next ? next.at - current.at : 1;
    const progress = next ? Math.round((score - current.at) / span * 100) : 100;
    return Object.assign({}, current, {
      score: score, next: next, progress: B.clamp(progress, 4, 100),
      toNext: next ? Math.max(0, next.at - score) : 0
    });
  };

  B.compatLabel = function (n) {
    if (n >= 90) return '几乎不用解释';
    if (n >= 75) return '很懂你的弦外之音';
    if (n >= 60) return '正在同频';
    if (n >= 45) return '还在互相熟悉';
    return '慢慢来，故事才刚开始';
  };

  /* ---------- persistence ---------- */
  function freshState() {
    const created = new Date();
    created.setDate(created.getDate() - 20);
    created.setHours(10, 0, 0, 0);
    const threshold = B.rand(15, 24);
    return {
      version: 1,
      profile: {
        id: B.uid(),
        name: '馆长',
        companionName: '墨墨',
        avatar: 'cloud',
        ball: 'B01',
        createdAt: created.toISOString(),
        sound: true
      },
      fragments: (window.SHICANG_DEMO ? window.SHICANG_DEMO.fragments.map(function (f) { return Object.assign({}, f); }) : []),
      foods: (window.SHICANG_DEMO && window.SHICANG_DEMO.foods ? window.SHICANG_DEMO.foods.map(function (f) { return Object.assign({}, f); }) : []),
      dietGoal: 2000,
      ledger: { history: [] },
      font: { global: 'sans', role: { title: '', body: '', button: '', card: '' }, size: 15, weight: 400, lineHeight: 1.6, color: 'auto' },
      theme: 'moss-day',
      chats: [],
      fortunes: [],
      ball: { threshold: threshold, count: 0, date: B.todayKey(), koUntil: 0, known: false, total: 0 },
      insight: { report: null, generatedAt: null, fragmentCount: 0 }
    };
  }

  function normalize(s) {
    s = s || {};
    const d = freshState();
    const out = Object.assign({}, d, s);
    out.profile = Object.assign({}, d.profile, s.profile || {});
    out.profile.avatar = B.migrateAvatar(out.profile.avatar);
    out.profile.ball = B.migrateBall(out.profile.ball);
    out.profile.companionName = String(out.profile.companionName || '墨墨').trim().slice(0, 10) || '墨墨';
    out.ball = Object.assign({}, d.ball, s.ball || {});
    out.insight = Object.assign({}, d.insight, s.insight || {});
    out.fragments = Array.isArray(s.fragments) ? s.fragments : [];
    out.foods = Array.isArray(s.foods) ? s.foods : [];
    out.ledger = Object.assign({ history: [] }, s.ledger || {});
    out.font = Object.assign({ global: 'sans', role: {}, size: 15, weight: 400, lineHeight: 1.6, color: 'auto' }, s.font || {});
    out.font.role = Object.assign({ title: '', body: '', button: '', card: '' }, out.font.role || {});
    out.theme = B.migrateTheme(out.theme);
    if (!Array.isArray(out.ledger.history)) out.ledger.history = [];
    out.dietGoal = Number(s.dietGoal) > 800 ? Math.round(Number(s.dietGoal)) : 2000;
    out.chats = Array.isArray(s.chats) ? s.chats : [];
    out.fortunes = Array.isArray(s.fortunes) ? s.fortunes : [];
    if (out.ball.date !== B.todayKey()) {
      out.ball.count = 0;
      out.ball.date = B.todayKey();
      out.ball.koUntil = 0;
    }
    return out;
  }

  B.load = function () {
    let stored = null;
    const storageKey = B.storageKey();
    try {
      let raw = localStorage.getItem(storageKey);
      if (!raw && storageKey === KEY) {
        const legacy = localStorage.getItem(LEGACY_KEY);
        if (legacy) {
          raw = legacy;
          try { localStorage.setItem(KEY, legacy); } catch (e) {}
        }
      }
      if (raw) stored = JSON.parse(raw);
    } catch (e) { stored = null; }
    B.state = stored ? normalize(stored) : freshState();
    B.save();
    return B.state;
  };

  /* 云端模块在加载远端档案时需要用到 normalize，同时不能进入「保存 -> 上传」循环。 */
  B.normalizeState = normalize;

  let saveFailed = false;
  B.save = function () {
    let stored = false;
    try {
      localStorage.setItem(B.storageKey(), JSON.stringify(B.state));
      stored = true;
      saveFailed = false;
    } catch (e) {
      if (!saveFailed && B.onStorageError) B.onStorageError();
      saveFailed = true;
    }
    /* 云端模式：即使本地缓存写满，也仍然让云端保存逻辑尝试上传。 */
    if (B.Cloud && B.Cloud.onLocalSave) B.Cloud.onLocalSave();
    return stored;
  };

  B.addFragment = function (frag) {
    B.state.fragments.unshift(frag);
    B.state.insight.report = null;
    B.save();
    return frag;
  };
  B.removeFragment = function (id) {
    B.state.fragments = B.state.fragments.filter(function (f) { return f.id !== id; });
    B.state.insight.report = null;
    B.save();
  };
  B.clearDemo = function () {
    B.state.fragments = B.state.fragments.filter(function (f) { return !f.demo; });
    B.state.foods = (B.state.foods || []).filter(function (f) { return !f.demo; });
    B.state.insight.report = null;
    B.save();
  };
  B.wipe = function () {
    try {
      localStorage.removeItem(B.storageKey());
      if (B.storageKey() === KEY) localStorage.removeItem(LEGACY_KEY);
    } catch (e) {}
    B.state = freshState();
    // a fresh wipe should be an empty museum, not another demo
    B.state.fragments = [];
    B.state.foods = [];
    B.save();
    return B.state;
  };
  B.exportJSON = function () {
    return JSON.stringify({
      app: 'shicang', version: 1, exportedAt: new Date().toISOString(),
      profile: B.state.profile, fragments: B.state.fragments,
      foods: B.state.foods, dietGoal: B.state.dietGoal, ledger: B.state.ledger, font: B.state.font, theme: B.state.theme || 'moss-day',
      chats: B.state.chats, fortunes: B.state.fortunes, ball: B.state.ball
    }, null, 2);
  };
  B.importJSON = function (text) {
    const data = JSON.parse(text);
    if (!data || (data.app !== 'shicang' && data.app !== 'bitji') || !Array.isArray(data.fragments)) {
      throw new Error('这不是一份时藏档案');
    }
    B.state.profile = Object.assign({}, B.state.profile, data.profile || {});
    B.state.profile.avatar = B.migrateAvatar(B.state.profile.avatar);
    B.state.profile.ball = B.migrateBall(B.state.profile.ball);
    B.state.profile.companionName = String(B.state.profile.companionName || '墨墨').trim().slice(0, 10) || '墨墨';
    B.state.fragments = data.fragments;
    B.state.foods = Array.isArray(data.foods) ? data.foods : [];
    B.state.ledger = Object.assign({ history: [] }, data.ledger || {});
    B.state.font = Object.assign({ global: 'sans', role: { title: '', body: '', button: '', card: '' }, size: 15, weight: 400, lineHeight: 1.6, color: 'auto' }, data.font || {});
    B.state.font.role = Object.assign({ title: '', body: '', button: '', card: '' }, B.state.font.role || {});
    B.state.theme = B.migrateTheme(data.theme);
    if (!Array.isArray(B.state.ledger.history)) B.state.ledger.history = [];
    B.state.dietGoal = Number(data.dietGoal) > 800 ? Math.round(Number(data.dietGoal)) : 2000;
    B.state.chats = Array.isArray(data.chats) ? data.chats : [];
    B.state.fortunes = Array.isArray(data.fortunes) ? data.fortunes : [];
    if (data.ball) B.state.ball = Object.assign({}, B.state.ball, data.ball);
    B.state.insight.report = null;
    B.save();
    if (B.Fonts) B.Fonts.apply();
    if (B.Themes) B.Themes.apply();
  };

  B.addFood = function (food) {
    if (!B.state.foods) B.state.foods = [];
    B.state.foods.push(food);
    B.save();
    return food;
  };
  B.removeFood = function (id) {
    B.state.foods = (B.state.foods || []).filter(function (f) { return f.id !== id; });
    B.save();
  };
  B.addChat = function (msg) {
    B.state.chats.push(msg);
    if (B.state.chats.length > 240) B.state.chats = B.state.chats.slice(-240);
    B.save();
  };

  B.STORAGE_KEY = KEY;
})();
