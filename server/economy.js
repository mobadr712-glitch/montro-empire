// منطق الاقتصاد (مصدر الحقيقة الوحيد على السيرفر) - دوال نقية قابلة للاختبار
export const COST = { villa: 20000, tower: 60000, mall: 120000, palace: 100000 };
export const RENT = { villa: 1200, tower: 4000, mall: 9000, palace: 8000 };
export const CITIES = {
  borg: { land: 20000, rent: 1, unlock: 0 },
  sahel: { land: 60000, rent: 1.6, unlock: 500000 },
  tagamoa: { land: 120000, rent: 2.4, unlock: 1500000 },
  october: { land: 90000, rent: 2, unlock: 3000000 },
};
const UPGRADE = 80000, TICK_MS = 10000, MAX_OFFLINE_TICKS = 360;
const err = (m) => { throw new Error(m); };
export const plotKey = (c, x, z) => `${c}:${x},${z}`;
const inGrid = (x, z) => Number.isInteger(x) && Number.isInteger(z) && Math.abs(x) <= 2 && Math.abs(z) <= 2;

export const newPlayer = () => ({ money: 250000, debt: 0, unlocked: ['borg'], plots: {}, bankrupt: false, lastTick: Date.now() });
export const builtValue = (p) => Object.values(p.plots).reduce((s, q) => s + (q.built ? COST[q.built] : 0), 0);
export const maxDebt = (p) => 300000 + Math.round(0.5 * builtValue(p));
export const netWorth = (p) => p.money - p.debt + Math.round(builtValue(p) * 0.7);
export const income = (p) => Object.entries(p.plots).reduce((s, [k, q]) => s + (q.built ? RENT[q.built] * CITIES[k.split(':')[0]].rent : 0), 0);

export function tick(p, now = Date.now()) {
  const n = Math.min(Math.floor((now - p.lastTick) / TICK_MS), MAX_OFFLINE_TICKS);
  for (let i = 0; i < n && !p.bankrupt; i++) {
    p.money += income(p) - Math.round(p.debt * 0.01);
    if (p.debt > 0 && netWorth(p) < 0) p.bankrupt = true;
  }
  p.lastTick = n > 0 ? p.lastTick + n * TICK_MS : p.lastTick;
  if (now - p.lastTick > TICK_MS * MAX_OFFLINE_TICKS) p.lastTick = now;
}

export function apply(p, a) {
  if (p.bankrupt) err('bankrupt');
  const c = CITIES[a.city], key = plotKey(a.city, a.gx, a.gz);
  const plot = () => { if (!c || !inGrid(a.gx, a.gz)) err('bad plot'); return p.plots[key]; };
  switch (a.type) {
    case 'unlock':
      if (!c) err('bad city'); if (p.unlocked.includes(a.city)) err('already unlocked');
      if (p.money < c.unlock) err('not enough money');
      p.money -= c.unlock; p.unlocked.push(a.city); break;
    case 'buy':
      plot(); if (!p.unlocked.includes(a.city)) err('city locked'); if (p.plots[key]) err('already owned');
      if (p.money < c.land) err('not enough money');
      p.money -= c.land; p.plots[key] = { built: null }; break;
    case 'build': {
      const q = plot(); if (!q) err('not owned'); if (q.built) err('occupied');
      if (!['villa', 'tower', 'mall'].includes(a.building)) err('bad building');
      if (p.money < COST[a.building]) err('not enough money');
      p.money -= COST[a.building]; q.built = a.building; break; }
    case 'upgrade': {
      const q = plot(); if (!q || q.built !== 'villa') err('only villa');
      if (p.money < UPGRADE) err('not enough money');
      p.money -= UPGRADE; q.built = 'palace'; break; }
    case 'sell': {
      const q = plot(); if (!q || !q.built) err('nothing to sell');
      p.money += Math.round(COST[q.built] * 0.7); q.built = null; break; }
    case 'loan': {
      const amt = Math.min(100000, maxDebt(p) - p.debt); if (amt <= 0) err('loan limit');
      p.debt += amt; p.money += amt; break; }
    case 'repay': {
      const amt = Math.min(100000, p.debt, p.money); if (amt <= 0) err('nothing to repay');
      p.debt -= amt; p.money -= amt; break; }
    default: err('unknown action');
  }
}
