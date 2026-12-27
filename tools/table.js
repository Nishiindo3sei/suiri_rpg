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
  return { idx, wins, def, without };
}

if (process.argv[2] === '--one') {
  console.log(JSON.stringify(countOne(Number(process.argv[3]))));
  process.exit(0);
}

const idxs = PROBLEMS.map((p, i) => i).filter(i => isMain(PROBLEMS[i]));
const results = {};
let next = 0, running = 0;
const par = Math.max(1, os.cpus().length - 2);
function launch(done) {
  while (running < par && next < idxs.length) {
    const i = idxs[next++]; running++;
    execFile(process.execPath, [__filename, '--one', String(i)], { maxBuffer: 1 << 20 }, (err, out) => {
      running--;
      if (err) { console.error('問題' + i + 'で失敗', err.message); process.exit(1); }
      results[i] = JSON.parse(out);
      process.stderr.write('.');
      if (Object.keys(results).length === idxs.length) done(); else launch(done);
    });
  }
}

launch(() => {
  const lines = [];
  lines.push('# 新本編 問題一覧', '');
  lines.push('`node tools/table.js` で作り直す。問題や人形の数値を変えたら作り直すこと。', '');
  lines.push('- 勝ち方：勝てる指示の数。ありうる指示の総数はステージで違う（「ステージ」の表）');
  lines.push('- 守りの手：勝つのに最低限要る、防衛系の行動（防御・回復・蘇生・挑発・かばう・祈りなど）の数');
  lines.push('- 新技なし：そのステージで覚えた技を使わずに勝てる指示の数。0 ならその技が必須', '');
  lines.push('| 問題 | 題名 | 正体 | 勝ち方 | 守りの手 | 新技なし |');
  lines.push('|---|---|---|---|---|---|');
  let curStage = null, k = 0;
  const stageInfo = [];
  for (const i of idxs) {
    const pr = PROBLEMS[i], r = results[i];
    const sn = stageNo(pr);
    if (sn !== curStage) { curStage = sn; k = 0; }
    k++;
    const ns = newSkills(i);
    const wo = ns.length ? ns.map(f => SKILL_NAMES[f] + 'なし ' + r.without[f] + (r.without[f] === 0 ? '（必須）' : '')).join('、') : '—';
    lines.push(`| ${sn}-${k} | ${pr.title} | ${E.MONSTERS[pr.truth.monster].name} | ${r.wins} | ${r.def} | ${wo} |`);
    if (k === 1) stageInfo.push({ sn, pr, ns, idx: [] });
    stageInfo[stageInfo.length - 1].idx.push(i);
  }
  lines.push('', '## ステージ', '');
  lines.push('| 問 | ターン | 味方HP | 新しい技 | 新しい技が必須な問題 | 候補 | ありうる指示の総数 |');
  lines.push('|---|---|---|---|---|---|---|');
  for (const s of stageInfo) {
    const pr = s.pr;
    const req = s.ns.map(f => SKILL_NAMES[f] + '：' + (s.idx.filter(i => results[i].without[f] === 0).map(i => PROBLEMS[i].title).join('・') || 'なし')).join('／') || '—';
    lines.push(`| ${s.sn} | ${pr.turns} | ${(pr.allyHp || []).join('/')} | ${s.ns.map(f => SKILL_NAMES[f]).join('・') || (s.sn === 1 ? '（攻撃・防御・回復）' : 'なし')} | ${req} | ${[...new Set(s.idx.flatMap(i => PROBLEMS[i].candidates))].map(c => E.MONSTERS[c].name).join('、')} | ${V.totalPlans(pr)} |`);
  }
  lines.push('');
  const out = path.join(__dirname, '..', 'docs', '問題一覧.md');
  fs.writeFileSync(out, lines.join('\n'), 'utf8');
  console.error('\n書き出した: ' + out);
});
