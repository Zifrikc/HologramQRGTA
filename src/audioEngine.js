// GTA Sound Director: Manages ElevenLabs MP3 dialogue tracks, San Andreas Respect theme,
// mobile iOS/Android gesture unlock, and procedural WebAudio GTA V / Vice City SFX.

export const TRACK_MANIFEST = {
  line1: { url: './audio/01_cj_calor.mp3', fallbackDuration: 8.2 },
  line2: { url: './audio/02_tommy_gta6.mp3', fallbackDuration: 12.9 },
  line3: { url: './audio/03_cj_loot.mp3', fallbackDuration: 12.0 },
  line4: { url: './audio/04_tommy_saludo.mp3', fallbackDuration: 8.9 },
  line5: { url: './audio/05_cj_cierre.mp3', fallbackDuration: 9.4 },
  respect: { url: './audio/gta-san-andreas-abertura-oficial_respect.mp3', fallbackDuration: 10.3 }
};

export class GTAAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.unlocked = false;
    this.tracks = {};
    this.activeAudio = null;
    this.radioLooping = false;
    this.ambientTimer = null;

    for (const [key, info] of Object.entries(TRACK_MANIFEST)) {
      const el = new Audio(info.url);
      el.preload = 'auto';
      el.playsInline = true;
      this.tracks[key] = el;
    }
  }

  async unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch (_) {}
    }

    if (!this.unlocked) {
      // Prime HTMLAudioElements quietly within user gesture for iOS Safari
      const unlockPromises = Object.values(this.tracks).map(async (audio) => {
        try {
          const prevVol = audio.volume;
          audio.volume = 0.001;
          await audio.play();
          audio.pause();
          audio.currentTime = 0;
          audio.volume = prevVol;
        } catch (_) {}
      });
      await Promise.allSettled(unlockPromises);
      this.unlocked = true;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    Object.values(this.tracks).forEach((a) => {
      a.muted = muted;
    });
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  stopAllTracks() {
    this.radioLooping = false;
    Object.values(this.tracks).forEach((a) => {
      try {
        a.pause();
        a.currentTime = 0;
        a.loop = false;
      } catch (_) {}
    });
    this.activeAudio = null;
  }

  playTrack(key, { volume = 1.0, loop = false } = {}) {
    return new Promise((resolve) => {
      const info = TRACK_MANIFEST[key];
      const audio = this.tracks[key];
      if (!audio || !info) {
        resolve();
        return;
      }

      if (this.activeAudio && this.activeAudio !== audio) {
        try {
          this.activeAudio.pause();
          this.activeAudio.currentTime = 0;
        } catch (_) {}
      }

      audio.loop = loop;
      audio.muted = this.muted;
      audio.volume = volume;
      audio.currentTime = 0;
      this.activeAudio = audio;

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(safetyTimer);
        audio.removeEventListener('ended', finish);
        audio.removeEventListener('error', finish);
        resolve();
      };

      const safetyMs = (info.fallbackDuration + 1.5) * 1000;
      const safetyTimer = loop ? null : setTimeout(finish, safetyMs);

      if (!loop) {
        audio.addEventListener('ended', finish, { once: true });
        audio.addEventListener('error', finish, { once: true });
      }

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // If autoplay blocked in headless/non-gesture test, pace smoothly by fallback duration
          if (!loop) {
            clearTimeout(safetyTimer);
            setTimeout(finish, info.fallbackDuration * 1000);
          } else {
            resolve();
          }
        });
      }
      if (loop) {
        resolve();
      }
    });
  }

  toggleRadioRespect() {
    const respectAudio = this.tracks.respect;
    if (!respectAudio) return false;
    if (this.radioLooping && !respectAudio.paused) {
      respectAudio.pause();
      respectAudio.currentTime = 0;
      respectAudio.loop = false;
      this.radioLooping = false;
      return false;
    }
    this.stopAllTracks();
    this.playRadioTune();
    this.radioLooping = true;
    this.playTrack('respect', { volume: 0.9, loop: true });
    return true;
  }

  // GTA V Character Switch heavy bass camera thud + radar click
  playCharacterSwitchThud(step = 0) {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = 135 - step * 18;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.24);

      gain.gain.setValueAtTime(0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);

      // Metallic shutter click
      const clickOsc = this.ctx.createOscillator();
      const clickGain = this.ctx.createGain();
      clickOsc.type = 'sawtooth';
      clickOsc.frequency.setValueAtTime(880 + step * 220, now);
      clickOsc.frequency.exponentialRampToValueAtTime(210, now + 0.06);
      clickGain.gain.setValueAtTime(0.14, now);
      clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      clickOsc.connect(clickGain);
      clickGain.connect(this.ctx.destination);
      clickOsc.start(now);
      clickOsc.stop(now + 0.08);
    } catch (_) {}
  }

  playRadioTune() {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 0.18;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }
      const whiteNoise = this.ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.linearRampToValueAtTime(2600, now + 0.18);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

      whiteNoise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      whiteNoise.start(now);
    } catch (_) {}
  }

  playFireworkPop() {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320 + Math.random() * 180, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.22);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } catch (_) {}
  }

  // Subtle Vice City 80s warm synth pad chord background during dialogue
  startAmbientPad() {
    this.stopAmbientPad();
    if (!this.ctx) return;
    const chords = [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 349.23], // Fmaj7
      [196.0, 246.94, 293.66, 392.0],  // G6
      [164.81, 220.0, 246.94, 329.63]  // Em7
    ];
    let idx = 0;
    const playChord = () => {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = chords[idx % chords.length];
      idx++;
      notes.forEach((freq) => {
        try {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(0.018, now + 0.8);
          gain.gain.exponentialRampToValueAtTime(0.0005, now + 3.8);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 3.9);
        } catch (_) {}
      });
    };
    playChord();
    this.ambientTimer = setInterval(playChord, 3800);
  }

  stopAmbientPad() {
    if (this.ambientTimer) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
  }
}
