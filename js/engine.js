// 戦闘推理ゲーム：戦闘エンジンとデータ（ブラウザと Node の両方で使う）
(function (root) {
  'use strict';

  const TURNS = 4;

  // 味方
  const ALLIES = [
    { id: 'warrior', name: '武者', maxHp: 40, atk: 10, type: 'phys', canHeal: false },
    { id: 'mage', name: '陰陽師', maxHp: 30, atk: 15, type: 'magic', canHeal: false },
    { id: 'priest', name: '薬師', maxHp: 30, atk: 6, type: 'phys', canHeal: true, heal: 20 },
  ];

  // 味方の行動コード：0=攻撃 1=防御 2..4=回復（対象 0..2）
  // 5=呪力ため（陰陽師。問題の charge で解禁） 6=すてみ（武者。sutemi で解禁） 18=反転（薬師。reverse で解禁）
  // 7=挑発（武者。taunt）
  // 8..10=かばう（武者。対象 0..2、ただし自分は不可。cover） 11=反撃の構え（武者。counter）
  // 12=渾身の一撃（武者。1戦闘1回。smash） 13=妨害（陰陽師。1戦闘1回、次のターン動けない。jam）
  // 14..16=蘇生（薬師。対象 0..2。revive） 17=祈り（薬師。1戦闘1回。pray）
  const ACT_ATTACK = 0, ACT_DEFEND = 1, ACT_HEAL = 2, ACT_CHARGE = 5, ACT_SUTEMI = 6, ACT_TAUNT = 7;
  const ACT_COVER = 8, ACT_COUNTER = 11, ACT_SMASH = 12, ACT_JAM = 13, ACT_REVIVE = 14, ACT_PRAY = 17, ACT_REVERSE = 18;
  const CHARGE_MULT = 2, SUTEMI_MULT = 2, TAUNT_CUT = 0.75;
  const COUNTER_DMG = 15, SMASH_MULT = 2, PRAY_HEAL = 15, BURN_DMG = 6;
  // 1戦闘1回の技と、その印（used のビット）
  const ONCE = { 12: 1, 13: 2, 17: 4 };
  // 使った次のターンに動けなくなる技
  const STUNS = c => c === ACT_SUTEMI || c === ACT_JAM;

  // モンスター図鑑
  // kind: aoe=全体攻撃 single=単体攻撃 howl=次の攻撃2倍 guard=被ダメージ半減 regen=回復（条件つき）
  const MONSTERS = {
    lizard: {
      name: '火蜥蜴', hp: 112,
      skills: [
        { name: '炎の息', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
        { name: '噛みつき', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      ],
    },
    wolf: {
      name: '送り狼', hp: 112,
      skills: [
        { name: '遠吠え', kind: 'howl', desc: '次の攻撃のダメージが2倍（重ねがけ不可）' },
        { name: '噛みつき', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      ],
    },
    knight: {
      name: 'からくり具足', hp: 112,
      skills: [
        { name: 'なぎ払い', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
        { name: '斬撃', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
        { name: '盾構え', kind: 'guard', phys: true, magic: false, desc: 'そのターンに受ける物理ダメージが半分' },
      ],
    },
    golem: {
      name: 'ぬりかべ', hp: 104,
      skills: [
        { name: '地鳴り', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
        { name: '殴打', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
        { name: '岩の肌', kind: 'guard', phys: false, magic: true, desc: 'そのターンに受ける術ダメージが半分' },
      ],
    },
    mist: {
      name: '雪女', hp: 100,
      skills: [
        { name: '吹雪', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
        { name: '凍える手', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
        { name: '霧隠れ', kind: 'guard', phys: true, magic: true, desc: 'そのターンに受けるすべてのダメージが半分' },
      ],
    },
    slime: {
      name: '泥田坊', hp: 92,
      skills: [
        { name: '泥の雨', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
        { name: '体当たり', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      ],
      rule: { kind: 'regen', amount: 20, name: '再生',
        desc: '自分の行動の時点でHPが半分（46）以下なら、予定の行動の代わりにHPを20回復する。1戦闘に1回だけ' },
    },
    berserker: {
      name: '荒鬼', hp: 112,
      skills: [
        { name: 'なぎ払い', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
        { name: '斬撃', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
        { name: '盾構え', kind: 'guard', phys: true, magic: false, desc: 'そのターンに受ける物理ダメージが半分' },
      ],
      rule: { kind: 'enrage', name: '逆上',
        desc: '自分の行動の時点でHPが半分（56）以下なら、攻撃のダメージが1.5倍（端数切り捨て）' },
    },
    // ここから終盤（ちからため解禁後）
    ironknight: {
      name: '黒鉄の具足', hp: 116,
      skills: [
        { name: 'なぎ払い', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
        { name: '斬撃', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
        { name: '盾構え', kind: 'guard', phys: true, magic: false, desc: 'そのターンに受ける物理ダメージが半分' },
      ],
    },
    rockgolem: {
      name: '大ぬりかべ', hp: 116,
      skills: [
        { name: '地鳴り', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
        { name: '殴打', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
        { name: '岩の肌', kind: 'guard', phys: false, magic: true, desc: 'そのターンに受ける術ダメージが半分' },
      ],
    },
    bogslime: {
      name: '沼の泥田坊', hp: 92,
      skills: [
        { name: '泥の波', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
        { name: 'のしかかり', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      ],
      rule: { kind: 'regen', amount: 40, name: '大再生',
        desc: '自分の行動の時点でHPが半分（46）以下なら、予定の行動の代わりにHPを40回復する。1戦闘に1回だけ' },
    },
    sorcerer: {
      name: '化け狐', hp: 160,
      skills: [
        { name: '狐火', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
        { name: '呪い', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
        { name: '威圧', kind: 'dispel', desc: '陰陽師の呪力ためを消す' },
      ],
    },
    warlord: {
      name: '鬼の頭', hp: 160,
      skills: [
        { name: 'なぎ払い', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
        { name: '斬撃', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
        { name: '盾構え', kind: 'guard', phys: true, magic: false, desc: 'そのターンに受ける物理ダメージが半分' },
      ],
      rule: { kind: 'enrage', name: '逆上',
        desc: '自分の行動の時点でHPが半分（80）以下なら、攻撃のダメージが1.5倍（端数切り捨て）' },
    },
  };

  // 妨害・蘇生の導入用：防御しても耐えられない一撃を持つ
  MONSTERS.reaper = {
    name: '死神', hp: 112,
    skills: [
      { name: '瘴気', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
      { name: '大鎌', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      { name: '刈り取り', kind: 'single', power: 60, desc: '味方1人に60ダメージ' },
    ],
  };
  MONSTERS.dragon = {
    name: '大蛇', hp: 106,
    skills: [
      { name: '爪', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      { name: '毒の息', kind: 'aoe', power: 36, desc: '味方全体に36ダメージ' },
      { name: '身構え', kind: 'guard', phys: true, magic: false, desc: 'そのターンに受ける物理ダメージが半分' },
    ],
  };

  // 本編ステージ用の敵（新しい技を持つ）
  MONSTERS.archer = {
    name: '烏天狗', hp: 100,
    skills: [
      { name: '羽の雨', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
      { name: '一矢', kind: 'single', power: 32, desc: '味方1人に32ダメージ' },
    ],
  };
  MONSTERS.duelist = {
    name: '鎌鼬', hp: 130,
    skills: [
      { name: 'つむじ風', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
      { name: '鎌突き', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      { name: '二連鎌', kind: 'single', power: 12, hits: 2, desc: '味方1人に12ダメージを2回（反撃の構えには2回とも返される）' },
    ],
  };
  MONSTERS.phantom = {
    name: '幻の具足', hp: 112,
    skills: [
      { name: 'なぎ払い', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
      { name: '斬撃', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      { name: '見切り', kind: 'dodge', desc: 'そのターンに最初に受ける物理攻撃を無効にする（ターンの初めから効く）' },
    ],
  };

  // 長期戦以降の敵
  MONSTERS.warchief = {
    name: '戦鬼', hp: 200,
    skills: [
      { name: '薙ぎ倒し', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
      { name: '叩きつけ', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      { name: '鬨の声', kind: 'buff', amount: 6, desc: '以後の攻撃のダメージが+6（重ねがけできる）' },
    ],
  };
  MONSTERS.assassin = {
    name: '影法師', hp: 180,
    skills: [
      { name: '毒霧', kind: 'aoe', power: 10, desc: '味方全体に10ダメージ' },
      { name: '短剣', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      { name: '影縫い', kind: 'single', power: 30, pierce: true, desc: '味方1人に30ダメージ。挑発も防御も無視する（かばうなら代わりに受けられる）' },
    ],
  };
  MONSTERS.firebird = {
    name: '火の鳥', hp: 200,
    skills: [
      { name: '火の粉', kind: 'aoe', power: 10, desc: '味方全体に10ダメージ' },
      { name: '突進', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      { name: '灼熱', kind: 'burn', desc: '以後、毎ターンの終わりに味方全員が6ダメージ（防御では減らない。重ねがけ不可）' },
    ],
  };

  // 長期戦用：技は同じで HP が高い
  const variant = (base, name, hp) => Object.assign({}, MONSTERS[base], { name, hp });
  MONSTERS.biglizard = variant('lizard', '大火蜥蜴', 170);
  MONSTERS.bigwolf = variant('wolf', '大送り狼', 170);
  MONSTERS.oldknight = variant('knight', '古具足', 170);
  // 防御を生かす問題用：HPは低めだが一撃が重い
  MONSTERS.giant = {
    name: '石の大入道', hp: 90,
    skills: [
      { name: '地鳴り', kind: 'aoe', power: 18, desc: '味方全体に18ダメージ' },
      { name: '拳', kind: 'single', power: 28, desc: '味方1人に28ダメージ' },
      { name: '力をためる', kind: 'howl', desc: '次の攻撃のダメージが2倍（重ねがけ不可）' },
    ],
  };
  MONSTERS.rockgiant = {
    name: '岩の大入道', hp: 110,
    skills: [
      { name: '地鳴り', kind: 'aoe', power: 24, desc: '味方全体に24ダメージ' },
      { name: '拳', kind: 'single', power: 36, desc: '味方1人に36ダメージ' },
      { name: '力をためる', kind: 'howl', desc: '次の攻撃のダメージが2倍（重ねがけ不可）' },
    ],
  };
  MONSTERS.biggiant = {
    name: '土の大入道', hp: 160,
    skills: [
      { name: '地鳴り', kind: 'aoe', power: 26, desc: '味方全体に26ダメージ' },
      { name: '拳', kind: 'single', power: 40, desc: '味方1人に40ダメージ' },
      { name: '力をためる', kind: 'howl', desc: '次の攻撃のダメージが2倍（重ねがけ不可）' },
    ],
  };
  // 防衛（防御・回復）を多く使う問題用
  MONSTERS.irongiant = {
    name: '鉄の大入道', hp: 80,
    skills: [
      { name: '地鳴り', kind: 'aoe', power: 30, desc: '味方全体に30ダメージ' },
      { name: '拳', kind: 'single', power: 40, desc: '味方1人に40ダメージ' },
      { name: '力をためる', kind: 'howl', desc: '次の攻撃のダメージが2倍（重ねがけ不可）' },
    ],
  };
  MONSTERS.toad = {
    name: '大蝦蟇', hp: 90,
    skills: [
      { name: '毒液', kind: 'aoe', power: 16, desc: '味方全体に16ダメージ' },
      { name: '舌打ち', kind: 'single', power: 26, desc: '味方1人に26ダメージ' },
      { name: 'ふくらむ', kind: 'howl', desc: '次の攻撃のダメージが2倍（重ねがけ不可）' },
    ],
  };
  MONSTERS.gategiant = {
    name: '門番の大入道', hp: 85,
    skills: [
      { name: '踏み鳴らし', kind: 'aoe', power: 28, desc: '味方全体に28ダメージ' },
      { name: '棍棒', kind: 'single', power: 40, desc: '味方1人に40ダメージ' },
      { name: 'うなる', kind: 'howl', desc: '次の攻撃のダメージが2倍（重ねがけ不可）' },
    ],
  };
  MONSTERS.rockking = {
    name: 'だいだらぼっち', hp: 140,
    skills: [
      { name: '岩なだれ', kind: 'aoe', power: 28, desc: '味方全体に28ダメージ' },
      { name: '押しつぶし', kind: 'single', power: 42, desc: '味方1人に42ダメージ' },
      { name: '力をためる', kind: 'howl', desc: '次の攻撃のダメージが2倍（重ねがけ不可）' },
    ],
  };
  MONSTERS.mountlord = {
    name: '山の主', hp: 160,
    skills: [
      { name: '山鳴り', kind: 'aoe', power: 28, desc: '味方全体に28ダメージ' },
      { name: '大拳', kind: 'single', power: 42, desc: '味方1人に42ダメージ' },
      { name: '息を吸う', kind: 'howl', desc: '次の攻撃のダメージが2倍（重ねがけ不可）' },
    ],
  };
  // かばう用：攻撃した味方を2倍で焼く全体攻撃
  MONSTERS.avenger = {
    name: '祟り火', hp: 185,
    skills: [
      { name: '報復の炎', kind: 'aoe', power: 18, punish: true, desc: '味方全体に18ダメージ。このターンに攻撃した味方は2倍（かばわれた味方の分は、武者が通常の量で受ける）' },
      { name: '火炎拳', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      { name: '火の粉', kind: 'aoe', power: 10, desc: '味方全体に10ダメージ' },
    ],
  };
  // 長期戦の終盤（すてみ・呪力ため・反転）
  MONSTERS.bigironknight = variant('ironknight', '鋼の大具足', 212);
  MONSTERS.biggolem = variant('rockgolem', '城ぬりかべ', 212);
  MONSTERS.swamplord = {
    name: '泥田坊の主', hp: 268,
    skills: MONSTERS.bogslime.skills,
    rule: { kind: 'regen', amount: 60, name: '大再生',
      desc: '自分の行動の時点でHPが半分（134）以下なら、予定の行動の代わりにHPを60回復する。1戦闘に1回だけ' },
  };
  MONSTERS.bigsorcerer = variant('sorcerer', '九尾の狐', 215);
  MONSTERS.bigwarlord = {
    name: '鬼の大将', hp: 260,
    skills: MONSTERS.warlord.skills,
    rule: { kind: 'enrage', name: '逆上',
      desc: '自分の行動の時点でHPが半分（130）以下なら、攻撃のダメージが1.5倍（端数切り捨て）' },
  };

  // 敵の1ターン分の行動 {s: 技番号, t: 対象(単体技のみ)}
  function enemyOptions(monster) {
    const opts = [];
    monster.skills.forEach((sk, i) => {
      // 狙いが性格で決まる人形は、台本に狙いを持たない（t=0 を代わりに置く）
      if (sk.kind === 'single' && autoTarget(monster)) opts.push({ s: i, t: 0 });
      else if (sk.kind === 'single') for (let t = 0; t < 3; t++) opts.push({ s: i, t });
      else opts.push({ s: i, t: -1 });
    });
    return opts;
  }

  // 性格（人形ごとに1つ。人形帳に書く）
  const TRAITS = {
    bully: { name: '弱い者いじめ', aim: 'HPがいちばん低い味方に',
      desc: '単体攻撃は、そのときHPがいちばん低い味方を狙う（倒れている味方は除く。同じなら武者→陰陽師→薬師の順。挑発されているときは挑発が優先）' },
    revenge: { name: '仕返し', aim: 'いちばん多く攻撃した味方に',
      desc: '単体攻撃は、そのターンにいちばん多くダメージを与えた味方を狙う（同じなら武者→陰陽師→薬師の順。だれも与えていなければ、倒れていない中で順番が最初の味方。挑発が優先）' },
    hateheal: { name: '回復を嫌う',
      desc: 'そのターンに回復か蘇生を受けた味方がいれば、単体攻撃はその味方を狙う（いなければ台本どおり。挑発が優先）' },
    opportunist: { name: '隙を突く',
      desc: '単体攻撃で狙った味方が防御していたら、防御していない味方に狙いを変える（武者→陰陽師→薬師の順で最初の者。全員が防御していれば変えない。挑発が優先）' },
    enrage: { name: '逆上',
      desc: '自分のHPが最大HPの半分以下になると、攻撃のダメージが1.5倍になる（端数切り捨て。2倍の効果と重なる）' },
    breakguard: { name: '守りを崩す',
      desc: 'そのターンに2人以上が防御していたら、単体攻撃を全体攻撃に変える（威力はそのまま。防御の半減は効く。挑発されていれば変えない）' },
  };
  const traitsOf = m => (m.trait ? (Array.isArray(m.trait) ? m.trait : [m.trait]) : []);
  const hasTrait = (m, t) => traitsOf(m).includes(t);
  const aimTrait = m => traitsOf(m).find(t => TRAITS[t] && TRAITS[t].aim);
  const autoTarget = m => !!aimTrait(m);
  // 生きている味方のうちHPがいちばん低い者（同じなら番号の小さいほう）
  function weakest(hp) {
    let best = -1;
    for (let i = 0; i < 3; i++) if (hp[i] > 0 && (best < 0 || hp[i] < hp[best])) best = i;
    return best < 0 ? 0 : best;
  }

  function actName(code) {
    if (code === ACT_ATTACK) return '攻撃';
    if (code === ACT_DEFEND) return '防御';
    if (code === ACT_CHARGE) return '呪力ため';
    if (code === ACT_REVERSE) return '反転';
    if (code === ACT_SUTEMI) return 'すてみ';
    if (code === ACT_TAUNT) return '挑発';
    if (code >= ACT_COVER && code < ACT_COVER + 3) return ALLIES[code - ACT_COVER].name + 'をかばう';
    if (code === ACT_COUNTER) return '反撃の構え';
    if (code === ACT_SMASH) return '渾身の一撃';
    if (code === ACT_JAM) return '妨害';
    if (code >= ACT_REVIVE && code < ACT_REVIVE + 3) return ALLIES[code - ACT_REVIVE].name + 'を蘇生';
    if (code === ACT_PRAY) return '祈り';
    return ALLIES[code - ACT_HEAL].name + 'を回復';
  }

  function enemyActName(monster, a) {
    const sk = monster.skills[a.s];
    if (sk.kind === 'single' && autoTarget(monster)) return TRAITS[aimTrait(monster)].aim + sk.name;
    if (sk.kind === 'single') return ALLIES[a.t].name + 'に' + sk.name;
    return sk.name;
  }

  // 問題ごとの設定：ターン数と味方の最大HP
  function cfgOf(pr) {
    return {
      turns: (pr && pr.turns) || TURNS,
      hp: (pr && pr.allyHp) || ALLIES.map(a => a.maxHp),
    };
  }

  // 問題ごとに使える行動
  function allyCodes(pr, i) {
    pr = pr || {};
    if (pr.noDefend) return allyCodes(Object.assign({}, pr, { noDefend: false }), i).filter(c => c !== ACT_DEFEND);   // 検証用：防御なし
    if (pr.noHeal) return allyCodes(Object.assign({}, pr, { noHeal: false }), i).filter(c => c < ACT_HEAL || c > ACT_HEAL + 2);   // 検証用：回復なし
    if (ALLIES[i].canHeal) {
      const c = [ACT_ATTACK, ACT_DEFEND, 2, 3, 4];
      if (pr.revive) c.push(ACT_REVIVE, ACT_REVIVE + 1);   // 薬師が自分を蘇生することはできない
      if (pr.pray) c.push(ACT_PRAY);
      if (pr.reverse) c.push(ACT_REVERSE);
      return c;
    }
    const c = [ACT_ATTACK, ACT_DEFEND];
    if (i === 1 && pr.charge) c.push(ACT_CHARGE);
    if (i === 0 && pr.sutemi) c.push(ACT_SUTEMI);
    if (i === 0) {
      if (pr.taunt) c.push(ACT_TAUNT);
      if (pr.cover) c.push(ACT_COVER + 1, ACT_COVER + 2);
      if (pr.counter) c.push(ACT_COUNTER);
      if (pr.smash) c.push(ACT_SMASH);
    }
    if (i === 1 && pr.jam) c.push(ACT_JAM);
    return c;
  }

  // 戦闘の状態。end: 0=続行 1=勝ち 2=負け
  function initState(truth, cfg) {
    return {
      hp: cfg.hp.slice(), ehp: MONSTERS[truth.monster].hp, dealt: 0,
      howl: false, regen: false, charged: [false, false, false], stun: [false, false, false], end: 0, endTurn: 0,
      used: 0, pray: false, ebuff: 0, burn: false,
    };
  }
  function cloneState(s) {
    return { hp: s.hp.slice(), ehp: s.ehp, dealt: s.dealt, howl: s.howl, regen: s.regen,
      charged: s.charged.slice(), stun: s.stun.slice(), end: s.end, endTurn: s.endTurn, used: s.used, pray: s.pray,
      ebuff: s.ebuff, burn: s.burn };
  }
  // 勝敗に関わる中身だけの鍵（検証ツールのまとめ数え用。dealt は含めない）
  function stateKey(s) {
    return s.hp[0] + ',' + s.hp[1] + ',' + s.hp[2] + ',' + s.ehp + ',' + (s.howl ? 1 : 0) + (s.regen ? 1 : 0) +
      (s.charged[0] ? 1 : 0) + (s.charged[1] ? 1 : 0) + (s.charged[2] ? 1 : 0) +
      (s.stun[0] ? 1 : 0) + (s.stun[1] ? 1 : 0) + (s.stun[2] ? 1 : 0) + s.end + ',' + s.used + (s.pray ? 1 : 0) + ',' + s.ebuff + (s.burn ? 1 : 0);
  }

  // 1ターン進める（st を書き換える）。codes: 3人分の行動コード
  function step(st, t, codes, truth, cfg, ev) {
    const m = MONSTERS[truth.monster];
    const hp = st.hp;
    const ea = truth.actions[t];
    const sk = m.skills[ea.s];
    if (ev) { ev.turn = t + 1; ev.allies = []; ev.hpBefore = hp.slice(); ev.ehpBefore = st.ehp; ev.notes = []; }

    // 0. 前のターンの祈りが届く
    if (st.pray) {
      st.pray = false;
      const got = [];
      for (let i = 0; i < 3; i++) if (hp[i] > 0) { const b = hp[i]; hp[i] = Math.min(cfg.hp[i], hp[i] + PRAY_HEAL); got.push(ALLIES[i].name + '+' + (hp[i] - b)); }
      if (ev) ev.notes.push('祈りが届いた → ' + (got.join('、') || '回復する味方なし'));
    }

    // 1. 防御・挑発と構え
    const defending = [false, false, false];
    let taunting = false, countering = false, covered = -1, jammed = false, reversing = false;
    const attacked = [false, false, false];   // このターンに攻撃した味方（報復の炎で2倍）
    const dmgBy = [0, 0, 0];                  // このターンに各味方が与えたダメージ（仕返し）
    const healed = [false, false, false];     // このターンに回復・蘇生を受けた味方（回復を嫌う）
    for (let i = 0; i < 3; i++) {
      if (hp[i] <= 0 || st.stun[i]) continue;
      if (codes[i] === ACT_DEFEND) defending[i] = true;
      if (i === 0 && codes[i] === ACT_TAUNT) taunting = true;
      if (i === 0 && codes[i] === ACT_COUNTER) countering = true;
      if (i === 0 && codes[i] > ACT_COVER && codes[i] < ACT_COVER + 3) covered = codes[i] - ACT_COVER;
    }
    const nextStun = [false, false, false];
    let dodge = sk.kind === 'dodge';
    const guardPhys = sk.kind === 'guard' && sk.phys;
    const guardMagic = sk.kind === 'guard' && sk.magic;

    // 2. 味方の行動
    for (let i = 0; i < 3; i++) {
      const a = ALLIES[i];
      if (hp[i] <= 0) { if (ev) ev.allies.push({ text: '戦闘不能' }); continue; }
      if (st.stun[i]) { if (ev) ev.allies.push({ text: '反動で動けない' }); continue; }
      const code = codes[i];
      if (ONCE[code]) {
        if (st.used & ONCE[code]) { if (ev) ev.allies.push({ text: actName(code) + ' → 使用済みで何もできない' }); continue; }
        st.used |= ONCE[code];
      }
      if (code === ACT_ATTACK || code === ACT_SUTEMI || code === ACT_SMASH) {
        const boost = st.charged[i], sutemi = code === ACT_SUTEMI, smash = code === ACT_SMASH;
        attacked[i] = true;
        let d = a.atk * (boost ? CHARGE_MULT : 1) * (sutemi ? SUTEMI_MULT : 1) * (smash ? SMASH_MULT : 1);
        st.charged[i] = false;
        if (sutemi) nextStun[i] = true;
        const halved = (a.type === 'phys' && guardPhys) || (a.type === 'magic' && guardMagic);
        if (halved) d = Math.floor(d / 2);
        const dodged = dodge && a.type === 'phys';
        if (dodged) { d = 0; dodge = false; }
        st.ehp -= d; st.dealt += d; dmgBy[i] += d;
        if (ev) ev.allies.push({ text: (sutemi ? 'すてみ' : smash ? '渾身の一撃' : '攻撃') + (boost ? '（呪力ため）' : '') + ' → ' + (dodged ? '見切られて0ダメージ' : d + 'ダメージ' + (halved ? '（半減）' : '')) });
      } else if (code === ACT_JAM) {
        jammed = true; nextStun[i] = true;
        if (ev) ev.allies.push({ text: '妨害（敵の行動を止める。次のターンは動けない）' });
      } else if (code === ACT_COUNTER) {
        if (ev) ev.allies.push({ text: '反撃の構え' });
      } else if (code > ACT_COVER && code < ACT_COVER + 3) {
        if (ev) ev.allies.push({ text: ALLIES[code - ACT_COVER].name + 'をかばう' });
      } else if (code >= ACT_REVIVE && code < ACT_REVIVE + 3) {
        const tg = code - ACT_REVIVE;
        if (hp[tg] <= 0) {
          hp[tg] = Math.floor(cfg.hp[tg] / 2); st.charged[tg] = false; healed[tg] = true;
          if (ev) ev.allies.push({ text: ALLIES[tg].name + 'を蘇生 → HP' + hp[tg] });
        } else if (ev) ev.allies.push({ text: ALLIES[tg].name + 'を蘇生 → 失敗（倒れていない）' });
      } else if (code === ACT_PRAY) {
        st.pray = true;
        if (ev) ev.allies.push({ text: '祈り（次のターンの初めに全員を' + PRAY_HEAL + '回復）' });
      } else if (code === ACT_CHARGE) {
        st.charged[i] = true;
        if (ev) ev.allies.push({ text: '呪力ため（次の攻撃が' + CHARGE_MULT + '倍）' });
      } else if (code === ACT_REVERSE) {
        reversing = true;
        if (ev) ev.allies.push({ text: '反転（このターン、敵の回復はダメージになる）' });
      } else if (code === ACT_DEFEND) {
        if (ev) ev.allies.push({ text: '防御' });
      } else if (code === ACT_TAUNT) {
        if (ev) ev.allies.push({ text: '挑発（単体攻撃を引き受ける）' });
      } else {
        const tg = code - ACT_HEAL;
        if (hp[tg] > 0) {
          const before = hp[tg];
          hp[tg] = Math.min(cfg.hp[tg], hp[tg] + a.heal); healed[tg] = true;
          if (ev) ev.allies.push({ text: ALLIES[tg].name + 'を回復 → +' + (hp[tg] - before) });
        } else if (ev) ev.allies.push({ text: ALLIES[tg].name + 'を回復 → 失敗（戦闘不能）' });
      }
    }
    st.stun = nextStun;

    if (st.ehp <= 0) {
      st.end = 1; st.endTurn = t + 1;
      if (ev) { ev.enemy = { text: enemyActName(m, ea) + '（実行前に倒れた）', skipped: true }; ev.hpAfter = hp.slice(); ev.ehpAfter = st.ehp; }
      return st;
    }

    // 3. 敵の行動
    let etext = '';
    if (jammed) {
      etext = enemyActName(m, ea) + (sk.kind === 'guard' ? '（構えはすでに効いている。妨害で動きだけ止まった）' : '（妨害されて動けなかった）');
    } else if (m.rule && m.rule.kind === 'regen' && !st.regen && st.ehp * 2 <= m.hp) {
      st.regen = true;
      if (reversing) {
        st.ehp -= m.rule.amount; st.dealt += m.rule.amount;
        etext = m.rule.name + '（' + enemyActName(m, ea) + 'の代わり）→ 反転されて' + m.rule.amount + 'ダメージ';
      } else {
        const before = st.ehp;
        st.ehp = Math.min(m.hp, st.ehp + m.rule.amount);
        etext = m.rule.name + '（' + enemyActName(m, ea) + 'の代わり）→ HP+' + (st.ehp - before);
      }
    } else if (sk.kind === 'guard' || sk.kind === 'dodge') {
      etext = sk.name;
    } else if (sk.kind === 'dispel') {
      const lost = [0, 1, 2].filter(i => st.charged[i] && hp[i] > 0).map(i => ALLIES[i].name);
      st.charged[0] = st.charged[1] = st.charged[2] = false;
      etext = sk.name + (lost.length ? ' → ' + lost.join('・') + 'のためた呪力が消えた' : '（ためた呪力なし）');
    } else if (sk.kind === 'howl') {
      st.howl = true;
      etext = sk.name;
    } else if (sk.kind === 'buff') {
      st.ebuff += sk.amount;
      etext = sk.name + ' → 以後の攻撃が+' + st.ebuff;
    } else if (sk.kind === 'burn') {
      etext = sk.name + (st.burn ? '（すでに燃えている）' : ' → 以後、毎ターンの終わりに全員が' + BURN_DMG + 'ダメージ');
      st.burn = true;
    } else {
      let power = sk.power + st.ebuff;
      const howled = st.howl;
      if (st.howl) { power *= 2; st.howl = false; }
      const enraged = ((m.rule && m.rule.kind === 'enrage') || hasTrait(m, 'enrage')) && st.ehp * 2 <= m.hp;
      if (enraged) power = Math.floor(power * 1.5);
      const parts = [];
      // 性格で狙いが決まる場合（挑発は性格より優先）
      let aim = ea.t, traitNote = '', broke = false;
      if (sk.kind === 'single' && m.trait) {
        const alive = [0, 1, 2].filter(i => hp[i] > 0);
        // 狙いを決める性格（弱い者いじめ・仕返し）→ 狙いを変える性格（回復を嫌う・隙を突く）の順
        if (hasTrait(m, 'bully')) { aim = weakest(hp); traitNote = '弱い者いじめで'; }
        if (hasTrait(m, 'revenge')) {
          let best = -1;
          for (const i of alive) if (dmgBy[i] > 0 && (best < 0 || dmgBy[i] > dmgBy[best])) best = i;
          aim = best >= 0 ? best : (alive[0] ?? 0);
          traitNote = best >= 0 ? '仕返しで' : '';
        }
        if (hasTrait(m, 'hateheal')) {
          const h = alive.find(i => healed[i]);
          if (h !== undefined && h !== aim) { aim = h; traitNote = '回復を嫌って'; }
        }
        if (hasTrait(m, 'opportunist') && defending[aim] && hp[aim] > 0) {
          const o = alive.find(i => !defending[i]);
          if (o !== undefined) { aim = o; traitNote = '隙を突いて'; }
        }
        // 守りを崩す：2人以上が防御していたら、単体攻撃を全体攻撃に変える（挑発されていれば変えない）
        if (hasTrait(m, 'breakguard') && !taunting && defending.filter(Boolean).length >= 2) broke = true;
      }
      let targets = sk.kind === 'aoe' || broke ? [0, 1, 2] : new Array(sk.hits || 1).fill(aim);
      const drawn = sk.kind === 'single' && !sk.pierce && taunting && hp[0] > 0 && aim !== 0;
      if (drawn) targets = targets.map(() => 0);
      for (let tg of targets) {
        if (hp[tg] <= 0) { if (sk.kind === 'single') parts.push('空振り'); continue; }
        let note = '';
        if (tg === covered && hp[0] > 0) { note = '（' + ALLIES[tg].name + 'をかばった）'; tg = 0; }
        const guarded = defending[tg] && !sk.pierce;   // 影縫いは防御を無視する
        let d = guarded ? Math.floor(power / 2) : power;
        const punished = sk.punish && attacked[tg];   // 報復の炎：攻撃した味方は2倍（かばった武者は通常の量）
        if (punished) d *= 2;
        if (tg === 0 && taunting) d = Math.floor(d * TAUNT_CUT);
        hp[tg] = Math.max(0, hp[tg] - d);
        parts.push(ALLIES[tg].name + 'に' + d + note + (punished ? '（攻撃していたので2倍）' : '') + (guarded ? '（防御）' : defending[tg] ? '（防御を無視）' : '') + (tg === 0 && taunting ? '（挑発中）' : ''));
        // 反撃：単体攻撃を武者が受け、倒れなければ返す
        if (sk.kind === 'single' && tg === 0 && countering && hp[0] > 0) {
          st.ehp -= COUNTER_DMG; st.dealt += COUNTER_DMG;
          parts.push('武者の反撃 → ' + COUNTER_DMG + 'ダメージ');
        }
      }
      etext = enemyActName(m, ea) + (drawn ? '（挑発で武者へ）' : broke ? '（守りを崩して全体へ）' : traitNote && sk.kind === 'single' ? '（' + traitNote + ALLIES[aim].name + 'へ）' : '') + (howled ? '［2倍］' : '') + (enraged ? '［逆上］' : '') + ' → ' + parts.join('、');
    }
    // 灼熱：ターンの終わりに生きている味方全員へ
    if (st.burn && st.ehp > 0) {
      const hit = [];
      for (let i = 0; i < 3; i++) if (hp[i] > 0) { hp[i] = Math.max(0, hp[i] - BURN_DMG); hit.push(ALLIES[i].name); }
      if (hit.length) etext += '／灼熱で' + hit.join('・') + 'に' + BURN_DMG;
    }
    if (ev) { ev.enemy = { text: etext }; ev.hpAfter = hp.slice(); ev.ehpAfter = st.ehp; }

    if (st.ehp <= 0) { st.end = 1; st.endTurn = t + 1; }   // 反撃で倒した
    else if (hp[0] <= 0 && hp[1] <= 0 && hp[2] <= 0) { st.end = 2; st.endTurn = t + 1; }
    else if (t + 1 >= cfg.turns) { st.end = 2; st.endTurn = t + 1; }
    return st;
  }

  // plan: 長さ turns*3 の配列（turn*3+ally の行動コード）
  // truth: {monster: id, actions: [{s,t} x turns]}
  // wantLog: true なら真相再生用の記録を返す
  // off: plan の読み始め位置（検証ツールで大きな配列を使うため）
  // cfg: cfgOf(問題)。省略時は4ターン・標準HP
  const DEFAULT_CFG = cfgOf(null);
  const codesBuf = [0, 0, 0];
  function simulate(plan, truth, wantLog, off, cfg) {
    off = off || 0;
    cfg = cfg || DEFAULT_CFG;
    const st = initState(truth, cfg);
    const log = wantLog ? [] : null;
    for (let t = 0; t < cfg.turns && !st.end; t++) {
      codesBuf[0] = plan[off + t * 3]; codesBuf[1] = plan[off + t * 3 + 1]; codesBuf[2] = plan[off + t * 3 + 2];
      const ev = wantLog ? {} : null;
      step(st, t, codesBuf, truth, cfg, ev);
      if (ev) log.push(ev);
    }
    return { win: st.end === 1, hp: st.hp, dealt: st.dealt, endTurn: st.endTurn, log };
  }

  function outcomeKey(res) {
    return (res.win ? 'W' : 'L') + '|' + res.hp.join(',') + '|' + res.dealt;
  }

  // 全員攻撃
  const allAttack = turns => new Array(turns * 3).fill(ACT_ATTACK);
  const ALL_ATTACK = allAttack(TURNS);

  // ===== 新本編（稽古）の人形 =====
  // 序盤は性格なし。数字をそろえ、3つ目の技の違いで見分ける
  MONSTERS.k_lizard = {
    name: '火蜥蜴', hp: 105,
    skills: [
      { name: '炎の息', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
      { name: '噛みつき', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      { name: '鱗を立てる', kind: 'guard', phys: true, magic: false, desc: 'そのターンに受ける物理ダメージが半分' },
    ],
  };
  MONSTERS.k_fox = {
    name: '化け狐', hp: 125,
    skills: [
      { name: '狐火', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
      { name: 'ひっかき', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      { name: '化かし', kind: 'guard', phys: false, magic: true, desc: 'そのターンに受ける術ダメージが半分' },
    ],
  };
  MONSTERS.k_giant = {
    name: '大入道', hp: 95,
    skills: [
      { name: '地鳴り', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
      { name: '拳', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      { name: '力をためる', kind: 'howl', desc: '次の攻撃のダメージが2倍（重ねがけ不可）' },
    ],
  };
  MONSTERS.k_ninja = {
    name: '影法師', hp: 100,
    skills: [
      { name: '毒霧', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
      { name: '短刀', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
      { name: '身かわし', kind: 'guard', phys: true, magic: true, desc: 'そのターンに受けるすべてのダメージが半分' },
    ],
  };
  // 第4問〜：性格つき
  MONSTERS.k_weasel = {
    name: '鎌鼬', hp: 100, trait: 'revenge',
    skills: [
      { name: 'つむじ風', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
      { name: '鎌突き', kind: 'single', power: 24, desc: '味方1人に24ダメージ' },
      { name: '風をまとう', kind: 'guard', phys: true, magic: false, desc: 'そのターンに受ける物理ダメージが半分' },
    ],
  };
  MONSTERS.k_tengu = {
    name: '烏天狗', hp: 105, trait: 'opportunist',
    skills: [
      { name: '羽の雨', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
      { name: '一矢', kind: 'single', power: 24, desc: '味方1人に24ダメージ' },
      { name: '風を読む', kind: 'guard', phys: false, magic: true, desc: 'そのターンに受ける術ダメージが半分' },
    ],
  };
  MONSTERS.k_reaper = {
    name: '死神', hp: 105, trait: 'hateheal',
    skills: [
      { name: '黄泉の風', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
      { name: '大鎌', kind: 'single', power: 24, desc: '味方1人に24ダメージ' },
      { name: '魂を研ぐ', kind: 'howl', desc: '次の攻撃のダメージが2倍（重ねがけ不可）' },
    ],
  };
  MONSTERS.k_wolf = {
    name: '送り狼', hp: 100, trait: 'bully',
    skills: [
      { name: '遠吠え', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
      { name: '噛みつき', kind: 'single', power: 26, desc: '味方1人に26ダメージ' },
      { name: '身を低くする', kind: 'howl', desc: '次の攻撃のダメージが2倍（重ねがけ不可）' },
    ],
  };
  // 新本編（6ターン）の人形：4ターン版と同じ効果で、数値を6ターン向けにしたもの
  const nidaime = (id, src, hp, aoe, single) => {
    const o = MONSTERS[src];
    MONSTERS[id] = Object.assign({}, o, {
      name: (['k2_lizard', 'k2_fox', 'k2_giant', 'k2_ninja'].includes(id) ? '二代目' : '') + o.name, hp,
      skills: o.skills.map(k => k.kind === 'aoe' ? Object.assign({}, k, { power: aoe, desc: '味方全体に' + aoe + 'ダメージ' })
        : k.kind === 'single' ? Object.assign({}, k, { power: single, desc: '味方1人に' + single + 'ダメージ' }) : k),
    });
  };
  MONSTERS.__nidaime = nidaime;
  MONSTERS.k_mud = {
    name: '泥田坊', hp: 100,
    skills: [
      { name: '泥の雨', kind: 'aoe', power: 12, desc: '味方全体に12ダメージ' },
      { name: '体当たり', kind: 'single', power: 20, desc: '味方1人に20ダメージ' },
    ],
    rule: { kind: 'regen', amount: 20, name: '再生',
      desc: '自分の行動の時点でHPが半分（50）以下なら、予定の行動の代わりにHPを20回復する。1戦闘に1回だけ' },
  };
  // 第9・10問：6ターンから登場する性格つき
  MONSTERS.k2_oni = {
    name: '暴れ鬼', hp: 180, trait: 'enrage',
    skills: [
      { name: '地団駄', kind: 'aoe', power: 18, desc: '味方全体に18ダメージ' },
      { name: '金棒', kind: 'single', power: 34, desc: '味方1人に34ダメージ' },
      { name: '息を荒らげる', kind: 'howl', desc: '次の攻撃のダメージが2倍（重ねがけ不可）' },
    ],
  };
  MONSTERS.k2_toad = {
    name: '大がま', hp: 185, trait: 'breakguard',
    skills: [
      { name: '毒の霧', kind: 'aoe', power: 18, desc: '味方全体に18ダメージ' },
      { name: '舌打ち', kind: 'single', power: 34, desc: '味方1人に34ダメージ' },
      { name: 'ぬめり', kind: 'guard', phys: true, magic: false, desc: 'そのターンに受ける物理ダメージが半分' },
    ],
  };
  MONSTERS.k2_boss = {
    name: 'からくり大将', hp: 170, trait: ['bully', 'breakguard'],
    skills: [
      { name: '大太刀払い', kind: 'aoe', power: 20, desc: '味方全体に20ダメージ' },
      { name: '大太刀', kind: 'single', power: 36, desc: '味方1人に36ダメージ' },
      { name: '采配', kind: 'howl', desc: '次の攻撃のダメージが2倍（重ねがけ不可）' },
    ],
  };
  // 第6問の追加：防御貫通の人形と、妨害が要る人形
  MONSTERS.k2_shadow = {
    name: '影縫い', hp: 170,
    skills: [
      { name: '影の雨', kind: 'aoe', power: 18, desc: '味方全体に18ダメージ' },
      { name: '小柄', kind: 'single', power: 30, desc: '味方1人に30ダメージ' },
      { name: '縫い止め', kind: 'single', power: 24, pierce: true, desc: '味方1人に24ダメージ。挑発も防御も無視する' },
    ],
  };
  MONSTERS.k2_kasha = {
    name: '火車', hp: 150,
    skills: [
      { name: '火の輪', kind: 'aoe', power: 18, desc: '味方全体に18ダメージ' },
      { name: '爪', kind: 'single', power: 34, desc: '味方1人に34ダメージ' },
      { name: '灼熱', kind: 'burn', desc: '以後、毎ターンの終わりに味方全員が6ダメージ（防御では減らない。重ねがけ不可）' },
    ],
  };
  delete MONSTERS.__nidaime;
  nidaime('k2_wolf', 'k_wolf', 150, 18, 34);
  nidaime('k2_weasel', 'k_weasel', 170, 20, 36);
  nidaime('k2_tengu', 'k_tengu', 170, 20, 36);
  nidaime('k2_reaper', 'k_reaper', 175, 20, 36);
  nidaime('k2_fox', 'k_fox', 155, 18, 30);
  nidaime('k2_giant', 'k_giant', 160, 18, 30);
  nidaime('k2_lizard', 'k_lizard', 155, 18, 30);
  nidaime('k2_ninja', 'k_ninja', 140, 18, 30);   // 身かわしは物理も術も半減するので、HPは低め
  // 第5問から：技が増えた味方に合わせて頑丈にした「改」
  const kai = (id, src, hp) => { MONSTERS[id] = Object.assign({}, MONSTERS[src], { name: MONSTERS[src].name.replace('二代目', '') + '・改', hp }); };
  kai('k3_wolf', 'k2_wolf', 170);
  kai('k3_fox', 'k2_fox', 175);
  kai('k3_giant', 'k2_giant', 180);
  kai('k3_ninja', 'k2_ninja', 160);
  kai('k3_lizard', 'k2_lizard', 175);

  // 後半用の「〇〇・極」（k4_ キー）。一部の人形だけが4つ目の技に「挑発も防御も無視する」単体攻撃を持つ。
  // 貫通の一撃は、その人形の通常の単体攻撃より弱い
  const kiwami = (id, src, hp, pname, ppow) => {
    const o = MONSTERS[src];
    const extra = pname ? [{ name: pname, kind: 'single', power: ppow, pierce: true, desc: '味方1人に' + ppow + 'ダメージ。挑発も防御も無視する' }] : [];
    MONSTERS[id] = Object.assign({}, o, { name: o.name.replace('・改', '') + '・極', hp, skills: o.skills.concat(extra) });
  };
  kiwami('k4_wolf', 'k3_wolf', 185);
  kiwami('k4_weasel', 'k2_weasel', 185, '真空斬り', 26);
  kiwami('k4_tengu', 'k2_tengu', 185, '鎧通し', 26);
  kiwami('k4_reaper', 'k2_reaper', 190, '魂抜き', 26);
  kiwami('k4_fox', 'k3_fox', 190);
  kiwami('k4_giant', 'k3_giant', 195);
  kiwami('k4_oni', 'k2_oni', 195);
  kiwami('k4_toad', 'k2_toad', 200, '毒針', 24);
  // からくり大将・極は、死神・極と見分けがつくよう数値と性格を変える（隙を突く＋回復を嫌う）
  kiwami('k4_boss', 'k2_boss', 195, '天下一突き', 28);
  MONSTERS.k4_boss.trait = ['opportunist', 'hateheal'];
  MONSTERS.k4_boss.skills = [
    { name: '大太刀払い', kind: 'aoe', power: 18, desc: '味方全体に18ダメージ' },
    { name: '大太刀', kind: 'single', power: 40, desc: '味方1人に40ダメージ' },
    MONSTERS.k2_boss.skills[2],
    MONSTERS.k4_boss.skills[3],
  ];

  // 問題ごとに数値を少し変えた人形を作る（t = { hp, power: { 技番号: 威力 } }）。元の人形は base に入れる
  function tuned(base, t) {
    if (!t) return base;
    const pw = t.power || {};
    const id = base + '~' + (t.hp || '') + '~' + Object.keys(pw).map(k => k + ':' + pw[k]).join(',');
    if (!MONSTERS[id]) {
      const b = MONSTERS[base];
      MONSTERS[id] = Object.assign({}, b, {
        base, hp: t.hp || b.hp,
        skills: b.skills.map((s, k) => pw[k] == null ? s : Object.assign({}, s, { power: pw[k], desc: s.desc.replace(s.power + 'ダメージ', pw[k] + 'ダメージ') })),
      });
    }
    return id;
  }

  root.Engine = {
    TURNS, ALLIES, MONSTERS, ACT_ATTACK, ACT_DEFEND, ACT_HEAL, ACT_CHARGE, ACT_SUTEMI, ACT_TAUNT,
    ACT_COVER, ACT_COUNTER, ACT_SMASH, ACT_JAM, ACT_REVIVE, ACT_PRAY, ACT_REVERSE, ONCE, STUNS,
    CHARGE_MULT, SUTEMI_MULT, TAUNT_CUT, COUNTER_DMG, SMASH_MULT, PRAY_HEAL, ALL_ATTACK, allAttack,
    TRAITS, traitsOf, enemyOptions, actName, enemyActName, simulate, outcomeKey,
    cfgOf, allyCodes, initState, cloneState, stateKey, step, tuned,
  };
  if (typeof module !== 'undefined') module.exports = root.Engine;
})(typeof window !== 'undefined' ? window : globalThis);
