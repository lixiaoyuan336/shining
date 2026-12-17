/* A small, rule-based mirror. It reflects patterns; it does not diagnose anyone. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});

  const MOOD_QUOTES = {
    calm: '你把日子过成了一杯放凉一点的茶，不烫，但有余味。',
    joy: '你最近的生活，像被阳光晒过。不是没有阴影，是阴影也暖。',
    content: '你正在学会，把微小的满足当成正事。',
    tired: '你不是没有力气，只是把力气都用在了不被看见的地方。',
    miss: '你心里有一块地方，时间过去了，但人没过去。',
    emo: '有些情绪不需要被修好，它们只需要被看见。',
    tipsy: '你最近的日子带一点酒意，摇摇晃晃，但很真实。',
    hope: '你正站在某件事的开头，风从前面吹来。'
  };
  const MOOD_LINES = {
    calm: '平静不是没有情绪，而是情绪终于找到了一个不吵不闹的位置。',
    joy: '你最近的笑点很低，快乐的门槛也不高——这是很珍贵的能力。',
    content: '你开始从很小的事情里获得满足：一口热的、一阵风、一次准点的绿灯。',
    tired: '疲惫是你最近最常带在身上的东西。它不是失败，只是消耗终于被你自己承认了。',
    miss: '想念是一种很安静的占用。它不吵，但会一直在后台运行。',
    emo: 'emo 不是故障，是情绪在做深呼吸。你没有必要马上好起来。',
    tipsy: '微醺感是一种允许：允许自己说多一点、想远一点、放空久一点。',
    hope: '期待是一种很轻的力气。它让你愿意把明天也排进日程。'
  };
  const OPENINGS = [
    '你的生活不是一条直线。它更像一张被反复折叠的纸，折痕里藏着一些没来得及说的事。',
    '把这些碎片摊开看，你的日子有自己的纹理——不整齐，但很真实。',
    '你不是一个可以被几个标签概括的人。但这些碎片，至少说出了你的一部分。',
    '这段时间，你在认真生活，也在认真走神。两者都算数。',
    '有些日子被你留下来了，有些没有。留下来的这些，已经足够说明一点什么。'
  ];

  function rng(seed) {
    let s = Math.abs(Math.floor(seed)) % 2147483647;
    if (s <= 0) s = 1;
    return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; };
  }

  function prettyQuote(text) {
    return String(text || '').split(/(?<=[，。！？；])/).filter(Boolean).map(function (part) {
      return '<span class="q">' + B.escape(part) + '</span>';
    }).join('');
  }

  function weekdayStats(frags) {
    const counts = [0, 0, 0, 0, 0, 0, 0];
    frags.forEach(function (f) { counts[new Date(f.createdAt).getDay()] += 1; });
    let max = 0, min = 0;
    for (let i = 0; i < 7; i++) {
      if (counts[i] > counts[max]) max = i;
      if (counts[i] < counts[min]) min = i;
    }
    return { counts: counts, max: max, min: min };
  }

  B.Insights = {
    build: function (state, nonce) {
      const stats = B.getStats(state);
      const r = rng((stats.total + 3) * 7919 + stats.daysSince * 31 + (nonce || 0));
      const mood = B.mood(stats.topMood);
      const moodCount = stats.moodCounts[stats.topMood] || 0;
      const share = stats.total ? Math.round(moodCount / stats.total * 100) : 0;
      const bucket = B.HOUR_BUCKETS[stats.peakHour];
      const peakCount = stats.hours[stats.peakHour];
      const wd = weekdayStats(stats.frags);
      const topTag = stats.topTags[0] || '还没有标签';
      const tagLine = stats.topTags.length
        ? stats.topTags.slice(0, 4).map(function (t) { return '「' + t + '」'; }).join('、')
        : '你还没有给碎片贴标签。下次可以试试。';
      const first = stats.frags[stats.frags.length - 1];
      const last = stats.frags[0];

      let rhythmLine;
      if (stats.nightRatio >= 42) rhythmLine = '夜晚是你的显影液。白天来不及消化的东西，会在深夜自己浮上来。';
      else if (stats.peakHour === 1 || stats.peakHour === 2) rhythmLine = '你是晨间型记录者。世界还没完全醒的时候，你已经替它留下证词。';
      else if (stats.peakHour === 3) rhythmLine = '午后是你的主场。阳光斜一点的时候，你比较愿意说话。';
      else if (stats.peakHour === 4) rhythmLine = '傍晚是你的取景框。你偏爱光线变软、城市开始回家的时刻。';
      else rhythmLine = '你的记录分散在一天的各个缝隙里。没有固定仪式，也是一种自由。';

      let moodText = MOOD_LINES[stats.topMood] || MOOD_LINES.calm;
      const sortedMoods = Object.keys(stats.moodCounts).sort(function (a, b) { return stats.moodCounts[b] - stats.moodCounts[a]; });
      if (sortedMoods.length > 1) {
        const second = B.mood(sortedMoods[1]);
        const secondShare = Math.round(stats.moodCounts[sortedMoods[1]] / stats.total * 100);
        if (secondShare >= 20) moodText += '「' + second.name + '」也占了 ' + secondShare + '%，它们轮流值班。';
      }
      if (share >= 55) moodText += '最近的情绪很集中，不是单调，是你在同一个频道里待得比较久。';

      let habitText;
      if (stats.streak >= 14) habitText = '连续 ' + stats.streak + ' 天。这已经不只是打卡，是一种固定的自我见面。';
      else if (stats.streak >= 7) habitText = '连续 ' + stats.streak + ' 天了。七天足够让一件小事长出一点惯性。';
      else if (stats.streak >= 3) habitText = '连续 ' + stats.streak + ' 天。三天以上的连续，会开始产生一种温柔的惯性。';
      else if (stats.streak > 0) habitText = '目前连续 ' + stats.streak + ' 天。断断续续也没关系，编年史不是考勤表。';
      else habitText = '最近有一小段空白。空白也是档案的一部分，不必急着补上。';

      const firstDate = first ? B.dateDot(first.createdAt) : B.dateDot(new Date());
      const lastDate = last ? B.dateDot(last.createdAt) : B.dateDot(new Date());
      const weekdayMax = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][wd.max];
      const weekdayMin = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][wd.min];

      const letter = [];
      letter.push('我翻完了你最近的 ' + stats.total + ' 枚碎片。');
      if (stats.total < 5) {
        letter.push('样本还少，我先不下结论。你可以多给我几枚互相矛盾的碎片——人本来就不是统一的。');
      } else if (stats.nightRatio >= 42) {
        letter.push('你把很多话留到了深夜。深夜的你更诚实，也更需要一个不用解释的听众。');
        letter.push('下次试试把其中一句，留到白天说给一个具体的人听。哪怕只说一半。');
      } else if (stats.topMood === 'joy' || stats.topMood === 'content') {
        letter.push('你最近的状态不错。记得把好日子也认真记下来，不要只在难过的时候才打开我。');
        letter.push('快乐值得被存档，不然它太容易被当成理所当然。');
      } else if (stats.topMood === 'tired' || stats.topMood === 'emo') {
        letter.push('你最近有点累。不是所有疲惫都需要一个解决方案，有时候它只需要一张椅子。');
        letter.push('这周可以少记录一件「有意义」的事，多记录一件「没用」的事。没用的事，常常最养人。');
      } else {
        letter.push('你记录的东西很具体：' + tagLine + '。具体是好事，具体让生活有地方落脚。');
        letter.push('如果下次不知道写什么，就写一个没有发生、但你希望发生的小事。');
      }
      if (stats.userChats > 0) {
        letter.push('另外，你和我说的 ' + stats.userChats + ' 句话，我也悄悄收着。它们不在编年史里，但在我的记性里。');
      }

      const report = {
        generatedAt: new Date().toISOString(),
        fragmentCount: stats.total,
        title: MOOD_QUOTES[stats.topMood] || MOOD_QUOTES.calm,
        opening: OPENINGS[Math.floor(r() * OPENINGS.length)],
        lede: '过去 ' + stats.daysSince + ' 天里，你在 ' + stats.dayCount + ' 个日子留下了 ' + stats.total + ' 枚碎片。' +
          (stats.night ? '其中 ' + stats.night + ' 枚发生在深夜。' : '') +
          '这些碎片拼起来，不像一份履历，更像一个人真实呼吸过的证据。',
        score: {
          value: stats.night ? stats.nightRatio : (100 - stats.nightRatio),
          label: stats.night ? '夜间浓度' : '日光浓度',
          note: stats.nightRatio >= 40
            ? '超过四成的碎片，是在天黑之后留下的。'
            : stats.night
              ? '大约三分之一的碎片，是在天黑之后留下的。'
              : '你的碎片大多落在白天。生活在光里发生。'
        },
        cards: [
          {
            no: '01', kicker: 'MOOD', title: '情绪底色',
            big: mood.name, face: mood.face, small: share + '%', word: true,
            text: moodText,
            foot: '出现最多 · ' + moodCount + ' 枚 · 共 ' + sortedMoods.length + ' 种情绪'
          },
          {
            no: '02', kicker: 'RHYTHM', title: '生活节律',
            big: bucket.name, small: peakCount + ' 枚', word: true,
            text: rhythmLine + '你的峰值在 ' + bucket.sub.replace('—', ':00—') + ':00 之间。',
            foot: '最常在' + bucket.name + '封存 · 周' + '日一二三四五六'[wd.max] + '最多'
          },
          {
            no: '03', kicker: 'THEMES', title: '反复出现',
            big: topTag, small: '', word: true,
            text: '你反复写下的，是 ' + tagLine + '。人不一定活成自己的标签，但标签会泄露你把注意力放在了哪里。',
            foot: '高频标签 · ' + (stats.topTags.slice(0, 3).join(' / ') || '等待第一枚标签')
          },
          {
            no: '04', kicker: 'RITUAL', title: '记录这件事',
            big: String(stats.dayCount), small: '天', word: false,
            text: habitText,
            foot: '共 ' + stats.total + ' 枚 · 最长连续 ' + stats.longest + ' 天 · ' + weekdayMax + '最多'
          }
        ],
        letter: {
          lead: letter[0],
          body: letter.slice(1),
          advice: stats.nightRatio >= 42
            ? '少熬一次夜，不是自律，是把明天的自己也算进今天。'
            : stats.streak >= 7
              ? '别把记录变成 KPI。中断一天，编年史也不会散。'
              : '下次记录时，写下一个没有发生、但你希望发生的小事。'
        },
        meta: {
          firstDate: firstDate, lastDate: lastDate,
          weekdayMax: weekdayMax, weekdayMin: weekdayMin,
          minutes: peakCount ? '峰值时段 ' + bucket.name : ''
        }
      };
      return report;
    },

    ensure: function (state, force) {
      const current = state.insight && state.insight.report;
      if (!force && current && current.fragmentCount === state.fragments.length) return current;
      const report = this.build(state, force ? Date.now() : 0);
      state.insight.report = report;
      state.insight.generatedAt = report.generatedAt;
      state.insight.fragmentCount = state.fragments.length;
      B.save();
      return report;
    },

    render: function (state, report) {
      const stats = B.getStats(state);
      if (!stats.total) {
        return '<div class="insight-empty reveal">' +
          '<div class="empty-seal">空</div>' +
          '<h3>还没有足够的碎片，让我读懂你。</h3>' +
          '<p>先去封存三枚碎片吧。一枚关于今天，一枚关于一个具体的人，一枚关于你反复想起的小事。</p>' +
          '<button class="btn btn-primary" data-open-capture><svg><use href="#i-camera"/></svg>去封存第一枚</button>' +
          '</div>';
      }

      const moodCounts = stats.moodCounts;
      const sortedMoods = Object.keys(moodCounts).sort(function (a, b) { return moodCounts[b] - moodCounts[a]; });
      const spectrum = sortedMoods.map(function (id) {
        const m = B.mood(id);
        const pct = Math.round(moodCounts[id] / stats.total * 100);
        return '<i style="width:' + Math.max(2, pct) + '%;background:' + m.color + '" title="' + m.name + ' ' + pct + '%"></i>';
      }).join('');
      const legend = sortedMoods.map(function (id) {
        const m = B.mood(id);
        return '<div><img class="mood-face" src="' + m.face + '" alt="' + m.name + '">' +
          '<b>' + Math.round(moodCounts[id] / stats.total * 100) + '%</b></div>';
      }).join('');

      const maxHour = Math.max.apply(null, stats.hours) || 1;
      const hourBars = B.HOUR_BUCKETS.map(function (h, i) {
        const count = stats.hours[i];
        const height = Math.round(count / maxHour * 72) + 4;
        return '<div class="hour-col' + (i === stats.peakHour && count ? ' is-peak' : '') + '">' +
          '<b>' + (count || '') + '</b><i style="height:' + height + '%"></i><span>' + h.name + '</span></div>';
      }).join('');

      const tags = stats.topTags.slice(0, 12);
      const maxTag = tags.length ? stats.tagCounts[tags[0]] : 1;
      const tagCloud = tags.length ? tags.map(function (t, i) {
        const size = 13 + Math.round(stats.tagCounts[t] / maxTag * 17);
        return '<span style="font-size:calc(' + size + 'px * var(--font-scale,1))">' + B.escape(t) + '<small>' + stats.tagCounts[t] + '</small></span>';
      }).join('') : '<span class="tag-empty">还没有标签。下次记录时，给记忆一个关键词。</span>';

      const cards = report.cards.map(function (c) {
        return '<article class="insight-card">' +
          '<span class="no">' + c.no + ' / ' + c.kicker + '</span>' +
          '<h3>' + c.title + '</h3>' +
          '<p class="big' + (c.word ? ' word' : '') + '">' + (c.face ? '<img class="insight-mood-face" src="' + c.face + '" alt="' + B.escape(c.big) + '">' : B.escape(c.big)) + (c.small ? '<small>' + B.escape(c.small) + '</small>' : '') + '</p>' +
          '<p>' + B.escape(c.text) + '</p>' +
          '<div class="card-foot">' + B.escape(c.foot) + '</div>' +
          '</article>';
      }).join('');

      const body = report.letter.body.map(function (p) { return '<p>' + B.escape(p) + '</p>'; }).join('');

      return '<div class="insight-wrap">' +
        '<section class="insight-hero reveal">' +
          '<div class="insight-hero-main">' +
            '<p class="eyebrow">REPORT · ' + B.dateDot(report.generatedAt) + ' · 基于 ' + stats.total + ' 枚碎片</p>' +
            '<h2>“' + prettyQuote(report.title) + '”</h2>' +
            '<p class="insight-lede">' + B.escape(report.opening) + ' ' + B.escape(report.lede) + '</p>' +
            '<div class="insight-hero-actions">' +
              '<button class="btn" data-go="archive">去看看这些碎片 <svg><use href="#i-arrow"/></svg></button>' +
              '<button class="btn insight-regen" data-regen-insight><svg><use href="#i-shuffle"/></svg>换一个角度</button>' +
            '</div>' +
          '</div>' +
          '<div class="insight-score">' +
            '<span>' + report.score.label + '</span>' +
            '<b>' + report.score.value + '<small>%</small></b>' +
            '<p>' + B.escape(report.score.note) + '</p>' +
          '</div>' +
          '<div class="insight-stamp">AI<br>解读</div>' +
        '</section>' +
        '<div class="insight-grid">' + cards + '</div>' +
        '<div class="chart-grid">' +
          '<section class="chart-card">' +
            '<div class="chart-head"><h3>情绪光谱</h3><span>' + sortedMoods.length + ' 种情绪 · ' + stats.total + ' 次取样</span></div>' +
            '<div class="mood-spectrum">' + spectrum + '</div>' +
            '<div class="mood-legend">' + legend + '</div>' +
            '<p class="chart-note">情绪不是标签，是天气。它来了，也会走。</p>' +
          '</section>' +
          '<section class="chart-card">' +
            '<div class="chart-head"><h3>一天里的你</h3><span>PEAK · ' + B.HOUR_BUCKETS[stats.peakHour].name + '</span></div>' +
            '<div class="hour-chart">' + hourBars + '</div>' +
            '<p class="chart-note">记录的时间，往往比记录的内容更诚实。</p>' +
          '</section>' +
        '</div>' +
        '<section class="chart-card tag-chart">' +
          '<div class="chart-head"><h3>你反复写下的词</h3><span>' + stats.topTags.length + ' 个关键词</span></div>' +
          '<div class="tag-cloud">' + tagCloud + '</div>' +
        '</section>' +
        '<article class="ai-letter">' +
          '<p class="eyebrow">A LETTER FROM MO · ' + B.escape(B.companionName()) + '写给你</p>' +
          '<blockquote><p>' + B.escape(report.letter.lead) + '</p>' + body +
            '<p class="letter-advice"><em>' + B.escape(report.letter.advice) + '</em></p>' +
          '</blockquote>' +
          '<div class="signature"><b>—— ' + B.escape(B.companionName()) + '，以及它正在形成的你</b><p>' + B.dateCN(report.generatedAt, true) + ' · 于时藏</p></div>' +
        '</article>' +
        '<p class="insight-disclaimer">这份报告由你的本地记录与一套简单的规则生成，不是心理测评，也不构成任何诊断。它只是一面镜子，照不照、怎么照，都由你决定。</p>' +
      '</div>';
    }
  };
})();
