export const DEFAULT_CATEGORIES = Object.freeze({
  expense: Object.freeze([
    ['餐饮', '🍲'], ['购物', '🛒'], ['服饰', '👕'], ['日用', '🧴'], ['数码', '📱'],
    ['美妆', '💄'], ['护肤', '🧼'], ['应用软件', '📲'], ['住房', '🏠'], ['交通', '🚕'],
    ['娱乐', '🎮'], ['医疗', '🩺'], ['通讯', '📞'], ['汽车', '🚗'], ['学习', '📖'],
    ['办公', '🖨️'], ['运动', '🏃'], ['社交', '👥'], ['人情', '🎁'], ['育儿', '🍼'],
    ['宠物', '🐾'], ['旅行', '🧳'], ['度假', '🏖️'], ['烟酒', '🍷'], ['彩票', '🎟️'],
  ].map(([name, icon]) => Object.freeze({ name, icon }))),
  income: Object.freeze([
    ['工资', '💼'], ['奖金', '🎉'], ['兼职', '🧰'], ['投资收益', '📈'], ['礼金', '🧧'], ['其它收入', '💰'],
  ].map(([name, icon]) => Object.freeze({ name, icon }))),
});

export function missingDefaultCategories(existing, flow) {
  const known = new Set(existing.filter(item => item.flow === flow).map(item => item.name.trim().toLocaleLowerCase()));
  return DEFAULT_CATEGORIES[flow].filter(item => !known.has(item.name.toLocaleLowerCase()));
}

// Hide only categories from the previous built-in set that are no longer in
// the compact screenshot-based set. User-created categories remain available.
const retiredExpenseDefaults = new Set([
  '三餐', '零食', '衣服', '孩子', '话费网费', '日用品', '红包', '汽车/加油',
  '请客送礼', '电器数码', '其它', '水电煤',
]);

export function visibleQuickEntryCategories(categories, flow) {
  const currentDefaults = new Set((DEFAULT_CATEGORIES[flow] ?? []).map(item => item.name));
  return categories.filter(item => item.flow === flow && !(flow === 'expense' && retiredExpenseDefaults.has(item.name) && !currentDefaults.has(item.name)));
}
