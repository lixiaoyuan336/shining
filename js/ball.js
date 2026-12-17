/* 阿黑 — the stress ball. Every person gets a different breaking point. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});
  let els = {};
  let timer = null;
  let initialized = false;
  let pressed = false;
  let lastQuip = '';

  const QUIPS = [
    '“就这？我今天心情好。”',
    '“有点感觉了。继续。”',
    '“你是不是今天不太顺？”',
    '“轻点。我也是有尊严的。”',
    '“我警告你，我快生气了。”',
    '“你戳的不是我，是你的老板。”',
    '“生活对你下手，你对我下手。”',
    '“再戳，我就把你的碎片藏起来。”',
    '“我不是情绪垃圾桶。”',
    '“忍住。我还能再忍几下。”'
  ];

  /* ---------------- tiny synth ---------------- */
  let ctx = null;
  function audio() {
    if (!B.state || !B.state.profile.sound) return null;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }
  function tone(c, type, from, to, dur, vol, when) {
    const t = c.currentTime + (when || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + .012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + .02);
  }
  function noise(c, dur, vol, cutoff) {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    const filter = c.createBiquadFilter();
    const g = c.createGain();
    filter.type = 'lowpass'; filter.frequency.value = cutoff || 900;
    g.gain.value = vol;
    src.buffer = buf; src.connect(filter); filter.connect(g); g.connect(c.destination);
    src.start();
  }
  B.sound = function (name) {
    const c = audio();
    if (!c) return;
    try {
      if (name === 'squish') { tone(c, 'sine', 190, 70, .16, .075); noise(c, .12, .03, 700); }
      else if (name === 'boing') { tone(c, 'sine', 130, 310, .1, .04); }
      else if (name === 'ko') { tone(c, 'sawtooth', 180, 48, .55, .055); tone(c, 'sine', 96, 44, .6, .07); }
      else if (name === 'wake') { tone(c, 'sine', 220, 420, .14, .05); }
      else if (name === 'shake') { noise(c, .1, .06, 1400); tone(c, 'triangle', 220, 180, .09, .04); setTimeout(function () { noise(c, .1, .05, 1200); tone(c, 'triangle', 200, 160, .1, .035); }, 150); setTimeout(function () { noise(c, .12, .05, 1000); tone(c, 'triangle', 170, 140, .12, .03); }, 310); }
      else if (name === 'stamp') { tone(c, 'sine', 120, 55, .18, .08); noise(c, .08, .04, 500); }
    } catch (e) {}
  };

  /* ---------------- state helpers ---------------- */
  function todayBall() {
    const b = B.state.ball;
    if (b.date !== B.todayKey()) {
      b.date = B.todayKey();
      b.count = 0;
      b.koUntil = 0;
      B.save();
    }
    if (!b.threshold) {
      b.threshold = B.rand(15, 24);
      B.save();
    }
    return b;
  }

  function isKo() {
    const b = todayBall();
    return b.count >= b.threshold && b.koUntil > 0;
  }

  function koExpired() {
    const b = todayBall();
    return b.count >= b.threshold && b.koUntil > 0 && Date.now() >= b.koUntil;
  }

  function updateMeta() {
    const b = todayBall();
    const count = b.count;
    els.count.textContent = count;
    if (b.count >= b.threshold && b.koUntil) {
      const left = Math.ceil((b.koUntil - Date.now()) / 1000);
      if (left > 0) els.meta.innerHTML = '今日已摆烂 · <b>' + left + '</b> 秒后消气';
      else els.meta.innerHTML = '它好像消气了 · 戳一下哄哄';
    } else if (b.known) {
      els.meta.innerHTML = '今日被戳 <b>' + count + '</b> 次 · 耐受度 <b>' + b.threshold + '</b> 下';
    } else {
      els.meta.innerHTML = '今日被戳 <b>' + count + '</b> 次 · 耐受度未知';
    }
    clearInterval(timer);
    if (b.koUntil) timer = setInterval(updateMeta, 1000);
  }

  function setQuip(text) {
    lastQuip = text;
    els.quip.textContent = text;
  }

  function pickQuip() {
    let q = B.pick(QUIPS);
    if (q === lastQuip) q = B.pick(QUIPS);
    return q;
  }

  function burst() {
    els.spark.classList.remove('is-burst');
    void els.spark.offsetWidth;
    els.spark.classList.add('is-burst');
    setTimeout(function () { els.spark.classList.remove('is-burst'); }, 700);
  }

  function wake() {
    const b = todayBall();
    b.count = 0;
    b.koUntil = 0;
    b.known = true;
    B.state.ball = b;
    B.save();
    els.ball.classList.remove('is-ko');
    els.ball.setAttribute('aria-label', '戳一下解压墨团阿黑');
    els.ball.classList.add('is-squish');
    setTimeout(function () { els.ball.classList.remove('is-squish'); }, 260);
    setQuip('“……行吧。再给你一次机会。”');
    updateMeta();
    if (B.sound) B.sound('wake');
    document.dispatchEvent(new CustomEvent('shicang:changed'));
  }

  function ko() {
    const b = todayBall();
    b.koUntil = Date.now() + 45000;
    b.known = true;
    B.save();
    els.ball.classList.remove('is-squish');
    els.ball.classList.add('is-ko');
    els.ball.setAttribute('aria-label', '阿黑已经摆烂了，等一会儿再来');
    setQuip('阿黑：不玩了。今天到此为止。');
    updateMeta();
    if (B.sound) B.sound('ko');
    if (navigator.vibrate) navigator.vibrate([30, 40, 60]);
    document.dispatchEvent(new CustomEvent('shicang:changed'));
  }

  function poke() {
    const b = todayBall();
    if (b.count >= b.threshold && b.koUntil) {
      if (koExpired()) { wake(); return; }
      setQuip('“别戳了。我已经是一张饼了。”');
      if (navigator.vibrate) navigator.vibrate(10);
      return;
    }
    const willBreak = b.count + 1 >= b.threshold;
    b.count += 1;
    b.total = (b.total || 0) + 1;
    if (willBreak) {
      b.koUntil = Date.now() + 45000;
      b.known = true;
    }
    B.save();
    els.ball.classList.add('is-squish');
    pressed = true;
    burst();
    if (B.sound) B.sound('squish');
    if (navigator.vibrate) navigator.vibrate(6);
    els.shadow.style.transform = 'translateY(3px) scaleX(1.18)';
    els.shadow.style.opacity = '.7';
    els.count.textContent = b.count;

    if (willBreak) {
      setTimeout(ko, 260);
      setQuip('“等……等一下。”');
    } else if (b.count === 1) {
      setQuip('“就这？我今天心情好。”');
    } else if (b.count === b.threshold - 1) {
      setQuip('“我感觉到了。你最好想清楚。”');
    } else {
      setQuip(pickQuip());
    }
    updateMeta();
  }

  function release() {
    pressed = false;
    els.ball.classList.remove('is-squish');
    els.shadow.style.transform = '';
    els.shadow.style.opacity = '';
    if (B.sound && !isKo()) B.sound('boing');
  }

  function init() {
    if (initialized) return;
    initialized = true;
    els = {
      ball: document.getElementById('stressBall'),
      count: document.getElementById('ballCount'),
      meta: document.getElementById('ballMeta'),
      quip: document.getElementById('ballQuip'),
      spark: document.querySelector('.ball-spark'),
      shadow: document.querySelector('.ball-shadow')
    };
    if (!els.ball) return;
    const b = todayBall();
    updateMeta();
    if (b.count >= b.threshold && b.koUntil) els.ball.classList.add('is-ko');
    if (b.count === 0) {
      els.quip.textContent = '“戳吧。反正我也不会还手。”';
    } else if (b.count >= b.threshold && b.koUntil) {
      els.quip.textContent = '阿黑：不玩了。今天到此为止。';
    }

    els.ball.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      e.preventDefault();
      if (els.ball.setPointerCapture) { try { els.ball.setPointerCapture(e.pointerId); } catch (err) {} }
      poke();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
      els.ball.addEventListener(ev, release);
    });
    els.ball.addEventListener('click', function (e) {
      if (e.detail === 0) { poke(); setTimeout(release, 180); }
    });
    els.ball.addEventListener('keydown', function (e) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); poke(); setTimeout(release, 180); }
    });
    // eyes follow the cursor, a tiny bit of life
    const zone = document.querySelector('.ball-exhibit');
    if (zone) {
      zone.addEventListener('pointermove', function (e) {
        const r = els.ball.getBoundingClientRect();
        const dx = B.clamp((e.clientX - (r.left + r.width / 2)) / r.width * 6, -3.2, 3.2);
        const dy = B.clamp((e.clientY - (r.top + r.height / 2)) / r.height * 5, -2.6, 2.6);
        els.ball.style.setProperty('--look-x', dx.toFixed(1) + 'px');
        els.ball.style.setProperty('--look-y', dy.toFixed(1) + 'px');
      });
      zone.addEventListener('pointerleave', function () {
        els.ball.style.setProperty('--look-x', '0px');
        els.ball.style.setProperty('--look-y', '0px');
      });
    }
  }

  B.Ball = {
    init: init,
    refresh: function () {
      if (!initialized) return;
      const b = todayBall();
      if (b.count >= b.threshold && b.koUntil) {
        els.ball.classList.add('is-ko');
        setQuip('阿黑：不玩了。今天到此为止。');
      } else {
        els.ball.classList.remove('is-ko');
        if (b.count === 0) setQuip('“戳吧。反正我也不会还手。”');
      }
      updateMeta();
    }
  };
})();
