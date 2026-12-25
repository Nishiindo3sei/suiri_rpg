// 各問題の勝てる指示を1つ求めて js/answers.js に書き出す（「褒める」ヒント用）
// 使い方：node tools/answers.js
const fs = require('fs');
const path = require('path');
const V = require('./verify.js');
const { PROBLEMS } = require('../js/problems.js');
const out = {};
for (const p of PROBLEMS) {
  const t = Date.now();
  const plan = V.countWins(p.truth, p, true);
  if (!Array.isArray(plan)) { console.log('勝ち筋なし:', p.title); continue; }
  out[p.title] = plan;
  console.log(p.title, (Date.now() - t) + 'ms');
}
const body = '// 自動生成（tools/answers.js）。各問題の勝てる指示の一例。「褒める」ヒントで使う\n' +
  '(function (root) {\n  root.ANSWERS = ' + JSON.stringify(out, null, 0).replace(/\],"/g, '],\n    "') + ';\n' +
  "  if (typeof module !== 'undefined') module.exports = root.ANSWERS;\n})(typeof window !== 'undefined' ? window : globalThis);\n";
fs.writeFileSync(path.join(__dirname, '../js/answers.js'), body);
