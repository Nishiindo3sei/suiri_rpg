// 音（BGM と効果音）。最初は鳴らさず、プレイヤーが「音：ON」を押してから鳴らす
// 素材：効果音ラボ（効果音）／甘茶の音楽工房「平安ノ宵」（BGM）
(function (root) {
  'use strict';
  const FILES = {
    cursor: 'cursor12', go: 'decision50', out: 'cancel8', back: 'decision52',
    win: 'trumpet1', lose: 'curse-melody1',
    slash: 'katana-slash1', magic: 'magic-flame2', cure: 'magic-cure1', guard: 'punch-stop1', blow: 'blow3', down: 'wall-destruction1',
  };
  const BGM_FILE = 'heiannoyoi';
  const KEY = 'kiri-senkyo-audio';
  const cfg = { on: false, bgm: 0.45, se: 0.7 };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 読めなければ既定値 */ }
  // 前回 ON だったかを覚えておく。ブラウザの自動再生の制限で、開いた直後には鳴らせないので、
  // ページ上の最初のクリックやキー操作で鳴らし始める
  let pending = !!cfg.on;
  cfg.on = false;
  const saveCfg = () => { try { localStorage.setItem(KEY, JSON.stringify({ bgm: cfg.bgm, se: cfg.se, on: cfg.on || pending })); } catch (e) { /* 保存できなくても動く */ } };

  let ctx = null, bgmGain = null, seGain = null, bgmBuf = null, bgmSrc = null;
  const buffers = {};

  // file:// で開いたときは fetch で音声を読めない（Chrome の制限）ので、<audio> 要素で鳴らす
  let elMode = root.location && root.location.protocol === 'file:';
  let bgmEl = null;
  const srcOf = file => 'audio/' + file + '.mp3';
  function useElements() {
    if (bgmEl) return;
    elMode = true;
    bgmEl = new Audio(srcOf(BGM_FILE));
    bgmEl.loop = true; bgmEl.preload = 'auto';
    for (const f of Object.values(FILES)) { const a = new Audio(srcOf(f)); a.preload = 'auto'; }   // 先読み
  }

  const fetchBuf = file => fetch('audio/' + file + '.mp3').then(r => { if (!r.ok) throw new Error(file); return r.arrayBuffer(); })
    .then(a => new Promise((ok, ng) => ctx.decodeAudioData(a, ok, ng)));

  // mp3 の頭と末尾に入る無音を切り詰めて、ループの継ぎ目をなくす
  function trim(buf) {
    const th = 0.002, len = buf.length;
    let a = 0, b = len - 1;
    const loud = i => { for (let c = 0; c < buf.numberOfChannels; c++) if (Math.abs(buf.getChannelData(c)[i]) > th) return true; return false; };
    while (a < len && !loud(a)) a++;
    while (b > a && !loud(b)) b--;
    if (a === 0 && b === len - 1) return buf;
    const out = ctx.createBuffer(buf.numberOfChannels, b - a + 1, buf.sampleRate);
    for (let c = 0; c < buf.numberOfChannels; c++) out.getChannelData(c).set(buf.getChannelData(c).subarray(a, b + 1));
    return out;
  }

  function ensure() {
    if (elMode) { useElements(); return; }
    if (ctx) return;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    bgmGain = ctx.createGain(); bgmGain.gain.value = 0; bgmGain.connect(ctx.destination);
    seGain = ctx.createGain(); seGain.gain.value = cfg.se; seGain.connect(ctx.destination);
    for (const [k, f] of Object.entries(FILES)) fetchBuf(f).then(b => { buffers[k] = b; }).catch(() => {});
    // 読み込めなければ <audio> 要素に切り替える
    fetchBuf(BGM_FILE).then(b => { bgmBuf = trim(b); startBgm(); })
      .catch(() => { useElements(); if (cfg.on) startBgm(); });
  }

  function startBgm() {
    if (elMode) {
      if (!cfg.on || !bgmEl) return;
      bgmEl.volume = cfg.bgm;
      const pr = bgmEl.play(); if (pr && pr.catch) pr.catch(() => {});
      return;
    }
    if (!cfg.on || !ctx || !bgmBuf || bgmSrc) return;
    bgmSrc = ctx.createBufferSource();
    bgmSrc.buffer = bgmBuf; bgmSrc.loop = true;
    bgmSrc.connect(bgmGain);
    bgmSrc.start();
    const t = ctx.currentTime;
    bgmGain.gain.cancelScheduledValues(t);
    bgmGain.gain.setValueAtTime(0, t);
    bgmGain.gain.linearRampToValueAtTime(cfg.bgm, t + 1.5);
  }
  function stopBgm() {
    if (elMode) { if (bgmEl) bgmEl.pause(); return; }
    if (!bgmSrc) return;
    const src = bgmSrc, t = ctx.currentTime;
    bgmSrc = null;
    bgmGain.gain.cancelScheduledValues(t);
    bgmGain.gain.setValueAtTime(bgmGain.gain.value, t);
    bgmGain.gain.linearRampToValueAtTime(0, t + 0.4);
    src.stop(t + 0.45);
  }

  // 効果音を鳴らす。delay 秒後に鳴らせる
  function se(name, delay) {
    if (elMode) {
      if (!cfg.on || !FILES[name]) return;
      setTimeout(() => { const a = new Audio(srcOf(FILES[name])); a.volume = cfg.se; const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); }, (delay || 0) * 1000);
      return;
    }
    if (!cfg.on || !ctx || !buffers[name]) return;
    const src = ctx.createBufferSource();
    src.buffer = buffers[name];
    src.connect(seGain);
    src.start(ctx.currentTime + (delay || 0));
  }

  function setOn(v) {
    pending = false;
    cfg.on = v;
    saveCfg();
    if (v) { ensure(); if (ctx) ctx.resume(); startBgm(); }
    else stopBgm();
    render();
  }

  // 操作部：見出しのステージ一覧の上に置く
  let ui = null;
  function render() {
    if (!ui) return;
    const b = ui.querySelector('#sndOn');
    b.textContent = cfg.on ? '♪ 音：ON' : pending ? '♪ 音：ON（画面を操作すると鳴る）' : '♪ 音：OFF';
    b.setAttribute('aria-pressed', String(cfg.on));
  }
  function mount(before) {
    ui = document.createElement('div');
    ui.className = 'snd';
    ui.innerHTML = `<button id="sndOn" class="small" aria-pressed="false">♪ 音：OFF</button>
      <label>BGM <input id="sndBgm" type="range" min="0" max="1" step="0.05" value="${cfg.bgm}"></label>
      <label>効果音 <input id="sndSe" type="range" min="0" max="1" step="0.05" value="${cfg.se}"></label>`;
    before.parentNode.insertBefore(ui, before);
    ui.querySelector('#sndOn').addEventListener('click', e => { e.stopPropagation(); setOn(!cfg.on); });
    ui.querySelector('#sndBgm').addEventListener('input', e => {
      cfg.bgm = +e.target.value; saveCfg();
      if (bgmEl) bgmEl.volume = cfg.bgm;
      if (ctx && bgmSrc) { bgmGain.gain.cancelScheduledValues(ctx.currentTime); bgmGain.gain.setValueAtTime(cfg.bgm, ctx.currentTime); }
    });
    ui.querySelector('#sndSe').addEventListener('input', e => {
      cfg.se = +e.target.value; saveCfg();
      if (seGain) seGain.gain.value = cfg.se;
    });
    ui.querySelector('#sndSe').addEventListener('change', () => se('cursor'));
    render();
  }

  const resumeOnGesture = e => {
    if (!pending) return;
    if (e && e.target && e.target.closest && e.target.closest('#sndOn')) return;   // ボタン自体は setOn に任せる
    setOn(true);
  };
  document.addEventListener('pointerdown', resumeOnGesture, true);
  document.addEventListener('keydown', resumeOnGesture, true);

  // タブを離れている間は止める
  document.addEventListener('visibilitychange', () => {
    if (bgmEl) { if (document.hidden) bgmEl.pause(); else if (cfg.on) startBgm(); }
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (cfg.on) ctx.resume();
  });

  // 動作確認用：再生の状態
  const status = () => ({ elMode, bgmEl: bgmEl ? (bgmEl.paused ? 'paused' : 'playing') : 'none', ctx: ctx ? ctx.state : 'none', bgm: !!bgmSrc, loaded: Object.keys(buffers).length,
    bgmSec: bgmBuf ? +bgmBuf.duration.toFixed(2) : 0 });
  root.Sound = { se, mount, status, get on() { return cfg.on; } };
})(window);
