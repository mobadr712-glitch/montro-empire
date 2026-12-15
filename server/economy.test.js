import test from 'node:test';
import assert from 'node:assert/strict';
import { newPlayer, apply, tick, netWorth, maxDebt } from './economy.js';

const P = () => newPlayer();
const at = (type, extra = {}) => ({ type, city: 'borg', gx: 0, gz: 0, ...extra });

test('buy deducts land price and blocks double buy', () => {
  const p = P(); apply(p, at('buy'));
  assert.equal(p.money, 230000);
  assert.throws(() => apply(p, at('buy')), /already owned/);
});
test('cannot build on unowned plot or outside grid', () => {
  const p = P();
  assert.throws(() => apply(p, at('build', { building: 'villa' })), /not owned/);
  assert.throws(() => apply(p, at('buy', { gx: 9 })), /bad plot/);
});
test('build, upgrade and sell refund 70%', () => {
  const p = P(); apply(p, at('buy')); apply(p, at('build', { building: 'villa' })); apply(p, at('upgrade'));
  assert.equal(p.plots['borg:0,0'].built, 'palace');
  const before = p.money; apply(p, at('sell'));
  assert.equal(p.money - before, 70000);
});
test('locked cities need unlock payment', () => {
  const p = P();
  assert.throws(() => apply(p, at('unlock', { city: 'sahel' })), /not enough money/);
  p.money = 600000; apply(p, at('unlock', { city: 'sahel' }));
  assert.equal(p.money, 100000);
});
test('loan respects limit and repay works', () => {
  const p = P();
  for (let i = 0; i < 3; i++) apply(p, at('loan'));
  assert.equal(p.debt, 300000); assert.throws(() => apply(p, at('loan')), /loan limit/);
  apply(p, at('repay')); assert.equal(p.debt, 200000);
});
test('tick pays rent minus interest and caps offline time', () => {
  const p = P(); apply(p, at('buy')); apply(p, at('build', { building: 'villa' }));
  const m = p.money; p.lastTick = 0; tick(p, 30000);
  assert.equal(p.money - m, 3 * 1200);
});
test('bankruptcy when debt exceeds net worth', () => {
  const p = P(); p.money = 0; p.debt = 500000; p.lastTick = 0; tick(p, 10000);
  assert.equal(p.bankrupt, true); assert.throws(() => apply(p, at('buy')), /bankrupt/);
});
test('netWorth and maxDebt grow with buildings', () => {
  const p = P(); const base = maxDebt(p); apply(p, at('buy')); apply(p, at('build', { building: 'mall' }));
  assert.ok(maxDebt(p) > base); assert.ok(netWorth(p) > 0);
});
