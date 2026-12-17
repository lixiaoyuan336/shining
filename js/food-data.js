/* A small local food table used for the diet archive. Values are demo estimates, not medical advice. */
(function () {
  const foods = [
    { key: 'luosifen', name: '螺蛳粉', emoji: '🍜', kcal: 710, carbs: 91, protein: 19, fat: 30, fiber: 4, sugar: 6, sodium: 1800 },
    { key: 'yogurt', name: '酸奶配蓝莓', emoji: '🫐', kcal: 210, carbs: 18, protein: 10, fat: 11, fiber: 3, sugar: 15, sodium: 60 },
    { key: 'chicken-rice', name: '照烧鸡饭', emoji: '🍱', kcal: 620, carbs: 78, protein: 28, fat: 20, fiber: 3, sugar: 8, sodium: 900 },
    { key: 'toast-egg', name: '全麦吐司配蛋', emoji: '🍳', kcal: 330, carbs: 32, protein: 18, fat: 13, fiber: 6, sugar: 4, sodium: 420 },
    { key: 'latte', name: '拿铁', emoji: '☕', kcal: 150, carbs: 12, protein: 8, fat: 8, fiber: 0, sugar: 10, sodium: 90 },
    { key: 'salad', name: '蔬菜沙拉', emoji: '🥗', kcal: 280, carbs: 22, protein: 12, fat: 16, fiber: 7, sugar: 6, sodium: 480 },
    { key: 'fruit', name: '水果碗', emoji: '🍊', kcal: 120, carbs: 28, protein: 2, fat: 1, fiber: 6, sugar: 20, sodium: 5 },
    { key: 'strawberry', name: '草莓', emoji: '🍓', kcal: 45, carbs: 11, protein: 1, fat: 0, fiber: 3, sugar: 7, sodium: 2 },
    { key: 'milk-tea', name: '珍珠奶茶', emoji: '🧋', kcal: 420, carbs: 68, protein: 4, fat: 15, fiber: 0, sugar: 45, sodium: 120 },
    { key: 'hotpot', name: '火锅', emoji: '🍲', kcal: 900, carbs: 60, protein: 45, fat: 55, fiber: 6, sugar: 8, sodium: 2200 },
    { key: 'sandwich', name: '三明治', emoji: '🥪', kcal: 380, carbs: 42, protein: 18, fat: 16, fiber: 4, sugar: 5, sodium: 700 },
    { key: 'rice', name: '米饭', emoji: '🍚', kcal: 230, carbs: 50, protein: 4, fat: 0, fiber: 1, sugar: 0, sodium: 2 },
    { key: 'egg', name: '水煮蛋', emoji: '🥚', kcal: 70, carbs: 1, protein: 6, fat: 5, fiber: 0, sugar: 0, sodium: 60 },
    { key: 'bread', name: '面包', emoji: '🍞', kcal: 260, carbs: 40, protein: 8, fat: 8, fiber: 2, sugar: 6, sodium: 300 },
    { key: 'coffee', name: '黑咖啡', emoji: '☕', kcal: 5, carbs: 1, protein: 0, fat: 0, fiber: 0, sugar: 0, sodium: 2 }
  ];
  window.SHICANG = window.SHICANG || {};
  SHICANG.FOODS = foods;
  SHICANG.foodByKey = function (key) {
    return foods.find(function (f) { return f.key === key; }) || foods[0];
  };
})();
