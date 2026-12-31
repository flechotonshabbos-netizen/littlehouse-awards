// Motor de áudio da apresentação: efeitos pontuais sintetizados com Web Audio
// e uma música de fundo sempre tocando baixinho, com uma leve abaixada nos resultados.
// Sem sons crescentes (risers, rufares, escalas subindo).

// Volume da música: baixo o bastante para os efeitos aparecerem por cima.
const musicLevel = 0.3;
const duckedLevel = 0.2;

export class CinemaAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private fx!: GainNode;
  private reverb!: ConvolverNode;
  private noise!: AudioBuffer;
  private muted = false;
  private music: HTMLAudioElement | null = null;
  private musicGain: GainNode | null = null;
  private duckUntil = 0;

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
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }

  // Música de fundo em loop, ligada ao mesmo master (o botão de som também a silencia).
  startMusic(src: string) {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.music) {
      const music = new Audio(src);
      music.loop = true;
      music.preload = 'auto';
      this.music = music;
      this.musicGain = ctx.createGain();
      ctx.createMediaElementSource(music).connect(this.musicGain).connect(this.master);
    }
    const gain = this.musicGain!.gain;
    const now = ctx.currentTime;
    this.duckUntil = 0;
    gain.cancelScheduledValues(now);
    // Já tocando (ex.: "Rever apresentação"): segue a música sem recomeçar.
    if (!this.music.paused) {
      gain.setValueAtTime(gain.value, now);
      gain.linearRampToValueAtTime(musicLevel, now + 0.5);
      return;
    }
    gain.setValueAtTime(0.0001, now);
    gain.linearRampToValueAtTime(musicLevel, now + 2.5);
    void this.music.play().catch(() => {});
  }

  // Abaixa a música por `hold` segundos (resultados sendo revelados) e volta devagar.
  duck(hold = 3) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const now = ctx.currentTime;
    const gain = this.musicGain.gain;
    const wasDucked = this.duckUntil > now;
    this.duckUntil = Math.max(this.duckUntil, now + hold);
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    if (!wasDucked) gain.linearRampToValueAtTime(duckedLevel, now + 0.4);
    else gain.linearRampToValueAtTime(duckedLevel, now + 0.05);
    gain.setValueAtTime(duckedLevel, this.duckUntil);
    gain.linearRampToValueAtTime(musicLevel, this.duckUntil + 1.6);
  }

  private stopMusic() {
    const ctx = this.ctx;
    if (!ctx || !this.music || !this.musicGain) return;
    const music = this.music;
    const now = ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
    this.musicGain.gain.linearRampToValueAtTime(0.0001, now + 0.6);
    window.setTimeout(() => music.pause(), 650);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }

  pause() {
    void this.ctx?.suspend();
    this.music?.pause();
  }

  resume() {
    void this.ctx?.resume();
    if (this.music && this.musicGain && this.musicGain.gain.value > 0.001) void this.music.play().catch(() => {});
  }

  stopAll() {
    // Os efeitos são curtos; só a música precisa parar (ao sair da página).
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

  whoosh(duration = 0.9, _rising = false, volume = 0.5) {
    const rising = false;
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
    osc.frequency.value = 600 * 2 ** (pitch / 12);
    const gain = ctx.createGain();
    this.envelope(gain, now, 0.003, 0.02, 0.12, 0.3);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.25);
    this.out(gain, 0.3);
  }

  chime(notes: number[] = [0, 4, 7, 12], _spacing = 0, volume = 0.22) {
    const spacing = 0;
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
    this.duck(4);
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
      const at = now + Math.random() * 0.5;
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
    // Aplausos sintetizados: muitas palmas curtas de ruído filtrado.
    const claps = Math.floor(duration * 55);
    for (let index = 0; index < claps; index += 1) {
      const at = now + Math.random() * duration;
      const swell = 0.7;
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
  // ---- Efeitos do Queridômetro e das Ações da casa (curtos, sem crescendo).

  private tone(type: OscillatorType, from: number, to: number, start: number, length: number, peak: number, wet = 0.25) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, start + length);
    const gain = ctx.createGain();
    this.envelope(gain, start, 0.004, length * 0.2, length * 0.8, peak);
    osc.connect(gain);
    osc.start(start);
    osc.stop(start + length + 0.1);
    this.out(gain, wet);
  }

  private hiss(start: number, length: number, peak: number, type: BiquadFilterType, frequency: number, q = 0.8, wet = 0.2) {
    const ctx = this.ctx!;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    this.envelope(gain, start, 0.002, length * 0.15, length * 0.85, peak);
    this.noiseSource(start, length + 0.05).connect(filter).connect(gain);
    this.out(gain, wet);
  }

  heartbeat(volume = 0.8) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone('sine', 90, 42, now, 0.22, volume, 0.15);
    this.tone('sine', 80, 38, now + 0.24, 0.26, volume * 0.75, 0.15);
  }

  slap(power = 1) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    this.hiss(now, 0.09, 0.9 * power, 'highpass', 1400, 0.7, 0.35);
    this.hiss(now, 0.16, 0.5 * power, 'bandpass', 2400, 1.2, 0.3);
    this.tone('sine', 220, 90, now, 0.12, 0.45 * power, 0.2);
  }

  kiss() {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    // "Smack": estalo curto com um sopro que desce.
    this.hiss(now, 0.05, 0.5, 'bandpass', 3200, 2.5, 0.2);
    this.tone('sine', 1500, 520, now + 0.03, 0.18, 0.18, 0.4);
  }

  boing() {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.5);
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 14;
    const depth = ctx.createGain();
    depth.gain.value = 30;
    wobble.connect(depth).connect(osc.frequency);
    const gain = ctx.createGain();
    this.envelope(gain, now, 0.005, 0.05, 0.5, 0.35);
    osc.connect(gain);
    osc.start(now); wobble.start(now);
    osc.stop(now + 0.65); wobble.stop(now + 0.65);
    this.out(gain, 0.25);
  }

  beep(length = 0.7) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 1000;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.01);
    gain.gain.setValueAtTime(0.22, now + length);
    gain.gain.linearRampToValueAtTime(0.0001, now + length + 0.02);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + length + 0.05);
    this.out(gain, 0);
  }

  snakeHiss() {
    const ctx = this.ctx;
    if (!ctx) return;
    this.hiss(ctx.currentTime, 0.9, 0.22, 'highpass', 5200, 0.6, 0.25);
  }

  crunch() {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let index = 0; index < 7; index += 1) {
      this.hiss(now + index * 0.035 + Math.random() * 0.02, 0.04, 0.35, 'bandpass', 1800 + Math.random() * 2400, 1.5, 0.1);
    }
  }

  explosion() {
    const ctx = this.ctx;
    if (!ctx) return;
    this.duck(2.5);
    const now = ctx.currentTime;
    this.impact(1.6);
    this.hiss(now, 1.6, 0.8, 'lowpass', 900, 0.5, 0.6);
  }

  gross() {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    // Gorgolejo: tom grave com vibrato forte e ruído abafado.
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.7);
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 18;
    const depth = ctx.createGain();
    depth.gain.value = 40;
    wobble.connect(depth).connect(osc.frequency);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    const gain = ctx.createGain();
    this.envelope(gain, now, 0.02, 0.3, 0.45, 0.22);
    osc.connect(filter).connect(gain);
    osc.start(now); wobble.start(now);
    osc.stop(now + 0.85); wobble.stop(now + 0.85);
    this.out(gain, 0.2);
    this.hiss(now + 0.1, 0.5, 0.25, 'lowpass', 500, 0.7, 0.2);
  }

  shatter() {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    this.hiss(now, 0.25, 0.6, 'highpass', 3000, 0.8, 0.5);
    for (let index = 0; index < 6; index += 1) {
      this.tone('sine', 2400 + Math.random() * 2600, 1800, now + Math.random() * 0.25, 0.2, 0.06, 0.6);
    }
  }

  shutter() {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    this.hiss(now, 0.03, 0.6, 'highpass', 2500, 0.7, 0.1);
    this.hiss(now + 0.09, 0.05, 0.45, 'bandpass', 1600, 1.4, 0.1);
  }

  swish() {
    const ctx = this.ctx;
    if (!ctx) return;
    this.hiss(ctx.currentTime, 0.22, 0.35, 'bandpass', 2000, 1.1, 0.2);
  }
}
