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
// pr.banSutemi（ターン番号の Set）：そのターンはすてみを使えない（検証用）
function turnCombos(pr, ps, t) {
  const ban = pr.banSutemi && pr.banSutemi.has(t);
  const lists = [0, 1, 2].map(i => (ps.s & (1 << i)) ? [0] : E.allyCodes(pr, i).filter(c => !(E.ONCE[c] && (ps.u & E.ONCE[c])) && !(ban && c === E.ACT_SUTEMI)));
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
    for (const c of turnCombos(pr, ps, t)) n += f(t + 1, nextPlanStun(ps, c));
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
    for (const c of turnCombos(pr, ps, t)) {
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
    for (const c of turnCombos(pr, ps, t)) {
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
    for (const c of turnCombos(pr, ps, t)) {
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
    for (const c of turnCombos(pr, ps, t)) {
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
    for (const c of turnCombos(pr, ps, t)) {
      if (can(t + 1, E.step(E.cloneState(st), t, c, truth, cfg, null), nextPlanStun(ps, c))) { ok = true; break; }
    }
    memo[t].set(k, ok);
    return ok;
  };
  const out = [], cur = [];
  const rec = (t, st, ps) => {
    if (out.length >= (limit || 5000)) return;
    if (st.end === 1) { out.push(cur.concat(new Array((cfg.turns - t) * 3).fill(0))); return; }   // 早く倒した：残りは攻撃で埋める
    for (const c of turnCombos(pr, ps, t)) {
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
// H1：全員攻撃の後に残った仮説（渡せば数え直さない）
function misidentWins(pr, H1) {
  const cfg = E.cfgOf(pr);
  const aa = E.outcomeKey(E.simulate(E.allAttack(cfg.turns), pr.truth, false, 0, cfg));
  const others = (H1 || allHypotheses(pr.candidates, cfg.turns)).filter(h => h.monster !== pr.truth.monster &&
    E.outcomeKey(E.simulate(E.allAttack(cfg.turns), h, false, 0, cfg)) === aa);
  const wins = enumWins(pr.truth, pr, 20000);
  let bad = 0; const fooledBy = {};
  for (const w of wins) {
    const h = others.find(h => E.simulate(w, h, false, 0, cfg).win);
    if (h) { bad++; fooledBy[h.monster] = (fooledBy[h.monster] || 0) + 1; }
  }
  return { wins: wins.length, bad, others: others.length, fooledBy };
}

// ===== 人間の思考回路に近いプレイヤー =====
// 人が組み立てられるのは「全員攻撃」「全員防御」「挑発して2人は防御」のような、ターンごとに型のそろった指示を
// 途中で2回まで切り替えるくらいの単純な指示だけとする（例：3ターン防御してから攻撃）。
// その中から、残りの候補をいちばん減らせそうな指示を選ぶ（候補を人形帳と突き合わせて考える人を想定）
function humanPlans(pr) {
  const T = E.cfgOf(pr).turns;
  const rows = [[E.ACT_ATTACK, E.ACT_ATTACK, E.ACT_ATTACK], [E.ACT_DEFEND, E.ACT_DEFEND, E.ACT_DEFEND]];
  if (pr.taunt) rows.push([E.ACT_TAUNT, E.ACT_DEFEND, E.ACT_DEFEND]);
  const out = [];
  const rec = (seq, changes) => {
    if (seq.length === T) { out.push(seq.flatMap(r => rows[r])); return; }
    for (let r = 0; r < rows.length; r++) {
      const c = changes + (seq.length && seq[seq.length - 1] !== r ? 1 : 0);
      if (c <= 2) rec(seq.concat([r]), c);
    }
  };
  rec([], 0);
  return out;
}

// 候補を絞るプレイヤー。goal='monster' は正体が1体に決まるまで、'script' は筋書きが1つに決まるまで出撃する
// pool(H) は次の出撃の指示の候補を返す。1手目はいつも全員攻撃
// 返り値：trail（出撃ごとの残り {m: 正体の候補の数, h: 筋書きの数}）、at（目標に届いた出撃。届かなければ 0）、stuck（どの指示でも分けられない筋書きが残った）
// H1 を渡すと、1手目（全員攻撃）の後に残った仮説として使う（探索で何度も呼ぶときの節約）
function narrow(pr, goal, pool, H1) {
  const cfg = E.cfgOf(pr);
  let H = H1 || allHypotheses(pr.candidates, cfg.turns);
  const monsOf = hs => new Set(hs.map(h => h.monster)).size;
  const done = () => goal === 'monster' ? monsOf(H) === 1 : H.length === 1;
  const trail = [{ m: H1 ? pr.candidates.length : monsOf(H), h: H1 ? -1 : H.length }];
  let plan = E.allAttack(cfg.turns), stuck = false;
  for (let sortie = 1; sortie <= 10; sortie++) {
    const res = E.simulate(plan, pr.truth, false, 0, cfg), key = keyNum(res);
    if (!(H1 && sortie === 1)) H = H.filter(h => keyNum(E.simulate(plan, h, false, 0, cfg)) === key);
    trail.push({ m: monsOf(H), h: H.length });
    if (done()) return { trail, at: sortie, stuck };
    // 勝てば戦闘の真相が見られるので、そこで分かる
    if (res.win) return { trail, at: sortie, stuck, won: true };
    // 次の指示：結果の分かれ方がいちばん細かいもの
    // 正体なら「残る正体の数の見込み」、筋書きなら「残る筋書きの数の見込み」が小さいものを選ぶ
    let best = null, bestScore = Infinity;
    const groups = new Map();
    for (const p of pool(H)) {
      groups.clear();
      for (const h of H) {
        const k = keyNum(E.simulate(p, h, false, 0, cfg));
        let g = groups.get(k); if (!g) { g = { n: 0, ms: new Set() }; groups.set(k, g); }
        g.n++; g.ms.add(h.monster);
      }
      let sc = 0;
      for (const g of groups.values()) sc += goal === 'monster' ? g.n * g.ms.size : g.n * g.n;
      if (sc < bestScore) { bestScore = sc; best = p; }
    }
    // どの指示でも分かれないなら、これ以上は絞れない
    const none = goal === 'monster' ? H.length * monsOf(H) : H.length * H.length;
    if (!best || bestScore >= none) { stuck = true; break; }
    plan = best;
  }
  return { trail, at: 0, stuck, left: H.length };
}
// 人間の型だけで絞る
function humanNarrow(pr, goal, H1) { const hp = humanPlans(pr); return narrow(pr, goal, () => hp, H1); }
// 機械：人間の型に加えて、乱数で作った指示もたくさん試す
function machineNarrow(pr, goal) {
  const hp = humanPlans(pr), total = totalPlans(pr);
  return narrow(pr, goal, H => {
    const n = Math.min(total, Math.max(3000, Math.floor(4e7 / H.length)));
    const out = hp.slice();
    for (let j = 0; j < n; j++) out.push(randomPlan(pr));
    return out;
  });
}

// 素直な人：計算はせず、決まった手順で出撃する
// 「前の出撃で最初に味方が倒れたターンまでは全員で防御して生き延び、その先は全員で攻撃して様子を見る」
// 前と同じ指示になるときは、防御するターンを1つ延ばす。結果と食い違う候補を人形帳と突き合わせて消す
function plainNarrow(pr, goal) {
  const cfg = E.cfgOf(pr), T = cfg.turns;
  let H = allHypotheses(pr.candidates, T);
  const monsOf = hs => new Set(hs.map(h => h.monster)).size;
  const done = () => goal === 'monster' ? monsOf(H) === 1 : H.length === 1;
  const trail = [{ m: monsOf(H), h: H.length }];
  let plan = E.allAttack(T), d = 0;
  for (let sortie = 1; sortie <= 10; sortie++) {
    const r = E.simulate(plan, pr.truth, true, 0, cfg);
    const key = keyNum(r);
    H = H.filter(h => keyNum(E.simulate(plan, h, false, 0, cfg)) === key);
    trail.push({ m: monsOf(H), h: H.length });
    if (done()) return { trail, at: sortie };
    if (r.win) return { trail, at: sortie, won: true };
    // 最初に味方が倒れたターン（与ダメージの内訳から読める）
    const fall = r.log.findIndex(ev => ev.hpAfter.some(x => x <= 0)) + 1;
    let nd = fall > 0 ? fall : d + 1;
    if (nd <= d) nd = d + 1;
    if (nd >= T) return { trail, at: 0, left: H.length };
    d = nd;
    plan = [];
    for (let t = 0; t < T; t++) plan.push(...(t < d ? [E.ACT_DEFEND, E.ACT_DEFEND, E.ACT_DEFEND] : [E.ACT_ATTACK, E.ACT_ATTACK, E.ACT_ATTACK]));
  }
  return { trail, at: 0 };
}

// すてみの合わせ：敵が物理を半減する構えのターンの直前にすてみを使い、動けないターンを構えに重ねる
// その「合わせ」を禁じると勝てないなら 0 を返す（合わせが必須）。構えの直前のターンがなければ null
function syncWins(pr) {
  const m = E.MONSTERS[pr.truth.monster];
  const ban = new Set();
  pr.truth.actions.forEach((a, t) => { const sk = m.skills[a.s]; if (t > 0 && sk.kind === 'guard' && sk.phys) ban.add(t - 1); });
  if (!ban.size || !pr.sutemi) return null;
  return countWins(pr.truth, Object.assign({}, pr, { banSutemi: ban }));
}
module.exports = { syncWins, plainNarrow, humanPlans, narrow, humanNarrow, machineNarrow, enumWins, misidentWins, minDefense, countWins, totalPlans, findAllWin, randomPlan, allHypotheses, smartPlayer, fmtPlan, keyNum, needsSkill };

if (require.main === module) {
  const args = process.argv.slice(2);
  const deep = !args.includes('--fast');
  const nums = args.filter(a => /^\d+$/.test(a)).map(Number);
  const idxs = nums.length ? nums.map(n => n - 1) : PROBLEMS.map((_, i) => i);
  let allOk = true;
  for (const i of idxs) { const ok = check(i, deep); console.log('  判定: ' + (ok ? 'OK' : 'NG')); allOk = allOk && ok; }
  process.exit(allOk ? 0 : 1);
}
