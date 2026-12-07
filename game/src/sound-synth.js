// sound-synth.js — procedural WebAudio for The Quiet Choir.
//
// No audio files: every sound is synthesised from oscillators at the
// moment it is needed. The scan rises, a recorded harmonic lands as a
// small choir chord, caches blip, the hull thuds, the noise band
// buzzes dissonantly, and the thrust carries a low hum while it
// burns. The context is created lazily on the first user gesture, as
// browsers require, and every voice checks the mute flag before it
// speaks — a silent game must still run clean.

export function createSoundBank() {
  return {
    ctx: null,
    master: null,
    muted: false,
    thrustOsc: null,
    thrustGain: null,
  };
}

export function unlockAudio(bank) {
  if (bank.ctx) {
    if (bank.ctx.state === 'suspended') bank.ctx.resume();
    return;
  }
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    bank.ctx = new AudioCtor();
    bank.master = bank.ctx.createGain();
    bank.master.gain.value = 0.5;
    bank.master.connect(bank.ctx.destination);
  } catch (error) {
    bank.ctx = null;
  }
}

// One enveloped oscillator voice, optionally sliding in pitch.
function voice(bank, options) {
  if (!bank.ctx || bank.muted) return;
  const ctx = bank.ctx;
  const start = ctx.currentTime + (options.delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = options.type || 'sine';
  osc.frequency.setValueAtTime(options.from, start);
  if (options.to && options.to !== options.from) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.to), start + options.duration);
  }
  const peak = options.volume || 0.15;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + options.duration);
  osc.connect(gain);
  gain.connect(bank.master);
  osc.start(start);
  osc.stop(start + options.duration + 0.05);
}

export function playScanRise(bank) {
  voice(bank, { from: 280, to: 880, duration: 0.5, type: 'sine', volume: 0.16 });
}

export function playScanLost(bank) {
  voice(bank, { from: 520, to: 140, duration: 0.4, type: 'sine', volume: 0.14 });
}

export function playHarmonicChord(bank) {
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, index) => {
    voice(bank, { from: freq, duration: 0.85, type: 'triangle', volume: 0.13, delay: index * 0.07 });
  });
}

export function playCachePickup(bank) {
  voice(bank, { from: 740, to: 1180, duration: 0.16, type: 'square', volume: 0.07 });
  voice(bank, { from: 1180, to: 1480, duration: 0.14, type: 'square', volume: 0.05, delay: 0.07 });
}

export function playHullHit(bank) {
  voice(bank, { from: 120, to: 45, duration: 0.3, type: 'sawtooth', volume: 0.28 });
  voice(bank, { from: 64, to: 40, duration: 0.36, type: 'triangle', volume: 0.2, delay: 0.02 });
}

export function playNoiseWarning(bank) {
  voice(bank, { from: 196, duration: 0.24, type: 'square', volume: 0.08 });
  voice(bank, { from: 207.65, duration: 0.24, type: 'square', volume: 0.08 });
}

export function playWinChoir(bank) {
  const notes = [392, 523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, index) => {
    voice(bank, { from: freq, duration: 1.1, type: 'triangle', volume: 0.12, delay: index * 0.11 });
  });
}

export function playLoseDrone(bank) {
  voice(bank, { from: 98, to: 49, duration: 1.6, type: 'sawtooth', volume: 0.16 });
  voice(bank, { from: 147, to: 73, duration: 1.6, type: 'triangle', volume: 0.08, delay: 0.05 });
}

// The thrust hum is a held voice, started and stopped with the burn.
export function playThrustHum(bank, on) {
  if (!bank.ctx) return;
  const shouldHum = on && !bank.muted;
  if (shouldHum && !bank.thrustOsc) {
    const ctx = bank.ctx;
    bank.thrustOsc = ctx.createOscillator();
    bank.thrustGain = ctx.createGain();
    bank.thrustOsc.type = 'sawtooth';
    bank.thrustOsc.frequency.value = 55;
    bank.thrustGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    bank.thrustGain.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 0.08);
    bank.thrustOsc.connect(bank.thrustGain);
    bank.thrustGain.connect(bank.master);
    bank.thrustOsc.start();
  } else if (!shouldHum && bank.thrustOsc) {
    const ctx = bank.ctx;
    bank.thrustGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.09);
    bank.thrustOsc.stop(ctx.currentTime + 0.12);
    bank.thrustOsc = null;
    bank.thrustGain = null;
  }
}
