/* 墨墨 — a companion made of the user's own fragments, not a customer-service script. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});
  let els = {};
  let typing = false;
  let initialized = false;
  let lastMemory = '';

  const SUGGESTIONS = ['今天有点累', '说我一件小事', '凌晨三点了', '帮我看看这周', '夸夸我', '你记得我吗', '最近在追…'];
  const ASIDE_TOPICS = ['随便聊聊', '今天发生了一件小事', '有点想不通', '想要一点安慰'];

  function fill(text, s) {
    const last = s.last;
    const memory = last ? (last.caption || '一枚没有写字的碎片') : '你还没有留下碎片';
    return text
      .replace(/\{caption\}/g, memory.length > 34 ? memory.slice(0, 34) + '…' : memory)
      .replace(/\{tag\}/g, s.topTags[0] || '日常')
      .replace(/\{tag2\}/g, s.topTags[1] || s.topTags[0] || '那些小事')
      .replace(/\{streak\}/g, s.streak)
      .replace(/\{n\}/g, s.total)
      .replace(/\{night\}/g, s.night)
      .replace(/\{peak\}/g, B.HOUR_BUCKETS[s.peakHour].name)
      .replace(/\{mood\}/g, B.mood(s.topMood).name)
      .replace(/\{days\}/g, s.daysSince)
      .replace(/\{relative\}/g, last ? B.relativeDay(last.createdAt) : '上次')
      .replace(/\{name\}/g, B.companionName())
      .replace(/\{user\}/g, (B.state.profile.name || '馆长'));
  }

  const PERSONAS = {
    bear: {
      greet: ['我在。今天怎么样？', '来了。今天怎么样？', '嗯，我在。你说。'],
      openers: ['嗯，', '我在。', '慢慢说，'],
      tails: ['我在。', '不着急。'],
      follow: ['你想从哪一句开始？', '今天最想记住哪个瞬间？']
    },
    dino: {
      greet: ['来了。先坐。今天怎么样？', '嗯……我在。你说。'],
      openers: ['嗯……', '先坐。', '不急，'],
      tails: ['先喝口水。', '不急。'],
      follow: ['慢慢说，我听着。', '今天哪件事最费劲？']
    },
    rabbit: {
      greet: ['你来了。今天还好吗？', '我在。你说。'],
      openers: ['我懂。', '嗯，我在。', '听起来，'],
      tails: ['你可以慢慢说。', '我听着。'],
      follow: ['你心里现在是什么感觉？', '想从哪说起？']
    },
    penguin: {
      greet: ['嗯，我在。今天过得怎么样？', '来了。你说。'],
      openers: ['嗯。', '先别急。', '我听着。'],
      tails: ['先把这一段放这儿。', '不急。'],
      follow: ['你更想被听着，还是一起想办法？', '现在最卡的是哪一步？']
    },
    chick: {
      greet: ['你来了！今天怎么样？', '我在我在。你说。'],
      openers: ['我在我在。', '嗯嗯！', '好，'],
      tails: ['我陪你。', '慢慢说！'],
      follow: ['然后呢？', '今天有什么小好事吗？']
    },
    cat: {
      greet: ['……嗯。你来了。今天怎么样？', '说吧。'],
      openers: ['……嗯。', '我在。', '说吧。'],
      tails: ['……别误会。', '我听着。'],
      follow: ['……然后呢？', '你今天想让我只听，还是也说两句？']
    }
  };

  const TOPICS = [
    {
      id: 'book', re: /书店|旧书|看书|读书|小说|图书馆|这本书|买了一本/,
      lines: ['旧书店的味道真的很具体。纸张、灰尘，还有一点别人翻过的痕迹。', '有些书不是读的，是拿来把某个下午留住的。', '书店是个很容易让人慢下来的地方。'],
      follow: ['是书，还是那时候的什么，把你拽回去了？', '那家店还在吗？', '你买了哪一本？'],
      tags: ['书', '书店', '阅读', '小说', '旧书']
    },
    {
      id: 'cat', re: /猫|橘猫|小猫|狗狗|宠物/,
      lines: ['猫愿意让你靠近三步，已经是很大的面子了。', '猫这种东西，越不理你，你越惦记。', '它今天心情不错，才肯让你摸。'],
      follow: ['它后来走了吗？', '你今天带吃的了吗？', '它叫什么名字？'],
      tags: ['猫', '宠物', '橘猫', '狗']
    },
    {
      id: 'coffee', re: /咖啡|拿铁|美式|手冲|咖啡因/,
      lines: ['今天这杯好喝吗？', '咖啡因是成年人的小型续命术。', '第一口下去，人才算上线。'],
      follow: ['是续命，还是单纯想喝？', '今天第几杯了？', '配了什么吃的？'],
      tags: ['咖啡', '拿铁', '早晨']
    },
    {
      id: 'food', re: /饿|吃饭|吃啥|奶茶|火锅|外卖|宵夜|好吃|面包|甜品/,
      lines: ['先吃饭。别让胃替情绪加班。', '热的东西很能救人。', '你今天吃了什么？'],
      follow: ['吃饱了吗？', '要不要去弄点热的？', '哪一口最好吃？'],
      tags: ['一人食', '食物', '奶茶', '火锅', '外卖']
    },
    {
      id: 'rain', re: /下雨|雨声|雨天|淋雨|雨好大|雨停/,
      lines: ['下雨天会把人的声音变小。', '雨声有时候比人更会陪。', '下过雨之后，空气会轻一点。'],
      follow: ['你现在在室内吗？', '雨大吗？', '有没有被淋到？'],
      tags: ['雨', '雨天']
    },
    {
      id: 'cold', re: /好冷|冷死|冻死|降温|冷得/,
      lines: ['冷的话就多穿一件。', '这种天最适合喝热的。', '手冷了就把手揣兜里。'],
      follow: ['你那边多少度？', '穿够了吗？', '想喝点热的吗？'],
      tags: ['天气', '冷']
    },
    {
      id: 'hot', re: /好热|热死|热化|升温|热得/,
      lines: ['热的话别在外面久待。', '这种天最想钻进空调房。', '多喝点水。'],
      follow: ['你那边多少度？', '有空调吗？', '想喝冰的吗？'],
      tags: ['天气', '热']
    },
    {
      id: 'weather', re: /天气|晴天|太阳|刮风|下雪|风好大/,
      lines: ['天气好的时候，人会想往外走。', '天气一变，人的情绪也跟着松一点。', '今天的天空什么样？'],
      follow: ['有没有出去走走？', '今天想出门吗？', '这种天气最想做什么？'],
      tags: ['天气', '晴天', '风', '雪']
    },
    {
      id: 'work', re: /工作|上班|加班|老板|同事|项目|会议|面试|deadline|方案|客户/,
      lines: ['工作是做不完的。', '今天最烦的是哪一件？', '先把最小的一步做了，剩下的明天再说。'],
      follow: ['是事情多，还是有人让你难受？', '明天最想先解决什么？', '你老板又说什么了？'],
      tags: ['工作', '上班', '加班', '同事']
    },
    {
      id: 'study', re: /学习|考试|论文|作业|老师|上课|复习|考研|上课/,
      lines: ['书不会跑，先做最小的一步。', '考试这件事，最磨人的是等。', '今天学进去多少算多少。'],
      follow: ['卡在哪一科？', '今天先做哪一步？', '还有多久考？'],
      tags: ['学习', '考试', '论文', '作业']
    },
    {
      id: 'love', re: /喜欢的人|喜欢他|喜欢她|恋爱|分手|前任|失恋|暗恋|crush|想他|想她|心动/,
      lines: ['这种时候很难讲道理。', '喜欢一个人，会让人变得很具体。', '我不劝你放下，也不劝你冲。'],
      follow: ['你最舍不得的是什么？', '你想告诉我什么？', '你现在更想被听着，还是想听建议？'],
      tags: ['喜欢', '恋爱', '想念']
    },
    {
      id: 'friend', re: /朋友|闺蜜|兄弟|室友|聚会|同学/,
      lines: ['有人一起说废话，是很好的事。', '朋友之间，有时候不用把话说全。', '你们多久没见了？'],
      follow: ['是哪个朋友？', '你们聊了什么？', '今天聚会开心吗？'],
      tags: ['朋友', '聚会', '室友']
    },
    {
      id: 'family', re: /妈妈|爸爸|家人|父母|回家|奶奶|爷爷|外婆|外公|家里/,
      lines: ['家里的事，常常一句话就能把人拉回去。', '家人之间，最难的是把关心说好听。', '你不用急着处理所有人的情绪。'],
      follow: ['家里谁的事？', '你还好吗？', '想回去看看吗？'],
      tags: ['家人', '回家', '妈妈', '爸爸']
    },
    {
      id: 'music', re: /听歌|音乐|耳机|演唱会|专辑|单曲|歌单|这首歌/,
      lines: ['哪首歌？我想知道现在的背景音。', '有些歌不是用来听的，是用来把人送回某个晚上的。', '耳机一戴，世界就小一点。'],
      follow: ['单曲循环了吗？', '谁唱的？', '这首歌让你想起什么？'],
      tags: ['音乐', '歌', '耳机']
    },
    {
      id: 'movie', re: /电影|追剧|看剧|综艺|影院|这部剧|番剧/,
      lines: ['哪一部？别剧透。', '你最喜欢哪一幕？', '看完一部好剧，会像从一个世界退房。'],
      follow: ['最打动你的是哪一段？', '你站哪个角色？', '看完多久了？'],
      tags: ['电影', '追剧', '剧']
    },
    {
      id: 'travel', re: /旅行|旅游|出发|机场|火车|酒店|海边|山|城市|走走/,
      lines: ['想去哪？还是已经在路上了？', '出门走走挺好的，哪怕只是换个地方发呆。', '旅行最开心的，常常是出发前那晚。'],
      follow: ['最想去哪？', '一个人去吗？', '路上发生了什么？'],
      tags: ['旅行', '海边', '散步', '城市']
    },
    {
      id: 'sleep', re: /失眠|睡不着|凌晨|三点|深夜|熬夜/,
      lines: ['别硬睡。', '脑子里在转哪句话？', '凌晨的脑子喜欢把小事放大。'],
      follow: ['是有什么事没放下吗？', '要不要把灯关小一点？', '明天有什么怕来不及的？'],
      tags: ['深夜', '失眠', '凌晨']
    },
    {
      id: 'body', re: /头疼|胃疼|不舒服|生病|医院|体检|发烧|感冒/,
      lines: ['身体不舒服就先处理身体，情绪可以排队。', '别硬扛。', '有没有好一点？'],
      follow: ['哪里不舒服？', '吃药了吗？', '要不要去医院看看？'],
      tags: ['身体', '生病', '医院']
    },
    {
      id: 'money', re: /工资|房租|没钱|穷|花呗|信用卡|存款|钱/,
      lines: ['钱的事很具体，也很磨人。', '先解决最急的那一笔，剩下的慢慢来。', '钱不够的时候，人会变得很省着用自己。'],
      follow: ['最急的是哪一笔？', '这个月还撑得住吗？', '要不要先列一下？'],
      tags: ['钱', '工资', '房租']
    }
  ];

  const INTENT_LINES = {
    identity: ['我是{name}。你记录生活，我记你。', '我是{name}。住在你主页的那个。'],
    short: ['嗯，我在。', '怎么了？', '你说。', '嗯。'],
    tired: ['那就不说具体的。今天先把自己放低一点。', '嗯，我接住了。你不用马上振作。', '听起来你今天被用得很彻底。', '先不分析，先喘口气。', '累的时候，能说出来就已经很好了。'],
    angry: ['先骂，不用组织语言。', '听起来确实挺过分的。', '这口气先别咽。', '我不劝你大度。'],
    love: ['这种时候很难讲道理。', '你最舍不得的是什么？', '喜欢一个人，会让人变得很具体。'],
    happy: ['好耶，展开说说。', '这个得记下来。', '替你高兴。今天可以稍微得意一点。', '你开心的时候，说话会变快。'],
    fandom: ['展开讲讲。最近在追谁？', '追星的意义，有时候是给自己找个发光的理由。', '别剧透，先说你最喜欢哪一段。'],
    sleep: ['别硬睡。', '脑子里在转哪句话？', '这个点还醒着，辛苦了。'],
    sleepy: ['那就去睡。', '困了就睡，别硬撑。', '去躺一会儿，世界不会跑。'],
    nostalgia: ['有些回忆不是用来回去的，是用来在某个下午照亮你的。', '旧东西总有一种很具体的味道。'],
    stuck: ['先不急着想通。', '把选项写下来，有时候答案在纸上。', '你更怕失去哪一个？', '先问自己，哪个选择更像你。'],
    work: ['工作是做不完的。', '今天最烦的是哪一件？', '先做最小的一步，剩下的明天再说。'],
    food: ['先吃饭。', '你今天吃了什么？', '别让胃替情绪加班。'],
    record: ['今天还没有碎片的话，现在留一枚也来得及。', '你已经连续 {streak} 天了。别为了记录而记录。', '你写下的东西我都收着。'],
    fortune: ['遇事不决的话，去摇一签吧。', '签文只能指个方向，脚还是你的。'],
    thanks: ['客气什么。', '不用谢。', '嗯，我在。'],
    goodnight: ['晚安。做个不用早起的梦。', '晚安，明天见。', '去睡吧。今天的碎片我收着。'],
    what: ['在翻你以前的碎片。', '没干嘛。在等你说话。', '在发呆。顺便想你今天会说什么。'],
    self: ['你比你以为的更有规律。', '你对小事比对大事有耐心。', '你总在夜里变得诚实一点。', '我不急着给你下定义。'],
    tell: ['说来听听。', '好，我听着。', '嗯，什么事？'],
    comfort: ['嗯，我在。今天不用表现得很坚强。', '过来，先不分析。', '你可以难过一会儿。'],
    quit: ['辞职这件事，想清楚了吗？', '是工作本身，还是那里的人？', '先别急着交信。把最想逃开的部分说给我。'],
    question: ['这个问题有点大。', '我不能替你选，但可以陪你把选项摊开。', '你心里其实有答案，只是还没敢承认。'],
    fallback: ['嗯，我在听。', '然后呢？', '这件事你放心里多久了？', '你想让我给建议，还是只想有人听着？', '如果只能改一个小地方，你想改哪里？', '先不急着有结论。', '你说的这个，我记下了。']
  };

  const FOLLOWS = {
    tired: ['是工作，还是别的事？', '你现在最想做什么？', '今天还剩多少力气？'],
    angry: ['你打算怎么处理？', '要不要先骂两句？', '是谁惹的？'],
    love: ['你最舍不得的是什么？', '你想告诉我什么？', '你现在更想被听着，还是想听建议？'],
    happy: ['展开说说？', '是哪一刻开始变好的？', '想告诉谁？'],
    work: ['今天最烦的是哪一件？', '是事情多，还是有人让你难受？', '明天最想先解决什么？'],
    food: ['你吃什么？', '吃饱了吗？', '要不要去弄点热的？'],
    sleep: ['脑子里在转哪句话？', '要不要把灯关小一点？', '明天有什么怕来不及的？'],
    sleepy: ['要不要现在就去躺下？', '明天再处理也来得及。'],
    stuck: ['你更怕失去哪一个？', '要不要把选项写下来？', '先问自己，哪个更像你？'],
    fallback: ['然后呢？', '你愿意多说一点吗？', '这件事你放心里多久了？', '你想让我听着，还是一起想办法？'],
    tell: ['是什么小事？', '什么事？'],
    question: ['你自己更倾向哪边？', '你最怕失去的是什么？'],
    short: ['怎么了？', '你说。'],
    comfort: ['你现在最需要什么？', '想让我听着，还是一起想办法？'],
    quit: ['你最想离开的是什么？', '下一份想做什么？']
  };

  let recentLines = [];
  const convo = { lastIntent: '', lastTopic: '', lastUser: '', lastAi: '' };

  const AVATAR_PERSONA = { cloud: 'bear', fire: 'dino', star: 'chick', snowman: 'penguin', heart: 'rabbit', octopus: 'cat', moon: 'penguin', drop: 'rabbit' };
  function persona() {
    const id = B.state.profile.avatar;
    return PERSONAS[id] || PERSONAS[AVATAR_PERSONA[id]] || PERSONAS.bear;
  }

  function pickFresh(arr) {
    if (!arr || !arr.length) return '';
    let pool = arr.filter(function (x) { return recentLines.indexOf(x) === -1; });
    if (!pool.length) { recentLines = []; pool = arr.slice(); }
    const v = B.pick(pool);
    recentLines.push(v);
    if (recentLines.length > 18) recentLines.shift();
    return v;
  }

  function detectTopic(text) {
    for (let i = 0; i < TOPICS.length; i++) {
      if (TOPICS[i].re.test(text)) return TOPICS[i];
    }
    return null;
  }

  function detectIntent(text, topic) {
    const t = text.toLowerCase();
    const name = B.companionName().toLowerCase();
    if (/你是谁|你叫什么|你的名字|介绍一下你/.test(t)) return 'identity';
    if (/记得|记得我|了解我|我是谁|你懂我/.test(t)) return 'memory';
    if (/夸夸我|夸我|表扬我/.test(t)) return 'praise';
    if (/这周|最近怎么样|总结一下|复盘/.test(t)) return 'weekly';
    if (/晚安|去睡了|睡觉了/.test(t)) return 'goodnight';
    if (/困|想睡|睡一会儿|睡不醒|要睡觉/.test(t)) return 'sleepy';
    if (/失眠|睡不着|凌晨|三点|深夜|熬夜/.test(t)) return 'sleep';
    if (/累|难过|emo|哭|压力|焦虑|崩溃|不开心|委屈|孤独|失眠|睡不着|熬夜|难受|撑不住|烦死|没考好|挂科|搞砸|失败/.test(t)) return 'tired';
    if (/气死|生气|讨厌|无语|恨|恶心|过分/.test(t)) return 'angry';
    if (/喜欢的人|喜欢他|喜欢她|恋爱|分手|前任|失恋|暗恋|crush|想他|想她|心动|男朋友|女朋友|对象|吵架|冷战/.test(t)) return 'love';
    if (/开心|高兴|好耶|哈哈|快乐|幸福|顺利|成功|升职|上岸|拿下|过了|考上|录取|拿到|夸|棒|不错|治愈/.test(t)) return 'happy';
    if (/追星|追剧|在追|爱豆|演唱会|综艺|嗑|cp|番剧|看剧|偶像/.test(t)) return 'fandom';
    if (/想不通|纠结|怎么办|怎么选|选哪|决定|犹豫|拿不定/.test(t)) return 'stuck';
    if (/安慰|抱抱|求安慰/.test(t)) return 'comfort';
    if (/辞职|离职|裸辞|换工作/.test(t)) return 'quit';
    if (/工作|上班|加班|老板|同事|项目|面试|deadline|方案|客户/.test(t)) return 'work';
    if (/饿|吃饭|吃啥|奶茶|火锅|外卖|宵夜|好吃|面包|甜品/.test(t)) return 'food';
    if (/记录|碎片|拍照|照片|相册|编年史|封存/.test(t)) return 'record';
    if (/占卜|求签|算命|玄学|运气|塔罗/.test(t)) return 'fortune';
    if (/发生了一件|有件小事|想跟你说|听我说|跟你说个/.test(t)) return 'tell';
    if (/无聊|干嘛|在做什么|在干什么|随便聊聊|聊聊/.test(t)) return 'what';
    if (/我是什么样|性格|优点|缺点|分析我/.test(t)) return 'self';
    if (/你好|在吗|hi|hello|嗨/.test(t)) return 'greet';
    if (name && text.toLowerCase().indexOf(name) >= 0 && text.length <= 10) return 'greet';
    if (/谢谢|感谢|爱你/.test(t)) return 'thanks';
    if (/为什么|怎么|怎么办|要不要|你觉得|能不能|该不该|[？?]/.test(t)) return 'question';
    if (!topic && text.replace(/\s/g, '').length <= 4) return 'short';
    return 'fallback';
  }

  function greeting() {
    const s = B.getStats();
    const p = persona();
    const name = B.companionName();
    const h = new Date().getHours();
    if (!s.total) {
      if (h >= 23 || h < 5) return '这个点还没睡？我是' + name + '。你可以先跟我说一句今天发生的事，不用完整。';
      return '我是' + name + '。你可以先跟我说一句今天发生的事，不用完整。';
    }
    if (h >= 23 || h < 5) return '这个点还没睡？我陪你一会儿。今天怎么了？';
    if (s.todayCount) return '看了你今天留的那枚。还想说点什么吗？';
    return '你来了。今天还没有新的碎片，不过没关系。' + B.pick(p.follow.slice(0, 1));
  }

  function memoryFor(intent, topic, s) {
    if (!s.last) return null;
    const last = s.last;
    if (intent === 'memory') {
      return '你' + B.relativeDay(last.createdAt) + '写过：「' + (last.caption || '未命名的一刻') + '」';
    }
    if (topic) {
      const hit = (s.topTags || []).find(function (tag) {
        return topic.tags.indexOf(tag) >= 0;
      });
      if (hit) return '你最近常写「' + hit + '」。';
    }
    if (intent === 'tired') {
      return '你' + B.relativeDay(last.createdAt) + '那枚碎片，心情是「' + B.mood(last.mood).name + '」。';
    }
    return null;
  }

  function replyTo(text) {
    const s = B.getStats();
    const raw = String(text || '').trim();
    const topic = detectTopic(raw);
    const intent = detectIntent(raw, topic);
    const p = persona();
    let first = '';

    if (intent === 'weekly') {
      const week = s.weekCount;
      first = week > 2
        ? '这周你留了 ' + week + ' 枚碎片。节奏还行，没有把自己逼太紧。'
        : '这周你留了 ' + week + ' 枚碎片，有点安静。是日子太满，还是你不太想说话？';
    } else if (intent === 'praise') {
      first = B.pick([
        '夸。你今天能撑到现在，已经很不容易了。',
        '你有一种把普通日子写出味道的能力。别小看它。',
        '你比你以为的更有韧性。你只是很少把这件事说出来。'
      ]);
    } else if (intent === 'identity') {
      first = fill(pickFresh(INTENT_LINES.identity), s);
    } else if (intent === 'memory') {
      first = s.total
        ? '记得。你最近常写「' + (s.topTags[0] || '那些小事') + '」。'
        : '你还没留下碎片。不过你现在说的，我会记住。';
    } else if (intent === 'greet') {
      first = pickFresh(p.greet);
    } else if (intent === 'goodnight' || intent === 'thanks') {
      first = pickFresh(INTENT_LINES[intent]);
    } else if (intent === 'question') {
      first = pickFresh(INTENT_LINES.question);
    } else if (topic && (intent === 'fallback' || intent === 'nostalgia' || intent === 'record' || intent === 'what')) {
      first = pickFresh(topic.lines);
    } else {
      first = pickFresh(INTENT_LINES[intent] || INTENT_LINES.fallback);
    }

    if (intent === 'short') first = pickFresh(INTENT_LINES.short);

    // a little personality before the answer, only where it fits
    const openerIntents = ['tired', 'angry', 'love', 'comfort', 'happy', 'fandom', 'tell', 'stuck', 'question', 'fallback'];
    const topicFallback = topic && intent === 'fallback';
    if (openerIntents.indexOf(intent) >= 0 && !topicFallback &&
        Math.random() < .3 &&
        !/^[嗯唉好…在]/.test(first)) {
      first = B.pick(p.openers) + first;
    }

    // one follow-up, not every time
    let follow = '';
    if (!/[？?]$/.test(first) && !['thanks', 'goodnight', 'identity', 'memory', 'praise', 'weekly', 'greet'].includes(intent)) {
      const chance = intent === 'question' ? .8 : (topic ? .66 : .52);
      if (Math.random() < chance) {
        const priority = ['happy', 'angry', 'love', 'tired', 'sleepy', 'stuck', 'comfort', 'quit', 'question', 'tell', 'short'];
        let pool;
        if (priority.indexOf(intent) >= 0 && FOLLOWS[intent]) pool = FOLLOWS[intent];
        else if (topic && topic.follow) pool = topic.follow;
        else pool = FOLLOWS[intent] || p.follow;
        follow = pickFresh(pool);
      }
    }
    if (!follow && !/[？?]$/.test(first) &&
        ['tired', 'angry', 'love', 'stuck', 'comfort', 'tell', 'fallback', 'nostalgia'].includes(intent) &&
        Math.random() < .16) {
      follow = pickFresh(p.tails);
    }

    // continuity: acknowledge the same thread again
    if (convo.lastTopic && topic && convo.lastTopic === topic.id && Math.random() < .28 &&
        !/^[嗯对是的]/.test(first)) {
      first = '还是那件事。' + first;
    }

    let out = first + (follow ? ' ' + follow : '');
    if (convo.lastAi && out === convo.lastAi) out = first;

    let memory = memoryFor(intent, topic, s);
    if (memory && memory === lastMemory) memory = null;
    if (memory) lastMemory = memory;

    convo.lastIntent = intent;
    convo.lastTopic = topic ? topic.id : '';
    convo.lastUser = raw;
    convo.lastAi = out;
    return { text: out, memory: memory, intent: intent, topic: topic ? topic.id : '' };
  }

  function msgHTML(m, i) {
    const isUser = m.role === 'user';
    const body = B.escape(m.text).replace(/\n/g, '<br>');
    const memory = m.memory ? '<div class="memory-chip"><span class="m-dot"></span><span>' + B.escape(m.memory) + '</span></div>' : '';
    return '<div class="msg ' + (isUser ? 'user' : 'ai') + '">' +
      (isUser ? '' : '<div class="msg-avatar">' + B.petSVG() + '</div>') +
      '<div class="msg-body"><div class="msg-bubble">' + body + memory + '</div>' +
      '<span class="msg-time">' + B.timeHM(m.ts) + '</span></div></div>';
  }

  function renderLog() {
    const chats = B.state.chats || [];
    els.log.innerHTML = chats.map(msgHTML).join('');
    scrollBottom();
  }

  function scrollBottom() {
    requestAnimationFrame(function () {
      els.log.scrollTop = els.log.scrollHeight;
    });
  }

  function renderStats() {
    const s = B.getStats();
    els.level.textContent = 'LV.' + s.level.lv;
    els.affinity.textContent = s.affinity + '%';
    els.affinityBar.style.width = s.affinity + '%';
    els.fit.textContent = s.compat + '%';
    els.fitBar.style.width = s.compat + '%';
    els.fragmentCount.textContent = s.total;
    if (s.last) {
      els.memoryNote.textContent = '「' + (s.last.caption || '未命名的一刻') + '」 · ' + B.relativeDay(s.last.createdAt);
    } else {
      els.memoryNote.textContent = '你还没有留下碎片。说点什么，我会记住的。';
    }
  }

  function renderSuggestions() {
    els.suggest.innerHTML = SUGGESTIONS.map(function (t) {
      return '<button type="button" data-suggest="' + B.escape(t) + '">' + B.escape(t) + '</button>';
    }).join('');
    els.asideTopics.innerHTML = ASIDE_TOPICS.map(function (t) {
      return '<button type="button" data-suggest="' + B.escape(t) + '">' + B.escape(t) + '</button>';
    }).join('');
  }

  function setTyping(on) {
    typing = on;
    if (els.send) els.send.disabled = on;
    const old = document.getElementById('typingRow');
    if (old) old.remove();
    if (on) {
      const row = document.createElement('div');
      row.className = 'msg ai';
      row.id = 'typingRow';
      row.innerHTML = '<div class="msg-avatar">' + B.petSVG() + '</div><div class="msg-body"><div class="msg-bubble typing"><i></i><i></i><i></i></div></div>';
      els.log.appendChild(row);
      scrollBottom();
    }
  }

  function sendText(raw) {
    const text = String(raw == null ? els.input.value : raw).trim();
    if (!text) return;
    if (typing) { if (B.toast) B.toast('等它说完这一句'); return; }
    const userMsg = { role: 'user', text: text, ts: new Date().toISOString() };
    B.addChat(userMsg);
    els.input.value = '';
    resizeInput();
    renderLog();
    renderStats();
    setTyping(true);

    const delay = 620 + Math.random() * 820;
    setTimeout(function () {
      const reply = replyTo(text);
      const aiMsg = { role: 'ai', text: reply.text, ts: new Date().toISOString() };
      if (reply.memory) aiMsg.memory = reply.memory;
      B.addChat(aiMsg);
      setTyping(false);
      renderLog();
      renderStats();
      document.dispatchEvent(new CustomEvent('shicang:changed'));
    }, delay);
  }

  function resizeInput() {
    els.input.style.height = 'auto';
    els.input.style.height = Math.min(104, els.input.scrollHeight) + 'px';
  }

  function ensureGreeting() {
    if (B.state.chats.length) return;
    B.addChat({ role: 'ai', text: greeting(), ts: new Date().toISOString() });
  }

  function hydrateContext() {
    const chats = B.state.chats || [];
    const lastUser = chats.slice().reverse().find(function (m) { return m.role === 'user'; });
    if (lastUser) {
      const topic = detectTopic(lastUser.text || '');
      convo.lastUser = lastUser.text || '';
      convo.lastTopic = topic ? topic.id : '';
      convo.lastIntent = detectIntent(lastUser.text || '', topic);
    }
    const lastAi = chats.slice().reverse().find(function (m) { return m.role === 'ai'; });
    if (lastAi) convo.lastAi = lastAi.text || '';
  }

  function init() {
    if (initialized) return;
    initialized = true;
    els = {
      log: document.getElementById('chatLog'),
      input: document.getElementById('chatInput'),
      form: document.getElementById('chatForm'),
      suggest: document.getElementById('chatSuggest'),
      asideTopics: document.getElementById('asideTopics'),
      level: document.getElementById('chatLevel'),
      affinity: document.getElementById('chatAffinity'),
      affinityBar: document.getElementById('chatAffinityBar'),
      fit: document.getElementById('chatFit'),
      fitBar: document.getElementById('chatFitBar'),
      fragmentCount: document.getElementById('chatFragmentCount'),
      memoryNote: document.getElementById('chatMemoryNote'),
      send: document.querySelector('.chat-send')
    };
    renderSuggestions();
    ensureGreeting();
    hydrateContext();
    renderLog();
    renderStats();

    els.form.addEventListener('submit', function (e) {
      e.preventDefault();
      sendText();
    });
    els.input.addEventListener('input', resizeInput);
    els.input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendText();
      }
    });
    function onClick(e) {
      const b = e.target.closest('[data-suggest]');
      if (b) sendText(b.dataset.suggest);
    }
    els.suggest.addEventListener('click', onClick);
    els.asideTopics.addEventListener('click', onClick);
  }

  B.Chat = {
    init: init,
    onShow: function () { init(); renderStats(); renderLog(); scrollBottom(); },
    send: sendText,
    refresh: function () {
      if (!initialized) return;
      if (!B.state.chats.length) ensureGreeting();
      renderStats();
      renderLog();
    }
  };
})();
