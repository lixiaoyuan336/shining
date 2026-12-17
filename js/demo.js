/* Demo collection — six sample fragments so the museum is never empty on first visit. */
(function () {
  function at(daysAgo, h, m) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    d.setHours(h, m, 0, 0);
    if (d.getTime() > Date.now()) d.setTime(Date.now() - 50 * 60000);
    return d.toISOString();
  }
  function frag(id, daysAgo, h, m, caption, mood, tags, src, shape, cutout) {
    return {
      id: 'demo-' + id,
      caption: caption,
      mood: mood,
      tags: tags,
      createdAt: at(daysAgo, h, m),
      src: src,
      shape: shape || 'a',
      cutout: !!cutout,
      demo: true
    };
  }
  const fragments = [
    frag('coffee', 0, 9, 20, '今天的第一杯咖啡。第一口永远比闹钟管用。', 'calm', ['咖啡', '早晨'], 'assets/coffee.webp', 'b'),
    frag('sunset', 1, 18, 42, '太阳掉进海里之前，我替它多看了两眼。', 'joy', ['海', '散步'], 'assets/sunset-sea.webp', 'a'),
    frag('store', 2, 3, 12, '凌晨三点的关东煮，是这座城市留给夜归人的一小口热气。', 'emo', ['深夜', '一人食'], 'assets/night-store.webp', 'd'),
    frag('orange', 4, 16, 5, '茶几上最后一颗橘子，舍不得吃。', 'content', ['日常', '小物'], 'assets/orange.webp', 'c', true),
    frag('cat', 7, 17, 30, '楼下那只橘猫，今天允许我靠近了三步。', 'joy', ['猫', '傍晚'], 'assets/cat-dusk.webp', 'a'),
    frag('rain', 11, 21, 10, '雨把城市擦成了一幅没对准焦的画。', 'miss', ['雨', '夜晚'], 'assets/rain-window.webp', 'b')
  ];
  fragments.forEach(function (f) { if (f.id === 'demo-orange') f.sticker = true; });

  function food(key, daysAgo, h, m, meal, src, sticker, note) {
    const base = window.SHICANG && SHICANG.foodByKey ? SHICANG.foodByKey(key) : { name: key, kcal: 0, carbs: 0, protein: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 };
    return Object.assign({}, base, {
      id: 'demo-food-' + key + '-' + daysAgo + '-' + h + m,
      foodKey: key,
      portion: 1,
      meal: meal,
      createdAt: at(daysAgo, h, m),
      src: src,
      cutout: !!sticker,
      sticker: !!sticker,
      note: note || '',
      demo: true
    });
  }

  const foods = [
    food('yogurt', 0, 8, 10, 'breakfast', 'assets/food-yogurt.webp', false, '今天的第一顿'),
    food('chicken-rice', 0, 12, 30, 'lunch', 'assets/food-rice.webp', false, '工作日的午餐'),
    food('latte', 1, 9, 0, 'snack', 'assets/coffee.webp', false, '下午续命'),
    food('luosifen', 1, 19, 20, 'dinner', 'assets/food-noodles.webp', false, '一个人也要好好吃饭'),
    food('toast-egg', 2, 8, 25, 'breakfast', 'assets/food-toast.webp', false, ''),
    food('salad', 2, 12, 20, 'lunch', 'assets/food-salad.webp', false, ''),
    food('luosifen', 4, 19, 0, 'dinner', 'assets/food-noodles.webp', false, ''),
    food('strawberry', 5, 10, 20, 'snack', 'assets/strawberry.webp', true, '冰箱里最后一颗'),
    food('chicken-rice', 7, 12, 10, 'lunch', 'assets/food-rice.webp', false, ''),
    food('luosifen', 9, 18, 30, 'dinner', 'assets/food-noodles.webp', false, '')
  ];

  window.SHICANG_DEMO = { fragments: fragments, foods: foods };
})();
