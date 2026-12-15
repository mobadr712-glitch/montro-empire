// سيرفر بدون أي dependencies: حسابات + حفظ سحابي + ليدربورد + سوق أراضي بين اللاعيبة
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { newPlayer, apply, tick, netWorth, plotKey } from './economy.js';

const PORT = process.env.PORT || 3000, ORIGIN = process.env.ALLOW_ORIGIN || '*', FILE = process.env.DATA_FILE || 'data.json';
const MARKET_FEE = 0.05;
let db = { players: {}, tokens: {}, listings: [] };
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { /* أول تشغيل */ }
let dirty = false;
setInterval(() => { if (dirty) { fs.writeFileSync(FILE, JSON.stringify(db)); dirty = false; } }, 5000);

const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const hits = new Map();
setInterval(() => hits.clear(), 60000);
const send = (res, code, obj) => {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Headers': 'Content-Type,Authorization', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' });
  res.end(JSON.stringify(obj));
};
const readBody = (req) => new Promise((ok, no) => {
  let s = '';
  req.on('data', (c) => { s += c; if (s.length > 4096) { req.destroy(); no(new Error('too large')); } });
  req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch { no(new Error('bad json')); } });
});
const pub = (p) => ({ name: p.name, money: p.money, debt: p.debt, unlocked: p.unlocked, plots: p.plots, bankrupt: p.bankrupt, netWorth: netWorth(p) });
const listed = (key) => db.listings.some((l) => l.key === key);

function handle(p, a) {
  const key = plotKey(a.city, a.gx, a.gz);
  if (['build', 'upgrade', 'sell'].includes(a.type) && listed(`${p.id}|${key}`)) throw new Error('plot is listed on market');
  if (a.type === 'list') {
    const price = Number(a.price);
    if (!p.plots[key]) throw new Error('not owned');
    if (!Number.isInteger(price) || price < 1000 || price > 1e8) throw new Error('bad price');
    if (listed(`${p.id}|${key}`)) throw new Error('already listed');
    db.listings.push({ id: crypto.randomUUID(), seller: p.id, sellerName: p.name, key: `${p.id}|${key}`, plot: key, price });
  } else if (a.type === 'delist') {
    db.listings = db.listings.filter((l) => !(l.seller === p.id && l.id === a.id));
  } else if (a.type === 'buyListing') {
    const l = db.listings.find((x) => x.id === a.id); if (!l) throw new Error('listing not found');
    const s = db.players[l.seller]; if (!s || s.id === p.id) throw new Error('invalid seller');
    const city = l.plot.split(':')[0];
    if (!p.unlocked.includes(city)) throw new Error('city locked');
    if (p.plots[l.plot]) throw new Error('already owned');
    if (p.money < l.price) throw new Error('not enough money');
    p.money -= l.price; s.money += Math.round(l.price * (1 - MARKET_FEE));
    p.plots[l.plot] = s.plots[l.plot]; delete s.plots[l.plot];
    db.listings = db.listings.filter((x) => x.id !== l.id);
  } else apply(p, a);
}

http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  try {
    const now = Date.now(), ip = req.socket.remoteAddress;
    const n = (hits.get(ip) || 0) + 1; hits.set(ip, n); if (n > 120) return send(res, 429, { error: 'rate limit' });
    const { pathname } = new URL(req.url, 'http://x');
    if (req.method === 'GET' && pathname === '/api/leaderboard')
      return send(res, 200, Object.values(db.players).map((p) => ({ name: p.name, netWorth: netWorth(p) })).sort((a, b) => b.netWorth - a.netWorth).slice(0, 20));
    if (req.method === 'GET' && pathname === '/api/market') return send(res, 200, db.listings);
    if (req.method === 'POST' && pathname === '/api/register') {
      const name = String((await readBody(req)).name || '').trim().slice(0, 20);
      if (name.length < 2) throw new Error('name too short');
      const id = crypto.randomUUID(), token = crypto.randomBytes(24).toString('hex');
      db.players[id] = { id, name, ...newPlayer() }; db.tokens[sha(token)] = id; dirty = true;
      return send(res, 201, { id, token });
    }
    const p = db.players[db.tokens[sha((req.headers.authorization || '').replace('Bearer ', ''))]];
    if (!p) return send(res, 401, { error: 'unauthorized' });
    tick(p, now); dirty = true;
    if (req.method === 'GET' && pathname === '/api/state') return send(res, 200, pub(p));
    if (req.method === 'POST' && pathname === '/api/action') { handle(p, await readBody(req)); return send(res, 200, pub(p)); }
    send(res, 404, { error: 'not found' });
  } catch (e) { send(res, 400, { error: e.message }); }
}).listen(PORT, () => console.log(`Montro server on :${PORT}`));
