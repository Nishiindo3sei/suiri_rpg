// 問題の候補を探す
// node tools/search.js monster=knight cands=knight,wolf turns=4 allyHp=40,30,30 flags=taunt requires=taunt
//                      must=盾構え tries=300 maxW=50 hp=120
// hp は正体のHPを一時的に変える。requires を付けると、その技なしでは勝てない真相だけを出す
'use strict';
const path = require('path');
const E = require(path.join(__dirname, '..', 'js', 'engine.js'));
const V = require(path.join(__dirname, 'verify.js'));

const a = Object.fromEntries(process.argv.slice(2).map(s => s.split('=')));
const monster = a.monster;
if (a.hp) E.MONSTERS[monster].hp = Number(a.hp);
if (a.trait) E.MONSTERS[monster].trait = a.trait.split("+");
if (a.guard) E.MONSTERS[monster].skills = E.MONSTERS[monster].skills.concat([{ name: "鉄の構え", kind: "guard", phys: true, magic: true, desc: "そのターンに受けるすべてのダメージが半分" }]);
// regen=N で再生量を一時的に変える
if (a.regen && E.MONSTERS[monster].rule) E.MONSTERS[monster].rule = Object.assign({}, E.MONSTERS[monster].rule, { amount: Number(a.regen) });
// pw=技番号:威力（例 pw=0:16）で正体の技の威力を一時的に変える
if (a.pw) {
  E.MONSTERS[monster].skills = E.MONSTERS[monster].skills.slice();
  for (const kv of a.pw.split(',')) { const [k, v] = kv.split(':').map(Number); E.MONSTERS[monster].skills[k] = Object.assign({}, E.MONSTERS[monster].skills[k], { power: v }); }
}
const pr = { candidates: (a.cands || monster).split(','), turns: Number(a.turns || 4) };
if (a.allyHp) pr.allyHp = a.allyHp.split(',').map(Number);
for (const f of (a.flags || '').split(',').filter(Boolean)) pr[f] = true;
if (a.requires) pr.requires = a.requires;
const cfg = E.cfgOf(pr);
const tries = Number(a.tries || 300), maxW = Number(a.maxW || 50);
const opts = E.enemyOptions(E.MONSTERS[monster]);
const hs = V.allHypotheses(pr.candidates, cfg.turns);
// 全員攻撃の結果ごとに仮説を分けておく（毎回すべてを流し直さない）
const byAA = new Map();
for (const h of hs) { const k = V.keyNum(E.simulate(E.allAttack(cfg.turns), h, false, 0, cfg)); let l = byAA.get(k); if (!l) byAA.set(k, l = []); l.push(h); }
const seen = new Set();
const stat = {};
const inc = k => { stat[k] = (stat[k] || 0) + 1; if (a.log) console.log('  ' + k); };
let found = 0;
for (let i = 0; i < tries && found < 10; i++) {
  const actions = Array.from({ length: cfg.turns }, () => opts[Math.floor(Math.random() * opts.length)]);
  const key = JSON.stringify(actions);
  if (seen.has(key)) continue; seen.add(key);
  const truth = { monster, actions };
  const desc = actions.map(x => E.enemyActName(E.MONSTERS[monster], x)).join(' / ');
  if (a.must && !desc.includes(a.must)) continue;
  const aa = E.simulate(E.allAttack(cfg.turns), truth, false, 0, cfg);
  if (aa.win) { inc('全員攻撃で勝てる'); continue; }
  // 軽い判定（全員攻撃の後の候補と、人が筋書きを決める手数）を先にする
  const k0 = V.keyNum(aa);
  const rem = byAA.get(k0) || [];
  const remain = rem.length, remMon = new Set(rem.map(h => h.monster)).size;
  if (a.v2 && remMon < 2) { inc('全員攻撃で正体が決まる'); continue; }
  // hs=N：よく考える人が筋書きを1つに決めるのに N 手以上かかる真相だけ（決まらないものも通す）。hid=1 なら正体は決められること
  let hsInfo = '';
  if (a.hs) {
    const hs = V.humanNarrow(Object.assign({}, pr, { truth }), 'script', rem);
    // 行き詰まった（どの単純な指示でも分けられない）ときは、それまでの出撃の数で数える
    const used = hs.at || hs.trail.length - 1;
    if (used < Number(a.hs)) { inc('筋書きがすぐ決まる'); continue; }
    if (a.hid) { const hm = V.humanNarrow(Object.assign({}, pr, { truth }), 'monster', rem); if (!hm.at) { inc('人では正体が決まらない'); continue; } hsInfo = ' hid=' + hm.at; }
    hsInfo = ' hs=' + (hs.at || 'x' + hs.left) + hsInfo;
  }
  // 新技なしで勝てる真相を先に除く（こちらの数えあげのほうが軽い）
  if (pr.requires && V.needsSkill(Object.assign({}, pr, { truth })) > 0) { inc('新技なしで勝てる'); if (a.log) console.log('  新技なしで勝てる'); continue; }
  const w = V.countWins(truth, pr, false, maxW);
  if (w < 1) { inc('勝てない'); if (a.log) console.log('  勝てない'); continue; }
  if (w > maxW) { inc('勝ち筋が多い'); if (a.log) console.log('  多い w=' + w); continue; }
  if (a.minW && w < Number(a.minW)) { inc('勝ち筋が少ない'); continue; }
  // sync=1：すてみを敵の物理の構えの直前に合わせないと勝てない真相だけ
  if (a.sync) { const sw = V.syncWins(Object.assign({}, pr, { truth })); if (sw !== 0) { inc('合わせ不要'); continue; } hsInfo += ' sync'; }
  // v2=1：全員攻撃の後に正体が2体以上残り、賢いプレイヤーが「特定しないと勝てない」まま勝てる真相だけ
  let idinfo = '', md = '', mi = '';
  if (a.v2) {
    if (remMon < 2) { inc('全員攻撃で正体が決まる'); continue; }
    // misid=N：正体を取り違えても勝てる勝ち筋が N 個以下の真相だけ
    if (a.misid !== undefined) { const r = V.misidentWins(Object.assign({}, pr, { truth }), rem); if (r.bad > Number(a.misid)) { inc('取り違えでも勝てる'); continue; } mi = ' misid=' + r.bad; }
    // mindef=N：勝ち筋の防衛系の行動が最低 N 個要る真相だけ
    if (a.mindef) { md = V.minDefense(truth, pr); if (md < Number(a.mindef)) { inc('防衛が少ない'); if (a.log) console.log('  防衛が少ない md=' + md); continue; } md = ' def=' + md; }
    const sp = V.smartPlayer(Object.assign({}, pr, { truth }), false);
    if (!sp.won || sp.multiCommonWin || sp.identifiedAt < Number(a.minIdent || 2)) { inc(sp.multiCommonWin ? '特定せずに勝てる' : !sp.won ? '賢いプレイヤーが勝てない' : 'すぐ特定できる'); continue; }
    idinfo = ` id=${sp.identifiedAt} sorties=${sp.sorties}`;
  }
  console.log(`wins=${w}${md}${mi}${hsInfo} remain=${remain} mon=${remMon}${idinfo} :: ${desc} :: ${JSON.stringify(actions)}`);
  found++;
}
console.log(stat);
