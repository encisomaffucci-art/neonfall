import { clamp, TAU } from '../core/math'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
}

interface FloatText {
  x: number
  y: number
  vy: number
  life: number
  maxLife: number
  text: string
  color: string
  size: number
}

interface Bolt {
  x1: number
  y1: number
  x2: number
  y2: number
  life: number
  maxLife: number
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

/** Лёгкие визуальные эффекты: искры, взрывы, всплывающие числа урона. */
export class Effects {
  private particles: Particle[] = []
  private texts: FloatText[] = []
  private bolts: Bolt[] = []

  spark(x: number, y: number, color: string, count = 3): void {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * TAU
      const speed = 30 + Math.random() * 120
      const life = 0.18 + Math.random() * 0.12
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: life,
        size: 1.5 + Math.random() * 2,
        color,
      })
    }
    this.trim()
  }

  burst(x: number, y: number, color: string, count = 8): void {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * TAU
      const speed = 50 + Math.random() * 210
      const life = 0.35 + Math.random() * 0.3
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: life,
        size: 2 + Math.random() * 3,
        color,
      })
    }
    this.trim()
  }

  text(x: number, y: number, text: string, color: string, size = 15): void {
    const life = 0.55
    // Небольшой разброс, чтобы залп не рисовал цифры друг на друге.
    const jitterX = (Math.random() - 0.5) * 18
    const jitterY = (Math.random() - 0.5) * 8
    this.texts.push({
      x: x + jitterX,
      y: y + jitterY,
      vy: -46,
      life,
      maxLife: life,
      text,
      color,
      size,
    })
    if (this.texts.length > 24) this.texts.shift()
  }

  addBolt(x1: number, y1: number, x2: number, y2: number): void {
    const life = 0.16
    this.bolts.push({ x1, y1, x2, y2, life, maxLife: life })
    if (this.bolts.length > 20) this.bolts.shift()
  }

  update(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vx *= 0.9
      p.vy *= 0.9
      p.life -= dt
    }
    if (this.particles.length > 0) {
      this.particles = this.particles.filter((p) => p.life > 0)
    }

    for (const t of this.texts) {
      t.y += t.vy * dt
      t.life -= dt
    }
    if (this.texts.length > 0) {
      this.texts = this.texts.filter((t) => t.life > 0)
    }

    for (const bolt of this.bolts) bolt.life -= dt
    if (this.bolts.length > 0) {
      this.bolts = this.bolts.filter((b) => b.life > 0)
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.save()

    for (const bolt of this.bolts) {
      const alpha = clamp(bolt.life / bolt.maxLife, 0, 1)
      const dx = bolt.x2 - bolt.x1
      const dy = bolt.y2 - bolt.y1
      const length = Math.hypot(dx, dy) || 1
      const nx = -dy / length
      const ny = dx / length
      const segments = 6

      ctx.globalAlpha = alpha
      ctx.strokeStyle = 'rgba(170,240,255,0.95)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(bolt.x1, bolt.y1)
      for (let i = 1; i < segments; i += 1) {
        const offset = (Math.random() - 0.5) * 16
        ctx.lineTo(
          bolt.x1 + (dx * i) / segments + nx * offset,
          bolt.y1 + (dy * i) / segments + ny * offset,
        )
      }
      ctx.lineTo(bolt.x2, bolt.y2)
      ctx.stroke()
    }

    for (const p of this.particles) {
      const a = clamp(p.life / p.maxLife, 0, 1)
      ctx.globalAlpha = a
      ctx.fillStyle = `rgb(${p.color})`
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * a), 0, TAU)
      ctx.fill()
    }

    ctx.textAlign = 'center'
    for (const t of this.texts) {
      const a = clamp(t.life / t.maxLife, 0, 1)
      ctx.globalAlpha = a
      ctx.font = `800 ${t.size}px ${FONT}`
      ctx.lineWidth = 3
      ctx.strokeStyle = 'rgba(0,0,0,0.55)'
      ctx.strokeText(t.text, t.x, t.y)
      ctx.fillStyle = `rgb(${t.color})`
      ctx.fillText(t.text, t.x, t.y)
    }
    ctx.restore()
  }

  clear(): void {
    this.particles = []
    this.texts = []
    this.bolts = []
  }

  private trim(): void {
    if (this.particles.length > 260) {
      this.particles.splice(0, this.particles.length - 260)
    }
  }
}
