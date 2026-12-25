/**
 * Prosedürel ses. Tek bir ses dosyası yok — her efekt WebAudio ile
 * anlık üretiliyor. Böylece build boyutu değişmiyor, yükleme beklemesi
 * olmuyor ve efektler parametrik olarak oyunun durumuna tepki verebiliyor
 * (combo yükseldikçe perde yükseliyor gibi).
 */

let actx = null;
let master = null;
let sfxGain = null;
let musicGain = null;
let musicTimer = null;
let musicStep = 0;
let enabled = { sound: true, music: true };

/** Tarayıcılar sesi ancak bir kullanıcı hareketinden sonra açar. */
export function unlock() {
  if (actx) {
    if (actx.state === "suspended") actx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;

  actx = new AC();
  master = actx.createGain();
  master.gain.value = 0.9;
  master.connect(actx.destination);

  sfxGain = actx.createGain();
  sfxGain.gain.value = enabled.sound ? 0.85 : 0;
  sfxGain.connect(master);

  musicGain = actx.createGain();
  musicGain.gain.value = enabled.music ? 0.22 : 0;
  musicGain.connect(master);
}

export function setEnabled(kind, on) {
  enabled[kind] = on;
  if (!actx) return;
  const g = kind === "sound" ? sfxGain : musicGain;
  const target = on ? (kind === "sound" ? 0.85 : 0.22) : 0;
  g.gain.setTargetAtTime(target, actx.currentTime, 0.02);
}

export function suspend() {
  if (actx && actx.state === "running") actx.suspend();
}
export function resume() {
  if (actx && actx.state === "suspended") actx.resume();
}

/* ---------- yapı taşları ---------- */

function tone({ freq, freq2, type = "square", dur = 0.12, vol = 0.3, delay = 0 }) {
  if (!actx || !enabled.sound) return;
  const t = actx.currentTime + delay;
  const osc = actx.createOscillator();
  const g = actx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (freq2) osc.frequency.exponentialRampToValueAtTime(Math.max(freq2, 1), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(sfxGain);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise({ dur = 0.09, vol = 0.25, cutoff = 1400, delay = 0 }) {
  if (!actx || !enabled.sound) return;
  const t = actx.currentTime + delay;
  const frames = Math.max(1, Math.floor(actx.sampleRate * dur));
  const buf = actx.createBuffer(1, frames, actx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < frames; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const src = actx.createBufferSource();
  src.buffer = buf;
  const lp = actx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = cutoff;
  const g = actx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(lp).connect(g).connect(sfxGain);
  src.start(t);
}

/* ---------- oyun efektleri ---------- */

/** power 0..1 — hızlı zıplayış daha tiz ve daha uzun. */
export function sfxJump(power) {
  const base = 210 + power * 260;
  tone({ freq: base, freq2: base * 2.4, type: "square", dur: 0.1 + power * 0.07, vol: 0.16 + power * 0.1 });
  noise({ dur: 0.05, vol: 0.07, cutoff: 2600 });
}

export function sfxLand(power, material = "stone") {
  noise({ dur: 0.08, vol: 0.1 + power * 0.14, cutoff: 700 + power * 900 });
  if (material === "wood") {
    tone({ freq: 185, freq2: 95, type: "triangle", dur: 0.08, vol: 0.13 });
  } else if (material === "steel") {
    tone({ freq: 420, freq2: 260, type: "triangle", dur: 0.07, vol: 0.1 });
  } else if (material === "ice" || material === "crystal") {
    tone({ freq: 520, freq2: 340, type: "sine", dur: 0.07, vol: 0.09 });
  } else {
    tone({ freq: 140, freq2: 70, type: "sine", dur: 0.09, vol: 0.12 });
  }
}

export function sfxWall(power, chain = 1) {
  const boost = chain >= 2 ? Math.min(chain - 1, 4) * 90 : 0;
  tone({ freq: 480 + power * 220 + boost, freq2: 260 + boost, type: "triangle", dur: 0.08, vol: 0.12 + power * 0.1 });
  noise({ dur: 0.04, vol: 0.09, cutoff: 3200 });
  if (chain >= 2) {
    // Duvar Zinciri (Overdrive) kıvılcım çınlaması
    tone({ freq: 740 + boost, freq2: 1120 + boost, type: "sine", dur: 0.11, vol: 0.12, delay: 0.02 });
  }
}

/** tier 0 = en yüksek kademe. Yükseldikçe daha uzun arpej. */
export function sfxCombo(tier, tierCount) {
  const level = tierCount - tier; // 1..N
  const root = 330 * Math.pow(1.06, level);
  const steps = [0, 4, 7, 11, 14, 19];
  const n = Math.min(3 + Math.floor(level / 2), steps.length);
  for (let i = 0; i < n; i++) {
    tone({
      freq: root * Math.pow(2, steps[i] / 12),
      type: "square",
      dur: 0.11,
      vol: 0.14,
      delay: i * 0.045,
    });
  }
}

export function sfxComboEnd(floors) {
  if (floors < 5) return;
  tone({ freq: 520, freq2: 880, type: "triangle", dur: 0.16, vol: 0.13 });
}

export function sfxDeath() {
  tone({ freq: 360, freq2: 60, type: "sawtooth", dur: 0.55, vol: 0.2 });
  noise({ dur: 0.35, vol: 0.14, cutoff: 900 });
}

export function sfxUi() {
  tone({ freq: 660, type: "square", dur: 0.05, vol: 0.1 });
}

export function sfxRecord() {
  [0, 4, 7, 12].forEach((s, i) =>
    tone({ freq: 440 * Math.pow(2, s / 12), type: "square", dur: 0.18, vol: 0.15, delay: i * 0.09 })
  );
}

/** Kristal sayacı artarken kısa, parlak buz çınlaması. */
export function sfxCrystal(progress = 0) {
  const p = Math.min(Math.max(progress, 0), 1);
  const freq = 760 + p * 460;
  tone({ freq, freq2: freq * 1.24, type: "triangle", dur: 0.055, vol: 0.12 });
}

/** Bloktan coin veya altın toplandığında çalan kısa ödül sesi. */
export function sfxCoin(isGold = false) {
  if (isGold) {
    tone({ freq: 880, type: "triangle", dur: 0.07, vol: 0.14 });
    tone({ freq: 1175, type: "triangle", dur: 0.08, vol: 0.14, delay: 0.05 });
    tone({ freq: 1568, type: "sine", dur: 0.12, vol: 0.13, delay: 0.1 });
  } else {
    tone({ freq: 988, type: "triangle", dur: 0.06, vol: 0.12 });
    tone({ freq: 1319, type: "triangle", dur: 0.09, vol: 0.11, delay: 0.045 });
  }
}

/** Yaylı buz fırlatma sesi. */
export function sfxSpring() {
  tone({ freq: 240, freq2: 880, type: "triangle", dur: 0.18, vol: 0.22 });
  tone({ freq: 520, freq2: 1180, type: "sine", dur: 0.14, vol: 0.12, delay: 0.04 });
}

/** Çatlak buz kırılma sesi. */
export function sfxCrack() {
  noise({ dur: 0.11, vol: 0.2, cutoff: 3400 });
  tone({ freq: 340, freq2: 110, type: "square", dur: 0.09, vol: 0.12 });
}

/** Havada Buz Dalışı (hızlı iniş) sesi. */
export function sfxDive() {
  tone({ freq: 560, freq2: 170, type: "triangle", dur: 0.11, vol: 0.16 });
  noise({ dur: 0.07, vol: 0.09, cutoff: 2200 });
}

/** Havada Buz Atılımı (Ice Dash) sesi. */
export function sfxDash() {
  tone({ freq: 380, freq2: 960, type: "sine", dur: 0.12, vol: 0.18 });
  noise({ dur: 0.08, vol: 0.12, cutoff: 4200 });
}

/** Sıcak Fener fırtınayı geri ittiğinde çalan sıcak tını. */
export function sfxLantern() {
  tone({ freq: 523, type: "triangle", dur: 0.12, vol: 0.15 });
  tone({ freq: 659, type: "triangle", dur: 0.14, vol: 0.15, delay: 0.06 });
  tone({ freq: 784, type: "sine", dur: 0.18, vol: 0.14, delay: 0.12 });
}

/** Buz Kalkanı toplandığında çalan kristal ses. */
export function sfxShield() {
  tone({ freq: 660, freq2: 990, type: "sine", dur: 0.14, vol: 0.16 });
  tone({ freq: 1320, type: "triangle", dur: 0.12, vol: 0.12, delay: 0.06 });
}

/** Buz Kalkanı düşüşten kurtardığında çalan kurtarma patlaması. */
export function sfxShieldSave() {
  noise({ dur: 0.14, vol: 0.16, cutoff: 3600 });
  tone({ freq: 330, freq2: 1180, type: "triangle", dur: 0.24, vol: 0.22 });
  tone({ freq: 880, freq2: 1480, type: "sine", dur: 0.18, vol: 0.15, delay: 0.07 });
}

/** Hız Kapısı / Portal geçiş sesi. */
export function sfxPortal() {
  tone({ freq: 420, freq2: 1240, type: "sine", dur: 0.16, vol: 0.18 });
  tone({ freq: 840, freq2: 520, type: "triangle", dur: 0.14, vol: 0.13, delay: 0.05 });
}

/** Her 50. kat Zirve Kemeri çan kutlaması. */
export function sfxMilestone() {
  [0, 4, 7, 12, 16].forEach((s, i) =>
    tone({ freq: 523 * Math.pow(2, s / 12), type: "triangle", dur: 0.16, vol: 0.14, delay: i * 0.06 })
  );
}

/** Buz Mıknatısı alındığında çalan manyetik tını. */
export function sfxMagnet() {
  tone({ freq: 540, freq2: 1080, type: "sine", dur: 0.16, vol: 0.16 });
  tone({ freq: 810, freq2: 1420, type: "triangle", dur: 0.14, vol: 0.12, delay: 0.05 });
}

/** Buz Şahini geçiş çığlığı ve altın yağmuru sesi. */
export function sfxFalcon() {
  tone({ freq: 1380, freq2: 880, type: "triangle", dur: 0.22, vol: 0.15 });
  tone({ freq: 1180, freq2: 1560, type: "sine", dur: 0.16, vol: 0.12, delay: 0.08 });
}

/* ---------- müzik ---------- */

const BASS = [0, 0, 3, 3, 5, 5, 3, 7];

/** intensity 0..1 — yükseldikçe tempo ve parlaklık artar. */
export function startMusic(getIntensity) {
  if (!actx || musicTimer) return;
  const tick = () => {
    if (!enabled.music || !actx) return;
    const inten = Math.min(Math.max(getIntensity ? getIntensity() : 0, 0), 1);
    const t = actx.currentTime;
    const root = 65.4; // C2
    const semi = BASS[musicStep % BASS.length];
    const f = root * Math.pow(2, semi / 12);

    const osc = actx.createOscillator();
    const g = actx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(g).connect(musicGain);
    osc.start(t);
    osc.stop(t + 0.3);

    // yükseklerde ince bir arpej katmanı belirir
    if (inten > 0.35 && musicStep % 2 === 0) {
      const o2 = actx.createOscillator();
      const g2 = actx.createGain();
      o2.type = "square";
      o2.frequency.setValueAtTime(f * 8, t);
      g2.gain.setValueAtTime(0, t);
      g2.gain.linearRampToValueAtTime(0.08 * inten, t + 0.01);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o2.connect(g2).connect(musicGain);
      o2.start(t);
      o2.stop(t + 0.16);
    }

    musicStep++;
    const interval = 340 - inten * 120;
    musicTimer = setTimeout(tick, interval);
  };
  tick();
}

export function stopMusic() {
  if (musicTimer) clearTimeout(musicTimer);
  musicTimer = null;
  musicStep = 0;
}
