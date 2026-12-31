#!/usr/bin/env node
/*
 * Синтвейв-трек для промо-ролика «ASCII-обои»: 108 BPM, A minor, 15 тактов = 33.33 c.
 * Чистый Node.js без зависимостей: считает сэмплы и пишет music.wav (16-bit stereo 44.1 kHz).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const SR = 44100;
const BPM = 108;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const BARS = 15;
const DUR = BAR * BARS;
const N = Math.round(DUR * SR);
const TAU = Math.PI * 2;

const BARS_CH = ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G', 'Am'];
const CH = {
  Am: { root: 45, triad: [57, 60, 64], tones: [57, 60, 64, 69, 72, 76, 81, 84] },
  F:  { root: 41, triad: [53, 57, 60], tones: [53, 57, 60, 65, 69, 72, 77, 81] },
  C:  { root: 48, triad: [60, 64, 67], tones: [60, 64, 67, 72, 76, 79, 84, 88] },
  G:  { root: 43, triad: [55, 59, 62], tones: [55, 59, 62, 67, 71, 74, 79, 83] },
};
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);

// buses
const drumsL = new Float32Array(N), drumsR = new Float32Array(N);
const musL = new Float32Array(N), musR = new Float32Array(N);
const arpL = new Float32Array(N), arpR = new Float32Array(N);

function add(buf, start, dur, fn, gain) {
  const i0 = Math.max(0, Math.round(start * SR));
  const i1 = Math.min(N, Math.round((start + dur) * SR));
  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / SR;
    buf[i] += fn(t) * (gain == null ? 1 : gain);
  }
}

function noise() { return Math.random() * 2 - 1; }

// ------------------------------------------------------------ drums
// kick: sine with pitch drop
function kick(start, gain) {
  const g = gain == null ? 0.95 : gain;
  let ph = 0;
  add(drumsL, start, 0.42, (t) => {
    const f = 44 + 135 * Math.exp(-t / 0.026);
    ph += TAU * f / SR;
    const amp = Math.exp(-t / 0.115) * clamp(t / 0.0015, 0, 1);
    return Math.sin(ph) * amp * g;
  });
  add(drumsR, start, 0.42, (t) => 0); // (kick уже добавлен в L; скопируем ниже)
  // синхронно в R: пересчёт не нужен, просто складываем ту же формулу
  {
    let ph2 = 0;
    const i0 = Math.round(start * SR), i1 = Math.min(N, Math.round((start + 0.42) * SR));
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SR;
      const f = 44 + 135 * Math.exp(-t / 0.026);
      ph2 += TAU * f / SR;
      drumsR[i] += Math.sin(ph2) * Math.exp(-t / 0.115) * clamp(t / 0.0015, 0, 1) * g;
    }
  }
}

// snare / clap
function snare(start, gain) {
  const g = gain == null ? 0.34 : gain;
  for (const ch of [drumsL, drumsR]) {
    const i0 = Math.round(start * SR), i1 = Math.min(N, Math.round((start + 0.3) * SR));
    let lp = 0, prev = 0;
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SR;
      const n = noise();
      const hp = n - prev; prev = n;       // bright part
      lp += (hp - lp) * 0.35;              // soften a bit
      // три быстрых «хлопка» в начале
      let env = Math.exp(-t / 0.095);
      if (t < 0.03) env *= 0.55 + 0.45 * (Math.floor(t / 0.01) % 2 === 0 ? 1 : 0.4);
      const tone = Math.sin(TAU * 185 * t) * Math.exp(-t / 0.055) * 0.45;
      ch[i] += (lp * env + tone * Math.exp(-t / 0.04)) * g;
    }
  }
}

function hat(start, gain, openLen) {
  const len = openLen ? 0.22 : 0.07;
  const g = gain;
  for (const [ch, pan] of [[drumsL, 0.24], [drumsR, -0.24]]) {
    const i0 = Math.round(start * SR), i1 = Math.min(N, Math.round((start + len) * SR));
    let prev = 0;
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SR;
      const n = noise();
      const hp = n - prev; prev = n;
      const env = Math.exp(-t / (openLen ? 0.085 : 0.019));
      ch[i] += hp * env * g * (0.5 + pan);
    }
  }
}

function crash(start, gain) {
  const g = gain == null ? 0.16 : gain;
  for (const [ch, pan] of [[drumsL, 0.2], [drumsR, -0.2]]) {
    const i0 = Math.round(start * SR), i1 = Math.min(N, Math.round((start + 2.2) * SR));
    let prev = 0, slow = 0;
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SR;
      const n = noise();
      const hp = n - prev; prev = n;
      slow += (hp - slow) * 0.18;
      const env = Math.exp(-t / 0.52) * clamp(t / 0.004, 0, 1);
      ch[i] += (hp * 0.6 + slow * 0.6) * env * g * (0.5 + pan);
    }
  }
}

function riser(endT, dur, gain) {
  const g = gain == null ? 0.22 : gain;
  const start = endT - dur;
  for (const [ch, pan] of [[drumsL, -0.15], [drumsR, 0.15]]) {
    const i0 = Math.max(0, Math.round(start * SR)), i1 = Math.min(N, Math.round(endT * SR));
    let prev = 0, lp = 0;
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / (i1 - i0);
      const n = noise();
      const hp = n - prev; prev = n;
      lp += (hp - lp) * (0.08 + 0.55 * t); // «открываем» фильтр
      const env = t * t;
      ch[i] += lp * env * g * (0.5 + pan);
    }
  }
}

// ------------------------------------------------------------ tonal instruments
function padNote(start, dur, midiNote, gain, panShift) {
  const f = midi(midiNote);
  const det = [-6, 0, 7]; // центов
  const rel = Math.min(1.4, 0.35);
  for (let v = 0; v < 3; v++) {
    const fv = f * Math.pow(2, det[v] / 1200);
    const pan = clamp((v - 1) * 0.55 + (panShift || 0), -1, 1);
    const gl = 0.5 - pan * 0.42, gr = 0.5 + pan * 0.42;
    const i0 = Math.max(0, Math.round(start * SR));
    const i1 = Math.min(N, Math.round((start + dur + rel) * SR));
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SR;
      let env;
      const att = 0.22;
      if (t < att) env = t / att; else env = 1;
      if (t > dur) env *= Math.max(0, 1 - (t - dur) / rel);
      env *= 0.82 + 0.18 * Math.sin(TAU * 0.27 * t + v);
      const ph = TAU * fv * t;
      const s = (Math.sin(ph) + 0.34 * Math.sin(2 * ph) + 0.14 * Math.sin(3 * ph) + 0.06 * Math.sin(4 * ph)) * env * gain;
      musL[i] += s * gl;
      musR[i] += s * gr;
    }
  }
}

function bassNote(start, dur, midiNote, gain) {
  const f = midi(midiNote);
  const i0 = Math.max(0, Math.round(start * SR));
  const i1 = Math.min(N, Math.round((start + dur) * SR));
  let ph = 0, lp = 0, lp2 = 0;
  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / SR;
    ph += f / SR; if (ph > 1) ph -= 1;
    const saw = 2 * ph - 1;
    const sub = Math.sin(TAU * (f / 2) * t);
    let s = saw * 0.62 + sub * 0.5 + Math.sin(TAU * f * t) * 0.3;
    lp += (s - lp) * 0.16; lp2 += (lp - lp2) * 0.3; // two-pole LP ~ warm
    const env = Math.min(1, t / 0.008) * Math.min(1, (dur - t) / 0.03) * (0.72 + 0.28 * Math.exp(-t / 0.09));
    const out = lp2 * env * gain;
    musL[i] += out * 0.5;
    musR[i] += out * 0.5;
  }
}

function arpNote(start, midiNote, gain, pan) {
  const f = midi(midiNote);
  const dur = 0.5;
  const i0 = Math.max(0, Math.round(start * SR));
  const i1 = Math.min(N, Math.round((start + dur) * SR));
  const gl = 0.5 - pan * 0.42, gr = 0.5 + pan * 0.42;
  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / SR;
    const env = Math.min(1, t / 0.004) * Math.exp(-t / 0.115);
    const ph = TAU * f * t;
    const s = (Math.sin(ph) + 0.42 * Math.sin(2 * ph) + 0.2 * Math.sin(3 * ph) + 0.08 * Math.sin(5 * ph)) * env * gain;
    arpL[i] += s * gl;
    arpR[i] += s * gr;
  }
}

// ------------------------------------------------------------ arrangement
const ARP_PATTERN = [0, 2, 4, 5, 4, 2, 3, 1, 0, 2, 4, 6, 5, 4, 2, 3];
const BASS_PATTERN = [0, 0, 12, 0, 0, 12, 0, 7];

for (let b = 0; b < BARS; b++) {
  const barT = b * BAR;
  const chord = CH[BARS_CH[b]];

  // pad — весь трек
  const padGain = (b < 2) ? 0.085 : 0.075;
  chord.triad.forEach((m, k) => {
    padNote(barT, BAR * 0.96, m, padGain, (k - 1) * 0.35);
  });
  if (b >= 2) padNote(barT, BAR * 0.96, chord.triad[2] + 12, padGain * 0.45, 0.2);

  // жёсткая часть: барабаны + бас с такта 3 (индекс 2)
  if (b >= 2) {
    for (let beat = 0; beat < 4; beat++) kick(barT + beat * BEAT);
    snare(barT + 1 * BEAT);
    snare(barT + 3 * BEAT);
    for (let e = 0; e < 8; e++) {
      const note = chord.root + BASS_PATTERN[e];
      bassNote(barT + e * (BEAT / 2), BEAT / 2 * 0.88, note, 0.40);
    }
  }
  // хэты — с такта 2
  if (b >= 1) {
    for (let s = 0; s < 16; s++) {
      const tt = barT + s * (BEAT / 4);
      if (s % 4 === 2) hat(tt, 0.15, true);
      else if (s % 2 === 0) hat(tt, 0.075, false);
      else hat(tt, 0.034, false);
    }
  }
  // арпеджио — весь трек
  const arpGain = (b < 2) ? 0.115 : 0.145;
  for (let s = 0; s < 16; s++) {
    const m = chord.tones[ARP_PATTERN[s]];
    const pan = (s % 2 === 0) ? -0.45 : 0.45;
    arpNote(barT + s * (BEAT / 4), m, arpGain * (b === 0 && s < 4 ? (s + 1) / 4 : 1), pan);
  }
}

// эффекты и акценты
crash(2 * BAR, 0.16);
crash(9 * BAR, 0.13);
crash(11 * BAR, 0.12);
crash(13 * BAR, 0.17);
riser(2 * BAR, BEAT * 2, 0.24);
riser(13 * BAR, BEAT * 1.3, 0.18);

// ping-pong delay для арпеджио
{
  const D = Math.round(BEAT * 1.5 * SR); // 1.5 доли
  for (let i = 0; i < N; i++) {
    const j = i - D;
    if (j >= 0) {
      // перекрёстная задержка: L <- R, R <- L
      const j2 = j - D;
      const al = arpR[j] * 0.32 + (j2 >= 0 ? arpL[j2] * 0.10 : 0);
      const ar = arpL[j] * 0.32 + (j2 >= 0 ? arpR[j2] * 0.10 : 0);
      arpL[i] += al;
      arpR[i] += ar;
    }
  }
}

// ------------------------------------------------------------ mixdown
const outL = new Float32Array(N), outR = new Float32Array(N);
const grooveStart = 2 * BAR;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  let duck = 1;
  if (t >= grooveStart) {
    const ph = t % BEAT;
    duck = 1 - 0.36 * Math.exp(-ph / 0.085);
  }
  const musMixL = (musL[i] + arpL[i]) * duck;
  const musMixR = (musR[i] + arpR[i]) * duck;
  outL[i] = drumsL[i] + musMixL * 0.95;
  outR[i] = drumsR[i] + musMixR * 0.95;
}

// лёгкая окраска (tanh), нормализация, фейды
let peak = 0;
for (let i = 0; i < N; i++) {
  outL[i] = Math.tanh(outL[i] * 1.25);
  outR[i] = Math.tanh(outR[i] * 1.25);
  peak = Math.max(peak, Math.abs(outL[i]), Math.abs(outR[i]));
}
const norm = 0.88 / (peak || 1);
const fadeIn = 0.04, fadeOut = 1.6;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  let g = norm;
  if (t < fadeIn) g *= t / fadeIn;
  if (t > DUR - fadeOut) g *= Math.max(0, (DUR - t) / fadeOut);
  outL[i] *= g;
  outR[i] *= g;
}

// ------------------------------------------------------------ WAV
const dataBytes = N * 4;
const buf = Buffer.alloc(44 + dataBytes);
buf.write('RIFF', 0);
buf.writeUInt32LE(36 + dataBytes, 4);
buf.write('WAVE', 8);
buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write('data', 36);
buf.writeUInt32LE(dataBytes, 40);
let off = 44;
for (let i = 0; i < N; i++) {
  buf.writeInt16LE(Math.round(clamp(outL[i], -1, 1) * 32767), off); off += 2;
  buf.writeInt16LE(Math.round(clamp(outR[i], -1, 1) * 32767), off); off += 2;
}
const outPath = path.join(__dirname, 'music.wav');
fs.writeFileSync(outPath, buf);
console.log('music.wav:', (DUR).toFixed(2), 'с,', (buf.length / 1048576).toFixed(1), 'МБ, peak после норм. ~0.88');
