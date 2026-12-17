/* Life ledger: a small daily expense book that renders a receipt-style bill. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});
  const THEMES = {
    red: { src: 'assets/receipts/red.webp', ink: '#8b3c31', paper: '#fffaf4', name: '复古红' },
    green: { src: 'assets/receipts/green.webp', ink: '#3f5a4a', paper: '#fbfdf8', name: '墨绿' },
    blue: { src: 'assets/receipts/blue.webp', ink: '#354e78', paper: '#f8faff', name: '海盐蓝' },
    beige: { src: 'assets/receipts/beige.webp', ink: '#7a6551', paper: '#f7ebdb', name: '奶油米' }
  };
  const CATEGORIES = ['餐饮', '购物', '交通', '娱乐', '学习', '生活', '其他'];
  let els = {};
  let initialized = false;
  let token = 0;
  let previewTimer = null;
  let currentHistoryId = null;
  let draft = null;

  function today() { return B.todayKey(); }
  function newDraft() {
    const todayKey = today();
    return { date: todayKey, theme: 'red', items: [{ name: '', category: '餐饮', amount: '' }] };
  }
  function money(n) { return '¥ ' + (Number(n) || 0).toFixed(2); }
  function dateLabel(key) { return String(key || today()).replace(/-/g, '.'); }
  function parseItems(items) {
    return (items || []).map(function (it) {
      return { name: String(it.name || '').trim(), category: it.category || '其他', amount: Math.max(0, Number(it.amount) || 0) };
    }).filter(function (it) { return it.name || it.amount; });
  }
  function draftTotal() { return parseItems(draft.items).reduce(function (n, it) { return n + it.amount; }, 0); }

  const imageCache = {};
  function loadImage(src) {
    if (imageCache[src]) return imageCache[src];
    imageCache[src] = B.ImageTools.loadImage(src);
    return imageCache[src];
  }

  function fitText(ctx, text, maxWidth, fallback) {
    let t = String(text || fallback || '');
    if (ctx.measureText(t).width <= maxWidth) return t;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1);
    return t + '…';
  }

  function drawReceipt(canvas, entry) {
    return new Promise(function (resolve) {
      const theme = THEMES[entry.theme] || THEMES.red;
      loadImage(theme.src).then(function (img) {
        const W = 900, H = 1770;
        canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, W, H);
        const items = parseItems(entry.items);
        const total = items.reduce(function (n, it) { return n + it.amount; }, 0);

        // keep the dog/title header from the supplied receipt image, redraw the date
        ctx.save();
        ctx.fillStyle = theme.paper;
        ctx.fillRect(W * .305, H * .132, W * .32, H * .062);
        ctx.fillStyle = theme.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '500 34px "Songti SC","STSong",serif';
        ctx.fillText(dateLabel(entry.date), W * .465, H * .164);

        // clean paper interior
        ctx.fillStyle = theme.paper;
        ctx.fillRect(W * .085, H * .205, W * .83, H * .725);

        ctx.fillStyle = theme.ink;
        ctx.font = '600 42px "Songti SC","STSong",serif';
        ctx.textAlign = 'center';
        ctx.fillText('支 出 明 细', W / 2, H * .275);
        ctx.strokeStyle = theme.ink;
        ctx.globalAlpha = .35;
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 9]);
        ctx.beginPath();
        ctx.moveTo(W * .12, H * .305); ctx.lineTo(W * .88, H * .305);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        if (!items.length) {
          ctx.font = '500 34px "Songti SC","STSong",serif';
          ctx.fillStyle = theme.ink;
          ctx.globalAlpha = .65;
          ctx.fillText('今天还没有支出', W / 2, H * .50);
          ctx.font = '26px "PingFang SC",sans-serif';
          ctx.fillText('记下第一笔，让票据有内容。', W / 2, H * .55);
          ctx.globalAlpha = 1;
        } else {
          const shown = items.slice(0, 8);
          const rowH = H * .052;
          let y = H * .35;
          shown.forEach(function (it) {
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = theme.ink;
            ctx.font = '500 32px "Songti SC","STSong",serif';
            const name = fitText(ctx, it.name || '未命名', W * .40, '未命名');
            ctx.fillText(name, W * .13, y);
            ctx.textAlign = 'right';
            ctx.font = '500 32px Georgia,"Songti SC",serif';
            ctx.fillText(money(it.amount), W * .87, y);
            ctx.textAlign = 'left';
            ctx.font = '20px "PingFang SC",sans-serif';
            ctx.globalAlpha = .55;
            ctx.fillText('[' + it.category + ']', W * .13, y + 36);
            ctx.globalAlpha = 1;
            y += rowH;
          });
          if (items.length > 8) {
            ctx.font = '22px "PingFang SC",sans-serif';
            ctx.fillStyle = theme.ink;
            ctx.globalAlpha = .6;
            ctx.fillText('… 另有 ' + (items.length - 8) + ' 笔，已计入总计', W * .13, y + 8);
            ctx.globalAlpha = 1;
          }
        }

        ctx.textBaseline = 'middle';
        ctx.strokeStyle = theme.ink;
        ctx.globalAlpha = .4;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(W * .12, H * .765); ctx.lineTo(W * .88, H * .765); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = theme.ink;
        ctx.textAlign = 'left';
        ctx.font = '600 42px "Songti SC","STSong",serif';
        ctx.fillText('总 计', W * .13, H * .80);
        ctx.textAlign = 'right';
        ctx.font = '500 46px Georgia,"Songti SC",serif';
        ctx.fillText(money(total), W * .87, H * .80);
        ctx.textAlign = 'left';
        ctx.font = '22px "PingFang SC",sans-serif';
        ctx.globalAlpha = .6;
        ctx.fillText('共 ' + items.length + ' 笔', W * .13, H * .835);
        ctx.globalAlpha = 1;

        ctx.font = '22px "Songti SC","STSong",serif';
        ctx.fillStyle = theme.ink;
        ctx.globalAlpha = .62;
        ctx.textAlign = 'left';
        ctx.fillText('时藏 · 生活记账', W * .13, H * .925);
        ctx.textAlign = 'right';
        ctx.font = '17px "SFMono-Regular",Menlo,monospace';
        ctx.fillText('RECEIPT / ' + dateLabel(entry.date), W * .87, H * .925);
        ctx.globalAlpha = 1;
        ctx.restore();
        resolve(canvas);
      }).catch(function () { resolve(null); });
    });
  }

  function currentReceiptEntry() {
    return { date: draft.date || today(), theme: draft.theme || 'red', items: parseItems(draft.items) };
  }

  async function renderPreview() {
    if (!els.canvas) return;
    const my = ++token;
    const entry = currentReceiptEntry();
    await drawReceipt(els.canvas, entry);
    if (my !== token) return;
    const total = entry.items.reduce(function (n, it) { return n + it.amount; }, 0);
    if (els.total) els.total.textContent = money(total);
    if (els.previewMeta) els.previewMeta.textContent = entry.items.length + ' 笔 · ' + money(total);
    if (els.dateLabel) els.dateLabel.textContent = dateLabel(entry.date);
  }

  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(renderPreview, 120);
  }

  function renderItems() {
    if (!els.items) return;
    els.items.innerHTML = draft.items.map(function (it, i) {
      return '<div class="ledger-item" data-ledger-row="' + i + '">' +
        '<input class="li-name" type="text" maxlength="24" placeholder="这笔花在什么上？" value="' + B.escape(it.name || '') + '" aria-label="支出项目">' +
        '<select class="li-cat" aria-label="支出分类">' + CATEGORIES.map(function (c) { return '<option' + (c === (it.category || '其他') ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select>' +
        '<input class="li-amount" type="number" min="0" step="0.01" placeholder="0.00" value="' + B.escape(it.amount === '' ? '' : it.amount) + '" aria-label="金额">' +
        '<button type="button" class="li-remove" aria-label="删除这一笔">×</button>' +
        '</div>';
    }).join('');
  }

  function syncDraftFromInputs() {
    if (!els.items) return;
    const rows = els.items.querySelectorAll('[data-ledger-row]');
    draft.items = Array.from(rows).map(function (row) {
      return {
        name: row.querySelector('.li-name').value,
        category: row.querySelector('.li-cat').value,
        amount: row.querySelector('.li-amount').value
      };
    });
  }

  function renderHistory() {
    if (!els.history) return;
    const list = (B.state.ledger && B.state.ledger.history) || [];
    if (els.historyCount) els.historyCount.textContent = list.length + ' 张';
    if (!list.length) {
      els.history.innerHTML = '<div class="ledger-empty"><div class="empty-seal">票</div><h3>票据夹还空着。</h3><p>填几笔今天的支出，生成第一张票据。</p></div>';
      return;
    }
    els.history.innerHTML = list.map(function (e) {
      const total = parseItems(e.items).reduce(function (n, it) { return n + it.amount; }, 0);
      return '<article class="ledger-history-card" data-ledger-id="' + B.escape(e.id) + '">' +
        '<div class="ledger-thumb"><img src="' + e.image + '" alt="' + dateLabel(e.date) + ' 支出票据"></div>' +
        '<div class="ledger-history-copy"><b>' + dateLabel(e.date) + ' 支出票据</b><span>' + parseItems(e.items).length + ' 笔 · 合计 ' + money(total) + '</span></div>' +
        '<div class="ledger-history-actions"><button type="button" class="ledger-view" data-ledger-view="' + B.escape(e.id) + '">查看</button><button type="button" class="ledger-del" data-ledger-delete="' + B.escape(e.id) + '" aria-label="删除票据">×</button></div>' +
      '</article>';
    }).join('');
  }

  function openHistory(id) {
    const entry = (B.state.ledger.history || []).find(function (e) { return e.id === id; });
    if (!entry) return;
    currentHistoryId = id;
    els.detailImg.src = entry.image;
    els.detailMeta.textContent = dateLabel(entry.date) + ' · ' + parseItems(entry.items).length + ' 笔 · ' + money(parseItems(entry.items).reduce(function (n, it) { return n + it.amount; }, 0));
    els.detailImg.alt = dateLabel(entry.date) + ' 支出票据';
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeHistory() {
    els.modal.classList.remove('is-open');
    els.modal.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal.is-open')) document.body.classList.remove('modal-open');
  }

  async function downloadEntry(entry) {
    if (!entry || !entry.image) return;
    try {
      const img = await B.ImageTools.loadImage(entry.image);
      const c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      B.ImageTools.download(B.ImageTools.png(c), '时藏-账单-' + String(entry.date || '').replace(/-/g, '') + '.png');
    } catch (e) { B.toast('票据读取失败了'); }
  }

  function deleteHistory(id) {
    const entry = (B.state.ledger.history || []).find(function (e) { return e.id === id; });
    if (!entry) return;
    const run = function () {
      B.state.ledger.history = B.state.ledger.history.filter(function (e) { return e.id !== id; });
      B.save();
      renderHistory();
      closeHistory();
      B.toast('票据已删除');
    };
    if (B.askConfirm) B.askConfirm({ title: '删除这张票据？', text: '「' + dateLabel(entry.date) + ' 支出票据」将从历史记录里移除。', label: '删除', onYes: run });
    else if (window.confirm('删除这张票据？')) run();
  }

  async function generate() {
    syncDraftFromInputs();
    const items = parseItems(draft.items);
    if (!items.length) { B.toast('先记一笔支出金额吧'); return; }
    if (items.every(function (it) { return !it.amount; })) { B.toast('金额还没有填'); return; }
    const entry = {
      id: B.uid(), date: draft.date || today(), theme: draft.theme || 'red',
      items: items, total: items.reduce(function (n, it) { return n + it.amount; }, 0),
      createdAt: new Date().toISOString()
    };
    await renderPreview();
    try {
      entry.image = els.canvas.toDataURL('image/jpeg', .82);
    } catch (e) {
      B.toast('当前打开方式无法生成票据图片，请用单文件版或本地服务器打开');
      return;
    }
    if (!B.state.ledger) B.state.ledger = { history: [] };
    B.state.ledger.history.unshift(entry);
    if (B.state.ledger.history.length > 20) B.state.ledger.history.length = 20;
    B.save();
    renderHistory();
    B.toast('票据已生成，并收进历史记录');
  }

  function init() {
    if (initialized) return;
    initialized = true;
    els = {
      view: document.querySelector('.view-ledger'),
      items: document.getElementById('ledgerItems'),
      total: document.getElementById('ledgerTotal'),
      date: document.getElementById('ledgerDate'),
      dateLabel: document.getElementById('ledgerDateLabel'),
      theme: document.getElementById('ledgerTheme'),
      add: document.getElementById('ledgerAdd'),
      reset: document.getElementById('ledgerReset'),
      generate: document.getElementById('ledgerGenerate'),
      canvas: document.getElementById('ledgerCanvas'),
      download: document.getElementById('ledgerDownload'),
      previewMeta: document.getElementById('ledgerPreviewMeta'),
      history: document.getElementById('ledgerHistory'),
      historyCount: document.getElementById('ledgerHistoryCount'),
      modal: document.getElementById('ledgerModal'),
      detailImg: document.getElementById('ledgerDetailImg'),
      detailMeta: document.getElementById('ledgerDetailMeta'),
      detailDownload: document.getElementById('ledgerDetailDownload'),
      detailDelete: document.getElementById('ledgerDetailDelete'),
      focusAdd: document.getElementById('ledgerFocusAdd')
    };
    if (!els.view) return;
    draft = newDraft();
    els.date.value = draft.date;
    els.date.max = today();
    els.theme.value = draft.theme;
    els.date.addEventListener('change', function () { draft.date = els.date.value || today(); if (els.dateLabel) els.dateLabel.textContent = dateLabel(draft.date); schedulePreview(); });
    els.theme.addEventListener('change', function () { draft.theme = els.theme.value; schedulePreview(); });
    els.items.addEventListener('input', function (e) {
      if (e.target.matches('.li-amount') || e.target.matches('.li-name')) { syncDraftFromInputs(); schedulePreview(); }
    });
    els.items.addEventListener('change', function (e) {
      if (e.target.matches('.li-cat')) { syncDraftFromInputs(); schedulePreview(); }
    });
    els.items.addEventListener('click', function (e) {
      const b = e.target.closest('.li-remove');
      if (!b) return;
      const row = b.closest('[data-ledger-row]');
      const i = Number(row.dataset.ledgerRow);
      draft.items.splice(i, 1);
      if (!draft.items.length) draft.items.push({ name: '', category: '餐饮', amount: '' });
      renderItems();
      schedulePreview();
    });
    els.add.addEventListener('click', function () {
      syncDraftFromInputs();
      draft.items.push({ name: '', category: '餐饮', amount: '' });
      renderItems();
      const rows = els.items.querySelectorAll('[data-ledger-row]');
      const last = rows[rows.length - 1];
      if (last) last.querySelector('.li-name').focus();
      schedulePreview();
    });
    if (els.focusAdd) els.focusAdd.addEventListener('click', function () {
      els.items.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const first = els.items.querySelector('.li-name');
      if (first) first.focus();
    });
    els.reset.addEventListener('click', function () {
      draft = newDraft();
      els.date.value = draft.date;
      els.theme.value = draft.theme;
      els.dateLabel.textContent = dateLabel(draft.date);
      renderItems();
      renderPreview();
      B.toast('已清空表单');
    });
    els.generate.addEventListener('click', generate);
    els.download.addEventListener('click', function () {
      if (!els.canvas) return;
      try {
        B.ImageTools.download(els.canvas.toDataURL('image/png'), '时藏-今日票据-' + String(draft.date || '').replace(/-/g, '') + '.png');
      } catch (e) {
        B.toast('当前打开方式无法导出票据，请用单文件版或本地服务器打开');
      }
    });
    els.history.addEventListener('click', function (e) {
      const view = e.target.closest('[data-ledger-view]');
      if (view) { openHistory(view.dataset.ledgerView); return; }
      const del = e.target.closest('[data-ledger-delete]');
      if (del) { deleteHistory(del.dataset.ledgerDelete); return; }
      const card = e.target.closest('[data-ledger-id]');
      if (card) openHistory(card.dataset.ledgerId);
    });
    if (els.modal) {
      els.modal.addEventListener('click', function (e) {
        if (e.target.closest('[data-close-ledger]')) closeHistory();
      });
    }
    els.detailDownload.addEventListener('click', function () {
      const entry = (B.state.ledger.history || []).find(function (e) { return e.id === currentHistoryId; });
      downloadEntry(entry);
    });
    els.detailDelete.addEventListener('click', function () { if (currentHistoryId) deleteHistory(currentHistoryId); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && els.modal && els.modal.classList.contains('is-open')) closeHistory();
    });
    renderItems();
    renderHistory();
    renderPreview();
  }

  B.Ledger = {
    init: init,
    onShow: function () { init(); renderItems(); renderHistory(); renderPreview(); },
    refresh: function () { if (initialized) { renderHistory(); renderPreview(); } }
  };
})();
