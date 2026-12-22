// 戦闘推理ゲーム：画面
{
  const E = window.Engine, P = window.PROBLEMS, ST = window.STAGES, A = E.ALLIES;
  const idxOf = title => P.findIndex(p => p.title === title);
  const stageOf = title => ST.findIndex(g => g.titles.includes(title));
  // 題名はネタバレになるので、ふだんは「7-1」のような番号で出す。クリアした問題だけ題名を添える
  const codeOf = title => { const g = stageOf(title); return g >= 0 ? `${g + 1}-${ST[g].titles.indexOf(title) + 1}` : '番外'; };
  const shownName = title => codeOf(title) + (S.byTitle[title] && S.byTitle[title].cleared ? `「${title}」` : '');
  const KEY = 'kiri-senkyo-v1';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let S = null;       // 保存する状態
  let step = 0;       // 真相再生の位置

  const SHORT = { 0: '攻', 1: '防', 2: '回戦', 3: '回魔', 4: '回僧', 5: '集', 6: '捨', 7: '挑', 9: '庇魔', 10: '庇僧', 11: '反', 12: '渾', 13: '妨', 14: '蘇戦', 15: '蘇魔', 17: '祈', 18: '転' };
  const cfg = () => E.cfgOf(P[S.cur]);
  // すてみの次のターンは動けない
  // すてみ・妨害の次のターンは動けない
  const stunned = (plan, t, i) => t > 0 && E.STUNS(plan[(t - 1) * 3 + i]) && !stunned(plan, t - 1, i);
  // 1回限りの技を、ほかのターンですでに選んでいるか
  const usedElsewhere = (plan, t, i, c) => plan.some((v, k) => v === c && k % 3 === i && k !== t * 3 + i && !stunned(plan, Math.floor(k / 3), i));

  // モンスターの絵
  const SPRITES = {
    lizard: '<ellipse cx="50" cy="66" rx="34" ry="5" fill="#120c18"/><path d="M18 56q-8-2-12 4q6 2 14 0z" fill="#d9542f"/><path d="M20 58q6-22 30-22h12q16 0 22 12q2 8-6 10h-8l-4 6h-8l-2-6h-14l-4 6h-8z" fill="#e86a3a"/><path d="M60 36q16 0 22 12q-6-6-22-6z" fill="#ff9a5a"/><circle cx="72" cy="44" r="3" fill="#1b1322"/><path d="M84 48q8-2 10-8q-2 10-10 12z" fill="#ffd27a"/>',
    wolf: '<ellipse cx="50" cy="66" rx="34" ry="5" fill="#120c18"/><path d="M14 62q-6-10 4-14l14-4q8-14 26-14l8-12 4 12 6-10 2 14q10 6 10 16l-12 4-6 8z" fill="#4c4660"/><path d="M58 30l8-12 4 12z" fill="#6a6384"/><path d="M66 44h12l-4 6h-10z" fill="#d8d0e6"/><circle cx="66" cy="38" r="3" fill="#ffd27a"/><path d="M20 62l6-10h40l-6 10z" fill="#3a344c"/>',
    knight: '<ellipse cx="50" cy="68" rx="30" ry="5" fill="#120c18"/><path d="M34 66V42q0-14 16-14t16 14v24z" fill="#8a8fa8"/><path d="M36 20q0-12 14-12t14 12v14H36z" fill="#b5bad0"/><rect x="40" y="22" width="20" height="4" fill="#1b1322"/><path d="M60 40h22v12q0 12-11 16q-11-4-11-16z" fill="#a03a3a"/><path d="M71 44v20M64 52h14" stroke="#ffd27a" stroke-width="3"/><rect x="20" y="20" width="4" height="40" fill="#d8d0e6"/>',
    golem: '<ellipse cx="50" cy="68" rx="34" ry="5" fill="#120c18"/><rect x="30" y="30" width="40" height="30" rx="6" fill="#7d7468"/><rect x="38" y="12" width="24" height="20" rx="5" fill="#968c7e"/><rect x="14" y="32" width="16" height="26" rx="6" fill="#6a6258"/><rect x="70" y="32" width="16" height="26" rx="6" fill="#6a6258"/><rect x="34" y="58" width="12" height="10" fill="#5c554c"/><rect x="54" y="58" width="12" height="10" fill="#5c554c"/><circle cx="46" cy="22" r="2.5" fill="#5fe0c4"/><circle cx="56" cy="22" r="2.5" fill="#5fe0c4"/><path d="M40 40l8 6-4 8" stroke="#4c463e" stroke-width="2" fill="none"/>',
    mist: '<ellipse cx="50" cy="68" rx="28" ry="4" fill="#120c18" opacity=".6"/><path d="M28 60q-12-4-6-16q-4-14 12-18q6-14 22-10q16-2 20 12q12 6 6 18q4 12-10 14q-10 8-22 4q-14 4-22-4z" fill="#cfe6ee" opacity=".85"/><path d="M36 50q10-6 28 0q-14 8-28 0z" fill="#9cc2d0"/><circle cx="42" cy="38" r="3" fill="#1b1322"/><circle cx="58" cy="38" r="3" fill="#1b1322"/>',
    slime: '<ellipse cx="50" cy="68" rx="32" ry="5" fill="#120c18"/><path d="M18 66q0-36 32-40q32 4 32 40z" fill="#c45aa8"/><path d="M30 44q8-12 22-12q-14 4-18 16z" fill="#f2a4dc"/><circle cx="42" cy="50" r="3.5" fill="#1b1322"/><circle cx="58" cy="50" r="3.5" fill="#1b1322"/><path d="M44 58q6 4 12 0" stroke="#1b1322" stroke-width="2" fill="none"/>',
    berserker: '<ellipse cx="50" cy="68" rx="32" ry="5" fill="#120c18"/><path d="M32 66V42q0-12 18-12t18 12v24z" fill="#7a3434"/><path d="M36 22q0-12 14-12t14 12v12H36z" fill="#5a5466"/><path d="M36 20q-12-2-14-14q8 6 16 6zM64 20q12-2 14-14q-8 6-16 6z" fill="#e8dcc8"/><circle cx="44" cy="26" r="2.5" fill="#ff6b5b"/><circle cx="56" cy="26" r="2.5" fill="#ff6b5b"/><path d="M70 30l14-14 4 4-14 14z" fill="#b5bad0"/><path d="M80 12q12 4 10 16l-8-6z" fill="#d8d0e6"/>',
  };
  SPRITES.ironknight = SPRITES.knight.replace('#8a8fa8', '#3c3f52').replace('#b5bad0', '#5a5e76').replace('#a03a3a', '#2c2c3a');
  SPRITES.rockgolem = SPRITES.golem.replace('#7d7468', '#6b5a48').replace('#968c7e', '#85705a').replace(/#5fe0c4/g, '#ff6b5b');
  SPRITES.warlord = SPRITES.berserker.replace('#7a3434', '#4a1a2a').replace('#e8dcc8', '#ffd27a');
  SPRITES.bogslime = SPRITES.slime.replace('#c45aa8', '#5a6b3a').replace('#f2a4dc', '#9aae6a').replace('rx="32"', 'rx="40"');
  SPRITES.sorcerer = '<ellipse cx="50" cy="68" rx="28" ry="5" fill="#120c18"/><path d="M30 68l8-40h24l8 40z" fill="#3b2250"/><path d="M34 32q0-22 16-26q16 4 16 26z" fill="#2a1838"/><circle cx="50" cy="26" r="8" fill="#120c18"/><circle cx="46" cy="26" r="2" fill="#c77dff"/><circle cx="54" cy="26" r="2" fill="#c77dff"/><rect x="72" y="18" width="3" height="50" fill="#8a6a4a"/><circle cx="73.5" cy="16" r="6" fill="#c77dff"/><circle cx="73.5" cy="16" r="10" fill="#c77dff" opacity=".25"/>';
  SPRITES.reaper = '<ellipse cx="50" cy="68" rx="26" ry="5" fill="#120c18"/><path d="M34 68q-4-30 4-44q12-16 24 0q8 14 4 44z" fill="#1e1a24"/><circle cx="50" cy="28" r="9" fill="#e8dcc8"/><circle cx="46" cy="28" r="2.5" fill="#120c18"/><circle cx="54" cy="28" r="2.5" fill="#120c18"/><rect x="72" y="10" width="3" height="58" fill="#6a5a4a"/><path d="M74 10q-24-4-34 12q14-8 34-4z" fill="#d8d0e6"/>';
  SPRITES.dragon = '<ellipse cx="50" cy="68" rx="38" ry="5" fill="#120c18"/><path d="M14 64q4-26 28-28h20q12-12 24-8q-6 4-6 10l6 6h-10q-4 14-14 20z" fill="#7a4a2a"/><path d="M40 36q8-16 22-10q-10 2-14 12z" fill="#a8683a"/><path d="M30 40l-8-14 14 8z" fill="#5a3420"/><circle cx="78" cy="32" r="2.5" fill="#ffd27a"/><path d="M90 36q8 0 8 6q-6-2-8-2z" fill="#ff6b5b"/>';
  SPRITES.biglizard = SPRITES.lizard.replace('#e86a3a', '#c2412a');
  SPRITES.bigwolf = SPRITES.wolf.replace('#4c4660', '#2e2a3c');
  SPRITES.oldknight = SPRITES.knight.replace('#a03a3a', '#3a6a5a');
  SPRITES.archer = '<ellipse cx="50" cy="68" rx="26" ry="5" fill="#120c18"/><path d="M38 68l4-30h16l4 30z" fill="#2c2a36"/><path d="M36 40q0-18 14-20q14 2 14 20z" fill="#1c1a24"/><circle cx="46" cy="32" r="2" fill="#ff6b5b"/><circle cx="54" cy="32" r="2" fill="#ff6b5b"/><path d="M70 16q16 24 0 48" stroke="#a07a4a" stroke-width="3" fill="none"/><path d="M70 16v48" stroke="#e8dcc8" stroke-width="1"/><path d="M56 40h22" stroke="#e8dcc8" stroke-width="2"/><path d="M78 37l5 3-5 3z" fill="#e8dcc8"/>';
  SPRITES.duelist = '<ellipse cx="50" cy="68" rx="28" ry="5" fill="#120c18"/><path d="M38 68l2-28h20l2 28z" fill="#6a3a5a"/><circle cx="50" cy="28" r="10" fill="#e0c0a0"/><path d="M40 24q10-12 20 0z" fill="#3a1a2a"/><circle cx="46" cy="29" r="1.6" fill="#1b1322"/><circle cx="54" cy="29" r="1.6" fill="#1b1322"/><path d="M36 44L16 20" stroke="#cfd6e6" stroke-width="3"/><path d="M64 44L84 20" stroke="#cfd6e6" stroke-width="3"/><path d="M34 46l6-4M66 46l-6-4" stroke="#ffd27a" stroke-width="4"/>';
  SPRITES.phantom = SPRITES.knight.replace('#8a8fa8', '#6a7aa8').replace('#b5bad0', '#a8b8e6').replace('#a03a3a', '#5a6ab0').replace('<path', '<g opacity=".72"><path') + '</g>';
  SPRITES.warchief = SPRITES.berserker.replace('#7a3434', '#8a5a2a').replace('#e8dcc8', '#ff9a5a');
  SPRITES.assassin = '<ellipse cx="50" cy="68" rx="24" ry="5" fill="#120c18"/><path d="M36 68q-2-26 6-36h16q8 10 6 36z" fill="#16121e"/><path d="M38 34q0-20 12-22q12 2 12 22z" fill="#0e0b14"/><path d="M42 30h16v4H42z" fill="#2a2234"/><circle cx="46" cy="32" r="1.6" fill="#5fe0c4"/><circle cx="54" cy="32" r="1.6" fill="#5fe0c4"/><path d="M66 50l14-8" stroke="#cfd6e6" stroke-width="2.5"/>';
  SPRITES.firebird = '<ellipse cx="50" cy="70" rx="30" ry="4" fill="#120c18"/><path d="M50 30q-30-20-42 4q20-2 30 10z" fill="#ff6b3a"/><path d="M50 30q30-20 42 4q-20-2-30 10z" fill="#ff6b3a"/><path d="M40 40q10-20 20 0q4 14-10 20q-14-6-10-20z" fill="#ffb03a"/><path d="M44 58l6 12 6-12z" fill="#ff6b3a"/><circle cx="50" cy="34" r="6" fill="#ffd27a"/><circle cx="52" cy="33" r="1.6" fill="#1b1322"/><path d="M56 34l6 2-6 2z" fill="#e8a03a"/>';
  SPRITES.avenger = '<ellipse cx="50" cy="70" rx="30" ry="5" fill="#120c18"/><path d="M30 70q-6-20 6-34q-4-14 6-24q0 10 8 12q8-2 8-12q10 10 6 24q12 14 6 34z" fill="#b8321e"/><path d="M38 68q-2-16 6-24h12q8 8 6 24z" fill="#ff6b3a"/><path d="M44 48h12" stroke="#1b1322" stroke-width="2"/><circle cx="45" cy="40" r="2.4" fill="#ffd27a"/><circle cx="55" cy="40" r="2.4" fill="#ffd27a"/><path d="M22 50q-6-8 0-16q2 8 6 10zM78 50q6-8 0-16q-2 8-6 10z" fill="#ffb03a"/>';
  SPRITES.giant = '<ellipse cx="50" cy="70" rx="36" ry="5" fill="#120c18"/><path d="M28 70l4-18h36l4 18z" fill="#6e6a78"/><path d="M24 54q-4-26 26-30q30 4 26 30z" fill="#8a8598"/><path d="M14 56q0-14 12-16l4 20q-6 6-16-4zM86 56q0-14-12-16l-4 20q6 6 16-4z" fill="#77728a"/><path d="M38 14h24v14H38z" fill="#9c97aa"/><rect x="42" y="19" width="5" height="3" fill="#ffd27a"/><rect x="53" y="19" width="5" height="3" fill="#ffd27a"/><path d="M36 40l8 6M62 36l-6 10" stroke="#5a5666" stroke-width="2"/>';
  SPRITES.rockgiant = SPRITES.giant.replace(/#8a8598/g, '#8a6e58').replace(/#77728a/g, '#735a48').replace(/#9c97aa/g, '#a08268');
  SPRITES.biggiant = SPRITES.giant.replace(/#8a8598/g, '#5e6e4e').replace(/#77728a/g, '#4e5c40').replace(/#9c97aa/g, '#74866a').replace(/#ffd27a/g, '#ff6b5b');
  const recolor = (src, pairs) => pairs.reduce((x, [f, t]) => x.split(f).join(t), src);
  SPRITES.irongiant = recolor(SPRITES.giant, [['#8a8598', '#6f7c8c'], ['#77728a', '#5b6878'], ['#9c97aa', '#8996a8'], ['#ffd27a', '#7ad8ff']]);
  SPRITES.gategiant = recolor(SPRITES.giant, [['#8a8598', '#7a5a7e'], ['#77728a', '#664a6a'], ['#9c97aa', '#946e98']]);
  SPRITES.rockking = recolor(SPRITES.giant, [['#8a8598', '#9a8a5a'], ['#77728a', '#83754a'], ['#9c97aa', '#c8a84a'], ['#ffd27a', '#ff9a4a']]);
  SPRITES.mountlord = recolor(SPRITES.giant, [['#8a8598', '#4e6670'], ['#77728a', '#40565e'], ['#9c97aa', '#e8eef2'], ['#ffd27a', '#9be7ff']]);
  SPRITES.toad = '<ellipse cx="50" cy="72" rx="36" ry="5" fill="#120c18"/><ellipse cx="50" cy="56" rx="32" ry="18" fill="#5d8a3a"/><ellipse cx="50" cy="62" rx="20" ry="10" fill="#c9d98a"/><circle cx="34" cy="38" r="8" fill="#5d8a3a"/><circle cx="66" cy="38" r="8" fill="#5d8a3a"/><circle cx="34" cy="37" r="4" fill="#f4e04a"/><circle cx="66" cy="37" r="4" fill="#f4e04a"/><rect x="33" y="35" width="2" height="5" fill="#111"/><rect x="65" y="35" width="2" height="5" fill="#111"/><path d="M34 54q16 6 32 0" stroke="#2c4a1a" stroke-width="2" fill="none"/><circle cx="40" cy="48" r="2" fill="#8a3ab8"/><circle cx="62" cy="50" r="2.5" fill="#8a3ab8"/><circle cx="52" cy="45" r="1.5" fill="#8a3ab8"/>';
  SPRITES.bigironknight = SPRITES.ironknight.replace('#2c2c3a', '#ffd27a');
  SPRITES.biggolem = SPRITES.rockgolem.replace(/#ff6b5b/g, '#ffd27a');
  SPRITES.swamplord = SPRITES.bogslime.replace('#5a6b3a', '#3a4a2a');
  SPRITES.bigsorcerer = SPRITES.sorcerer.replace('#3b2250', '#50226a');
  SPRITES.bigwarlord = SPRITES.warlord.replace('#4a1a2a', '#2a0a1a');
  const sprite = id => `<svg viewBox="0 0 100 80" aria-hidden="true">${SPRITES[id] || ''}</svg>`;

  // 状態
  // 記録は問題の題名ごとに持つ（問題を並べ替えても消えない）
  function blank() { return { plan: E.allAttack(cfg().turns), hist: [], memo: '', cleared: false }; }
  function ps() {
    const k = P[S.cur].title;
    const e = S.byTitle[k] || (S.byTitle[k] = blank());
    if (!Array.isArray(e.plan) || e.plan.length !== cfg().turns * 3) e.plan = E.allAttack(cfg().turns);
    return e;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 保存できなくても遊べる */ }
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; }
  }

  // 描画：問題選択
  function status(title) {
    const st = S.byTitle[title];
    return st && st.cleared ? ' ・ <span class="clr">解決済み</span>' : st && st.hist.length ? ' ・ 出撃' + st.hist.length + '回' : '';
  }
  const solvedIn = k => ST[k].titles.filter(x => S.byTitle[x] && S.byTitle[x].cleared).length;
  // 前のステージを1問でも解けば次が開く（別解は解かなくてよい）
  // デバッグ中は全ステージを開けておく（本番では false にする）
  const DEBUG_OPEN_ALL = true;
  const unlocked = k => DEBUG_OPEN_ALL || k === 0 || solvedIn(k - 1) > 0;
  function renderProbs() {
    const curTitle = P[S.cur].title;
    $('probs').innerHTML = ST.map((g, k) => {
      const t = S.choice[k];
      const solved = solvedIn(k);
      if (!unlocked(k)) return `<button data-stage="${k}" disabled><span>${g.name}</span><small>前のステージを解くと開く</small></button>`;
      const label = t ? esc(shownName(t)) : 'まだ挑んでいない';
      // 候補問題ごとのクリア状況（✓ がクリア済み）
      const marks = g.titles.map((x, j) => S.byTitle[x] && S.byTitle[x].cleared ? `<span class="clr">${k + 1}-${j + 1}✓</span>` : `<span class="nclr">${k + 1}-${j + 1}</span>`).join(' ');
      return `<button data-stage="${k}" aria-current="${g.titles.includes(curTitle)}"><span>${g.name}${solved ? ` <span class="clr">${solved}/${g.titles.length}</span>` : ''}</span><small>いま：${label}</small><small class="marks">${marks}</small></button>`;
    }).join('');
    $('arch').innerHTML = P.map((p, i) => stageOf(p.title) >= 0 ? '' :
      `<button data-p="${i}" aria-current="${i === S.cur}"><span>${esc(p.title)}</span><small>${esc(p.stage)}${status(p.title)}</small></button>`).join('');
  }

  // 描画：図鑑
  function renderDex() {
    const p = P[S.cur], st = ps();
    const g = stageOf(p.title);
    $('ptitle').textContent = (g >= 0 ? ST[g].name + '：' + shownName(p.title) : '番外：' + p.title);
    const others = g >= 0 ? ST[g].titles.length - 1 : 0;
    $('alt').hidden = !others;
    $('alt').textContent = `別解に挑む（このステージには${others + 1}問）`;
    const c = cfg();
    $('pintro').textContent = `${c.turns}ターン・味方の最大HP ${A.map((a, i) => a.name + c.hp[i]).join('／')}。` + p.intro;
    $('ordh').textContent = `指示：${c.turns}ターン分`;
    // 除外した敵は下へ（それ以外は元の並び順のまま）
    const order = p.candidates.filter(id => !(st.out && st.out[id])).concat(p.candidates.filter(id => st.out && st.out[id]));
    $('dex').innerHTML = order.map(id => {
      const m = E.MONSTERS[id];
      const isTrue = st.cleared && id === p.truth.monster;
      const out = !!(st.out && st.out[id]);
      return `<div class="card mon${isTrue ? ' true' : ''}${out ? ' out' : ''}" data-mon="${id}" role="button" tabindex="0" aria-pressed="${out}" aria-label="${esc(m.name)}を候補から${out ? '戻す' : '外す'}">${sprite(id)}<div>
        <h3>${esc(m.name)}${out ? '<span class="tag">除外</span>' : ''}${isTrue ? ' <small style="color:var(--ok)">← 正体</small>' : ''}</h3>
        <div class="hpv">HP ${m.hp}</div>
        <ul>${m.skills.map(s => `<li><b>${esc(s.name)}</b>：${esc(s.desc)}</li>`).join('')}</ul>
        ${m.rule ? `<div class="rule"><b>条件・${esc(m.rule.name)}</b>　${esc(m.rule.desc)}</div>` : ''}
      </div></div>`;
    }).join('');
  }

  // 描画：指示表
  // 技の説明（カーソルを合わせたとき・指示表の下に出す）
  const ACT_DESC = {
    0: '攻撃：敵にダメージ（戦士10・物理／魔法使い15・魔法／僧侶6・物理）。',
    1: '防御：そのターンに受けるダメージが半分（端数切り捨て）。ターンの初めから効く。',
    heal: '回復：味方1人のHPを20回復（最大HPまで）。僧侶は味方の最後に動くので、敵の攻撃の前に回復する。倒れている味方には効かない。',
    5: '魔力集中：そのターンは攻撃せず、次の攻撃が2倍。防御などをはさんでも攻撃するまで残る。敵の威圧で消える。',
    6: 'すてみ：攻撃が2倍。次のターンは何もできない（防御もできない）。',
    7: '挑発：そのターンは攻撃せず、敵の単体攻撃をすべて戦士に引き寄せる。挑発中に受けるダメージは0.75倍（全体攻撃も）。',
    cover: 'かばう：そのターンは攻撃せず、選んだ味方へのダメージ（全体攻撃の分も）を戦士が代わりに受ける。',
    11: '反撃の構え：そのターンは攻撃せず、敵の単体攻撃を1回受けるたびに、倒れなければ15ダメージを返す。全体攻撃には返さない。',
    12: '渾身の一撃：2倍のダメージ。1戦闘に1回（2回目は何もできない）。',
    13: '妨害：そのターンの敵の行動を止める（構え・見切りはターンの初めに効くので止められない）。次のターンは魔法使いが動けない。1戦闘に1回。',
    revive: '蘇生：倒れている味方を最大HPの半分で起こす。僧侶は味方の最後に動くので、起こした味方はそのターンは行動も防御もしない。敵の攻撃の前に起きるので、そのまま狙われることもある。',
    17: '祈り：次のターンの初め（全員の行動より前）に、生きている味方全員のHPを15回復。倒れている味方は回復しない。1戦闘に1回。',
    18: '反転：そのターン、敵の再生・大再生が回復ではなくダメージになる。',
  };
  const descOf = c => ACT_DESC[c] || ACT_DESC[groupOfCode(c)] || '';

  // 指示は「行動」と「対象」の2つの欄で選ぶ。対象のある行動（回復・蘇生・かばう）は同じ組にまとめる
  const GROUPS = { heal: [2, 3, 4], revive: [14, 15, 16], cover: [8, 9, 10] };
  const GROUP_LABEL = { heal: '回復', revive: '蘇生', cover: 'かばう' };
  const groupOf = c => Object.keys(GROUPS).find(g => GROUPS[g].includes(c)) || String(c);
  function groupOfCode(c) { return groupOf(c); }
  const targetOf = c => A[GROUPS[groupOf(c)].indexOf(c)];
  function renderOrders() {
    const plan = ps().plan, pr = P[S.cur];
    let h = '<thead><tr><th></th>' + A.map(a => `<th>${a.name}</th>`).join('') + '</tr></thead><tbody>';
    for (let t = 0; t < cfg().turns; t++) {
      h += `<tr><td>${t + 1}ターン</td>`;
      for (let i = 0; i < 3; i++) {
        const codes = E.allyCodes(pr, i);
        const v = plan[t * 3 + i];
        const lab = `${t + 1}ターン目の${A[i].name}`;
        if (stunned(plan, t, i)) { h += `<td><select id="o${t}${i}" disabled aria-label="${lab}"><option>反動で動けない</option></select></td>`; continue; }
        // 行動の欄
        const groups = [];
        for (const c of codes) { const g = groupOf(c); if (!groups.includes(g)) groups.push(g); }
        const cur = groupOf(v);
        const acts = groups.map(g => {
          const c = +g;
          const off = !GROUPS[g] && E.ONCE[c] && usedElsewhere(plan, t, i, c);
          const name = GROUPS[g] ? GROUP_LABEL[g] : E.actName(c) + (E.ONCE[c] ? '（1回）' : '');
          return `<option value="${g}"${g === cur ? ' selected' : ''}${off ? ' disabled' : ''} title="${esc(descOf(GROUPS[g] ? GROUPS[g][0] : c))}">${name}${off ? '・使用済み' : ''}</option>`;
        }).join('');
        let cell = `<select id="o${t}${i}" data-k="${t * 3 + i}" class="${v ? 'alt' : ''}" aria-label="${lab}の行動" title="${esc(descOf(v))}">${acts}</select>`;
        // 対象の欄（対象のある行動のときだけ）
        if (GROUPS[cur]) {
          const tg = GROUPS[cur].filter(c => codes.includes(c));
          cell += `<select id="g${t}${i}" data-tk="${t * 3 + i}" class="tg" aria-label="${lab}の対象">${tg.map(c => `<option value="${c}"${c === v ? ' selected' : ''}>→ ${targetOf(c).name}</option>`).join('')}</select>`;
        }
        h += `<td><div class="pair">${cell}</div></td>`;
      }
      h += '</tr>';
    }
    $('orders').innerHTML = h + '</tbody>';
  }

  // 結果の見せ方
  function hpFig(i, hp) {
    const max = cfg().hp[i];
    const val = `${hp}<small style="font-size:16px;color:var(--mute)">/${max}</small>`;
    const bar = `<div class="bar"><i style="width:${hp / max * 100}%"></i></div>`;
    return `<div class="fig"><div class="lab">${A[i].name}</div><div class="num">${val}</div>${bar}</div>`;
  }

  function renderResult() {
    const st = ps(), p = P[S.cur];
    const last = st.hist[st.hist.length - 1];
    if (!last) { $('result').innerHTML = '<p class="note">まだ出撃していない。まずは全員攻撃で様子を見るのも手だ。</p>'; return; }
    const r = last.res;
    $('result').innerHTML = `
      <div class="pix note">${st.hist.length}回目の報告</div>
      <div class="verdict ${r.win ? 'win' : 'lose'}">${r.win ? '勝利' : '敗北'}</div>
      <div class="figs">
        ${A.map((_, i) => hpFig(i, r.hp[i])).join('')}
        <div class="fig"><div class="lab">敵に与えた合計ダメージ</div><div class="num" style="color:var(--gold)">${r.dealt}</div></div>
      </div>
      ${r.win ? '<div class="row"><button id="toTruth">戦闘の真相を見る</button></div>' : ''}`;
  }

  function miniPlan(plan) {
    const T = plan.length / 3;
    let h = `<div class="mini" style="grid-template-columns:auto repeat(${T},minmax(0,1fr))"><span class="k"></span>` + Array.from({ length: T }, (_, t) => `<span class="k">T${t + 1}</span>`).join('');
    for (let i = 0; i < 3; i++) {
      h += `<span class="k">${A[i].name}</span>`;
      for (let t = 0; t < T; t++) {
        const c = plan[t * 3 + i];
        h += stunned(plan, t, i) ? '<span class="k">―</span>' : `<span class="${c ? 'x' : ''}">${SHORT[c] || '?'}</span>`;
      }
    }
    return h + '</div>';
  }

  function renderHist() {
    const st = ps();
    $('hcount').textContent = st.hist.length
      ? `${st.hist.length}回出撃。「表に戻す」で過去の指示を手直しできる。`
      : '指示と報告は自動で残る。「表に戻す」で過去の指示を手直しできる。';
    $('hist').innerHTML = st.hist.slice().reverse().map((h, k) => {
      const n = st.hist.length - k, r = h.res;
      const hps = r.hp.map((v, i) => A[i].name + v).join(' ');
      return `<div class="h"><div class="no">#${n}</div><div>${miniPlan(h.plan)}<div class="res"><b class="${r.win ? 'win' : 'lose'}">${r.win ? '勝利' : '敗北'}</b>　${hps}　与ダメージ <b>${r.dealt}</b></div></div><button class="small" data-load="${n - 1}">表に戻す</button></div>`;
    }).join('');
    $('memo').value = st.memo;
  }

  // 真相
  // 真相の再生で、そのターンの出来事を効果音で鳴らす
  let lastSim = null;
  const snd = (name, delay) => { if (window.Sound) window.Sound.se(name, delay); };
  function playTurn() {
    if (!lastSim || !window.Sound || !window.Sound.on) return;
    const ev = lastSim.log[step];
    if (!ev) return;
    const before = step > 0 ? lastSim.log[step - 1].hpAfter : cfg().hp;
    const seq = [];
    ev.allies.forEach((a, i) => {
      const t = a.text;
      if (/^(攻撃|すてみ|渾身の一撃)/.test(t)) seq.push(i === 1 ? 'magic' : 'slash');
      else if (/回復|祈り|蘇生/.test(t)) seq.push('cure');
      else if (/防御|構え|挑発|かばう|反転|魔力集中|妨害/.test(t)) seq.push('guard');
    });
    if (ev.enemy && !ev.enemy.skipped && /に\d/.test(ev.enemy.text)) seq.push('blow');
    if (ev.hpAfter.some((h, i) => h <= 0 && before[i] > 0)) seq.push('down');
    seq.forEach((n, k) => snd(n, k * 0.3));
  }

  function renderTruth() {
    const st = ps(), p = P[S.cur];
    if (!st.cleared) { $('truth').hidden = true; return; }
    const m = E.MONSTERS[p.truth.monster];
    const winPlan = (st.hist.find(h => h.res.win) || {}).plan || st.plan;
    const sim = E.simulate(winPlan, p.truth, true, 0, cfg());
    lastSim = sim;
    $('truth').hidden = false;
    $('ttitle').textContent = `戦闘の真相：正体は${m.name}`;
    $('tplan').textContent = '敵の予定：' + p.truth.actions.map((a, t) => `${t + 1}ターン目 ${E.enemyActName(m, a)}`).join('、') + '。下は勝った指示での再生。';
    const n = sim.log.length;
    if (step >= n) step = n - 1;
    $('tsteps').innerHTML = sim.log.map((ev, k) => `<button class="small" data-step="${k}" aria-current="${k === step}">${ev.turn}ターン目</button>`).join('');
    const ev = sim.log[step];
    const allies = A.map((a, i) => `
      <span class="n">${a.name}</span>
      <div><div class="a">${esc(ev.allies[i] ? ev.allies[i].text : '')}</div>
      <div>HP ${ev.hpBefore[i]} → <b>${ev.hpAfter[i]}</b></div><div class="bar"><i style="width:${ev.hpAfter[i] / cfg().hp[i] * 100}%"></i></div></div>`).join('');
    const eh = Math.max(0, ev.ehpAfter);
    $('tbody').innerHTML = `<div class="turn">
      <div class="card"><h3 style="margin-bottom:10px">味方</h3>${(ev.notes || []).map(n => `<p style="color:var(--ok)">${esc(n)}</p>`).join('')}<div class="who">${allies}</div></div>
      <div class="card">${sprite(p.truth.monster).replace('<svg', '<svg style="width:140px;height:112px;float:right"')}
        <h3 style="margin-bottom:10px">${esc(m.name)}</h3>
        <div class="enemy-act${ev.enemy.skipped ? ' skip' : ''}">${esc(ev.enemy.text)}</div>
        <div>HP ${Math.max(0, ev.ehpBefore)} → <b>${eh}</b> / ${m.hp}</div><div class="bar e"><i style="width:${eh / m.hp * 100}%"></i></div>
        ${step === n - 1 ? `<p style="margin-top:12px;color:var(--ok)">${sim.win ? m.name + 'を倒した。' : ''}</p>` : ''}
      </div></div>
      <div class="row"><button id="tprev" ${step === 0 ? 'disabled' : ''}>前のターン</button><button id="tnext" ${step >= n - 1 ? 'disabled' : ''}>次のターン</button></div>`;
  }

  // 指示の枠の上端を、図鑑の最初の敵カードの上端にそろえる（横に並んでいるときだけ）
  function alignOrders() {
    const left = $('leftcol'), col = $('ordcol'), first = $('dex').firstElementChild;
    col.style.marginTop = '0px';
    if (!first || col.getBoundingClientRect().left <= left.getBoundingClientRect().left + 10) return;
    const d = first.getBoundingClientRect().top - col.getBoundingClientRect().top;
    col.style.marginTop = Math.max(0, Math.round(d)) + 'px';
  }
  function renderAll() {
    renderProbs(); renderDex(); renderOrders(); renderResult(); renderHist(); renderTruth();
    alignOrders();
  }
  window.addEventListener('resize', alignOrders);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(alignOrders);

  // 操作
  function sortie() {
    const st = ps(), p = P[S.cur];
    const res = E.simulate(st.plan, p.truth, false, 0, cfg());
    st.hist.push({ plan: st.plan.slice(), res: { win: res.win, hp: res.hp, dealt: res.dealt } });
    if (res.win) { st.cleared = true; step = 0; }
    snd('go'); snd(res.win ? 'win' : 'lose', 0.55);
    save(); renderAll();
    $('result').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function bind() {
    document.addEventListener('change', e => {
      const k = e.target.dataset.k, tk = e.target.dataset.tk;
      if (k !== undefined || tk !== undefined) snd('cursor');
      if (k !== undefined) {
        const plan = ps().plan, g = e.target.value;
        if (GROUPS[g]) {
          // 同じ組のままなら対象を保つ。新しく選んだら、選べる最初の対象にする
          const codes = E.allyCodes(P[S.cur], +k % 3);
          if (groupOf(plan[+k]) !== g) plan[+k] = GROUPS[g].find(c => codes.includes(c));
        } else plan[+k] = +g;
        save(); renderOrders();
        const again = document.querySelector(`[data-k="${k}"]`);
        if (again) again.focus();
      } else if (tk !== undefined) {
        ps().plan[+tk] = +e.target.value;
        save(); renderOrders();
        const again = document.querySelector(`[data-tk="${tk}"]`);
        if (again) again.focus();
      }
    });
    const toggleMon = card => {
      const st = ps(), id = card.dataset.mon;
      st.out = st.out || {};
      st.out[id] = !st.out[id];
      snd(st.out[id] ? 'out' : 'back');
      save(); renderDex();
      const again = document.querySelector(`[data-mon="${id}"]`);
      if (again) again.focus();
    };
    document.addEventListener('keydown', e => {
      const c = e.target.closest && e.target.closest('[data-mon]');
      if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleMon(c); }
    });
    document.addEventListener('click', e => {
      const mc = e.target.closest('[data-mon]');
      if (mc) { toggleMon(mc); return; }
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id !== 'go' && b.id !== 'sndOn') snd('cursor');
      if (b.dataset.p !== undefined) { S.cur = +b.dataset.p; step = 0; save(); renderAll(); return; }
      if (b.dataset.stage !== undefined) {
        const k = +b.dataset.stage, g = ST[k];
        // 初めて開くステージは、候補問題から1つを無作為に選ぶ
        if (!S.choice[k]) S.choice[k] = g.titles[Math.floor(Math.random() * g.titles.length)];
        S.cur = idxOf(S.choice[k]); step = 0; save(); renderAll(); return;
      }
      if (b.id === 'alt') {
        const k = stageOf(P[S.cur].title), g = ST[k];
        const next = g.titles[(g.titles.indexOf(P[S.cur].title) + 1) % g.titles.length];
        S.choice[k] = next; S.cur = idxOf(next); step = 0; save(); renderAll(); return;
      }
      if (b.dataset.load !== undefined) { ps().plan = ps().hist[+b.dataset.load].plan.slice(); save(); renderOrders(); $('orders').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
      if (b.dataset.step !== undefined) { step = +b.dataset.step; renderTruth(); playTurn(); return; }
      if (b.id === 'go') sortie();
      else if (b.id === 'reset') { ps().plan = E.allAttack(cfg().turns); save(); renderOrders(); }
      else if (b.id === 'alldef') { ps().plan = E.allAttack(cfg().turns).map(() => E.ACT_DEFEND); save(); renderOrders(); }
      else if (b.id === 'toTruth') $('truth').scrollIntoView({ behavior: 'smooth' });
      else if (b.id === 'tprev') { step--; renderTruth(); playTurn(); }
      else if (b.id === 'tnext') { step++; renderTruth(); playTurn(); }
    });
    $('memo').addEventListener('input', e => { ps().memo = e.target.value; save(); });
    // 指示のマスにカーソルやフォーカスがあるとき、その技の説明を下に出す
    const showInfo = el => {
      if (!el || !el.dataset) return;
      const k = el.dataset.k !== undefined ? el.dataset.k : el.dataset.tk;
      if (k === undefined) return;
      const v = ps().plan[+k];
      $('actinfo').textContent = descOf(v) || '';
    };
    $('orders').addEventListener('mouseover', e => showInfo(e.target.closest('select')));
    $('orders').addEventListener('focusin', e => showInfo(e.target.closest('select')));
  }

  function valid(s) {
    return s && typeof s === 'object' && typeof s.cur === 'number' && ((s.probs && typeof s.probs === 'object') || (s.byTitle && typeof s.byTitle === 'object'));
  }

  function start(data) {
    S = valid(data && data.S) ? data.S : valid(load()) ? load() : { cur: 0, probs: {} };
    // 旧形式（問題番号ごと）の記録を題名ごとに移す。題名のない記録は、並びの変わっていない問題1〜6のもの
    if (!S.byTitle) S.byTitle = {};
    if (S.probs) {
      for (const k of Object.keys(S.probs)) {
        const e = S.probs[k];
        const title = e && (e.title || (+k < 6 && P[+k] ? P[+k].title : null));
        if (title && !S.byTitle[title]) { delete e.title; S.byTitle[title] = e; }
      }
      delete S.probs;
    }
    if (!S.choice || typeof S.choice !== 'object') S.choice = {};
    for (const k of Object.keys(S.choice)) if (!ST[k] || !ST[k].titles.includes(S.choice[k])) delete S.choice[k];
    // 第1問はまず無作為に選んでおく
    if (!S.choice[0]) S.choice[0] = ST[0].titles[Math.floor(Math.random() * ST[0].titles.length)];
    if (!S.started) { S.cur = idxOf(S.choice[0]); S.started = true; }
    if (typeof S.cur !== 'number' || S.cur < 0 || S.cur >= P.length) S.cur = idxOf(S.choice[0]);
    bind();
    if (window.Sound) window.Sound.mount($('probs'));
    renderAll();
    window.claude?.hot?.snapshot?.(() => ({ S }));
  }

  const hot = window.claude?.hot;
  if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
}
