// What can be bought, and for how many Telegram Stars. The page shows this list and the table
// server charges by it, so the two cannot disagree. Everything here changes how a table looks
// and nothing changes how a game is played.

export const ITEMS = {
  'back-navy': { slot: 'back', stars: 25, en: 'Navy', ru: 'Синяя' },
  'back-emerald': { slot: 'back', stars: 25, en: 'Emerald', ru: 'Изумруд' },
  'back-rose': { slot: 'back', stars: 25, en: 'Rose', ru: 'Роза' },
  'back-gold': { slot: 'back', stars: 40, en: 'Black & gold', ru: 'Чёрное золото' },
  'felt-midnight': { slot: 'felt', stars: 30, en: 'Midnight', ru: 'Полночь' },
  'felt-burgundy': { slot: 'felt', stars: 30, en: 'Burgundy', ru: 'Бордо' },
  'felt-ocean': { slot: 'felt', stars: 30, en: 'Ocean', ru: 'Океан' },
  'felt-charcoal': { slot: 'felt', stars: 30, en: 'Charcoal', ru: 'Графит' },
  'set-marble': { slot: 'set', stars: 30, en: 'Marble', ru: 'Мрамор' },
  'set-forest': { slot: 'set', stars: 30, en: 'Forest', ru: 'Лес' },
  'set-night': { slot: 'set', stars: 30, en: 'Night', ru: 'Ночь' },
  'frame-gold': { slot: 'frame', stars: 20, en: 'Gold', ru: 'Золото' },
  'frame-neon': { slot: 'frame', stars: 20, en: 'Neon', ru: 'Неон' },
  'frame-ruby': { slot: 'frame', stars: 20, en: 'Ruby', ru: 'Рубин' },
  'pack-table': { slot: 'pack', stars: 15, en: 'Card sharp', ru: 'Картёжник' },
  'pack-party': { slot: 'pack', stars: 15, en: 'Party', ru: 'Праздник' },
};
export const SLOTS = ['back', 'felt', 'set', 'frame', 'pack']; // card backs, table felts, board sets, avatar frames, reactions
export const WORN = ['back', 'felt', 'set', 'frame'];          // one of each is worn; packs are simply owned
export const PACKS = { 'pack-table': ['🃏', '♠️', '🤡', '🫡', '🧠', '🥶'], 'pack-party': ['🥳', '🍾', '🔥', '👑', '🙈', '💐'] };
export const PASS = { stars: 150, period: 2592000 };            // the supporter pass: thirty days, renewed by Telegram
export const GIFT = { stars: 20 };                              // a look for everyone at one table, while that table lasts
export const DAY_MS = 24 * 3600000;                             // how long the one style opened by an advertisement stays open
export const giftable = (id) => !!ITEMS[id] && ['back', 'felt', 'set'].includes(ITEMS[id].slot);
