// Subtle procedural observatory ambient chord bed generated with Web Audio oscillators.

let padTimer = null;
let padGain = null;
let activeCtx = null;

const CHORDS = [
  [130.8, 196.0, 246.9, 293.7],
  [146.8, 220.0, 261.6, 329.6],
  [110.0, 164.8, 196.0, 246.9],
  [123.5, 185.0, 220.0, 293.7],
];

export function startAmbientMusic(ac, destination) {
  if (padTimer !== null) return;
  activeCtx = ac;
  padGain = ac.createGain();
  padGain.gain.value = 0.065;
  padGain.connect(destination);
  let idx = 0;

  const playPad = () => {
    if (!activeCtx || !padGain || activeCtx.state !== 'running') return;
    const now = activeCtx.currentTime;
    const chord = CHORDS[idx % CHORDS.length];
    idx++;
    for (const freq of chord) {
      const osc = activeCtx.createOscillator();
      const g = activeCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18 / chord.length, now + 1.1);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);
      osc.connect(g);
      g.connect(padGain);
      osc.start(now);
      osc.stop(now + 4.5);
    }
  };
  playPad();
  padTimer = setInterval(playPad, 4100);
}

export function stopAmbientMusic() {
  if (padTimer !== null) {
    clearInterval(padTimer);
    padTimer = null;
  }
}
