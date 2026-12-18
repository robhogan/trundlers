import {SONGS} from './songs.js';

// Everything is synthesised with Web Audio: no sound files.

const NOTE_INDEX = {C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11};

function noteFreq(name) {
  const m = /^([A-G][#b]?)(\d)$/.exec(name);
  if (!m) return null;
  const midi = NOTE_INDEX[m[1]] + (Number(m[2]) + 1) * 12;
  return 440 * 2 ** ((midi - 69) / 12);
}

function chordTones(name) {
  const m = /^([A-G][#b]?)(m?)$/.exec(name);
  const root = NOTE_INDEX[m[1]];
  const third = m[2] ? 3 : 4;
  return [root, root + third, root + 7];
}

function midiFreq(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

export class Audio {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.song = null;
    this.songIndex = -1;
    this.timer = null;
    this.lastPlayed = new Map();
  }

  // Browsers start audio only from a user activation, which for touch is lifting
  // the finger (touchend or pointerup), not touching down. Callers invoke this
  // from every input event, and it is cheap once the context is running.
  unlock() {
    if (this.ctx == null) {
      const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AC) return;
      this.applySession();
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.55;
      this.sfxGain.connect(this.master);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.32;
      this.musicGain.connect(this.master);
      this.noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.pulse = {};
      for (const duty of [0.125, 0.25, 0.5]) {
        const n = 32;
        const real = new Float32Array(n);
        const imag = new Float32Array(n);
        for (let k = 1; k < n; k++) {
          imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
          real[k] = (2 / (k * Math.PI)) * (1 - Math.cos(k * Math.PI * duty)) * 0;
        }
        this.pulse[duty] = this.ctx.createPeriodicWave(real, imag);
      }
      if (this.pendingSong != null) {
        const s = this.pendingSong;
        this.pendingSong = null;
        this.playSong(s);
      }
    }
    // iOS also reports 'interrupted', e.g. after a call or a trip to the home screen.
    if (this.ctx.state !== 'running') {
      this.ctx.resume()?.catch(() => {});
      // iOS Safari starts the output only once something plays inside the gesture.
      const blip = this.ctx.createBufferSource();
      blip.buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      blip.connect(this.ctx.destination);
      blip.start();
    }
  }

  // iOS mutes Web Audio while the ring/silent switch is on silent, unless the page
  // claims a playback session as a video player does. That pauses other apps'
  // audio, so the game claims it only while its sound or music is on.
  applySession() {
    const session = globalThis.navigator?.audioSession;
    if (session != null) {
      session.type = this.settings.sound || this.settings.music ? 'playback' : 'ambient';
    }
  }

  // #region Synth voices

  osc(type, freq, start, dur, vol, {to = null, dest = this.sfxGain, attack = 0.005} = {}) {
    const c = this.ctx;
    const o = c.createOscillator();
    if (typeof type === 'number') {
      o.setPeriodicWave(this.pulse[type]);
    } else {
      o.type = type;
    }
    o.frequency.setValueAtTime(freq, start);
    if (to != null) {
      o.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + dur);
    }
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(dest);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  noise(start, dur, vol, {freq = 2000, q = 0.8, type = 'bandpass', to = null, dest = this.sfxGain} = {}) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, start);
    if (to != null) {
      f.frequency.exponentialRampToValueAtTime(to, start + dur);
    }
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(start, Math.random() * 0.5);
    src.stop(start + dur + 0.02);
  }

  // #endregion

  // #region Effects

  play(name) {
    if (!this.ctx || !this.settings.sound) return;
    const now = this.ctx.currentTime;
    // Many creatures can trigger the same sound in one tick; play it once.
    const last = this.lastPlayed.get(name) ?? -1;
    if (now - last < 0.05) return;
    this.lastPlayed.set(name, now);
    const t = now + 0.01;
    switch (name) {
      case 'select':
        this.osc(0.25, 880, t, 0.05, 0.15);
        break;
      case 'assign':
        this.osc(0.25, 660, t, 0.05, 0.2);
        this.osc(0.25, 990, t + 0.045, 0.07, 0.2);
        break;
      case 'deny':
        this.osc('triangle', 180, t, 0.08, 0.15, {to: 140});
        break;
      case 'hatch':
        this.noise(t, 0.4, 0.25, {freq: 500, to: 1500, q: 3});
        this.osc('triangle', 110, t, 0.35, 0.25, {to: 220});
        break;
      case 'go':
        [523, 659, 784, 1047].forEach((f, i) => this.osc(0.25, f, t + i * 0.08, 0.12, 0.18));
        break;
      case 'splat':
        this.noise(t, 0.22, 0.7, {freq: 300, to: 80, type: 'lowpass', q: 1});
        this.osc('sine', 160, t, 0.18, 0.4, {to: 50});
        break;
      case 'exit':
        this.osc(0.125, 784, t, 0.08, 0.15);
        this.osc(0.125, 1175, t + 0.06, 0.08, 0.15);
        this.osc(0.125, 1568, t + 0.12, 0.14, 0.15);
        break;
      case 'drown':
        for (let i = 0; i < 5; i++) {
          this.osc('sine', 400 + Math.random() * 500, t + i * 0.07, 0.06, 0.2, {to: 900 + Math.random() * 400});
        }
        break;
      case 'burn':
        this.noise(t, 0.5, 0.4, {freq: 3000, type: 'highpass', q: 0.5});
        this.osc('sawtooth', 220, t, 0.3, 0.08, {to: 60});
        break;
      case 'pop':
        this.noise(t, 0.5, 0.9, {freq: 1200, to: 60, type: 'lowpass', q: 0.7});
        this.osc('square', 120, t, 0.25, 0.3, {to: 30});
        this.osc('sine', 1400, t, 0.05, 0.2, {to: 300});
        break;
      case 'ohno':
        this.osc('triangle', 700, t, 0.35, 0.2, {to: 300});
        this.osc('triangle', 720, t + 0.02, 0.33, 0.12, {to: 310});
        break;
      case 'brick':
        this.osc('triangle', 1300, t, 0.025, 0.07);
        break;
      case 'lastbrick':
        this.osc(0.125, 2093, t, 0.06, 0.12);
        this.osc(0.125, 2637, t + 0.05, 0.08, 0.1);
        break;
      case 'chip':
        this.noise(t, 0.06, 0.25, {freq: 1800, q: 2});
        break;
      case 'clink':
        this.osc('square', 1800, t, 0.12, 0.12);
        this.osc('square', 2700, t, 0.1, 0.08);
        break;
      case 'snap':
        this.noise(t, 0.08, 0.6, {freq: 2500, q: 1.5});
        this.osc('square', 300, t + 0.02, 0.15, 0.25, {to: 90});
        break;
      case 'glide':
        this.noise(t, 0.3, 0.2, {freq: 800, to: 3000, q: 2});
        break;
      case 'nuke':
        this.osc('sawtooth', 300, t, 0.9, 0.15, {to: 1200});
        this.osc('sawtooth', 302, t, 0.9, 0.1, {to: 1210});
        break;
      case 'fallout':
        this.osc('sine', 600, t, 0.4, 0.15, {to: 120});
        break;
      case 'win':
        [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.osc(0.25, f, t + i * 0.1, 0.16, 0.18));
        break;
      case 'lose':
        [392, 370, 349, 262].forEach((f, i) => this.osc(0.25, f, t + i * 0.18, 0.25, 0.18));
        break;
      default:
        break;
    }
  }

  // #endregion

  // #region Music

  playSong(index) {
    if (!this.ctx) {
      this.pendingSong = index;
      return;
    }
    if (this.songIndex === index && this.timer != null) return;
    this.stopSong();
    this.songIndex = index;
    if (!this.settings.music) return;
    const song = SONGS[index % SONGS.length];
    this.song = {
      def: song,
      melody: song.melody.map(bar => bar.trim().split(/\s+/)),
      stepDur: 60 / song.bpm / 4,
      step: 0,
      next: this.ctx.currentTime + 0.1,
    };
    this.timer = setInterval(() => this.schedule(), 25);
    this.schedule();
  }

  stopSong() {
    if (this.timer != null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.song = null;
  }

  refreshMusic() {
    if (this.settings.music) {
      const i = this.songIndex;
      this.songIndex = -1;
      if (i >= 0) this.playSong(i);
    } else {
      const i = this.songIndex;
      this.stopSong();
      this.songIndex = i;
    }
  }

  schedule() {
    const s = this.song;
    if (!s) return;
    const horizon = this.ctx.currentTime + 0.12;
    while (s.next < horizon) {
      this.playStep(s, s.step, s.next);
      s.step++;
      s.next += s.stepDur;
    }
  }

  playStep(s, step, t) {
    const def = s.def;
    const bars = s.melody.length;
    const loopStep = step % (bars * def.steps);
    const bar = Math.floor(loopStep / def.steps);
    const pos = loopStep % def.steps;
    const half = Math.floor(pos / (def.steps / 2));
    const chord = chordTones(def.chords[bar * 2 + half]);
    const dest = this.musicGain;
    const sd = s.stepDur;

    // Melody: find the length of this note by counting holds.
    const tok = s.melody[bar][pos];
    if (tok !== '-' && tok !== '.') {
      let len = 1;
      while (pos + len < def.steps && s.melody[bar][pos + len] === '-') len++;
      const f = noteFreq(tok);
      if (f) {
        const second = Math.floor(step / (bars * def.steps)) % 2 === 1;
        this.osc(second ? 0.125 : 0.25, f, t, sd * len * 0.95, 0.16, {dest, attack: 0.01});
        if (def.style === 'float') {
          this.osc('triangle', f * 2, t + sd * 2, sd * len * 0.8, 0.035, {dest, attack: 0.02});
        }
      }
    }

    // Bass and accompaniment.
    const root = 36 + chord[0];
    const beat = def.steps === 12 ? 4 : 4;
    if (def.style === 'waltz') {
      if (pos === 0) this.osc('triangle', midiFreq(root), t, sd * 3.5, 0.35, {dest});
      if (pos === 4 || pos === 8) {
        for (const n of chord) this.osc(0.5, midiFreq(60 + n), t, sd * 1.5, 0.04, {dest});
      }
    } else {
      if (pos % beat === 0) {
        const fifth = (pos / beat) % 2 === 1;
        const note = fifth ? root + 7 : root;
        this.osc('triangle', midiFreq(note), t, sd * (def.style === 'shuffle' ? 2.5 : 3.2), 0.33, {dest});
      }
      if (def.style === 'drive' && pos % 2 === 1) {
        this.osc('triangle', midiFreq(root + 12), t, sd * 0.8, 0.18, {dest});
      }
      const arpRate = def.style === 'float' ? 2 : 1;
      if (pos % arpRate === 0 && def.style !== 'shuffle') {
        const n = chord[(pos / arpRate) % 3] + 60 + (def.style === 'float' ? 12 : 0);
        this.osc(0.125, midiFreq(n), t, sd * 0.7, def.style === 'float' ? 0.035 : 0.025, {dest});
      }
      if (def.style === 'shuffle' && (pos === 2 || pos === 6 || pos === 10 || pos === 14)) {
        for (const n of chord) this.osc(0.5, midiFreq(60 + n), t, sd * 0.9, 0.03, {dest});
      }
    }

    // Drums.
    if (def.style === 'float') {
      if (pos === 0) this.noise(t, 0.25, 0.05, {freq: 6000, type: 'highpass', dest});
      return;
    }
    const kick = def.style === 'waltz' ? pos === 0 : pos % 8 === 0;
    const snare = def.style === 'waltz' ? false : pos % 8 === 4;
    if (kick) this.osc('sine', 150, t, 0.13, 0.5, {to: 45, dest});
    if (snare) this.noise(t, 0.1, 0.22, {freq: 1800, q: 0.7, dest});
    if (pos % 2 === 0 && !kick && !snare) this.noise(t, 0.03, 0.07, {freq: 8000, type: 'highpass', dest});
    if (bar === bars - 1 && pos >= def.steps - 4 && def.style !== 'waltz') this.noise(t, 0.06, 0.15, {freq: 1200 + pos * 50, q: 1, dest});
  }

  // #endregion
}
