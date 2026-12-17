/* Fifteen small slips. Not fate — just a different angle to look from. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});
  let els = {};
  let shaking = false;
  let currentRecord = null;
  let initialized = false;

  const SLIPS = [
    {
      id: 'yunkai', no: '〇一', grade: '上上签', gradeClass: 'top',
      title: '云开',
      poem: '云开不必问归期，风自南来水自西。你且把灯留一盏，有人星夜渡河堤。',
      read: '你所等的事，正在路上。不必催，也不必反复确认。灯留着，人就会来。',
      yi: '主动联系', ji: '反复揣测'
    },
    {
      id: 'guizhou', no: '〇二', grade: '上上签', gradeClass: 'top',
      title: '归舟',
      poem: '潮落潮生各有信，归舟不系旧时津。一篙撑破江心月，满船清梦压星尘。',
      read: '你正在回到自己的节奏里。有些绕远的路，回头看都是必经之路。',
      yi: '早点回家', ji: '和过去较劲'
    },
    {
      id: 'shiguang', no: '〇三', grade: '上签', gradeClass: 'good',
      title: '拾光',
      poem: '檐下拾光三两钱，换得半日小晴天。莫嫌日子寻常过，寻常已是好因缘。',
      read: '最近的好运藏在很小的事情里：一顿热饭、一次好眠、一个没有迟到的早晨。',
      yi: '记录小事', ji: '等大事发生'
    },
    {
      id: 'chunxin', no: '〇四', grade: '上签', gradeClass: 'good',
      title: '春信',
      poem: '梅信未开先有信，东风已过第三桥。你若问春何处是，抬头柳色上眉梢。',
      read: '一个悬而未决的消息，会有一个温和的落点。别急，春信已在路上。',
      yi: '散步等风', ji: '反复催问'
    },
    {
      id: 'denghuo', no: '〇五', grade: '上签', gradeClass: 'good',
      title: '灯火',
      poem: '城南灯火接城北，总有一盏为君留。夜行不必携明月，自有微光照衣袖。',
      read: '你不是一个人。有人在意你，只是还没找到合适的方式说出口。',
      yi: '接受帮助', ji: '独自逞强'
    },
    {
      id: 'huanxing', no: '〇六', grade: '中上签', gradeClass: 'mid-good',
      title: '缓行',
      poem: '不是花开皆有时，此枝偏要晚来春。慢行三步回头看，鞋底犹存旧日尘。',
      read: '进度落后不等于方向错误。你的节奏慢一点，但每一步都算数。',
      yi: '按自己的速度', ji: '和别人比较'
    },
    {
      id: 'liubai', no: '〇七', grade: '中签', gradeClass: 'mid',
      title: '留白',
      poem: '画到山穷须留白，写到情深处便停。人间多少未竟事，都在无言一笔中。',
      read: '有些事暂时没有答案，也是一种答案。先空着，让时间落笔。',
      yi: '暂停整理', ji: '逼自己表态'
    },
    {
      id: 'houniao', no: '〇八', grade: '中签', gradeClass: 'mid',
      title: '候鸟',
      poem: '候鸟南飞不问路，只凭风里有旧温。你亦不必问归处，心之所向即家门。',
      read: '你正在寻找一种归属感。它不一定是一个地方，也可能是一种状态。',
      yi: '出门走走', ji: '困在旧地图'
    },
    {
      id: 'chencha', no: '〇九', grade: '中签', gradeClass: 'mid',
      title: '陈茶',
      poem: '陈茶半盏味偏长，旧友一封字已黄。莫道当时都错过，相逢各自带风霜。',
      read: '一段旧关系可能会重新出现。不必急着回到从前，先看看现在的你们。',
      yi: '问候旧友', ji: '重蹈覆辙'
    },
    {
      id: 'nifeng', no: '一〇', grade: '中下签', gradeClass: 'low-mid',
      title: '逆风',
      poem: '逆风时莫张满帆，且将心事压船舷。待到潮平风也软，再凭一棹过前川。',
      read: '现在不是硬碰硬的时候。收一收，不是认输，是保存力气。',
      yi: '休整蛰伏', ji: '冲动决定'
    },
    {
      id: 'wudu', no: '一一', grade: '中下签', gradeClass: 'low-mid',
      title: '雾渡',
      poem: '雾里看山山不见，渡头问水水无声。且等日高云散后，一篙撑破万重青。',
      read: '眼前的模糊不是坏事。信息还不够，先别急着下结论。',
      yi: '多问一句', ji: '脑补剧情'
    },
    {
      id: 'fengchun', no: '一二', grade: '上签', gradeClass: 'good',
      title: '逢春',
      poem: '旧雪消时新草动，故人归处小桃红。人间若有重逢日，不在街头在梦中。',
      read: '你惦记的事，会以另一种形式回来。可能不是原样，但足够温柔。',
      yi: '放下执念', ji: '刻舟求剑'
    },
    {
      id: 'youfeng', no: '一三', grade: '上上签', gradeClass: 'top',
      title: '有风',
      poem: '长街忽有风来处，吹落肩头一段尘。莫问此风何处去，它曾路过你的春。',
      read: '一个久违的转机正在靠近。保持你现在的样子就好，不必刻意准备。',
      yi: '出门尝试', ji: '临时退缩'
    },
    {
      id: 'zhonghua', no: '一四', grade: '中签', gradeClass: 'mid',
      title: '种花',
      poem: '种花不必问花期，浇水且看日头低。他人园中开满树，你的根在土里。',
      read: '你正在做一件短期内看不到结果的事。它有用，只是还没到开花的时候。',
      yi: '继续浇水', ji: '急着比较'
    },
    {
      id: 'xiejiao', no: '一五', grade: '下签', gradeClass: 'low',
      title: '歇脚',
      poem: '山路走到云深处，不妨坐看一场雾。来时脚印被苔没，去路自有月招呼。',
      read: '这不是一支坏签。它只是提醒你：停下不丢人，休息也是行程的一部分。',
      yi: '好好睡觉', ji: '硬撑到底'
    }
  ];

  function byId(id) { return SLIPS.find(function (s) { return s.id === id; }) || SLIPS[0]; }

  function todayCount() {
    const day = B.todayKey();
    return (B.state.fortunes || []).filter(function (f) { return B.dateKey(f.ts) === day; }).length;
  }

  function historyHTML() {
    const list = (B.state.fortunes || []).slice(0, 8);
    if (!list.length) {
      return '<div class="fortune-history-empty">还没有求过签。<br>心里那件拿不定主意的小事，可以先放下了。</div>';
    }
    return list.map(function (f) {
      const slip = byId(f.slipId);
      return '<button type="button" class="fortune-mini" data-fortune="' + f.id + '">' +
        '<span class="fm-top"><span class="fm-grade">' + slip.grade + '</span><span class="fm-title">' + slip.title + '</span>' +
        '<span class="fm-date">' + B.dateDot(f.ts) + '</span></span>' +
        '<p>' + slip.read + '</p></button>';
    }).join('');
  }

  function render() {
    const n = todayCount();
    els.todayCount.textContent = n;
    els.history.innerHTML = historyHTML();
    if (!shaking) {
      if (!n) els.hint.textContent = '闭上眼睛，想一件最近拿不定主意的小事。';
      else if (n === 1) els.hint.textContent = '今天已经求过一签。同一件事，只信第一签。';
      else els.hint.textContent = '今天已经求了 ' + n + ' 签。心诚则灵，也别太贪心。';
    }
  }

  function slipHTML(slip, record, isNew) {
    const poem = slip.poem.split(/[，。]/).filter(Boolean).map(function (line) {
      return '<span>' + line + '</span>';
    }).join('');
    const kept = record && record.kept;
    return '<div class="slip' + (isNew ? ' slip-reveal' : '') + '">' +
      '<div class="slip-top"><span>SHICANG · FORTUNE</span><span class="slip-no">第 ' + slip.no + ' 签</span></div>' +
      '<div class="slip-grade">' + slip.grade + '</div>' +
      '<h2 class="slip-title" id="fortuneTitle">' + slip.title + '</h2>' +
      '<p class="slip-sub">心诚则灵 · 仅供参考</p>' +
      '<div class="slip-poem">' + poem + '</div>' +
      '<p class="slip-read">' + slip.read + '</p>' +
      '<div class="slip-tags"><span><b>宜</b>' + slip.yi + '</span><span><b>忌</b>' + slip.ji + '</span></div>' +
      '<div class="slip-actions">' +
        (record ? '<button class="btn' + (kept ? '' : ' primary') + '" data-keep="' + record.id + '"' + (kept ? ' disabled' : '') + '>' + (kept ? '<svg><use href="#i-check"/></svg>已收进档案' : '收进档案') + '</button>' : '') +
        '<button class="btn" data-again="1">再求一签</button>' +
      '</div>' +
      '<div class="slip-seal"><svg><use href="#i-hourglass"/></svg><span>藏签</span></div>' +
      '</div>';
  }

  function openModal(record, isNew) {
    currentRecord = record;
    const slip = byId(record.slipId);
    els.result.innerHTML = slipHTML(slip, record, isNew);
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeModal() {
    els.modal.classList.remove('is-open');
    els.modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    currentRecord = null;
  }

  function draw() {
    if (shaking) return;
    shaking = true;
    els.drawBtn.disabled = true;
    els.hint.textContent = '签筒正在响。别急，听它说完。';
    els.tube.classList.add('is-shaking');
    if (B.sound) B.sound('shake');
    setTimeout(function () {
      els.tube.classList.remove('is-shaking');
      const slip = B.pick(SLIPS);
      const record = { id: B.uid(), slipId: slip.id, ts: new Date().toISOString(), kept: false };
      B.state.fortunes.unshift(record);
      if (B.state.fortunes.length > 50) B.state.fortunes = B.state.fortunes.slice(0, 50);
      B.save();
      shaking = false;
      els.drawBtn.disabled = false;
      render();
      els.hint.textContent = '签文已出。看完就放下吧。';
      openModal(record, true);
      document.dispatchEvent(new CustomEvent('shicang:changed'));
    }, 1380);
  }

  function init() {
    if (initialized) return;
    initialized = true;
    els = {
      tube: document.getElementById('signTube'),
      drawBtn: document.getElementById('drawBtn'),
      hint: document.getElementById('fortuneHint'),
      todayCount: document.getElementById('fortuneTodayCount'),
      history: document.getElementById('fortuneHistory'),
      result: document.getElementById('fortuneResult'),
      modal: document.getElementById('fortuneModal')
    };
    render();
    els.drawBtn.addEventListener('click', draw);
    els.history.addEventListener('click', function (e) {
      const b = e.target.closest('[data-fortune]');
      if (!b) return;
      const record = B.state.fortunes.find(function (f) { return f.id === b.dataset.fortune; });
      if (record) openModal(record, false);
    });
    els.modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-close-fortune]')) { closeModal(); return; }
      const keep = e.target.closest('[data-keep]');
      if (keep) {
        const record = B.state.fortunes.find(function (f) { return f.id === keep.dataset.keep; });
        if (record && !record.kept) {
          record.kept = true;
          B.save();
          openModal(record, false);
          render();
          B.toast('已收进你的数字档案');
          document.dispatchEvent(new CustomEvent('shicang:changed'));
        }
        return;
      }
      if (e.target.closest('[data-again]')) {
        closeModal();
        setTimeout(draw, 260);
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && els.modal.classList.contains('is-open')) closeModal();
    });
  }

  B.Fortune = {
    init: init,
    render: render,
    kept: function () {
      return (B.state.fortunes || []).filter(function (f) { return f.kept; }).map(function (f) {
        return Object.assign({}, f, { slip: byId(f.slipId) });
      });
    },
    slips: SLIPS
  };
})();
