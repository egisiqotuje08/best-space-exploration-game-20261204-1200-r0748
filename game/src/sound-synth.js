// sound-synth.js — every sound is synthesised with WebAudio oscillators;
// the game ships no audio files. A thrust hum, a rising scan, a harmonic
// chord when a tone lands, and the low buzz of the noise band.

export function createSoundBank() {
  return { ctx: null, muted: false, unlocked: false, thrustNodes: null, scanNodes: null };
}

// Browsers only allow audio after a user gesture; the game unlocks sound
// on the first click or key press and stays silent (and warning-free)
// until then.
export function unlockAudio(sound) {
  sound.unlocked = true;
  return ensureAudio(sound);
}

export function ensureAudio(sound) {
  if (!sound.unlocked) return null;
  if (sound.ctx) {
    if (sound.ctx.state === 'suspended') sound.ctx.resume();
    return sound.ctx;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  sound.ctx = new AudioCtor();
  return sound.ctx;
}

function toneBurst(sound, type, fromHz, toHz, seconds, gainValue, delay) {
  const ctx = ensureAudio(sound);
  if (!ctx || sound.muted) return;
  const start = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(fromHz, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, toHz), start + seconds);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

export function playThrustHum(sound, active) {
  const ctx = ensureAudio(sound);
  if (!ctx || sound.muted) return;
  if (active && !sound.thrustNodes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 92;
    gain.gain.value = 0.045;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    sound.thrustNodes = { osc, gain };
  } else if (!active && sound.thrustNodes) {
    sound.thrustNodes.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.09);
    sound.thrustNodes.osc.stop(ctx.currentTime + 0.12);
    sound.thrustNodes = null;
  }
}

export function playScanRise(sound) {
  toneBurst(sound, 'sine', 440, 660, 2.4, 0.05, 0);
}

export function playScanLost(sound) {
  toneBurst(sound, 'sine', 380, 190, 0.35, 0.06, 0);
}

export function playHarmonicChord(sound) {
  toneBurst(sound, 'triangle', 523, 523, 0.9, 0.09, 0);
  toneBurst(sound, 'triangle', 659, 659, 0.9, 0.08, 0.07);
  toneBurst(sound, 'triangle', 784, 784, 1.1, 0.07, 0.14);
}

export function playHullHit(sound) {
  toneBurst(sound, 'square', 110, 52, 0.2, 0.11, 0);
}

export function playCachePickup(sound) {
  toneBurst(sound, 'sine', 660, 990, 0.28, 0.08, 0);
}

export function playNoiseWarning(sound) {
  toneBurst(sound, 'sawtooth', 65, 58, 0.5, 0.05, 0);
}

export function playWinChoir(sound) {
  [392, 523, 659, 784, 1046].forEach((hz, i) => {
    toneBurst(sound, 'triangle', hz, hz, 1.4, 0.08, i * 0.13);
  });
}

export function playLoseDrone(sound) {
  toneBurst(sound, 'sawtooth', 98, 41, 1.6, 0.1, 0);
}
