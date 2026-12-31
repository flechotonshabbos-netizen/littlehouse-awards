// Motor de partículas em canvas: fogos, confete, faíscas, ondas de choque e chuva de emojis.
type Particle = {
  x: number; y: number; vx: number; vy: number; life: number; max: number; size: number;
  color: string; gravity: number; drag: number; shape: 'dot' | 'rect' | 'streak' | 'emoji';
  spin: number; angle: number; text?: string;
};
type Ring = { x: number; y: number; radius: number; speed: number; life: number; max: number; color: string; width: number };
type Rocket = { x: number; y: number; vx: number; vy: number; targetY: number; color: string; big: boolean };

const palette = ['#f4ce85', '#e3b96f', '#fff2c9', '#ffffff', '#f2a65a', '#ffd166'];
const confettiColors = ['#f4ce85', '#e3b96f', '#ffffff', '#ff6b6b', '#4ecdc4', '#a78bfa', '#ffd166', '#ff8fab'];

export class FxEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private particles: Particle[] = [];
  private rings: Ring[] = [];
  private rockets: Rocket[] = [];
  private raf = 0;
  private last = 0;
  private width = 0;
  private height = 0;
  private dpr = 1;
  paused = false;
  enabled = true;
  onShake: (power: number) => void = () => {};
  onFlash: (power: number) => void = () => {};
  private readonly maxParticles = 1800;

  attach(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', this.resize);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    return () => {
      cancelAnimationFrame(this.raf);
      window.removeEventListener('resize', this.resize);
    };
  }

  private resize = () => {
    if (!this.canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.ctx?.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  clear() {
    this.particles = [];
    this.rings = [];
    this.rockets = [];
  }

  private add(particle: Particle) {
    if (this.particles.length >= this.maxParticles) this.particles.shift();
    this.particles.push(particle);
  }

  // Posições em fração da tela (0 a 1).
  burst(fx: number, fy: number, count = 90, power = 1, colors = palette) {
    if (!this.enabled) return;
    const x = fx * this.width;
    const y = fy * this.height;
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (Math.random() ** 0.6) * 9 * power + 1;
      this.add({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0, max: 0.9 + Math.random() * 0.9,
        size: 1.5 + Math.random() * 3, color: colors[Math.floor(Math.random() * colors.length)], gravity: 0.08, drag: 0.985,
        shape: 'dot', spin: 0, angle: 0,
      });
    }
  }

  firework(fx = Math.random() * 0.8 + 0.1, targetY = Math.random() * 0.3 + 0.12, big = false) {
    if (!this.enabled) return;
    this.rockets.push({
      x: fx * this.width, y: this.height, vx: (Math.random() - 0.5) * 1.2, vy: -(this.height * 0.019 + Math.random() * 3),
      targetY: targetY * this.height, color: palette[Math.floor(Math.random() * palette.length)], big,
    });
  }

  fireworksShow(count: number, spreadMs = 220, big = false) {
    if (!this.enabled) return;
    for (let index = 0; index < count; index += 1) {
      window.setTimeout(() => this.firework(undefined, undefined, big), index * spreadMs + Math.random() * 120);
    }
  }

  confetti(count = 160, fromTop = true) {
    if (!this.enabled) return;
    for (let index = 0; index < count; index += 1) {
      const side = index % 2 === 0;
      this.add({
        x: fromTop ? Math.random() * this.width : side ? 0 : this.width,
        y: fromTop ? -20 - Math.random() * 120 : this.height * (0.55 + Math.random() * 0.3),
        vx: fromTop ? (Math.random() - 0.5) * 3 : (side ? 1 : -1) * (6 + Math.random() * 9),
        vy: fromTop ? 2 + Math.random() * 4 : -(8 + Math.random() * 11), life: 0, max: 4 + Math.random() * 3,
        size: 6 + Math.random() * 7, color: confettiColors[Math.floor(Math.random() * confettiColors.length)],
        gravity: 0.14, drag: 0.992, shape: 'rect', spin: (Math.random() - 0.5) * 0.4, angle: Math.random() * 6,
      });
    }
  }

  sparks(fx: number, fy: number, count = 40) {
    if (!this.enabled) return;
    const x = fx * this.width;
    const y = fy * this.height;
    for (let index = 0; index < count; index += 1) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const speed = 5 + Math.random() * 10;
      this.add({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0, max: 0.6 + Math.random() * 0.6,
        size: 2 + Math.random() * 2, color: '#ffe8a8', gravity: 0.22, drag: 0.98, shape: 'streak', spin: 0, angle: 0,
      });
    }
  }

  shockwave(fx = 0.5, fy = 0.5, color = '#f4ce85', big = false) {
    if (!this.enabled) return;
    this.rings.push({ x: fx * this.width, y: fy * this.height, radius: 10, speed: big ? 26 : 16, life: 0, max: big ? 1.3 : 0.9, color, width: big ? 8 : 5 });
    this.rings.push({ x: fx * this.width, y: fy * this.height, radius: 4, speed: big ? 17 : 10, life: 0, max: big ? 1.6 : 1.1, color: '#ffffff', width: 2 });
  }

  emojiRain(emojis: string[], count = 40) {
    if (!this.enabled || !emojis.length) return;
    for (let index = 0; index < count; index += 1) {
      window.setTimeout(() => {
        this.add({
          x: Math.random() * this.width, y: -40, vx: (Math.random() - 0.5) * 1.5, vy: 2.5 + Math.random() * 4, life: 0,
          max: 7, size: 28 + Math.random() * 34, color: '#fff', gravity: 0.02, drag: 1, shape: 'emoji',
          spin: (Math.random() - 0.5) * 0.06, angle: Math.random() * 6, text: emojis[Math.floor(Math.random() * emojis.length)],
        });
      }, index * 90 + Math.random() * 80);
    }
  }

  // Explosão radial de emojis a partir de um ponto (fração da tela).
  emojiBurst(fx: number, fy: number, emojis: string[], count = 18, power = 1) {
    if (!this.enabled || !emojis.length) return;
    const x = fx * this.width;
    const y = fy * this.height;
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2 + Math.random() * 0.4;
      const speed = (4 + Math.random() * 7) * power;
      this.add({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 2, life: 0, max: 1.6 + Math.random() * 0.8,
        size: 26 + Math.random() * 30, color: '#fff', gravity: 0.12, drag: 0.975, shape: 'emoji',
        spin: (Math.random() - 0.5) * 0.12, angle: Math.random() * 6, text: emojis[index % emojis.length],
      });
    }
  }

  shake(power = 1) {
    if (this.enabled) this.onShake(power);
  }

  flash(power = 1) {
    if (this.enabled) this.onFlash(power);
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.width, this.height);
    if (this.paused) {
      this.draw(ctx);
      return;
    }
    const step = dt * 60;

    for (let index = this.rockets.length - 1; index >= 0; index -= 1) {
      const rocket = this.rockets[index];
      rocket.x += rocket.vx * step;
      rocket.y += rocket.vy * step;
      rocket.vy += 0.05 * step;
      this.add({
        x: rocket.x, y: rocket.y, vx: (Math.random() - 0.5) * 0.4, vy: 0.6, life: 0, max: 0.45, size: 2,
        color: '#ffe8a8', gravity: 0.02, drag: 0.98, shape: 'dot', spin: 0, angle: 0,
      });
      if (rocket.y <= rocket.targetY || rocket.vy >= -1) {
        const count = rocket.big ? 190 : 110;
        const colors = [rocket.color, '#ffffff', '#fff2c9'];
        for (let spark = 0; spark < count; spark += 1) {
          const angle = (spark / count) * Math.PI * 2 + Math.random() * 0.1;
          const speed = (rocket.big ? 8 : 6) * (0.45 + Math.random() * 0.75);
          this.add({
            x: rocket.x, y: rocket.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0,
            max: 1.2 + Math.random() * 0.9, size: 2 + Math.random() * 2.2, color: colors[spark % colors.length],
            gravity: 0.07, drag: 0.972, shape: 'dot', spin: 0, angle: 0,
          });
        }
        this.rings.push({ x: rocket.x, y: rocket.y, radius: 4, speed: 9, life: 0, max: 0.45, color: rocket.color, width: 2 });
        this.onFlash(0.18);
        this.rockets.splice(index, 1);
      }
    }

    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index];
      particle.life += dt;
      if (particle.life >= particle.max || particle.y > this.height + 80) {
        this.particles.splice(index, 1);
        continue;
      }
      particle.vx *= particle.drag ** step;
      particle.vy = particle.vy * particle.drag ** step + particle.gravity * step;
      particle.x += particle.vx * step;
      particle.y += particle.vy * step;
      particle.angle += particle.spin * step;
    }
    for (let index = this.rings.length - 1; index >= 0; index -= 1) {
      const ring = this.rings[index];
      ring.life += dt;
      ring.radius += ring.speed * step;
      if (ring.life >= ring.max) this.rings.splice(index, 1);
    }
    this.draw(ctx);
  };

  private draw(ctx: CanvasRenderingContext2D) {
    ctx.globalCompositeOperation = 'lighter';
    for (const ring of this.rings) {
      ctx.globalAlpha = Math.max(0, 1 - ring.life / ring.max);
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.width * (1 - ring.life / ring.max) + 0.5;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const particle of this.particles) {
      const fade = Math.max(0, 1 - particle.life / particle.max);
      ctx.globalAlpha = particle.shape === 'rect' || particle.shape === 'emoji' ? Math.min(1, fade * 3) : fade;
      if (particle.shape === 'emoji') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.font = `${particle.size}px serif`;
        ctx.save();
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.angle * 0.3);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(particle.text ?? '', 0, 0);
        ctx.restore();
        ctx.globalCompositeOperation = 'lighter';
        continue;
      }
      ctx.fillStyle = particle.color;
      if (particle.shape === 'rect') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.save();
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.angle);
        ctx.scale(1, Math.abs(Math.cos(particle.angle * 1.7)) + 0.15);
        ctx.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
        ctx.restore();
        ctx.globalCompositeOperation = 'lighter';
      } else if (particle.shape === 'streak') {
        ctx.strokeStyle = particle.color;
        ctx.lineWidth = particle.size;
        ctx.beginPath();
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(particle.x - particle.vx * 2.2, particle.y - particle.vy * 2.2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size * (0.5 + fade * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
