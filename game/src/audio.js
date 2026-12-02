// Synthesised sound effects via WebAudio. One clear job: every beep and
// boom, with no audio files. Audio starts only after a user gesture.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch (e) {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.08, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    setMuted(m) { muted = m; },
    isMuted() { return muted; },
    shoot() { tone(720, 0.09, 'square', 0.05, 320); },
    // Pickup pitch climbs with the combo: the reward is audible.
    pickup(combo) {
      const base = 520 + Math.min(combo, 12) * 45;
      tone(base, 0.12, 'sine', 0.09, base * 1.5);
    },
    shatter() { tone(190, 0.16, 'triangle', 0.1, 60); },
    hurt() { tone(140, 0.35, 'sawtooth', 0.14, 45); },
    flareWarn() { tone(880, 0.14, 'square', 0.06, 880); tone(1174, 0.14, 'square', 0.05, 1174); },
    waveUp() {
      tone(392, 0.12, 'sine', 0.09);
      setTimeout(() => tone(523, 0.12, 'sine', 0.09), 110);
      setTimeout(() => tone(659, 0.18, 'sine', 0.09), 220);
    },
    gameOver() {
      tone(392, 0.25, 'triangle', 0.11, 392);
      setTimeout(() => tone(311, 0.25, 'triangle', 0.11, 311), 220);
      setTimeout(() => tone(233, 0.5, 'triangle', 0.12, 180), 440);
    },
  };
}
