// 問題データ（ネタバレを含む）
// truth.actions: {s: 技番号, t: 対象(0武者 1陰陽師 2薬師 / -1は対象なし)}
// 収録前に node tools/verify.js で作成基準を確認すること
(function (root) {
  'use strict';
  const PROBLEMS = [
    // ===== 新本編（推理を主役にする版）=====
    {
      title: '稽古始め', stage: '序盤', v2: true, minWins: 5,
      intro: '要の工房での最初の稽古。相手の人形は3体のうちどれか。3体とも数字は同じで、違うのは3つ目の技だけ。結果の数字から、どの技を使ったかを読もう。',
      candidates: ['k_lizard', 'k_fox', 'k_giant'],
      truth: { monster: 'k_fox', actions: [{ s: 1, t: 1 }, { s: 0, t: -1 }, { s: 2, t: -1 }, { s: 1, t: 1 }] },
    },
    {
      title: '夜の工房', stage: '序盤', v2: true, minWins: 5,
      intro: '要の工房での最初の稽古。相手の人形は3体のうちどれか。3体とも数字は同じで、違うのは3つ目の技だけ。結果の数字から、どの技を使ったかを読もう。',
      candidates: ['k_lizard', 'k_fox', 'k_giant'],
      truth: { monster: 'k_giant', actions: [{ s: 1, t: 1 }, { s: 0, t: -1 }, { s: 2, t: -1 }, { s: 1, t: 2 }] },
    },
    {
      title: '鱗の札', stage: '序盤', v2: true, minWins: 5,
      intro: '新しい人形が棚に並んだ。半分にする技は、物理だけ・術だけ・すべての3種類。与えたダメージの減り方が同じでも、中身が違うことがある。',
      candidates: ['k_lizard', 'k_fox', 'k_ninja'],
      truth: { monster: 'k_lizard', actions: [{ s: 1, t: 1 }, { s: 1, t: 2 }, { s: 1, t: 1 }, { s: 2, t: -1 }] },
    },
    {
      title: '狐の面', stage: '序盤', v2: true, minWins: 5,
      intro: '新しい人形が棚に並んだ。半分にする技は、物理だけ・術だけ・すべての3種類。与えたダメージの減り方が同じでも、中身が違うことがある。',
      candidates: ['k_lizard', 'k_fox', 'k_ninja'],
      truth: { monster: 'k_fox', actions: [{ s: 1, t: 1 }, { s: 1, t: 1 }, { s: 2, t: -1 }, { s: 1, t: 1 }] },
    },
    {
      title: '四つの棚', stage: '序盤', v2: true, minWins: 5,
      intro: '候補は4体。全員で攻める出撃だけでは見分けがつかない。誰に攻撃させ、誰を休ませるかを変えて、違いを引き出そう。',
      candidates: ['k_lizard', 'k_fox', 'k_giant', 'k_ninja'],
      truth: { monster: 'k_fox', actions: [{ s: 0, t: -1 }, { s: 1, t: 1 }, { s: 2, t: -1 }, { s: 0, t: -1 }] },
    },
    {
      title: '大入道の足', stage: '序盤', v2: true, minWins: 5,
      intro: '候補は4体。全員で攻める出撃だけでは見分けがつかない。誰に攻撃させ、誰を休ませるかを変えて、違いを引き出そう。',
      candidates: ['k_lizard', 'k_fox', 'k_giant', 'k_ninja'],
      truth: { monster: 'k_giant', actions: [{ s: 1, t: 1 }, { s: 2, t: -1 }, { s: 0, t: -1 }, { s: 1, t: 1 }] },
    },
    {
      title: '火の粉の稽古', stage: '序盤', v2: true, minWins: 5,
      intro: '候補は4体。全員で攻める出撃だけでは見分けがつかない。誰に攻撃させ、誰を休ませるかを変えて、違いを引き出そう。',
      candidates: ['k_lizard', 'k_fox', 'k_giant', 'k_ninja'],
      truth: { monster: 'k_lizard', actions: [{ s: 1, t: 1 }, { s: 2, t: -1 }, { s: 0, t: -1 }, { s: 1, t: 0 }] },
    },
    {
      title: '送り狼の夜', stage: '挑発', taunt: true, v2: true, minWins: 4,requires: 'taunt',
      intro: '武者が「挑発」を覚えた。そのターンは攻撃せず、敵の単体攻撃をすべて自分に引き寄せる（受けるダメージは0.75倍）。棚には性格を持つ人形「送り狼」が加わった。送り狼はいつも、HPがいちばん低い味方を狙う。技の数字が同じ人形でも、狙い方で見分けられる。',
      candidates: ['k_lizard', 'k_fox', 'k_giant', 'k_wolf', 'k_ninja'],
      truth: { monster: 'k_wolf', actions: [{ s: 1, t: 0 }, { s: 1, t: 0 }, { s: 0, t: -1 }, { s: 2, t: -1 }] },
    },
    {
      title: '五つの影', stage: '挑発', taunt: true, v2: true, minWins: 4,
      intro: '武者が「挑発」を覚えた。そのターンは攻撃せず、敵の単体攻撃をすべて自分に引き寄せる（受けるダメージは0.75倍）。棚には性格を持つ人形「送り狼」が加わった。送り狼はいつも、HPがいちばん低い味方を狙う。技の数字が同じ人形でも、狙い方で見分けられる。',
      candidates: ['k_lizard', 'k_fox', 'k_giant', 'k_wolf', 'k_ninja'],
      truth: { monster: 'k_giant', actions: [{ s: 1, t: 1 }, { s: 1, t: 1 }, { s: 2, t: -1 }, { s: 0, t: -1 }] },
    },
    {
      title: '風切りの宿', stage: '性格の棚', taunt: true, cover: true, v2: true, minWins: 10, minIdent: 2, minDef: 3, turns: 6,
      enemyHp: { k_wolf: 150, k_weasel: 130, k_tengu: 130, k_reaper: 140, k_fox: 155, k_giant: 160 },
      intro: '棚に性格を持つ人形がそろった。送り狼（弱い者いじめ）、鎌鼬（仕返し）、烏天狗（隙を突く）、死神（回復を嫌う）。性格のない化け狐と大入道もまざっている。ここからは6ターンの戦い。人形も稽古用より頑丈になっている。武者は挑発とかばうを使える。誰が攻撃し、誰が守り、誰を回復するかで、性格の違いを引き出そう。',
      candidates: ['k_wolf', 'k_weasel', 'k_tengu', 'k_reaper', 'k_fox', 'k_giant'],
      truth: { monster: 'k_tengu', actions: [{ s: 2, t: -1 }, { s: 0, t: -1 }, { s: 1, t: 1 }, { s: 0, t: -1 }, { s: 1, t: 1 }, { s: 1, t: 2 }] },
    },
    {
      title: '鎌の音', stage: '性格の棚', taunt: true, cover: true, v2: true, minWins: 10, minIdent: 2, minDef: 3, turns: 6,
      enemyHp: { k_wolf: 150, k_weasel: 130, k_tengu: 130, k_reaper: 140, k_fox: 155, k_giant: 160 },
      intro: '棚に性格を持つ人形がそろった。送り狼（弱い者いじめ）、鎌鼬（仕返し）、烏天狗（隙を突く）、死神（回復を嫌う）。性格のない化け狐と大入道もまざっている。ここからは6ターンの戦い。人形も稽古用より頑丈になっている。武者は挑発とかばうを使える。誰が攻撃し、誰が守り、誰を回復するかで、性格の違いを引き出そう。',
      candidates: ['k_wolf', 'k_weasel', 'k_tengu', 'k_reaper', 'k_fox', 'k_giant'],
      truth: { monster: 'k_weasel', actions: [{ s: 1, t: 0 }, { s: 0, t: -1 }, { s: 1, t: 0 }, { s: 2, t: -1 }, { s: 1, t: 0 }, { s: 1, t: 0 }] },
    },
    {
      title: '黄泉の灯', stage: '性格の棚', taunt: true, cover: true, v2: true, minWins: 10, minIdent: 2, minDef: 3, turns: 6,
      enemyHp: { k_wolf: 150, k_weasel: 130, k_tengu: 130, k_reaper: 140, k_fox: 155, k_giant: 160 },
      intro: '棚に性格を持つ人形がそろった。送り狼（弱い者いじめ）、鎌鼬（仕返し）、烏天狗（隙を突く）、死神（回復を嫌う）。性格のない化け狐と大入道もまざっている。ここからは6ターンの戦い。人形も稽古用より頑丈になっている。武者は挑発とかばうを使える。誰が攻撃し、誰が守り、誰を回復するかで、性格の違いを引き出そう。',
      candidates: ['k_wolf', 'k_weasel', 'k_tengu', 'k_reaper', 'k_fox', 'k_giant'],
      truth: { monster: 'k_reaper', actions: [{ s: 1, t: 0 }, { s: 1, t: 1 }, { s: 0, t: -1 }, { s: 0, t: -1 }, { s: 1, t: 2 }, { s: 1, t: 1 }] },
    },
    // ===== ここから旧本編（パズル重視枠）=====
    {
      title: '霧の門番', stage: '序盤',
      intro: '門の奥から、剣戟とも爪音ともつかない音が届く。候補は3体。',
      candidates: ['lizard', 'wolf', 'knight'],
      truth: { monster: 'knight', actions: [{ s: 0, t: -1 }, { s: 2, t: -1 }, { s: 1, t: 1 }, { s: 0, t: -1 }] },
    },
    {
      title: '遠吠えの谷', stage: '序盤',
      intro: '谷底で何かが待ち構えている。候補は前と同じ3体。',
      candidates: ['lizard', 'wolf', 'knight'],
      truth: { monster: 'wolf', actions: [{ s: 0, t: -1 }, { s: 1, t: 0 }, { s: 1, t: 1 }, { s: 0, t: -1 }] },
    },
    {
      title: '白い回廊', stage: '中盤',
      intro: '身を守る技を持つ候補が増えた。どの構えで、何が半減するのか。',
      candidates: ['lizard', 'knight', 'golem', 'mist'],
      truth: { monster: 'mist', actions: [{ s: 0, t: -1 }, { s: 1, t: 1 }, { s: 2, t: -1 }, { s: 1, t: 1 }] },
    },
    {
      title: '崩れた石室', stage: '中盤',
      intro: '候補は前と同じ4体。HPの違いにも気をつけること。',
      candidates: ['lizard', 'knight', 'golem', 'mist'],
      truth: { monster: 'golem', actions: [{ s: 0, t: -1 }, { s: 1, t: 1 }, { s: 1, t: 1 }, { s: 2, t: -1 }] },
    },
    {
      title: '巨人の足音', stage: '中盤', requires: 'defend',
      intro: '重い足音が近づいてくる。一撃が重い敵もいる。攻めるだけでなく、受けるターンを見きわめよう。',
      candidates: ['lizard', 'knight', 'mist', 'giant'],
      truth: { monster: 'giant', actions: [{ s: 2, t: -1 }, { s: 0, t: -1 }, { s: 1, t: 1 }, { s: 1, t: 0 }] },
    },
    {
      title: '鉄の足音', stage: '中盤', requires: 'defend', minDef: 4,
      intro: '一撃で陰陽師や薬師を倒しかねない敵もいる。攻めるターンと耐えるターンを見きわめよう。',
      candidates: ['lizard', 'knight', 'mist', 'irongiant'],
      truth: { monster: 'irongiant', actions: [{ s: 0, t: -1 }, { s: 1, t: 0 }, { s: 1, t: 2 }, { s: 1, t: 1 }] },
    },
    {
      title: '血の闘技場', stage: '後半',
      intro: '条件つきで行動が変わる敵が現れる。条件は図鑑に載っている。',
      candidates: ['knight', 'berserker', 'slime'],
      truth: { monster: 'berserker', actions: [{ s: 1, t: 1 }, { s: 0, t: -1 }, { s: 1, t: 0 }, { s: 1, t: 2 }] },
    },
    {
      title: '最深部', stage: '後半',
      intro: '候補が4体に増えた。条件つきの敵が2体いる。',
      candidates: ['knight', 'mist', 'berserker', 'slime'],
      truth: { monster: 'berserker', actions: [{ s: 1, t: 1 }, { s: 1, t: 1 }, { s: 1, t: 0 }, { s: 1, t: 2 }] },
    },
    {
      title: '溶ける床', stage: '後半',
      intro: '候補は4体。条件つきの敵が2体いる。',
      candidates: ['knight', 'mist', 'berserker', 'slime'],
      truth: { monster: 'slime', actions: [{ s: 0, t: -1 }, { s: 1, t: 1 }, { s: 1, t: 1 }, { s: 1, t: 1 }] },
    },
    {
      title: '毒沼のほとり', stage: '中盤', requires: 'heal',
      intro: 'じわじわと削られる戦い。薬師の回復をどこで使うかが鍵になる。',
      candidates: ['knight', 'mist', 'slime', 'toad'],
      truth: { monster: 'toad', actions: [{ s: 2, t: -1 }, { s: 0, t: -1 }, { s: 1, t: 1 }, { s: 0, t: -1 }] },
    },
    // 挑発（武者）解禁
    {
      title: '番犬の通路', stage: '挑発', taunt: true, requires: 'taunt',
      intro: '武者が「挑発」を覚えた。そのターンは攻撃せず、敵の単体攻撃をすべて自分に引き寄せる。挑発中の武者が受けるダメージは0.75倍（端数切り捨て）。',
      candidates: ['lizard', 'wolf', 'knight'],
      truth: { monster: 'wolf', actions: [{ s: 1, t: 1 }, { s: 0, t: -1 }, { s: 1, t: 1 }, { s: 1, t: 2 }] },
    },
    {
      title: '吠える回廊', stage: '挑発', taunt: true, requires: 'taunt',
      intro: '武者が「挑発」を覚えた。そのターンは攻撃せず、敵の単体攻撃をすべて自分に引き寄せる。挑発中の武者が受けるダメージは0.75倍（端数切り捨て）。',
      candidates: ['lizard', 'wolf', 'knight'],
      truth: { monster: 'wolf', actions: [{ s: 0, t: -1 }, { s: 1, t: 1 }, { s: 1, t: 2 }, { s: 0, t: -1 }] },
    },
    {
      title: '見張り塔', stage: '挑発', taunt: true, requires: 'taunt',
      intro: '武者が「挑発」を覚えた。そのターンは攻撃せず、敵の単体攻撃をすべて自分に引き寄せる。挑発中の武者が受けるダメージは0.75倍（端数切り捨て）。',
      candidates: ['knight', 'wolf', 'archer'],
      truth: { monster: 'archer', actions: [{ s: 1, t: 2 }, { s: 1, t: 1 }, { s: 1, t: 2 }, { s: 0, t: -1 }] },
    },
    {
      title: '門番の間', stage: '挑発', taunt: true, requires: 'taunt,defend', minDef: 4,
      intro: '武者が「挑発」を覚えた。そのターンは攻撃せず、敵の単体攻撃をすべて自分に引き寄せる。挑発中の武者が受けるダメージは0.75倍（端数切り捨て）。重い一撃を誰がどう受けるか。',
      candidates: ['lizard', 'wolf', 'knight', 'gategiant'],
      truth: { monster: 'gategiant', actions: [{ s: 1, t: 1 }, { s: 1, t: 1 }, { s: 0, t: -1 }, { s: 1, t: 2 }] },
    },
    {
      title: '双剣の舞', stage: '反撃の構え', taunt: true, counter: true, requires: 'counter',
      intro: '武者が「反撃の構え」を覚えた。そのターンは攻撃せず、単体攻撃を1回受けるたびに、倒れなければ15ダメージを返す。挑発も引き続き使える。',
      candidates: ['wolf', 'archer', 'duelist'],
      truth: { monster: 'duelist', actions: [{ s: 2, t: 2 }, { s: 0, t: -1 }, { s: 1, t: 1 }, { s: 2, t: 0 }] },
    },
    {
      title: '交差する刃', stage: '反撃の構え', taunt: true, counter: true, requires: 'counter',
      intro: '武者が「反撃の構え」を覚えた。そのターンは攻撃せず、単体攻撃を1回受けるたびに、倒れなければ15ダメージを返す。挑発も引き続き使える。',
      candidates: ['knight', 'archer', 'duelist'],
      truth: { monster: 'duelist', actions: [{ s: 2, t: 0 }, { s: 0, t: -1 }, { s: 1, t: 1 }, { s: 2, t: 2 }] },
    },
    {
      title: '岩山の門', stage: '反撃の構え', taunt: true, counter: true, requires: 'counter,defend',
      intro: '武者が「反撃の構え」を覚えた。そのターンは攻撃せず、単体攻撃を1回受けるたびに、倒れなければ15ダメージを返す。重い拳には、構えと防御の使い分けが要る。',
      candidates: ['knight', 'archer', 'duelist', 'rockgiant'],
      truth: { monster: 'rockgiant', actions: [{ s: 1, t: 0 }, { s: 1, t: 0 }, { s: 2, t: -1 }, { s: 1, t: 1 }] },
    },
    {
      title: '幻の剣', stage: '渾身の一撃', taunt: true, counter: true, smash: true, requires: 'smash',
      intro: '武者が「渾身の一撃」を覚えた。2倍のダメージを与える。1戦闘に1回だけ。これまでの技も使える。',
      candidates: ['archer', 'duelist', 'phantom'],
      truth: { monster: 'phantom', actions: [{ s: 2, t: -1 }, { s: 2, t: -1 }, { s: 1, t: 1 }, { s: 1, t: 2 }] },
    },
    {
      title: '霞の騎士', stage: '渾身の一撃', taunt: true, counter: true, smash: true, requires: 'smash',
      intro: '武者が「渾身の一撃」を覚えた。2倍のダメージを与える。1戦闘に1回だけ。これまでの技も使える。',
      candidates: ['archer', 'duelist', 'phantom'],
      truth: { monster: 'phantom', actions: [{ s: 0, t: -1 }, { s: 2, t: -1 }, { s: 2, t: -1 }, { s: 1, t: 2 }] },
    },
    {
      title: '竜の吐息', stage: '妨害', taunt: true, counter: true, smash: true, jam: true, requires: 'jam',
      intro: '武者が「渾身の一撃」（2倍のダメージ。1戦闘に1回）を、陰陽師が「妨害」を覚えた。妨害は、そのターンの敵の行動を止める（構えや見切りは止められない）。次のターンは自分が動けない。1戦闘に1回だけ。',
      candidates: ['duelist', 'phantom', 'dragon'],
      truth: { monster: 'dragon', actions: [{ s: 0, t: 1 }, { s: 1, t: -1 }, { s: 0, t: 0 }, { s: 0, t: 0 }] },
    },
    {
      title: '炎の顎', stage: '妨害', taunt: true, counter: true, smash: true, jam: true, requires: 'jam',
      intro: '陰陽師が「妨害」を覚えた。そのターンの敵の行動を止める（構えや見切りは止められない）。次のターンは自分が動けない。1戦闘に1回だけ。',
      candidates: ['archer', 'phantom', 'dragon'],
      truth: { monster: 'dragon', actions: [{ s: 0, t: 0 }, { s: 1, t: -1 }, { s: 0, t: 1 }, { s: 0, t: 1 }] },
    },
    {
      title: '死神の庭', stage: '蘇生', taunt: true, counter: true, smash: true, jam: true, revive: true, requires: 'revive',
      intro: '薬師が「蘇生」を覚えた。戦闘不能の味方を、最大HPの半分で起こす。これまでの技もすべて使える。',
      candidates: ['phantom', 'dragon', 'reaper'],
      truth: { monster: 'reaper', actions: [{ s: 2, t: 1 }, { s: 1, t: 0 }, { s: 1, t: 1 }, { s: 1, t: 0 }] },
    },
    {
      title: '弔いの鐘', stage: '蘇生', taunt: true, counter: true, smash: true, jam: true, revive: true, requires: 'revive',
      intro: '薬師が「蘇生」を覚えた。戦闘不能の味方を、最大HPの半分で起こす。これまでの技もすべて使える。',
      candidates: ['phantom', 'dragon', 'reaper'],
      truth: { monster: 'reaper', actions: [{ s: 1, t: 1 }, { s: 2, t: 1 }, { s: 0, t: -1 }, { s: 1, t: 1 }] },
    },
    {
      title: '戦鬼の陣', stage: '長期戦', taunt: true, counter: true, smash: true, jam: true, revive: true, turns: 6, allyHp: [60, 45, 45],
      intro: '人形が鍛えられ、味方の最大HPが1.5倍になった。そのぶん敵もしぶとく、戦いは6ターン続く。これまでの技はすべて使える。',
      candidates: ['biglizard', 'bigwolf', 'warchief'],
      truth: { monster: 'warchief', actions: [{ s: 2, t: -1 }, { s: 1, t: 1 }, { s: 2, t: -1 }, { s: 1, t: 0 }, { s: 2, t: -1 }, { s: 1, t: 1 }] },
    },
    {
      title: '鬨の野営地', stage: '長期戦', taunt: true, counter: true, smash: true, jam: true, revive: true, turns: 6, allyHp: [60, 45, 45],
      intro: '人形が鍛えられ、味方の最大HPが1.5倍になった。そのぶん敵もしぶとく、戦いは6ターン続く。これまでの技はすべて使える。',
      candidates: ['biglizard', 'bigwolf', 'warchief'],
      truth: { monster: 'warchief', actions: [{ s: 1, t: 0 }, { s: 1, t: 2 }, { s: 0, t: -1 }, { s: 0, t: -1 }, { s: 2, t: -1 }, { s: 2, t: -1 }] },
    },
    {
      title: '長い行軍', stage: '長期戦', taunt: true, counter: true, smash: true, jam: true, revive: true, turns: 6, allyHp: [60, 45, 45],
      intro: '人形が鍛えられ、味方の最大HPが1.5倍になった。そのぶん敵もしぶとく、戦いは6ターン続く。これまでの技はすべて使える。',
      candidates: ['biglizard', 'bigwolf', 'warchief'],
      truth: { monster: 'warchief', actions: [{ s: 2, t: -1 }, { s: 0, t: -1 }, { s: 1, t: 2 }, { s: 1, t: 0 }, { s: 1, t: 0 }, { s: 1, t: 2 }] },
    },
    {
      title: '地鳴りの平原', stage: '長期戦', taunt: true, counter: true, smash: true, jam: true, revive: true, turns: 6, allyHp: [60, 45, 45], requires: 'defend',
      intro: '人形が鍛えられ、味方の最大HPが1.5倍になった。そのぶん敵もしぶとく、戦いは6ターン続く。力をためた一撃は、防御なしでは受けきれない。',
      candidates: ['biglizard', 'warchief', 'biggiant'],
      truth: { monster: 'biggiant', actions: [{ s: 1, t: 0 }, { s: 2, t: -1 }, { s: 0, t: -1 }, { s: 1, t: 2 }, { s: 1, t: 1 }, { s: 0, t: -1 }] },
    },
    {
      title: '岩なだれの谷', stage: '長期戦', taunt: true, counter: true, smash: true, jam: true, revive: true, turns: 6, allyHp: [60, 45, 45], requires: 'heal', minDef: 5,
      intro: '人形が鍛えられ、味方の最大HPが1.5倍になった。そのぶん敵もしぶとく、戦いは6ターン続く。削られ続ける長い戦いでは、回復の配分が勝負を決める。',
      candidates: ['biglizard', 'warchief', 'rockking'],
      truth: { monster: 'rockking', actions: [{ s: 1, t: 2 }, { s: 1, t: 1 }, { s: 0, t: -1 }, { s: 0, t: -1 }, { s: 1, t: 0 }, { s: 0, t: -1 }] },
    },
    {
      title: '影縫いの夜', stage: 'かばう・祈り', taunt: true, counter: true, smash: true, jam: true, revive: true, cover: true, pray: true, requires: 'cover', turns: 6, allyHp: [60, 45, 45],
      intro: '武者が「かばう」、薬師が「祈り」を覚えた。かばう：そのターンは攻撃せず、指定した味方へのダメージ（全体攻撃の分も）を代わりに受ける。祈り：次のターンの初めに、生きている味方全員のHPを15回復する（1戦闘に1回）。',
      candidates: ['assassin', 'avenger', 'firebird'],
      truth: { monster: 'assassin', actions: [{ s: 2, t: 1 }, { s: 1, t: 2 }, { s: 1, t: 1 }, { s: 0, t: -1 }, { s: 2, t: 1 }, { s: 2, t: 2 }] },
    },
    {
      title: '炎魔の祭壇', stage: 'かばう・祈り', taunt: true, counter: true, smash: true, jam: true, revive: true, cover: true, pray: true, requires: 'cover', turns: 6, allyHp: [60, 45, 45],
      intro: '武者が「かばう」、薬師が「祈り」を覚えた。かばう：そのターンは攻撃せず、指定した味方へのダメージ（全体攻撃の分も）を代わりに受ける。祈り：次のターンの初めに、生きている味方全員のHPを15回復する（1戦闘に1回）。',
      candidates: ['assassin', 'avenger', 'firebird'],
      truth: { monster: 'avenger', actions: [{ s: 0, t: -1 }, { s: 1, t: 1 }, { s: 1, t: 0 }, { s: 2, t: -1 }, { s: 1, t: 1 }, { s: 0, t: -1 }] },
    },
    {
      title: '燃える尖塔', stage: 'かばう・祈り', taunt: true, counter: true, smash: true, jam: true, revive: true, cover: true, pray: true, requires: 'pray', turns: 6, allyHp: [60, 45, 45],
      intro: '武者が「かばう」、薬師が「祈り」を覚えた。かばう：そのターンは攻撃せず、指定した味方へのダメージ（全体攻撃の分も）を代わりに受ける。祈り：次のターンの初めに、生きている味方全員のHPを15回復する（1戦闘に1回）。',
      candidates: ['assassin', 'avenger', 'firebird'],
      truth: { monster: 'firebird', actions: [{ s: 2, t: -1 }, { s: 1, t: 0 }, { s: 1, t: 2 }, { s: 1, t: 0 }, { s: 2, t: -1 }, { s: 1, t: 0 }] },
    },
    {
      title: '灰の谷', stage: 'かばう・祈り', taunt: true, counter: true, smash: true, jam: true, revive: true, cover: true, pray: true, requires: 'pray', turns: 6, allyHp: [60, 45, 45],
      intro: '武者が「かばう」、薬師が「祈り」を覚えた。かばう：そのターンは攻撃せず、指定した味方へのダメージ（全体攻撃の分も）を代わりに受ける。祈り：次のターンの初めに、生きている味方全員のHPを15回復する（1戦闘に1回）。',
      candidates: ['assassin', 'avenger', 'firebird'],
      truth: { monster: 'firebird', actions: [{ s: 1, t: 0 }, { s: 0, t: -1 }, { s: 2, t: -1 }, { s: 1, t: 1 }, { s: 1, t: 0 }, { s: 2, t: -1 }] },
    },
    {
      title: '山の主の祠', stage: 'かばう・祈り', taunt: true, counter: true, smash: true, jam: true, revive: true, cover: true, pray: true, turns: 6, allyHp: [60, 45, 45], requires: 'pray', minDef: 6,
      intro: '武者が「かばう」、薬師が「祈り」を覚えた。かばう：そのターンは攻撃せず、指定した味方へのダメージ（全体攻撃の分も）を代わりに受ける。祈り：次のターンの初めに、生きている味方全員のHPを15回復する（1戦闘に1回）。',
      candidates: ['assassin', 'avenger', 'firebird', 'mountlord'],
      truth: { monster: 'mountlord', actions: [{ s: 1, t: 0 }, { s: 1, t: 0 }, { s: 0, t: -1 }, { s: 1, t: 1 }, { s: 1, t: 0 }, { s: 1, t: 0 }] },
    },
    {
      title: '巨像の足音', stage: 'すてみ・呪力ため・反転', taunt: true, counter: true, smash: true, jam: true, revive: true, cover: true, pray: true, charge: true, sutemi: true, reverse: true, requires: 'charge', turns: 6, allyHp: [60, 45, 45],
      intro: '3人がそれぞれ技を覚えた。武者「すてみ」：攻撃が2倍になるが、次のターンは動けない。陰陽師「呪力ため」：そのターンは攻撃せず、次の攻撃が2倍になる。薬師「反転」：そのターン、敵の回復がダメージに変わる。',
      candidates: ['biggolem', 'bigsorcerer', 'swamplord'],
      truth: { monster: 'biggolem', actions: [{ s: 1, t: 2 }, { s: 2, t: -1 }, { s: 1, t: 0 }, { s: 1, t: 2 }, { s: 1, t: 0 }, { s: 0, t: -1 }] },
    },
    {
      title: '闇の書庫', stage: 'すてみ・呪力ため・反転', taunt: true, counter: true, smash: true, jam: true, revive: true, cover: true, pray: true, charge: true, sutemi: true, reverse: true, requires: 'sutemi', turns: 6, allyHp: [60, 45, 45],
      intro: '3人がそれぞれ技を覚えた。武者「すてみ」：攻撃が2倍になるが、次のターンは動けない。陰陽師「呪力ため」：そのターンは攻撃せず、次の攻撃が2倍になる。薬師「反転」：そのターン、敵の回復がダメージに変わる。',
      candidates: ['biggolem', 'bigsorcerer', 'swamplord'],
      truth: { monster: 'bigsorcerer', actions: [{ s: 2, t: -1 }, { s: 1, t: 0 }, { s: 1, t: 0 }, { s: 2, t: -1 }, { s: 0, t: -1 }, { s: 1, t: 0 }] },
    },
    {
      title: '底なし沼', stage: 'すてみ・呪力ため・反転', taunt: true, counter: true, smash: true, jam: true, revive: true, cover: true, pray: true, charge: true, sutemi: true, reverse: true, requires: 'reverse', turns: 6, allyHp: [60, 45, 45],
      intro: '3人がそれぞれ技を覚えた。武者「すてみ」：攻撃が2倍になるが、次のターンは動けない。陰陽師「呪力ため」：そのターンは攻撃せず、次の攻撃が2倍になる。薬師「反転」：そのターン、敵の回復がダメージに変わる。',
      candidates: ['biggolem', 'bigsorcerer', 'swamplord'],
      truth: { monster: 'swamplord', actions: [{ s: 1, t: 0 }, { s: 0, t: -1 }, { s: 1, t: 0 }, { s: 1, t: 1 }, { s: 0, t: -1 }, { s: 1, t: 1 }] },
    },
  ];
  // 本編のステージ。各ステージの候補問題から1つを無作為に出し、「別解に挑む」で他の問題に切り替えられる
  // 技は前のステージから引き継ぐ（減らさない）
  const STAGES = [
    { name: '第1問', titles: ['稽古始め', '夜の工房'] },
    { name: '第2問', titles: ['鱗の札', '狐の面'] },
    { name: '第3問', titles: ['四つの棚', '大入道の足', '火の粉の稽古'] },
    { name: '第4問', titles: ['送り狼の夜', '五つの影'] },
    { name: '第5問', titles: ['双剣の舞', '岩山の門'] },
    { name: '第6問', titles: ['竜の吐息'] },
    { name: '第7問', titles: ['死神の庭'] },
    { name: '第8問', titles: ['風切りの宿', '鎌の音', '黄泉の灯'] },
    { name: '第9問', titles: ['影縫いの夜', '炎魔の祭壇', '燃える尖塔'] },
    { name: '第10問', titles: ['底なし沼'] },
  ];
  // ステージに入っていない問題は「番外」として別に並べる
  root.PROBLEMS = PROBLEMS;
  root.STAGES = STAGES;
  if (typeof module !== 'undefined') module.exports = { PROBLEMS, STAGES };
})(typeof window !== 'undefined' ? window : globalThis);
