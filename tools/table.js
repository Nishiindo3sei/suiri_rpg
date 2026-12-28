// 新本編の問題一覧（正体・勝ち方・守りの手・新しい技なしでの勝ち方）を docs/問題一覧.md に書き出す
// node tools/table.js          … 全問を並列で数えて書き出す（1〜2分）
// node tools/table.js --one N  … N 番目（0始まり）の問題だけ数えて JSON を出す（内部用）
'use strict';
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const os = require('os');
const E = require(path.join(__dirname, '..', 'js', 'engine.js'));
const { PROBLEMS, STAGES } = require(path.join(__dirname, '..', 'js', 'problems.js'));
const V = require(path.join(__dirname, 'verify.js'));

// 技のフラグと表示名
const SKILL_NAMES = {
  charge: '呪力ため', sutemi: 'すてみ', taunt: '挑発', counter: '反撃の構え', cover: 'かばう',
  jam: '妨害', revive: '蘇生', smash: '渾身の一撃', pray: '祈り', reverse: '反転',
};
const FLAGS = Object.keys(SKILL_NAMES);
const isMain = p => p.v2 && /^第\d+問$/.test(p.stage);
const stageNo = p => Number(p.stage.match(/\d+/)[0]);

// そのステージで新しく覚えた技（前のステージの問題と比べる）
function newSkills(idx) {
  const pr = PROBLEMS[idx];
  const prev = PROBLEMS.find(p => isMain(p) && stageNo(p) === stageNo(pr) - 1);
  return FLAGS.filter(f => pr[f] && !(prev && prev[f]));
}

function countOne(idx) {
  const pr = PROBLEMS[idx];
  const wins = V.countWins(pr.truth, pr, false, 1e9);
  const def = V.minDefense(pr.truth, pr);
  const without = {};
  for (const f of newSkills(idx)) without[f] = V.countWins(pr.truth, Object.assign({}, pr, { [f]: false }), false, 1e9);
  // 賢いプレイヤー（全員攻撃から始め、結果がいちばん細かく分かれる指示を選ぶ）の、出撃ごとの正体の候補の数
  const sp = V.smartPlayer(pr, false);
  // 人間の思考回路に近いプレイヤー（素直な人・よく考える人）と、機械の絞り込み
  const fmt = r => r.at ? r.at + '手目' + (r.won ? '（勝）' : '') : '×' + (r.left ? '（' + r.left + '通り残る）' : '');
  const pm = V.plainNarrow(pr, 'monster'), hm = V.humanNarrow(pr, 'monster'), hs = V.humanNarrow(pr, 'script'), ms = V.machineNarrow(pr, 'script');
  return { idx, wins, def, without, trail: pm.trail.map(x => x.m), plainId: fmt(pm), humanId: fmt(hm), humanScript: fmt(hs), machineScript: fmt(ms), sorties: sp.won ? sp.sorties : 0 };
}

if (process.argv[2] === '--one') {
  console.log(JSON.stringify(countOne(Number(process.argv[3]))));
  process.exit(0);
}

const idxs = PROBLEMS.map((p, i) => i).filter(i => isMain(PROBLEMS[i]));
const results = {};
let next = 0, running = 0;
const par = Number(process.env.TABLE_PAR) || Math.max(1, os.cpus().length - 2);
function launch(done) {
  while (running < par && next < idxs.length) {
    const i = idxs[next++]; running++;
    execFile(process.execPath, ['--max-old-space-size=8192', __filename, '--one', String(i)], { maxBuffer: 1 << 20 }, (err, out) => {
      running--;
      if (err) { console.error('問題' + i + 'で失敗', err.message); process.exit(1); }
      results[i] = JSON.parse(out);
      process.stderr.write('.');
      if (Object.keys(results).length === idxs.length) done(); else launch(done);
    });
  }
}

// 表示幅（全角は2）をそろえて、テキストのまま読んでも列の頭がそろう表にする
function dispWidth(str) {
  let w = 0;
  for (const ch of String(str)) { const c = ch.codePointAt(0); w += (c > 0xff && !(c >= 0xff61 && c <= 0xff9f)) ? 2 : 1; }
  return w;
}
function alignTable(rows) {
  const n = Math.max(...rows.map(r => r.length));
  const wid = [];
  for (let j = 0; j < n; j++) wid[j] = Math.max(3, ...rows.map(r => dispWidth(r[j] ?? '')));
  const pad = (c, j) => String(c ?? '') + ' '.repeat(wid[j] - dispWidth(c ?? ''));
  const line = r => '| ' + wid.map((_, j) => pad(r[j], j)).join(' | ') + ' |';
  return [line(rows[0]), '|' + wid.map(w => '-'.repeat(w + 2)).join('|') + '|', ...rows.slice(1).map(line)];
}
// 既存のmdの表だけをそろえ直す（数え直さない）
if (process.argv.includes('--align')) {
  const out = path.join(__dirname, '..', 'docs', '問題一覧.md');
  const src = fs.readFileSync(out, 'utf8').split('\n');
  const res = [];
  for (let i = 0; i < src.length;) {
    if (!src[i].startsWith('|')) { res.push(src[i++]); continue; }
    const rows = [];
    for (; i < src.length && src[i].startsWith('|'); i++) {
      if (/^\|[\s|:-]+\|$/.test(src[i])) continue;
      rows.push(src[i].slice(1, -1).split('|').map(c => c.trim()));
    }
    res.push(...alignTable(rows));
  }
  fs.writeFileSync(out, res.join('\n'), 'utf8');
  console.error('そろえ直した: ' + out);
  process.exit(0);
}

launch(() => {
  const lines = [];
  lines.push('# 新本編 問題一覧', '');
  lines.push('`node tools/table.js` で作り直す。問題や人形の数値を変えたら作り直すこと。', '');
  lines.push('- 勝ち方：勝てる指示の数。ありうる指示の総数はステージで違う（「ステージ」の表）');
  lines.push('- 守りの手：勝つのに最低限要る、防衛系の行動（防御・回復・蘇生・挑発・祈りなど）の数');
  lines.push('- プレイヤーは3種類。どれも1手目は全員攻撃で、結果と食い違う筋書きを消していく。勝てば戦闘の真相が見られるので、そこで分かったことにする（「（勝）」）');
  lines.push('  - 素直な人：計算せず「前の出撃で最初に味方が倒れたターンまでは全員で防御し、その先は全員で攻撃」を繰り返す（前と同じになるなら防御を1ターン延ばす）');
  lines.push('  - よく考える人：「全員攻撃」「全員防御」「挑発＋2人防御」をターンごとに並べ、途中で2回まで切り替える単純な指示だけを使う。その中で候補がいちばん減る指示を選ぶ');
  lines.push('  - 機械：よく考える人の指示に加えて、乱数で作った複雑な指示も数千〜数万通り試して選ぶ');
  lines.push('- 候補の減り方：素直な人が出撃するたびに、正体の候補が何体残るか（左端は出撃前）');
  lines.push('- 正体：正体の人形が1体に決まった出撃。筋書き：敵が毎ターン何をするかまで1通りに決まった出撃。×は10手以内に決まらない（どの指示でも分けられない筋書きが残る場合を含む）');
  lines.push('- 勝利（機械）：残りのどの筋書きにも勝てる指示を総当たりで探すプレイヤーが勝った出撃。乱数を使うので、作り直すと少し変わることがある');
  lines.push('- 新技なし：そのステージで覚えた技を使わずに勝てる指示の数。0 ならその技が必須', '');
  const t1 = [['問題', '題名', '正体', '勝ち方', '守りの手', '候補の減り方', '正体（素直）', '正体（よく考える）', '筋書き（よく考える）', '筋書き（機械）', '勝利（機械）', '新技なし']];
  let curStage = null, k = 0;
  const stageInfo = [];
  for (const i of idxs) {
    const pr = PROBLEMS[i], r = results[i];
    const sn = stageNo(pr);
    if (sn !== curStage) { curStage = sn; k = 0; }
    k++;
    const ns = newSkills(i);
    const wo = ns.length ? ns.map(f => SKILL_NAMES[f] + 'なし ' + r.without[f] + (r.without[f] === 0 ? '（必須）' : '')).join('、') : '-';
    t1.push([`${sn}-${k}`, pr.title, E.MONSTERS[pr.truth.monster].name, r.wins, r.def, r.trail.join('->'), r.plainId, r.humanId, r.humanScript, r.machineScript, r.sorties ? r.sorties + '手目' : '勝てず', wo]);
    if (k === 1) stageInfo.push({ sn, pr, ns, idx: [] });
    stageInfo[stageInfo.length - 1].idx.push(i);
  }
  lines.push(...alignTable(t1));
  lines.push('', '## ステージ', '');
  const t2 = [['問', 'ターン', '味方HP', '新しい技', '新しい技が必須な問題', '候補', 'ありうる指示の総数']];
  for (const s of stageInfo) {
    const pr = s.pr;
    const req = s.ns.map(f => SKILL_NAMES[f] + '：' + (s.idx.filter(i => results[i].without[f] === 0).map(i => PROBLEMS[i].title).join('・') || 'なし')).join('／') || '-';
    t2.push([s.sn, pr.turns, (pr.allyHp || []).join('/'), s.ns.map(f => SKILL_NAMES[f]).join('・') || (s.sn === 1 ? '（攻撃・防御・回復）' : 'なし'), req, [...new Set(s.idx.flatMap(i => PROBLEMS[i].candidates))].map(c => E.MONSTERS[c].name).join('、'), V.totalPlans(pr)]);
  }
  lines.push(...alignTable(t2));
  lines.push('');
  const out = path.join(__dirname, '..', 'docs', '問題一覧.md');
  fs.writeFileSync(out, lines.join('\n'), 'utf8');
  console.error('\n書き出した: ' + out);
});
