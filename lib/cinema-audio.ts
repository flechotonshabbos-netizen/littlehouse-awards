// Motor de áudio da apresentação: efeitos sintetizados com Web Audio e,
// opcionalmente, trilha e aplausos carregados de /public/audio.
type Files = { music: AudioBuffer | null; applause: AudioBuffer | null };

export class CinemaAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private fx!: GainNode;
  private musicGain!: GainNode;
  private reverb!: ConvolverNode;
  private noise!: AudioBuffer;
  private files: Files = { music: null, applause: null };
  private musicNodes: AudioNode[] = [];
  private musicSource: AudioBufferSourceNode | null = null;
  private muted = false;
  hasMusicFile = false;

  get ready() {
    return this.ctx !== null;
  }

  async start() {
    if (!this.ctx) {
      const Context = window.AudioContext
        ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Context) return;
      const ctx = new Context();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.ratio.value = 8;
      this.master.connect(limiter).connect(ctx.destination);
      this.fx = ctx.createGain();
      this.fx.connect(this.master);
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = 0.5;
      this.musicGain.connect(this.master);

      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;

      // Reverb sintético: ruído com decaimento exponencial.
      const length = ctx.sampleRate * 2.4;
      const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
      for (let channel = 0; channel < 2; channel += 1) {
        const samples = impulse.getChannelData(channel);
        for (let index = 0; index < length; index += 1) samples[index] = (Math.random() * 2 - 1) * (1 - index / length) ** 3;
      }
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = impulse;
      const reverbGain = ctx.createGain();
      reverbGain.gain.value = 0.35;
      this.reverb.connect(reverbGain).connect(this.master);
      void this.loadFiles();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }

  private async loadFiles() {
    const ctx = this.ctx;
    if (!ctx) return;
    const load = async (url: string) => {
      try {
        const response = await fetch(url);
        if (!response.ok || !response.headers.get('content-type')?.startsWith('audio')) return null;
        return await ctx.decodeAudioData(await response.arrayBuffer());
      } catch {
        return null;
      }
    };
    const [music, applause] = await Promise.all([load('/audio/trilha.mp3'), load('/audio/aplausos.mp3')]);
    this.files = { music, applause };
    this.hasMusicFile = music !== null;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }

  pause() {
    void this.ctx?.suspend();
  }

  resume() {
    void this.ctx?.resume();
  }

  stopAll() {
    this.stopMusic();
  }

  private out(node: AudioNode, wet = 0.25) {
    node.connect(this.fx);
    if (wet > 0) {
      const send = this.ctx!.createGain();
      send.gain.value = wet;
      node.connect(send).connect(this.reverb);
    }
  }

  private envelope(gain: GainNode, start: number, attack: number, hold: number, release: number, peak: number) {
    gain.gain.cancelScheduledValues(start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.setValueAtTime(peak, start + attack + hold);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + hold + release);
  }

  private noiseSource(start: number, duration: number) {
    const source = this.ctx!.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    source.start(start, Math.random());
    source.stop(start + duration);
    return source;
  }

  whoosh(duration = 0.9, rising = true, volume = 0.5) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(rising ? 300 : 3200, now);
    filter.frequency.exponentialRampToValueAtTime(rising ? 3200 : 260, now + duration);
    const gain = ctx.createGain();
    this.envelope(gain, now, duration * 0.45, 0, duration * 0.55, volume);
    this.noiseSource(now, duration + 0.1).connect(filter).connect(gain);
    this.out(gain, 0.4);
  }

  impact(power = 1) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.7);
    const body = ctx.createGain();
    this.envelope(body, now, 0.005, 0.05, 0.9 + power * 0.4, 0.9 * power);
    osc.connect(body);
    osc.start(now);
    osc.stop(now + 1.6);
    this.out(body, 0.5);

    const crack = ctx.createBiquadFilter();
    crack.type = 'lowpass';
    crack.frequency.setValueAtTime(5000, now);
    crack.frequency.exponentialRampToValueAtTime(200, now + 0.5);
    const crackGain = ctx.createGain();
    this.envelope(crackGain, now, 0.002, 0.02, 0.5, 0.7 * power);
    this.noiseSource(now, 0.7).connect(crack).connect(crackGain);
    this.out(crackGain, 0.6);
  }

  riser(duration = 3) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.5, now + duration);
    gain.gain.linearRampToValueAtTime(0, now + duration + 0.05);
    for (const detune of [-14, 0, 14]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.detune.value = detune;
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + duration);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(400, now);
      filter.frequency.exponentialRampToValueAtTime(7000, now + duration);
      osc.connect(filter).connect(gain);
      osc.start(now);
      osc.stop(now + duration + 0.1);
    }
    const hiss = ctx.createBiquadFilter();
    hiss.type = 'highpass';
    hiss.frequency.setValueAtTime(800, now);
    hiss.frequency.exponentialRampToValueAtTime(6000, now + duration);
    this.noiseSource(now, duration + 0.1).connect(hiss).connect(gain);
    this.out(gain, 0.3);
  }

  tick(pitch = 0, volume = 0.18) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 660 * 2 ** (pitch / 12);
    const gain = ctx.createGain();
    this.envelope(gain, now, 0.002, 0.01, 0.07, volume);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.12);
    this.out(gain, 0.1);
  }

  pop(pitch = 0) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420 * 2 ** (pitch / 12), now);
    osc.frequency.exponentialRampToValueAtTime(880 * 2 ** (pitch / 12), now + 0.08);
    const gain = ctx.createGain();
    this.envelope(gain, now, 0.003, 0.02, 0.12, 0.3);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.25);
    this.out(gain, 0.3);
  }

  drumroll(duration = 2.2) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    let time = 0;
    let gap = 0.13;
    while (time < duration) {
      const progress = time / duration;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800 + Math.random() * 600;
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      this.envelope(gain, now + time, 0.002, 0.01, 0.09, 0.12 + progress * 0.45);
      this.noiseSource(now + time, 0.15).connect(filter).connect(gain);
      this.out(gain, 0.2);
      time += gap;
      gap = Math.max(0.035, gap * 0.93);
    }
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.value = 70;
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.5, now + duration);
    thumpGain.gain.linearRampToValueAtTime(0, now + duration + 0.05);
    thump.connect(thumpGain);
    thump.start(now);
    thump.stop(now + duration + 0.1);
    this.out(thumpGain, 0.2);
  }

  chime(notes: number[] = [0, 4, 7, 12], spacing = 0.09, volume = 0.22) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    notes.forEach((semitones, index) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 523.25 * 2 ** (semitones / 12);
      const gain = ctx.createGain();
      this.envelope(gain, now + index * spacing, 0.004, 0.04, 1.1, volume);
      osc.connect(gain);
      osc.start(now + index * spacing);
      osc.stop(now + index * spacing + 1.4);
      this.out(gain, 0.55);
    });
  }

  fanfare() {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const chords: [number, number[], number][] = [
      [0, [0, 4, 7], 0.34], [0.34, [0, 4, 7], 0.34], [0.68, [5, 9, 12], 0.34], [1.02, [7, 11, 14, 19], 1.6],
    ];
    for (const [at, notes, length] of chords) {
      for (const semitones of notes) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = 261.63 * 2 ** (semitones / 12);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(900, now + at);
        filter.frequency.linearRampToValueAtTime(3200, now + at + 0.12);
        const gain = ctx.createGain();
        this.envelope(gain, now + at, 0.03, length * 0.6, 0.4, 0.09);
        osc.connect(filter).connect(gain);
        osc.start(now + at);
        osc.stop(now + at + length + 0.6);
        this.out(gain, 0.5);
      }
    }
  }

  sparkle(count = 10) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let index = 0; index < count; index += 1) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 1800 + Math.random() * 3200;
      const gain = ctx.createGain();
      const at = now + index * 0.06 + Math.random() * 0.04;
      this.envelope(gain, at, 0.002, 0.01, 0.25, 0.08);
      osc.connect(gain);
      osc.start(at);
      osc.stop(at + 0.4);
      this.out(gain, 0.5);
    }
  }

  applause(duration = 4) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (this.files.applause) {
      const source = ctx.createBufferSource();
      source.buffer = this.files.applause;
      const gain = ctx.createGain();
      this.envelope(gain, now, 0.3, duration, 1.5, 0.7);
      source.connect(gain);
      source.start(now);
      source.stop(now + duration + 2);
      this.out(gain, 0.2);
      return;
    }
    // Aplausos sintetizados: muitas palmas curtas de ruído filtrado.
    const claps = Math.floor(duration * 55);
    for (let index = 0; index < claps; index += 1) {
      const at = now + Math.random() * duration;
      const swell = Math.sin((Math.min(1, (at - now) / duration)) * Math.PI) ** 0.6;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1200 + Math.random() * 2600;
      filter.Q.value = 0.9;
      const gain = ctx.createGain();
      this.envelope(gain, at, 0.002, 0.006, 0.05 + Math.random() * 0.04, 0.05 + 0.1 * swell);
      this.noiseSource(at, 0.12).connect(filter).connect(gain);
      this.out(gain, 0.35);
    }
  }

  startMusic() {
    const ctx = this.ctx;
    if (!ctx || this.musicNodes.length || this.musicSource) return;
    const now = ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(0.0001, now);
    this.musicGain.gain.linearRampToValueAtTime(0.5, now + 3);

    if (this.files.music) {
      const source = ctx.createBufferSource();
      source.buffer = this.files.music;
      source.loop = true;
      source.connect(this.musicGain);
      source.start(now);
      this.musicSource = source;
      return;
    }

    // Trilha sintetizada: pad grave em Dó menor com pulso suave.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 380;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start(now);
    filter.connect(this.musicGain);
    this.musicNodes.push(filter, lfo, lfoGain);
    for (const semitones of [-24, -17, -12, -5, 0, 3]) {
      for (const detune of [-8, 8]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = 261.63 * 2 ** (semitones / 12);
        osc.detune.value = detune;
        const gain = ctx.createGain();
        gain.gain.value = 0.035;
        osc.connect(gain).connect(filter);
        osc.start(now);
        this.musicNodes.push(osc, gain);
      }
    }
    const pulse = ctx.createOscillator();
    pulse.type = 'sine';
    pulse.frequency.value = 65.41;
    const pulseGain = ctx.createGain();
    const beat = ctx.createOscillator();
    beat.frequency.value = 1.1;
    const beatDepth = ctx.createGain();
    beatDepth.gain.value = 0.12;
    pulseGain.gain.value = 0.16;
    beat.connect(beatDepth).connect(pulseGain.gain);
    pulse.connect(pulseGain).connect(this.musicGain);
    pulse.start(now);
    beat.start(now);
    this.musicNodes.push(pulse, pulseGain, beat, beatDepth);
  }

  stopMusic() {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(0.0001, now, 0.4);
    const nodes = this.musicNodes;
    const source = this.musicSource;
    this.musicNodes = [];
    this.musicSource = null;
    window.setTimeout(() => {
      for (const node of nodes) {
        try { (node as OscillatorNode).stop?.(); } catch { /* já parado */ }
        node.disconnect();
      }
      try { source?.stop(); } catch { /* já parado */ }
    }, 2200);
  }
}
