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

  const SHORT = { 0: '攻', 1: '防', 2: '回武', 3: '回陰', 4: '回薬', 5: '溜', 6: '捨', 7: '挑', 9: '庇陰', 10: '庇薬', 11: '反', 12: '渾', 13: '妨', 14: '蘇武', 15: '蘇陰', 17: '祈', 18: '転' };
  const cfg = () => E.cfgOf(P[S.cur]);
  // すてみの次のターンは動けない
  // すてみ・妨害の次のターンは動けない
  const stunned = (plan, t, i) => t > 0 && E.STUNS(plan[(t - 1) * 3 + i]) && !stunned(plan, t - 1, i);
  // 1回限りの技を、ほかのターンですでに選んでいるか
  const usedElsewhere = (plan, t, i, c) => plan.some((v, k) => v === c && k % 3 === i && k !== t * 3 + i && !stunned(plan, Math.floor(k / 3), i));

  // 人形の絵（要の作った妖怪・獣のからくり人形）。どれも胸か額に「命令の札」を貼ってある
  const SH = '<ellipse cx="50" cy="70" rx="32" ry="4.5" fill="#0d0a08"/>';
  const PIN = (x, y) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#d9a441" stroke="#5a3c1e" stroke-width=".8"/>`;   // 関節の留め金
  const SPRITES = {
    // 火蜥蜴：木彫りの蜥蜴。尾の先に火
    lizard: SH + '<path d="M20 58q6-20 30-20h12q16 0 22 12q2 8-6 10h-8l-4 6h-8l-2-6h-14l-4 6h-8z" fill="#b5532e"/><path d="M20 58q-10-4-14 2q8 4 14 2z" fill="#8a3a22"/><path d="M4 56q-4-8 2-14q0 6 4 8q-2-8 4-12q0 10 2 14z" fill="#ffb03a"/><path d="M30 48q16-8 34-4" stroke="#7a3018" stroke-width="2" fill="none"/><circle cx="76" cy="44" r="2.6" fill="#ffd27a"/><circle cx="76.6" cy="44" r="1.1" fill="#1a1612"/>' + PIN(40, 58) + PIN(62, 58),
    // 送り狼：黒漆の狼
    wolf: SH + '<path d="M14 62q-6-10 4-14l14-4q8-14 26-14l8-12 4 12 6-10 2 14q10 6 10 16l-12 4-6 8z" fill="#3b3640"/><path d="M58 30l8-12 4 12z" fill="#55505c"/><path d="M24 50q20-6 40-2" stroke="#d9a441" stroke-width="1.5" fill="none"/><circle cx="74" cy="38" r="2.4" fill="#ff6b3a"/>' + PIN(32, 54) + PIN(56, 54),
    // からくり具足：黒漆の鎧と兜、金の前立て
    knight: SH + '<rect x="38" y="58" width="9" height="12" fill="#3a3442"/><rect x="53" y="58" width="9" height="12" fill="#3a3442"/><path d="M32 60V40q0-10 18-10t18 10v20z" fill="#3a3442"/><path d="M34 42h32M34 48h32M34 54h32" stroke="#b8382a" stroke-width="2"/><path d="M24 34l10-4v16l-10 4z" fill="#b8382a"/><path d="M76 34l-10-4v16l10 4z" fill="#b8382a"/><path d="M36 26q0-14 14-14t14 14z" fill="#2a2420"/><path d="M32 26h36l-4 5H36z" fill="#2a2420"/><path d="M38 12q12 6 24 0q-4 8-12 8t-12-8z" fill="#d9a441"/><rect x="42" y="27" width="16" height="7" rx="2" fill="#b8382a"/><rect x="44" y="29" width="3" height="2" fill="#ffd27a"/><rect x="53" y="29" width="3" height="2" fill="#ffd27a"/><path d="M78 20l-6 44" stroke="#c9ced8" stroke-width="2.5"/>' + PIN(32, 36) + PIN(68, 36),
    // ぬりかべ：白壁に目と短い足
    golem: SH + '<rect x="22" y="14" width="56" height="50" rx="8" fill="#a8a092"/><path d="M22 30h56M22 46h56M40 14v16M60 30v16M40 46v18" stroke="#8a8274" stroke-width="1.5"/><rect x="22" y="14" width="56" height="6" rx="3" fill="#5a5048"/><circle cx="40" cy="36" r="4" fill="#1a1612"/><circle cx="60" cy="36" r="4" fill="#1a1612"/><circle cx="41" cy="35" r="1.3" fill="#5fe0c4"/><circle cx="61" cy="35" r="1.3" fill="#5fe0c4"/><rect x="30" y="64" width="10" height="6" fill="#6a6258"/><rect x="60" y="64" width="10" height="6" fill="#6a6258"/>',
    // 雪女：白い着物と長い黒髪
    mist: '<ellipse cx="50" cy="70" rx="26" ry="4" fill="#0d0a08" opacity=".6"/><path d="M34 70q-2-24 6-38h20q8 14 6 38z" fill="#e6eef2"/><path d="M40 44h20l-10 8z" fill="#9cc6d8"/><path d="M36 30q0-18 14-18t14 18v26q-4-8-4-20H40q0 12-4 20z" fill="#1a1622"/><ellipse cx="50" cy="28" rx="8" ry="9" fill="#f2f4f6"/><path d="M45 28h3M52 28h3" stroke="#3a6a8a" stroke-width="1.5"/><circle cx="20" cy="22" r="1.5" fill="#fff"/><circle cx="80" cy="30" r="1.5" fill="#fff"/><circle cx="26" cy="48" r="1.2" fill="#fff"/><circle cx="76" cy="54" r="1.2" fill="#fff"/>' + PIN(38, 40) + PIN(62, 40),
    // 泥田坊：泥の山に一つ目と腕
    slime: SH + '<path d="M16 70q0-34 34-38q34 4 34 38z" fill="#6a4e32"/><path d="M28 50q8-10 20-12q-12 6-14 14z" fill="#8a6a46"/><circle cx="50" cy="46" r="7" fill="#efe4cc"/><circle cx="50" cy="46" r="3" fill="#1a1612"/><path d="M70 48q8-14 4-26l4-2 2 4 2-4 2 4q4 12-8 26z" fill="#6a4e32"/><circle cx="30" cy="62" r="2" fill="#4a3420"/><circle cx="64" cy="64" r="2.5" fill="#4a3420"/>',
    // 荒鬼：赤い肌、角、虎柄の腰巻き、金棒
    berserker: SH + '<rect x="38" y="58" width="9" height="12" fill="#c0472f"/><rect x="53" y="58" width="9" height="12" fill="#c0472f"/><path d="M32 60V40q0-12 18-12t18 12v20z" fill="#c0472f"/><path d="M32 52h36v8H32z" fill="#e0b040"/><path d="M38 52l2 8M48 52l2 8M58 52l2 8" stroke="#3a2a1a" stroke-width="2"/><circle cx="50" cy="22" r="11" fill="#c0472f"/><path d="M41 14l-3-9 7 6zM59 14l3-9-7 6z" fill="#efe4cc"/><path d="M40 18q10-6 20 0" stroke="#3a1a12" stroke-width="3" fill="none"/><circle cx="46" cy="22" r="2" fill="#ffd27a"/><circle cx="54" cy="22" r="2" fill="#ffd27a"/><path d="M45 28h10" stroke="#efe4cc" stroke-width="2"/><path d="M74 18l8-4 4 40-6 2z" fill="#4a3a2a"/><circle cx="80" cy="24" r="1.5" fill="#c9ced8"/><circle cx="82" cy="34" r="1.5" fill="#c9ced8"/><circle cx="83" cy="44" r="1.5" fill="#c9ced8"/>' + PIN(32, 36) + PIN(68, 36),
    // 化け狐：白狐の面と狐火
    sorcerer: SH + '<path d="M32 70l6-36h24l6 36z" fill="#5a2a4a"/><path d="M38 40h24l-12 10z" fill="#d9a441"/><path d="M36 28l2-16 8 8h8l8-8 2 16q0 10-14 12q-14-2-14-12z" fill="#f4eee2"/><path d="M42 26l6 2M58 26l-6 2" stroke="#b8382a" stroke-width="2"/><path d="M46 34q4 3 8 0" stroke="#b8382a" stroke-width="1.5" fill="none"/><path d="M18 30q-6-8 0-16q0 6 4 8q-2-6 4-10q2 10-2 18q-2 4-6 0z" fill="#7ad8ff"/><path d="M80 36q-6-8 0-16q0 6 4 8q-2-6 4-10q2 10-2 18q-2 4-6 0z" fill="#7ad8ff"/><path d="M64 60q16 0 18-16q4 14-8 22z" fill="#f4eee2"/>' + PIN(36, 46) + PIN(64, 46),
    // 死神：灰色の衣と大鎌
    reaper: SH + '<path d="M34 70q-4-30 4-44q12-16 24 0q8 14 4 44z" fill="#3a3640"/><circle cx="50" cy="28" r="9" fill="#e6dcc8"/><circle cx="46" cy="28" r="2.5" fill="#1a1612"/><circle cx="54" cy="28" r="2.5" fill="#1a1612"/><rect x="72" y="10" width="3" height="60" fill="#6a5040"/><path d="M74 10q-24-4-34 12q14-8 34-4z" fill="#c9ced8"/>' + PIN(40, 44) + PIN(60, 44),
    // 大蛇：とぐろを巻く蛇
    dragon: SH + '<ellipse cx="50" cy="62" rx="32" ry="9" fill="#3f6a3a"/><ellipse cx="50" cy="52" rx="24" ry="8" fill="#4f7e46"/><ellipse cx="52" cy="43" rx="15" ry="6" fill="#5f8e52"/><path d="M58 40q4-22 18-22q10 2 8 10q-4 6-12 4q-6 4-8 10z" fill="#5f8e52"/><circle cx="78" cy="24" r="2.2" fill="#ffd27a"/><path d="M84 28l8 2-6 2 6 2-8 0z" fill="#b8382a"/><path d="M26 60q24 6 48 0M32 50q18 5 36 0" stroke="#2c4a28" stroke-width="1.5" fill="none"/>',
    // 烏天狗：黒い翼とくちばし、弓
    archer: SH + '<path d="M50 34q-30-10-40 14q14-6 26 0z" fill="#1e1c24"/><path d="M50 34q30-10 40 14q-14-6-26 0z" fill="#1e1c24"/><path d="M38 70l4-32h16l4 32z" fill="#3a5a8a"/><path d="M38 52h24" stroke="#efe4cc" stroke-width="2"/><circle cx="50" cy="26" r="9" fill="#2a2430"/><path d="M50 26l12 4-12 3z" fill="#e0a03a"/><rect x="45" y="13" width="10" height="6" rx="2" fill="#1a1612"/><circle cx="47" cy="25" r="1.6" fill="#ff6b3a"/><path d="M22 54q-6-18 6-30" stroke="#a07a4a" stroke-width="2.5" fill="none"/><path d="M22 54l6-30" stroke="#efe4cc" stroke-width="1"/>' + PIN(40, 42) + PIN(60, 42),
    // 鎌鼬：両手が鎌のいたち
    duelist: SH + '<path d="M24 62q2-18 24-22q18-2 24 10q2 10-8 14H30z" fill="#c8a070"/><path d="M60 40q6-14 16-12q6 2 4 10q-4 6-12 6z" fill="#c8a070"/><path d="M68 28l2-6 4 5z" fill="#a8804e"/><circle cx="74" cy="34" r="1.8" fill="#1a1612"/><path d="M24 58q-14-2-18-12q8 6 18 4z" fill="#a8804e"/><path d="M40 48q-10-10-6-24q-10 10-4 26z" fill="#c9ced8"/><path d="M58 50q14-2 22 10q-12-4-22-4z" fill="#c9ced8"/>' + PIN(38, 56) + PIN(58, 56),
    // 影法師：黒装束の忍び
    assassin: '<ellipse cx="50" cy="70" rx="24" ry="4" fill="#0d0a08"/><path d="M36 70q-2-26 6-36h16q8 10 6 36z" fill="#16121e"/><path d="M38 34q0-20 12-22q12 2 12 22z" fill="#0e0b14"/><path d="M42 30h16v4H42z" fill="#2a2234"/><circle cx="46" cy="32" r="1.6" fill="#5fe0c4"/><circle cx="54" cy="32" r="1.6" fill="#5fe0c4"/><path d="M66 50l14-8" stroke="#c9ced8" stroke-width="2.5"/><path d="M62 16l14-6" stroke="#b8382a" stroke-width="2"/>' + PIN(40, 44) + PIN(60, 44),
    // 火の鳥：紅の翼
    firebird: '<ellipse cx="50" cy="72" rx="30" ry="4" fill="#0d0a08"/><path d="M50 30q-30-20-42 4q20-2 30 10z" fill="#e0553a"/><path d="M50 30q30-20 42 4q-20-2-30 10z" fill="#e0553a"/><path d="M40 40q10-20 20 0q4 14-10 20q-14-6-10-20z" fill="#ffb03a"/><path d="M44 58l6 12 6-12z" fill="#e0553a"/><circle cx="50" cy="34" r="6" fill="#ffd27a"/><circle cx="52" cy="33" r="1.6" fill="#1a1612"/><path d="M56 34l6 2-6 2z" fill="#d9a441"/>',
    // 祟り火：怒りの炎の人形
    avenger: '<ellipse cx="50" cy="72" rx="30" ry="4.5" fill="#0d0a08"/><path d="M30 70q-6-20 6-34q-4-14 6-24q0 10 8 12q8-2 8-12q10 10 6 24q12 14 6 34z" fill="#a8301e"/><path d="M38 68q-2-16 6-24h12q8 8 6 24z" fill="#ff6b3a"/><path d="M44 48h12" stroke="#1a1612" stroke-width="2"/><circle cx="45" cy="40" r="2.4" fill="#ffd27a"/><circle cx="55" cy="40" r="2.4" fill="#ffd27a"/><path d="M22 50q-6-8 0-16q2 8 6 10zM78 50q6-8 0-16q-2 8-6 10z" fill="#ffb03a"/>',
    // 大入道：坊主頭の大きな人形
    giant: SH + '<path d="M24 70l4-24q2-12 22-12t22 12l4 24z" fill="#5a5f78"/><path d="M30 50h40" stroke="#3e4258" stroke-width="3"/><circle cx="50" cy="24" r="15" fill="#c9a27a"/><path d="M40 20q4-3 8 0M52 20q4-3 8 0" stroke="#3a2a1a" stroke-width="2" fill="none"/><circle cx="44" cy="24" r="2.2" fill="#ffd27a"/><circle cx="56" cy="24" r="2.2" fill="#ffd27a"/><path d="M44 32q6 3 12 0" stroke="#3a2a1a" stroke-width="2" fill="none"/><path d="M14 58q0-14 12-16l4 18q-6 6-16-2zM86 58q0-14-12-16l-4 18q6 6 16-2z" fill="#c9a27a"/>' + PIN(30, 44) + PIN(70, 44),
    // 大蝦蟇
    toad: SH + '<ellipse cx="50" cy="56" rx="32" ry="16" fill="#5d7a3a"/><ellipse cx="50" cy="62" rx="20" ry="9" fill="#c9d08a"/><circle cx="34" cy="40" r="8" fill="#5d7a3a"/><circle cx="66" cy="40" r="8" fill="#5d7a3a"/><circle cx="34" cy="39" r="4" fill="#f4e04a"/><circle cx="66" cy="39" r="4" fill="#f4e04a"/><rect x="33" y="37" width="2" height="5" fill="#111"/><rect x="65" y="37" width="2" height="5" fill="#111"/><path d="M34 54q16 6 32 0" stroke="#2c4a1a" stroke-width="2" fill="none"/><circle cx="40" cy="50" r="2" fill="#8a3ab8"/><circle cx="62" cy="52" r="2.5" fill="#8a3ab8"/>' + PIN(26, 62) + PIN(74, 62),
  };
  const recolor = (src, pairs) => pairs.reduce((x, [f, t]) => x.split(f).join(t), src);
  Object.assign(SPRITES, {
    ironknight: recolor(SPRITES.knight, [['#3a3442', '#22262e'], ['#b8382a', '#4a5262']]),
    oldknight: recolor(SPRITES.knight, [['#3a3442', '#3e4a3a'], ['#b8382a', '#7a6a3a']]),
    bigironknight: recolor(SPRITES.knight, [['#3a3442', '#2a2e3a'], ['#b8382a', '#d9a441'], ['#d9a441', '#ffe08a']]),
    phantom: '<g opacity=".7">' + recolor(SPRITES.knight, [['#3a3442', '#4a5a8a'], ['#b8382a', '#7a8ac8']]) + '</g>',
    rockgolem: recolor(SPRITES.golem, [['#a8a092', '#8a7a62'], ['#8a8274', '#6e6048'], ['#5fe0c4', '#ff6b3a']]),
    biggolem: recolor(SPRITES.golem, [['#a8a092', '#d8d2c4'], ['#5a5048', '#2a2420'], ['#5fe0c4', '#ffd27a']]),
    bogslime: recolor(SPRITES.slime, [['#6a4e32', '#4a5a32'], ['#8a6a46', '#6a7a46']]),
    swamplord: recolor(SPRITES.slime, [['#6a4e32', '#34402a'], ['#8a6a46', '#4e5c3a'], ['#efe4cc', '#ffd27a']]),
    warlord: recolor(SPRITES.berserker, [['#c0472f', '#3f62a8']]),
    warchief: recolor(SPRITES.berserker, [['#c0472f', '#a8682a']]),
    bigwarlord: recolor(SPRITES.berserker, [['#c0472f', '#5a2a6a'], ['#e0b040', '#d9a441']]),
    bigsorcerer: recolor(SPRITES.sorcerer, [['#f4eee2', '#ffe08a'], ['#5a2a4a', '#3a1a3a']]),
    biglizard: recolor(SPRITES.lizard, [['#b5532e', '#8a2a1a']]),
    bigwolf: recolor(SPRITES.wolf, [['#3b3640', '#22202a']]),
    rockgiant: recolor(SPRITES.giant, [['#5a5f78', '#7a5a42'], ['#c9a27a', '#a8886a']]),
    biggiant: recolor(SPRITES.giant, [['#5a5f78', '#4e6040'], ['#c9a27a', '#8a7a5a'], ['#ffd27a', '#ff6b5b']]),
    irongiant: recolor(SPRITES.giant, [['#5a5f78', '#4a5262'], ['#c9a27a', '#8a96a8'], ['#ffd27a', '#7ad8ff']]),
    gategiant: recolor(SPRITES.giant, [['#5a5f78', '#7a3a5a'], ['#c9a27a', '#c08a6a']]),
    rockking: recolor(SPRITES.giant, [['#5a5f78', '#8a7a4a'], ['#c9a27a', '#b89a6a'], ['#ffd27a', '#ff9a4a']]),
    mountlord: recolor(SPRITES.giant, [['#5a5f78', '#2e4a52'], ['#c9a27a', '#e8e0d0'], ['#ffd27a', '#9be7ff']]),
  });
  Object.assign(SPRITES, { k_lizard: SPRITES.lizard, k_fox: SPRITES.sorcerer, k_giant: SPRITES.giant, k_mud: SPRITES.slime, k_ninja: SPRITES.assassin, k_wolf: SPRITES.wolf, k_weasel: SPRITES.duelist, k_tengu: SPRITES.archer, k_reaper: SPRITES.reaper });
  for (const k of ['wolf', 'weasel', 'tengu', 'reaper', 'fox', 'giant', 'lizard', 'ninja']) SPRITES['k2_' + k] = SPRITES['k_' + k];
  for (const k of ['wolf', 'fox', 'giant', 'ninja', 'lizard']) SPRITES['k3_' + k] = SPRITES['k_' + k];
  Object.assign(SPRITES, { k2_oni: SPRITES.berserker, k2_toad: SPRITES.toad, k2_boss: SPRITES.warlord, k2_shadow: SPRITES.phantom, k2_kasha: SPRITES.firebird });
  // 後半の「・極」は元の人形と同じ絵
  for (const k of ['wolf', 'weasel', 'tengu', 'reaper', 'fox', 'giant', 'oni', 'toad', 'boss']) SPRITES['k4_' + k] = SPRITES['k2_' + k];
  // 命令の札（どの人形にも貼ってある）
  const FUDA = '<g transform="translate(82 3) rotate(8)"><rect width="11" height="18" rx="1" fill="#efe4cc" stroke="#8a6a46" stroke-width=".6"/><path d="M3 4h5M5.5 4v10M3 9h5M3 13h5" stroke="#b8382a" stroke-width="1.2"/></g>';
  // 数値を調整した人形（base を持つ）は元の人形の絵を使う
  const sprite = id => { const sp = SPRITES[id] || (E.MONSTERS[id] && SPRITES[E.MONSTERS[id].base]); return `<svg viewBox="0 0 100 80" aria-hidden="true">${sp || ''}${sp ? FUDA : ''}</svg>`; };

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
    $('pintro').innerHTML = pz(`${c.turns}ターン・味方の最大HP ${A.map((a, i) => a.name + c.hp[i]).join('／')}。` + p.intro);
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
        <ul>${m.skills.map(s => `<li><b>${esc(s.name)}</b>：${pz(s.desc)}</li>`).join('')}</ul>
        ${m.rule ? `<div class="rule"><b>条件・${esc(m.rule.name)}</b>　${pz(m.rule.desc)}</div>` : ''}
        ${E.traitsOf(m).filter(t => E.TRAITS[t]).map(t => `<div class="rule trait"><b>性格・${esc(E.TRAITS[t].name)}</b>　${pz(E.TRAITS[t].desc)}</div>`).join('')}
      </div></div>`;
    }).join('');
  }

  // 括弧書きは「（…）」にたたみ、押すと開く
  const pz = t => esc(t).replace(/（[^（）]*）/g, m => m.length <= 10 ? m : `<span class="pz" data-pz role="button" tabindex="0" aria-expanded="false" title="くわしく"><span class="pzs">（…）</span><span class="pzt">${m}</span></span>`);

  // 描画：指示表
  // 技の説明（カーソルを合わせたとき・指示表の下に出す）
  const ACT_DESC = {
    0: '攻撃：敵にダメージ（武者10・物理／陰陽師15・術／薬師6・物理）。',
    1: '防御：そのターンに受けるダメージが半分（端数切り捨て）。ターンの初めから効く。',
    heal: '回復：味方1人のHPを20回復（最大HPまで）。薬師は味方の最後に動くので、敵の攻撃の前に回復する。倒れている味方には効かない。',
    5: '呪力ため：そのターンは攻撃せず、次の攻撃が2倍。防御などをはさんでも攻撃するまで残る。敵の威圧で消える。',
    6: 'すてみ：攻撃が2倍。次のターンは何もできない（防御もできない）。',
    7: '挑発：そのターンは攻撃せず、敵の単体攻撃をすべて武者に引き寄せる。挑発中に受けるダメージは0.75倍（全体攻撃も）。',
    cover: 'かばう：そのターンは攻撃せず、選んだ味方へのダメージ（全体攻撃の分も）を武者が代わりに受ける。',
    11: '反撃の構え：そのターンは攻撃せず、敵の単体攻撃を1回受けるたびに、倒れなければ15ダメージを返す。全体攻撃には返さない。',
    12: '渾身の一撃：2倍のダメージ。1戦闘に1回（2回目は何もできない）。',
    13: '妨害：そのターンの敵の行動を止める（構え・見切りはターンの初めに効くので止められない）。次のターンは陰陽師が動けない。1戦闘に1回。',
    revive: '蘇生：倒れている味方を最大HPの半分で起こす。薬師は味方の最後に動くので、起こした味方はそのターンは行動も防御もしない。敵の攻撃の前に起きるので、そのまま狙われることもある。',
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
      else if (/防御|構え|挑発|かばう|反転|呪力ため|妨害/.test(t)) seq.push('guard');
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
    return;   // 人形帳を横に並べたので、高さ合わせは不要になった
    if (!first || col.getBoundingClientRect().left <= left.getBoundingClientRect().left + 10) return;
    const d = first.getBoundingClientRect().top - col.getBoundingClientRect().top;
    col.style.marginTop = Math.max(0, Math.round(d)) + 'px';
  }
  // 「褒める」ヒント：要を褒めると、調子に乗って手の内を少しずつ漏らす
  // 漏れる順番：外れの候補を1体ずつ → 相手の行動を1ターンずつ → 勝てる指示を1ターンずつ
  const PRAISE = [
    'む？ わしの人形を褒めるか。……ふふん、なかなか見る目があるではないか。',
    'そうじゃろう、そうじゃろう！ この関節の留め金は、じい様にも作れなんだ細工じゃ！',
    'もっと言うてよいぞ！ わしは天才じゃからな！',
    'えへへ……じゃなくて、うむ！ 当然じゃ！',
    'おぬし、弟子にしておくには惜しい口のうまさじゃのう！',
    'よいよい、今日は機嫌がよいから特別に話してやろう！',
    'わしの札の書き方はな、町の術師どもとは格が違うのじゃ！',
    'ほ、褒めても何も出んぞ！ ……出んけど、聞け！',
  ];
  const hashStr = t => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  function hintList(p) {
    const list = [];
    // 外れの候補（問題ごとに決まった順番）
    const wrong = p.candidates.filter(id => id !== p.truth.monster);
    const h = hashStr(p.title);
    wrong.sort((x, y) => ((hashStr(x) ^ h) % 997) - ((hashStr(y) ^ h) % 997));
    wrong.forEach((id, k) => {
      const n = E.MONSTERS[id].name;
      list.push({ log: `「${n}」は出ていない`, say: k % 2 === 0
        ? `「${n}」？ あれは今朝ばらして手入れ中じゃ。今日の稽古には出しておらん。`
        : `「${n}」はのう、札を書き直しておる最中でな、棚で寝ておる。……あっ、今のは聞かなかったことにせい！` });
    });
    // 性格のある人形なら、行動の前に性格を自慢する
    const m = E.MONSTERS[p.truth.monster];
    for (const tk of E.traitsOf(m).filter(t => E.TRAITS[t])) {
      const tr = E.TRAITS[tk];
      list.push({ log: `正体の性格：${tr.name}`, say: `今日の人形にはな、「${tr.name}」の性格を札に書き込んである。性格を持たせられる傀儡師など、江戸にわししかおらんぞ！` });
    }
    // 相手の行動
    p.truth.actions.forEach((a, t) => {
      const d = E.enemyActName(m, a);
      list.push({ log: `${t + 1}ターン目：${d}`, say: `${t + 1}ターン目はな、「${d}」と札に書いておいたのじゃ。見事な順番じゃろう！` });
    });
    // 勝てる指示
    const ans = window.ANSWERS && window.ANSWERS[p.title];
    if (ans) {
      const c = E.cfgOf(p);
      const lg = E.simulate(ans, p.truth, true, 0, c).log || [];
      for (let t = 0; t < c.turns; t++) {
        const ev = lg[t];
        if (!ev) break;   // 勝負がついた後のターン
        const parts = [0, 1, 2].map(i => {
          const tx = ev.allies[i] && ev.allies[i].text || '';
          const what = /^戦闘不能/.test(tx) ? '（倒れている）' : /^反動で動けない/.test(tx) ? '（動けない）' : E.actName(ans[t * 3 + i]);
          return `${E.ALLIES[i].name}「${what}」`;
        }).join('・');
        list.push({ log: `勝ち筋 ${t + 1}ターン目：${parts}`, say: `わしがおぬしなら、${t + 1}ターン目は ${parts} にするのう。……おぬし、なぜ書き留めておる？` });
      }
    }
    return list;
  }
  function renderHint() {
    const p = P[S.cur], st = ps();
    const list = hintList(p);
    const n = Math.min(st.praise || 0, list.length);
    const btn = $('praise');
    btn.disabled = n >= list.length && (st.praise || 0) > list.length;
    let say;
    if (!st.praise) say = 'なんじゃ、じろじろ見おって。稽古に集中せい。';
    else if (st.praise > list.length) say = 'もう話すことは残っておらんぞ。……その、明日もちゃんと褒めるのじゃぞ？';
    else say = PRAISE[(st.praise - 1) % PRAISE.length] + ' ' + list[n - 1].say;
    $('kanameSay').textContent = say;
    $('hintCount').textContent = `漏れた手の内：${n} / ${list.length}`;
    $('hintLog').innerHTML = list.slice(0, n).map(x => `<li>${esc(x.log)}</li>`).join('');
  }

  function renderAll() {
    renderProbs(); renderDex(); renderOrders(); renderResult(); renderHist(); renderTruth(); renderHint();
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
    const togglePz = el => { const o = el.classList.toggle('open'); el.setAttribute('aria-expanded', o); };
    document.addEventListener('keydown', e => {
      const z = e.target.closest && e.target.closest('[data-pz]');
      if (z && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); togglePz(z); return; }
      const c = e.target.closest && e.target.closest('[data-mon]');
      if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleMon(c); }
    });
    document.addEventListener('click', e => {
      const zc = e.target.closest('[data-pz]');
      if (zc) { togglePz(zc); return; }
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
    $('praise').addEventListener('click', () => {
      const st = ps(), max = hintList(P[S.cur]).length;
      if ((st.praise || 0) > max) return;
      st.praise = (st.praise || 0) + 1;
      save(); renderHint(); snd('back');
    });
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
