/*
 * 时藏 · Supabase 云端账号与多端同步
 * ============================================================
 *
 * 这套代码刻意做得很“薄”，不改变原来的 localStorage 数据结构：
 *
 *   1. 未登录：B.state 仍然读写 shicang.museum.v1（原逻辑）。
 *   2. 登录后：B.state 的读写切换到 shicang.cloud.v1.<user_id> 缓存；
 *      真正的权威副本在 Supabase 表 public.shicang_states 里。
 *   3. 每次 B.save 都会在后台 debounce 后 upsert 当前整份档案：
 *      profile / fragments / foods / ledger / chats / fortunes / ball / font / theme / insight ...
 *      所以打卡、日记、饮食、账单、对话、签文和设置都在同一份云端档案里。
 *   4. 登录、刷新页面、切回页面、手动“立即同步”时会从云端拉取；
 *      打开或切回页面时如果云端有更新、本机没有未同步改动，就自动替换当前档案。
 *   5. 退出登录后回到原来那份“未登录本地档案”，不会把账号数据留在本地档案里。
 *
 * 设计取舍（也是表结构只有一张状态表的原因）：
 *   时藏当前每条记录（例如 fragment 内的照片/贴纸）本身就是一个完整 JSON，
 *   这里把“整馆”存成用户唯一的一行 JSONB。这样不会在新增字段时漏同步，
 *   也避免大量表的级联删除问题。以后要做统计查询时，可以从 JSONB 里拆视图。
 *
 * 多端冲突策略：last-write-wins，不做自动合并。
 * 如果本机登录时带有“未同步缓存”（pending 标记），会优先上传本机缓存；
 * 否则以云端档案为准。因此同一账号不要在两台设备上同时离线改同一份数据。
 *
 * 依赖：
 *   - js/supabase-config.js 里填 url / anonKey
 *   - index.html 引入 @supabase/supabase-js@2
 *   - Supabase SQL Editor 运行 supabase-schema.sql
 */
(function () {
  'use strict';

  const B = (window.SHICANG = window.SHICANG || {});
  if (B.Cloud) return; // 防止重复加载

  const TABLE = 'shicang_states';
  const SCHEMA_VERSION = 1;
  const CACHE_PREFIX = 'shicang.cloud.v1.';
  const SAVE_DELAY = 700;       // 连续操作合并成一次云端保存
  const PULL_THROTTLE = 8000;   // 切回页面时最多每 8 秒拉一次
  const CFG = window.SHICANG_SUPABASE || {};
  const SDK = window.supabase || null;

  /* ---------- 配置判定 ---------- */
  function looksLikeProjectUrl(value) {
    return typeof value === 'string' && /^https:\/\/[^\s/]+\.supabase\.co\/?$/i.test(value.trim());
  }
  function looksLikeAnonKey(value) {
    return typeof value === 'string' && value.trim().length > 30 && !/YOUR_|PASTE_|REPLACE_/i.test(value);
  }
  const hasSdk = !!(SDK && typeof SDK.createClient === 'function');
  const configured = hasSdk && looksLikeProjectUrl(CFG.url) && looksLikeAnonKey(CFG.anonKey);

  /* ---------- 运行时状态 ---------- */
  const state = {
    client: null,
    user: null,
    ready: false,
    loading: false,
    remoteLoaded: false,
    busy: false,
    suppressSave: false,
    saving: false,
    pending: false,
    dirty: false,
    status: 'local',          // local / connecting / syncing / synced / error / offline
    error: '',
    authMode: 'signin',       // signin / signup
    lastRemoteUpdatedAt: null,
    lastPullAt: 0,
    saveTimer: null,
    clientId: (B.uid ? B.uid() : ('client-' + Date.now() + '-' + Math.random().toString(36).slice(2))),
    epoch: 0
  };

  let els = {};
  let booted = false;

  /* ---------- 本地缓存/待同步标记 ---------- */
  function cacheKey(uid) { return CACHE_PREFIX + uid; }
  function pendingKey(uid) { return CACHE_PREFIX + uid + '.pending'; }
  function readCache(uid) {
    try {
      const raw = localStorage.getItem(cacheKey(uid));
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function hasPending(uid) {
    try { return localStorage.getItem(pendingKey(uid)) === '1'; } catch (e) { return false; }
  }
  function markPending() {
    if (!B.cloudUserId) return;
    try { localStorage.setItem(pendingKey(B.cloudUserId), '1'); } catch (e) {}
  }
  function clearPending() {
    if (!B.cloudUserId) return;
    try { localStorage.removeItem(pendingKey(B.cloudUserId)); } catch (e) {}
  }

  /* ---------- 状态文案 ---------- */
  function statusLabel() {
    switch (state.status) {
      case 'connecting': return '正在连接云端';
      case 'syncing': return '正在保存到云端';
      case 'synced': return '云端已同步';
      case 'error': return '同步失败';
      case 'offline': return '当前离线';
      default: return '本地模式';
    }
  }
  function summary() {
    if (!configured) return '未登录 · 云端同步未配置 · 数据只保存在本机';
    if (!state.user) return '未登录 · 数据只保存在本机';
    return '已登录 · ' + (state.user.email || '') + ' · ' + statusLabel();
  }
  function isSignedIn() { return !!state.user; }

  function normalizeError(err) {
    if (!err) return '未知错误';
    return err.message || String(err);
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  /* ---------- 表格访问 ---------- */
  async function fetchRemote(uid) {
    const res = await state.client
      .from(TABLE)
      .select('state, updated_at, schema_version')
      .eq('user_id', uid)
      .maybeSingle();
    if (res.error) throw res.error;
    return res.data || null;
  }

  /* ---------- 状态切换的“应用”动作 ---------- */
  function applyLocalState(nextState) {
    state.suppressSave = true;
    try {
      B.state = B.normalizeState(nextState);
      B.save(); // 写入当前账号的本地缓存；不会触发上传
    } finally {
      state.suppressSave = false;
    }
    if (typeof B.refreshEverything === 'function') B.refreshEverything();
    refreshUI();
  }

  function applyRemoteRow(row) {
    state.suppressSave = true;
    try {
      B.state = B.normalizeState(row.state);
      state.remoteLoaded = true;
      state.lastRemoteUpdatedAt = row.updated_at || null;
      state.dirty = false;
      state.pending = false;
      B.save();
      clearPending();
    } finally {
      state.suppressSave = false;
    }
    if (typeof B.refreshEverything === 'function') B.refreshEverything();
    setStatus('synced');
  }

  /* ---------- 上传 ---------- */
  async function pushState(opts) {
    opts = opts || {};
    if (!state.user || !state.client || !state.remoteLoaded) return false;
    if (state.saving) {
      state.pending = true;
      return false;
    }

    /* 先冻结一份快照，避免上传 await 期间用户继续操作导致状态被写坏。 */
    let snapshot;
    try { snapshot = JSON.parse(JSON.stringify(B.state)); }
    catch (e) { state.error = '当前档案无法序列化'; setStatus('error'); return false; }

    state.saving = true;
    state.pending = false;
    state.dirty = false;
    setStatus('syncing');
    const at = new Date().toISOString();
    let failed = false;

    try {
      const res = await state.client
        .from(TABLE)
        .upsert({
          user_id: state.user.id,
          state: snapshot,
          schema_version: SCHEMA_VERSION,
          client_id: state.clientId,
          updated_at: at
        }, { onConflict: 'user_id' })
        .select('updated_at')
        .maybeSingle();
      if (res.error) throw res.error;

      state.lastRemoteUpdatedAt = (res.data && res.data.updated_at) || at;
      state.error = '';
      if (state.dirty) {
        // 上传期间又有本地改动，不要清 pending；finally 会再排一次保存。
        setStatus('syncing');
      } else {
        clearPending();
        setStatus('synced');
      }
      if (!opts.silent) B.toast('已同步到云端');
      return true;
    } catch (err) {
      failed = true;
      state.dirty = true;
      markPending();
      state.error = normalizeError(err);
      setStatus('error');
      if (!opts.silent) B.toast('云端保存失败：' + state.error);
      return false;
    } finally {
      state.saving = false;
      /* 保存失败时不要立即重排，否则断网会变成无限循环；
         等 online / 手动同步 / 下一次用户操作再重试。 */
      if (!failed && (state.dirty || state.pending)) {
        state.pending = false;
        scheduleSave(0);
      }
    }
  }

  function scheduleSave(delay) {
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(function () {
      state.saveTimer = null;
      pushState({ silent: true });
    }, delay == null ? SAVE_DELAY : delay);
  }

  async function flushSave() {
    clearTimeout(state.saveTimer);
    state.saveTimer = null;
    if (!state.user || !state.remoteLoaded) return false;
    if (state.saving) {
      const started = Date.now();
      while (state.saving && Date.now() - started < 10000) await sleep(120);
      if (state.saving) return false;
    }
    if (!state.dirty) return true;
    return pushState({ silent: true });
  }

  /* B.save 每次都会调用这里；debounce 后上传。 */
  function onLocalSave() {
    if (state.suppressSave) return;
    if (!state.user) return;
    if (!state.remoteLoaded) return; // 远端还没加载时绝不盲传，避免覆盖云端
    state.dirty = true;
    markPending();
    setStatus('syncing');
    scheduleSave();
  }

  /* ---------- 拉取 ---------- */
  async function pullRemote(force) {
    if (!state.user || !state.client || state.loading) return false;
    try {
      const row = await fetchRemote(state.user.id);
      if (!row || !row.state) {
        if (force) B.toast('云端还没有档案');
        return true;
      }
      const remoteAt = Date.parse(row.updated_at) || 0;
      const lastAt = Date.parse(state.lastRemoteUpdatedAt) || 0;
      if (force || remoteAt > lastAt || !state.remoteLoaded) {
        if (row.updated_at !== state.lastRemoteUpdatedAt || force) {
          applyRemoteRow(row);
          B.toast('已从云端加载最新记录');
          return true;
        }
      }
      if (force) B.toast('云端已经是最新版本');
      return true;
    } catch (err) {
      state.error = normalizeError(err);
      setStatus('error');
      if (force) B.toast('从云端读取失败：' + state.error);
      return false;
    }
  }

  function maybePull() {
    if (!state.user || !state.remoteLoaded || state.loading || state.saving || state.dirty) return;
    if (document.visibilityState === 'hidden') return;
    if (document.querySelector('.modal.is-open')) return;
    if (Date.now() - state.lastPullAt < PULL_THROTTLE) return;
    state.lastPullAt = Date.now();
    pullRemote(false);
  }

  /* ---------- 登录态切换 ---------- */
  async function handleSession(session) {
    const user = session && session.user;
    if (!user) return;
    if (state.user && state.user.id === user.id && (state.loading || state.remoteLoaded)) return;
    if (state.loading) return;

    state.loading = true;
    const epoch = ++state.epoch;
    state.user = user;
    state.remoteLoaded = false;
    state.suppressSave = true;
    state.error = '';
    setStatus('connecting');

    const cached = readCache(user.id);
    const pendingCache = !!cached && hasPending(user.id);

    try {
      const remote = await fetchRemote(user.id);
      /* 登录请求期间如果用户已经退出/切换账号，丢弃这次远端结果。 */
      if (epoch !== state.epoch || !state.user || state.user.id !== user.id) return;
      B.cloudUserId = user.id;

      if (remote && remote.state) {
        if (pendingCache) {
          // 本机上次有没上传成功的改动：优先保留并上传本机缓存。
          B.state = B.normalizeState(cached);
          state.remoteLoaded = true;
          B.save();
          await pushState({ silent: true });
        } else {
          B.state = B.normalizeState(remote.state);
          state.lastRemoteUpdatedAt = remote.updated_at || null;
          state.remoteLoaded = true;
          state.dirty = false;
          state.pending = false;
          B.save();
          clearPending();
        }
      } else {
        // 云端还没有这一行：用本机档案初始化云端。
        B.state = B.normalizeState(cached ? cached : B.state);
        state.remoteLoaded = true;
        B.save();
        await pushState({ silent: true });
      }

      if (state.status !== 'error') {
        setStatus(state.dirty ? 'syncing' : 'synced');
      }
    } catch (err) {
      if (epoch !== state.epoch || !state.user || state.user.id !== user.id) return;
      state.error = normalizeError(err);
      B.cloudUserId = user.id;
      if (cached) {
        B.state = B.normalizeState(cached);
        B.save();
      } else {
        // 没有缓存时先把当前本机状态保存在账号缓存里，但不要覆盖云端。
        B.save();
      }
      state.remoteLoaded = false;
      state.dirty = false;
      setStatus('error');
      B.toast('云端连接失败，暂时使用本机缓存。可以稍后点「立即同步」重试。');
    } finally {
      state.suppressSave = false;
      state.loading = false;
      if (epoch === state.epoch) {
        if (typeof B.refreshEverything === 'function') B.refreshEverything();
        refreshUI();
      }
    }
  }

  function leaveAccount() {
    if (!state.user) return;
    state.epoch += 1;
    clearTimeout(state.saveTimer);
    state.saveTimer = null;
    state.user = null;
    state.remoteLoaded = false;
    state.loading = false;
    state.saving = false;
    state.pending = false;
    state.dirty = false;
    state.error = '';
    state.status = 'local';
    state.lastRemoteUpdatedAt = null;
    B.cloudUserId = null;
    B.load(); // 回到原来的未登录本地档案
    state.authMode = 'signin';
    if (els.tabs) setAuthMode('signin');
    if (typeof B.refreshEverything === 'function') B.refreshEverything();
    refreshUI();
  }

  function handleAuthEvent(event, session) {
    if (event === 'SIGNED_OUT') {
      if (state.user) leaveAccount();
      else refreshUI();
      return;
    }
    if (session && session.user) {
      if (state.user && state.user.id === session.user.id && (state.loading || state.remoteLoaded)) return;
      handleSession(session);
    }
  }

  /* ---------- 账号弹窗 ---------- */
  function setStatus(next) {
    state.status = next;
    refreshUI();
  }

  function showMessage(text, kind) {
    if (!els.message) return;
    els.message.textContent = text || '';
    els.message.className = 'account-message' + (kind ? ' is-' + kind : '');
  }

  function setAuthMode(mode) {
    state.authMode = mode === 'signup' ? 'signup' : 'signin';
    if (!els.tabs) return;
    els.tabs.querySelectorAll('[data-auth-mode]').forEach(function (btn) {
      const active = btn.dataset.authMode === state.authMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    if (els.email) els.email.autocomplete = 'email';
    if (els.password) els.password.autocomplete = state.authMode === 'signup' ? 'new-password' : 'current-password';
    updateSubmitLabel();
    if (!state.busy) showMessage('', '');
  }

  function updateSubmitLabel() {
    if (!els.submit) return;
    if (state.busy) {
      els.submit.textContent = state.authMode === 'signup' ? '正在注册…' : '正在登录…';
    } else {
      els.submit.textContent = state.authMode === 'signup' ? '注册并同步' : '登录并同步';
    }
  }

  function setBusy(busy) {
    state.busy = !!busy;
    if (els.submit) els.submit.disabled = state.busy;
    if (els.signOut) els.signOut.disabled = state.busy;
    if (els.syncNow) els.syncNow.disabled = state.busy;
    updateSubmitLabel();
    refreshUI();
  }

  function renderAccountModal() {
    if (!els.modal) return;
    const signed = !!state.user;
    const title = els.title;

    if (!configured) {
      if (title) title.textContent = '云端同步还没配置。';
      if (els.signedOut) els.signedOut.hidden = true;
      if (els.signedIn) els.signedIn.hidden = true;
      if (els.configHint) els.configHint.hidden = false;
      if (els.notice) els.notice.hidden = true;
      return;
    }

    if (els.configHint) els.configHint.hidden = true;
    if (els.signedOut) els.signedOut.hidden = signed;
    if (els.signedIn) els.signedIn.hidden = !signed;

    if (signed) {
      if (title) title.textContent = '云端账号已连接。';
      if (els.emailShown) els.emailShown.textContent = state.user.email || '（没有邮箱）';
      if (els.syncStatus) els.syncStatus.textContent = statusLabel() + (state.error ? ' · ' + state.error : '');
      if (els.notice) {
        if (state.status === 'error' && state.error) {
          els.notice.hidden = false;
          els.notice.textContent = '当前仍在使用本机缓存。联网后点「立即同步」重试；本机未同步的改动不会丢。';
        } else {
          els.notice.hidden = true;
        }
      }
    } else {
      if (title) title.textContent = '把馆藏，带到每一块屏幕。';
      if (els.notice) els.notice.hidden = true;
      updateSubmitLabel();
      if (els.tabs && !els.tabs.querySelector('[data-auth-mode].is-active')) setAuthMode('signin');
      if (els.email) els.email.autocomplete = 'email';
    }
  }

  function openAccountModal() {
    if (!els.modal) return;
    renderAccountModal();
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    if (!state.user && configured && els.email) {
      setTimeout(function () { try { els.email.focus(); } catch (e) {} }, 80);
    }
  }

  function closeAccountModal() {
    if (!els.modal) return;
    els.modal.classList.remove('is-open');
    els.modal.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal.is-open')) document.body.classList.remove('modal-open');
  }

  function translateAuthError(err) {
    const m = normalizeError(err);
    if (/invalid login credentials/i.test(m)) return '邮箱或密码不对，再试一次。';
    if (/email not confirmed/i.test(m)) return '这个邮箱还没确认。请先到邮箱点击确认链接，再回来登录。';
    if (/user already registered/i.test(m)) return '这个邮箱已经注册过了，直接登录即可。';
    if (/password should be at least/i.test(m)) return '密码至少需要 6 位。';
    if (/rate limit|too many/i.test(m)) return '操作有点频繁，等一会儿再试。';
    if (/failed to fetch|network|fetch/i.test(m)) return '网络连接失败，请检查网络后再试。';
    if (/invalid email/i.test(m)) return '邮箱格式看起来不对。';
    return m || '操作失败，请稍后再试。';
  }

  async function submitAuth(e) {
    if (e) e.preventDefault();
    if (state.busy) return;
    if (!configured) { renderAccountModal(); return; }

    const email = (els.email && els.email.value || '').trim().toLowerCase();
    const password = (els.password && els.password.value) || '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showMessage('请填写有效的邮箱地址。', 'error');
      return;
    }
    if (password.length < 6) {
      showMessage('密码至少需要 6 位。', 'error');
      return;
    }

    setBusy(true);
    showMessage(state.authMode === 'signup' ? '正在创建账号…' : '正在登录…', '');
    try {
      if (state.authMode === 'signup') {
        const opts = { email: email, password: password };
        if (/^https?:$/.test(location.protocol)) {
          opts.options = { emailRedirectTo: location.origin + location.pathname };
        }
        const res = await state.client.auth.signUp(opts);
        if (res.error) throw res.error;
        if (res.data && res.data.session) {
          showMessage('注册成功，正在加载云端档案…', 'ok');
          await handleSession(res.data.session);
          setBusy(false);
          if (els.password) els.password.value = '';
          closeAccountModal();
          B.toast('注册成功，账号已连接云端');
        } else {
          showMessage('注册成功。请到邮箱点击确认链接，然后回来登录。', 'ok');
        }
      } else {
        const res = await state.client.auth.signInWithPassword({ email: email, password: password });
        if (res.error) throw res.error;
        showMessage('登录成功，正在加载云端档案…', 'ok');
        if (res.data && res.data.session) {
          await handleSession(res.data.session);
          setBusy(false);
          if (els.password) els.password.value = '';
          closeAccountModal();
          B.toast(state.status === 'error' ? '已登录，但云端暂时没连上' : '已登录，云端档案已同步');
        }
      }
    } catch (err) {
      showMessage(translateAuthError(err), 'error');
    } finally {
      if (state.busy) setBusy(false);
    }
  }

  async function handleSignOut() {
    if (state.busy) return;
    setBusy(true);
    try {
      if (state.user && state.remoteLoaded && state.dirty) {
        const ok = await flushSave();
        if (!ok) {
          B.toast('云端保存失败；已退出登录，本机缓存会在下次登录时重试上传');
        }
      }
      if (state.client) await state.client.auth.signOut();
      if (state.user) leaveAccount();
      closeAccountModal();
      B.toast('已退出登录，回到本机档案');
    } catch (err) {
      B.toast('退出登录失败：' + normalizeError(err));
    } finally {
      if (state.busy) setBusy(false);
    }
  }

  async function syncNow() {
    if (!state.user) { openAccountModal(); return; }
    if (state.busy) return;
    setBusy(true);
    try {
      refreshUI();
      if (!state.remoteLoaded) {
        await handleSession({ user: state.user });
      } else if (state.dirty || state.pending) {
        const ok = await flushSave();
        if (ok) B.toast('已同步到云端');
        else B.toast('云端保存失败，请检查网络后再试');
      } else {
        await pullRemote(true);
      }
    } finally {
      setBusy(false);
    }
  }

  /* ---------- 侧栏、顶栏、档案文字 ---------- */
  function refreshUI() {
    const signed = !!state.user;
    const badge = signed
      ? (state.status === 'syncing' ? '保存中'
        : state.status === 'connecting' ? '连接中'
        : state.status === 'error' ? '失败'
        : state.status === 'offline' ? '离线'
        : state.status === 'synced' ? '已同步' : '已登录')
      : 'LOCAL';

    if (els.sideLabel) els.sideLabel.textContent = signed ? '云端同步' : '登录 / 云端同步';
    if (els.sideBadge) els.sideBadge.textContent = badge;
    if (els.sideBtn) {
      els.sideBtn.title = signed ? ('已登录：' + (state.user.email || '') + ' · ' + statusLabel()) : '登录 / 注册云端账号';
      els.sideBtn.dataset.status = state.status;
    }
    if (els.mobileBtn) {
      const label = signed ? ('云端账号：' + (state.user.email || '') + ' · ' + statusLabel()) : '登录 / 注册云端账号';
      els.mobileBtn.title = label;
      els.mobileBtn.setAttribute('aria-label', label);
    }

    /* 档案页里的设置行是动态渲染的；这里直接更新文字，避免状态变化时整页重绘。 */
    const ps = document.getElementById('cloudProfileSummary');
    if (ps) ps.textContent = summary();
    const pb = document.getElementById('cloudProfileButtonLabel');
    if (pb) pb.textContent = signed ? '账号与同步' : '登录 / 注册';

    if (els.modal && els.modal.classList.contains('is-open')) renderAccountModal();
  }

  /* ---------- 绑定事件 ---------- */
  function bind() {
    els = {
      modal: document.getElementById('accountModal'),
      title: document.getElementById('accountTitle'),
      notice: document.getElementById('accountNotice'),
      signedOut: document.getElementById('accountSignedOut'),
      signedIn: document.getElementById('accountSignedIn'),
      configHint: document.getElementById('accountConfigHint'),
      tabs: document.querySelector('.account-tabs'),
      form: document.getElementById('accountForm'),
      email: document.getElementById('accountEmail'),
      password: document.getElementById('accountPassword'),
      message: document.getElementById('accountMessage'),
      submit: document.getElementById('accountSubmit'),
      emailShown: document.getElementById('accountEmailShown'),
      syncStatus: document.getElementById('accountSyncStatus'),
      signOut: document.getElementById('accountSignOut'),
      syncNow: document.getElementById('accountSyncNow'),
      sideBtn: document.getElementById('sideAccountBtn'),
      sideLabel: document.getElementById('cloudSideLabel'),
      sideBadge: document.getElementById('cloudSideBadge'),
      mobileBtn: document.getElementById('mobileAccountBtn')
    };

    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-open-account]')) { openAccountModal(); return; }
      if (e.target.closest('[data-close-account]')) { closeAccountModal(); return; }
      const tab = e.target.closest('[data-auth-mode]');
      if (tab) { setAuthMode(tab.dataset.authMode); return; }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && els.modal && els.modal.classList.contains('is-open')) closeAccountModal();
    });

    if (els.form) els.form.addEventListener('submit', submitAuth);
    if (els.signOut) els.signOut.addEventListener('click', handleSignOut);
    if (els.syncNow) els.syncNow.addEventListener('click', syncNow);

    /* 没有配置时仍然保留弹窗入口，让用户看到配置说明。 */
    if (!configured) {
      renderAccountModal();
    }
  }

  /* ---------- 启动 ---------- */
  async function boot() {
    if (booted) return;
    booted = true;
    bind();
    refreshUI();
    if (!configured) return;

    try {
      state.client = SDK.createClient(CFG.url.trim().replace(/\/+$/, ''), CFG.anonKey.trim(), {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      });
    } catch (err) {
      state.error = normalizeError(err);
      B.toast('Supabase 初始化失败：' + state.error);
      refreshUI();
      return;
    }

    state.ready = true;

    /* 回调不能 await（Supabase 官方建议避免在回调里阻塞）。 */
    state.client.auth.onAuthStateChange(function (event, session) {
      handleAuthEvent(event, session);
    });

    try {
      const res = await state.client.auth.getSession();
      if (res && res.data && res.data.session) handleSession(res.data.session);
    } catch (err) {
      state.error = normalizeError(err);
      refreshUI();
    }

    window.addEventListener('online', function () {
      if (state.user) {
        if (state.saving) return;
        if (state.dirty) flushSave();
        else maybePull();
      }
    });
    window.addEventListener('offline', function () {
      if (state.user) setStatus('offline');
    });
    window.addEventListener('focus', maybePull);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') maybePull();
    });
    window.addEventListener('pagehide', function () {
      if (state.user && state.remoteLoaded && state.dirty) flushSave();
    });
  }

  /* 对外暴露：B.save 会调用 onLocalSave；B.App/账号按钮用 open。 */
  B.Cloud = {
    init: boot,
    open: openAccountModal,
    close: closeAccountModal,
    onLocalSave: onLocalSave,
    summary: summary,
    isSignedIn: isSignedIn,
    syncNow: syncNow,
    signOut: handleSignOut,
    status: function () { return state.status; },
    statusLabel: statusLabel,
    isConfigured: function () { return configured; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
