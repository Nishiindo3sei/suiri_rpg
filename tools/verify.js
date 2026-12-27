// 問題の検証ツール：node tools/verify.js [問題番号] [--fast]
// 仕様書「問題の作成基準」を調べる。
// 勝てる指示の数は、同じ戦況になった指示をまとめて数える方式で、全指示を正確に数える（ターン数が増えても使える）
'use strict';
const path = require('path');
const E = require(path.join(__dirname, '..', 'js', 'engine.js'));
const { PROBLEMS } = require(path.join(__dirname, '..', 'js', 'problems.js'));

// 指示表の上での状態 ps = {s: 動けないマスのビット, u: 使った1回限りの技のビット}
// すてみ・妨害の次のターンのマスは「動けない」で1通りに数える（plan 上は 0）。1回限りの技は2度選べない
const PS0 = { s: 0, u: 0 };
function nextPlanStun(ps, codes) {
  let s = 0, u = ps.u;
  for (let i = 0; i < 3; i++) {
    if (ps.s & (1 << i)) continue;
    if (E.STUNS(codes[i])) s |= 1 << i;
    if (E.ONCE[codes[i]]) u |= E.ONCE[codes[i]];
  }
  return { s, u };
}
function turnCombos(pr, ps) {
  const lists = [0, 1, 2].map(i => (ps.s & (1 << i)) ? [0] : E.allyCodes(pr, i).filter(c => !(E.ONCE[c] && (ps.u & E.ONCE[c]))));
  const out = [];
  for (const a of lists[0]) for (const b of lists[1]) for (const c of lists[2]) out.push([a, b, c]);
  return out;
}
const bits = ps => ps.s + ps.u * 8;

// 残りターンの指示の通り数
function suffixCounter(pr, turns) {
  const memo = new Map();
  const f = (t, ps) => {
    if (t >= turns) return 1;
    const k = t * 1000 + bits(ps);
    if (memo.has(k)) return memo.get(k);
    let n = 0;
    for (const c of turnCombos(pr, ps)) n += f(t + 1, nextPlanStun(ps, c));
    memo.set(k, n);
    return n;
  };
  return f;
}

function totalPlans(pr) { return suffixCounter(pr, E.cfgOf(pr).turns)(0, PS0); }

// 敵の単体技の最大攻撃回数（反撃は1回ごとに返すので上限計算に使う）
const MAX_HITS = Math.max(1, ...Object.values(E.MONSTERS).flatMap(m => m.skills.map(k => k.hits || 1)));
// 反転で敵の回復をダメージに変えられる最大量
const MAX_REVERSE = Math.max(0, ...Object.values(E.MONSTERS).map(m => (m.rule && m.rule.kind === 'regen' ? m.rule.amount : 0)));
// 味方 i が使える倍化の技
const boostsOf = (pr, i) => { const c = E.allyCodes(pr, i); return { ch: c.includes(E.ACT_CHARGE), su: c.includes(E.ACT_SUTEMI) }; };
// 1人ぶんの上限：r ターンで攻撃力 a の何倍まで出せるか
function allyMult(ch, su, r, charged) {
  if (ch && su) return Math.ceil(4 * r / 3) + 2 + 2 * charged;
  if (ch) return r + 1 + charged;
  if (su) return r + 1;
  return r;
}
// 残りターン r で与えられるダメージの上限（ゆるめ）。これより敵HPが多ければ勝てない
function makeBound(pr) {
  const bs = [0, 1, 2].map(i => boostsOf(pr, i));
  return (st, r) => {
    let b = 0;
    for (let i = 0; i < 3; i++) if (st.hp[i] > 0 || pr.revive) {
      let a = E.ALLIES[i].atk;
      if (i === 0 && pr.counter) a = Math.max(a, E.COUNTER_DMG * MAX_HITS);
      b += a * allyMult(bs[i].ch, bs[i].su, r, st.charged[i] ? 1 : 0);
      if (i === 0 && pr.smash) b += E.ALLIES[0].atk * 3;
    }
    if (pr.reverse && !st.regen) b += MAX_REVERSE;
    return b;
  };
}

// 真相が分かっているときの、より厳しい上限（数えあげ用）
// ため＋すてみでも平均で 4/3 倍まで。反撃は敵がそのターンに戦士を単体で狙うときだけ
function makeTruthBound(pr, truth, turns) {
  const m = E.MONSTERS[truth.monster];
  const counterAt = [];
  for (let t = 0; t < turns; t++) {
    const ea = truth.actions[t], sk = ea && m.skills[ea.s];
    counterAt.push(pr.counter && sk && sk.kind === 'single' && ea.t === 0 ? E.COUNTER_DMG * (sk.hits || 1) : 0);
  }
  const counterFrom = counterAt.map((_, t) => counterAt.slice(t).reduce((x, y) => x + y, 0));
  const bs = [0, 1, 2].map(i => boostsOf(pr, i));
  const rev = pr.reverse && m.rule && m.rule.kind === 'regen' ? m.rule.amount : 0;
  return (st, t) => {
    const r = turns - t;
    let b = 0;
    for (let i = 0; i < 3; i++) {
      if (!(st.hp[i] > 0 || pr.revive)) continue;
      b += E.ALLIES[i].atk * allyMult(bs[i].ch, bs[i].su, r, st.charged[i] ? 1 : 0);
      if (i === 0) {
        if (pr.smash && !(st.used & E.ONCE[E.ACT_SMASH])) b += E.ALLIES[0].atk * 3;
        b += counterFrom[t];
      }
    }
    if (!st.regen) b += rev;
    return b;
  };
}

// 防衛系の行動：防御・回復・挑発・かばう・蘇生・祈り
const DEF_CODES = new Set([E.ACT_DEFEND, 2, 3, 4, E.ACT_TAUNT, E.ACT_COVER + 1, E.ACT_COVER + 2, E.ACT_REVIVE, E.ACT_REVIVE + 1, E.ACT_PRAY]);
// 勝てる指示のうち、防衛系の行動がいちばん少ないものの個数（勝てなければ Infinity）
// 勝負がついた後のターンは数えない
function minDefense(truth, pr, wantMax) {
  const cfg = E.cfgOf(pr);
  const tb = makeTruthBound(pr, truth, cfg.turns);
  const memo = Array.from({ length: cfg.turns }, () => new Map());
  const rec = (t, st, ps) => {
    if (st.end === 1) return 0;
    const NG = wantMax ? -Infinity : Infinity;
    if (st.end === 2 || t >= cfg.turns) return NG;
    if (tb(st, t) < st.ehp) return NG;
    const k = bits(ps) + '|' + E.stateKey(st);
    const m = memo[t];
    if (m.has(k)) return m.get(k);
    let best = NG;
    for (const c of turnCombos(pr, ps)) {
      const ns = E.step(E.cloneState(st), t, c, truth, cfg, null);
      const d = c.reduce((n, x, i) => n + (DEF_CODES.has(x) && st.hp[i] > 0 && !st.stun[i] ? 1 : 0), 0);
      const r = d + rec(t + 1, ns, nextPlanStun(ps, c));
      if (wantMax ? r > best : r < best) best = r;
    }
    m.set(k, best);
    return best;
  };
  return rec(0, E.initState(truth, cfg), PS0);
}

// 勝てる指示の数（正確）。wantPlan なら勝てる指示を1つ組み立てて返す
// cap を渡すと、cap を超えた時点で数えるのをやめる（cap 以下なら正確な数、超えたら cap より大きい値を返す）
function countWins(truth, pr, wantPlan, cap) {
  const cfg = E.cfgOf(pr);
  const suffix = suffixCounter(pr, cfg.turns);
  const tb = makeTruthBound(pr, truth, cfg.turns);
  const bound = (st, r) => tb(st, cfg.turns - r);
  // Map は1つあたり約1670万件までなので、ターンごとに分ける
  const memo = Array.from({ length: cfg.turns }, () => new Map());
  const rec = (t, st, ps) => {
    if (st.end === 1) return suffix(t, ps);
    if (st.end === 2 || t >= cfg.turns) return 0;
    if (bound(st, cfg.turns - t) < st.ehp) return 0;
    const k = bits(ps) + '|' + E.stateKey(st);
    const m = memo[t];
    if (m.has(k)) return m.get(k);
    let n = 0;
    for (const c of turnCombos(pr, ps)) {
      const ns = E.step(E.cloneState(st), t, c, truth, cfg, null);
      n += rec(t + 1, ns, nextPlanStun(ps, c));
      if (cap && n > cap) break;
    }
    m.set(k, n);
    return n;
  };
  const st0 = E.initState(truth, cfg);
  const total = rec(0, st0, PS0);
  if (!wantPlan) return total;
  if (!total) return null;
  // 数えた結果をたどって、勝てる指示を1つ作る（勝った後のターンは全員攻撃）
  const plan = new Array(cfg.turns * 3).fill(0);
  let st = st0, ps = PS0;
  for (let t = 0; t < cfg.turns && st.end !== 1; t++) {
    for (const c of turnCombos(pr, ps)) {
      const ns = E.step(E.cloneState(st), t, c, truth, cfg, null);
      const nps = nextPlanStun(ps, c);
      if (ns.end === 1 || rec(t + 1, ns, nps) > 0) {
        plan[t * 3] = c[0]; plan[t * 3 + 1] = c[1]; plan[t * 3 + 2] = c[2];
        st = ns; ps = nps; break;
      }
    }
  }
  return plan;
}

// 勝てる指示を1つ探す（hs のすべての仮説で勝つもの）。なければ null
function findAllWin(hs, pr, limitMs) {
  const cfg = E.cfgOf(pr);
  const T = cfg.turns;
  const plan = new Array(T * 3).fill(0);
  const failed = new Set();
  let failedChars = 0;
  const deadline = Date.now() + (limitMs || 120000);
  const bound = makeBound(pr);
  let timeout = false;
  const rec = (items, t, ps) => {
    if (!items.length) return true;
    if (t >= T) return false;
    if (Date.now() > deadline) { timeout = true; return false; }
    for (const it of items) if (bound(it.s, T - t) < it.s.ehp) return false;
    const key = t + '|' + bits(ps) + '|' + items.map(it => it.i + ':' + E.stateKey(it.s)).join(';');
    if (failed.has(key)) return false;
    for (const c of turnCombos(pr, ps)) {
      const next = [];
      let ok = true;
      for (const it of items) {
        const ns = E.step(E.cloneState(it.s), t, c, it.h, cfg, null);
        if (ns.end === 2) { ok = false; break; }
        if (ns.end === 0) next.push({ i: it.i, h: it.h, s: ns });
      }
      if (!ok) continue;
      plan[t * 3] = c[0]; plan[t * 3 + 1] = c[1]; plan[t * 3 + 2] = c[2];
      if (rec(next, t + 1, nextPlanStun(ps, c))) return true;
    }
    // 記録はおよそ2億文字まで（仮説が多いと鍵が長くなり、メモリを使い切るため）
    if (failedChars < 2e8) { failed.add(key); failedChars += key.length; }
    return false;
  };
  const items = hs.map((h, i) => ({ i, h, s: E.initState(h, cfg) }));
  const ok = rec(items, 0, PS0);
  if (timeout) return { timeout: true };
  if (!ok) return null;
  // 勝った後のターンは 0 のまま（すてみの反動マスも 0）
  return plan;
}

function randomPlan(pr) {
  const T = E.cfgOf(pr).turns;
  const p = new Array(T * 3).fill(0);
  let ps = PS0;
  for (let t = 0; t < T; t++) {
    const c = [0, 1, 2].map(i => {
      if (ps.s & (1 << i)) return 0;
      const l = E.allyCodes(pr, i).filter(x => !(E.ONCE[x] && (ps.u & E.ONCE[x])));
      return l[Math.floor(Math.random() * l.length)];
    });
    p[t * 3] = c[0]; p[t * 3 + 1] = c[1]; p[t * 3 + 2] = c[2];
    ps = nextPlanStun(ps, c);
  }
  return p;
}

function allHypotheses(candidates, turns) {
  turns = turns || E.TURNS;
  const hs = [];
  for (const id of candidates) {
    const opts = E.enemyOptions(E.MONSTERS[id]);
    const rec = (acc) => {
      if (acc.length === turns) { hs.push({ monster: id, actions: acc }); return; }
      for (const o of opts) rec(acc.concat([o]));
    };
    rec([]);
  }
  return hs;
}

// 結果を数値の鍵にする
function keyNum(r) {
  let k = r.win ? 1 : 0;
  for (let i = 0; i < 3; i++) k = k * 61 + r.hp[i];
  return k * 1024 + r.dealt;
}

function fmtPlan(p) {
  const rows = [];
  for (let t = 0; t < p.length / 3; t++) rows.push('T' + (t + 1) + ':' + [0, 1, 2].map(i => E.actName(p[t * 3 + i])).join('/'));
  return rows.join('  ');
}

// 賢いプレイヤー：全仮説で勝てる指示があれば出撃。なければ結果の分かれ方が最も細かい指示を選ぶ
function smartPlayer(pr, verbose) {
  const cfg = E.cfgOf(pr);
  let H = allHypotheses(pr.candidates, cfg.turns);
  const total = totalPlans(pr);
  let sorties = 0;
  let plan = E.allAttack(cfg.turns);
  // 特定の記録：正体が1体に決まった出撃の回数、正体が2体以上残るのに全員に勝てる指示があったか
  const monsOf = hs => new Set(hs.map(h => h.monster)).size;
  // trail：出撃ごとの残り（m=正体の候補の数、h=筋書きの数）。最初の要素は出撃前
  const info = { identifiedAt: 0, monstersAfterFirst: 0, multiCommonWin: false, timeouts: 0, trail: [{ m: monsOf(H), h: H.length }] };
  while (sorties < 10) {
    sorties++;
    const res = E.simulate(plan, pr.truth, false, 0, cfg);
    const key = keyNum(res);
    if (verbose) console.log(`  出撃${sorties}: ${fmtPlan(plan)} → ${E.outcomeKey(res)}`);
    if (res.win) return Object.assign({ sorties, won: true }, info);
    H = H.filter(h => keyNum(E.simulate(plan, h, false, 0, cfg)) === key);
    const nm = monsOf(H);
    info.trail.push({ m: nm, h: H.length });
    if (sorties === 1) info.monstersAfterFirst = nm;
    if (nm === 1 && !info.identifiedAt) info.identifiedAt = sorties;
    if (verbose) console.log(`    残る仮説: ${H.length}（正体の候補 ${nm}体）`);
    // 仮説が1つに絞れたら、数えあげから勝てる指示を直接組み立てる
    if (H.length === 1) { const w = countWins(H[0], pr, true); if (w) { plan = w; continue; } }
    const aw = findAllWin(H, pr);
    if (aw && aw.timeout) info.timeouts++;
    if (aw && !aw.timeout && nm >= 2) { info.multiCommonWin = true; if (verbose) console.log('    ！正体が絞れていないのに全員に勝てる指示がある'); }
    if (aw && !aw.timeout) { plan = aw; continue; }
    if (aw && aw.timeout && verbose) console.log('    （全仮説で勝てる指示の探索は時間切れ）');
    const poolSize = Math.min(total, Math.max(3000, Math.floor(4e7 / H.length)));
    let best = null, bestScore = Infinity, bestWins = -1;
    const counts = new Map();
    for (let j = 0; j < poolSize; j++) {
      const p = randomPlan(pr);
      counts.clear(); let wins = 0;
      for (const h of H) {
        const r = E.simulate(p, h, false, 0, cfg);
        if (r.win) wins++;
        const k = keyNum(r);
        counts.set(k, (counts.get(k) || 0) + 1);
      }
      let s = 0; for (const c of counts.values()) s += c * c;
      if (s < bestScore || (s === bestScore && wins > bestWins)) { bestScore = s; best = p; bestWins = wins; }
    }
    plan = best;
  }
  return Object.assign({ sorties, won: false }, info);
}

// 新しく解禁した技がないと勝てないか（problem.requires に技の旗の名前）
// requires は 'taunt' のような1つの名前か、'taunt,defend' のような並び。defend は「防御なし」で数える
const reqList = pr => (Array.isArray(pr.requires) ? pr.requires : String(pr.requires).split(',')).filter(Boolean);
const withoutSkill = (pr, f) => Object.assign({}, pr, f === 'defend' ? { noDefend: true } : f === 'heal' ? { noHeal: true } : { [f]: false });
// どれか1つでも外すと勝てる指示が残るなら、その最大数を返す（0なら全部が必須）
function needsSkill(pr) {
  if (!pr.requires) return null;
  let worst = 0;
  for (const f of reqList(pr)) worst = Math.max(worst, countWins(pr.truth, withoutSkill(pr, f)));
  return worst;
}

function check(idx, deep) {
  const pr = PROBLEMS[idx];
  const cfg = E.cfgOf(pr);
  const m = E.MONSTERS[pr.truth.monster];
  const flags = ['charge', 'sutemi', 'taunt', 'cover', 'counter', 'smash', 'jam', 'revive', 'pray'].filter(f => pr[f]).join('・');
  console.log(`\n== 問題${idx + 1}：${pr.title}（${pr.stage}${flags ? '・' + flags : ''}・${cfg.turns}ターン・味方HP ${cfg.hp.join('/')}） 正体=${m.name}`);
  console.log('  真相: ' + pr.truth.actions.map(a => E.enemyActName(m, a)).join(' / '));
  const aa = E.simulate(E.allAttack(cfg.turns), pr.truth, false, 0, cfg);
  console.log(`  全員攻撃: ${aa.win ? '勝利' : '敗北'} HP=${aa.hp.join(',')} 与ダメージ=${aa.dealt}`);
  const n = countWins(pr.truth, pr), total = totalPlans(pr);
  console.log(`  勝てる指示: ${n} / ${total}（${(n / total * 100).toFixed(4)}%）`);
  // 新本編（pr.v2）は勝ち筋を多めにしてよい（パズルは易しく、推理を主役にする）
  let ok = pr.v2 ? (n >= (pr.minWins || 10) && !aa.win && n / total < 0.05) : (n >= 1 && !aa.win && n / total < 0.005);
  const ns = needsSkill(pr);
  if (pr.v2 && deep) {
    const mi = misidentWins(pr);
    console.log(`  取り違えでも勝てる勝ち筋: ${mi.bad} / ${mi.wins}（全員攻撃と矛盾しない他の人形の筋書き ${mi.others} 通りに対して）`);
    ok = ok && mi.bad === 0;
  }
  if (pr.minDef) {
    const md = minDefense(pr.truth, pr);
    console.log(`  防衛系の行動（最少）: ${md} / ${cfg.turns * 3}（目標 ${pr.minDef} 以上）`);
    ok = ok && md >= pr.minDef;
  }
  if (ns !== null) {
    for (const f of reqList(pr)) console.log(`  ${f} なしで勝てる指示: ${countWins(pr.truth, withoutSkill(pr, f))}`);
    ok = ok && ns === 0;
  }
  if (deep) {
    const sp = smartPlayer(pr, true);
    console.log(`  賢いプレイヤー: ${sp.won ? sp.sorties + '回目の出撃で勝利' : '勝てず'}`);
    ok = ok && sp.won && sp.sorties <= 6;
    if (pr.v2) {
      console.log(`  特定：全員攻撃の後に残る正体 ${sp.monstersAfterFirst}体／正体が決まった出撃 ${sp.identifiedAt || '（決まらないまま勝利）'}回目／絞れていないのに全員に勝てる指示 ${sp.multiCommonWin ? 'あり' : 'なし'}${sp.timeouts ? '（時間切れ' + sp.timeouts + '回）' : ''}`);
      ok = ok && sp.monstersAfterFirst >= 2 && !sp.multiCommonWin && sp.identifiedAt >= (pr.minIdent || 2);
    }
  }
  return ok;
}

// 勝てる指示をすべて並べる（limit を超えたら打ち切る）
function enumWins(truth, pr, limit) {
  const cfg = E.cfgOf(pr);
  const tb = makeTruthBound(pr, truth, cfg.turns);
  // まず「この先に勝ちがあるか」を記憶つきで調べ、勝てる枝だけをたどる
  const memo = Array.from({ length: cfg.turns + 1 }, () => new Map());
  const can = (t, st, ps) => {
    if (st.end === 1) return true;
    if (st.end === 2 || t >= cfg.turns) return false;
    if (tb(st, t) < st.ehp) return false;
    const k = bits(ps) + '|' + E.stateKey(st);
    if (memo[t].has(k)) return memo[t].get(k);
    let ok = false;
    for (const c of turnCombos(pr, ps)) {
      if (can(t + 1, E.step(E.cloneState(st), t, c, truth, cfg, null), nextPlanStun(ps, c))) { ok = true; break; }
    }
    memo[t].set(k, ok);
    return ok;
  };
  const out = [], cur = [];
  const rec = (t, st, ps) => {
    if (out.length >= (limit || 5000)) return;
    if (st.end === 1) { out.push(cur.concat(new Array((cfg.turns - t) * 3).fill(0))); return; }   // 早く倒した：残りは攻撃で埋める
    for (const c of turnCombos(pr, ps)) {
      const ns = E.step(E.cloneState(st), t, c, truth, cfg, null), nps = nextPlanStun(ps, c);
      if (!can(t + 1, ns, nps)) continue;
      cur.push(...c); rec(t + 1, ns, nps); cur.length -= 3;
    }
  };
  const st0 = E.initState(truth, cfg);
  if (can(0, st0, PS0)) rec(0, st0, PS0);
  return out;
}

// 正体を取り違えても勝てるか：全員攻撃の報告と食い違わない「ほかの人形の筋書き」にも勝つ勝ち筋を数える
function misidentWins(pr) {
  const cfg = E.cfgOf(pr);
  const aa = E.outcomeKey(E.simulate(E.allAttack(cfg.turns), pr.truth, false, 0, cfg));
  const others = allHypotheses(pr.candidates, cfg.turns).filter(h => h.monster !== pr.truth.monster &&
    E.outcomeKey(E.simulate(E.allAttack(cfg.turns), h, false, 0, cfg)) === aa);
  const wins = enumWins(pr.truth, pr, 20000);
  let bad = 0; const fooledBy = {};
  for (const w of wins) {
    const h = others.find(h => E.simulate(w, h, false, 0, cfg).win);
    if (h) { bad++; fooledBy[h.monster] = (fooledBy[h.monster] || 0) + 1; }
  }
  return { wins: wins.length, bad, others: others.length, fooledBy };
}

module.exports = { enumWins, misidentWins, minDefense, countWins, totalPlans, findAllWin, randomPlan, allHypotheses, smartPlayer, fmtPlan, keyNum, needsSkill };

if (require.main === module) {
  const args = process.argv.slice(2);
  const deep = !args.includes('--fast');
  const nums = args.filter(a => /^\d+$/.test(a)).map(Number);
  const idxs = nums.length ? nums.map(n => n - 1) : PROBLEMS.map((_, i) => i);
  let allOk = true;
  for (const i of idxs) { const ok = check(i, deep); console.log('  判定: ' + (ok ? 'OK' : 'NG')); allOk = allOk && ok; }
  process.exit(allOk ? 0 : 1);
}
