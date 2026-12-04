/**
 * Фиксированный шаг симуляции + интерполяция рендера.
 * На 60 Гц и на 120 Гц игра ощущается одинаково, а физика не зависит от FPS.
 */
export class FixedLoop {
  private acc = 0
  private last = 0
  private raf = 0
  private running = false

  constructor(
    private readonly step: number,
    private readonly update: (dt: number) => void,
    private readonly render: (alpha: number) => void,
    private readonly maxSteps = 6,
  ) {}

  start(): void {
    if (this.running) return
    this.running = true
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }

  pause(): void {
    this.running = false
    cancelAnimationFrame(this.raf)
  }

  resume(): void {
    if (this.running) return
    this.running = true
    this.acc = 0
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }

  private tick = (now: number): void => {
    if (!this.running) return
    this.raf = requestAnimationFrame(this.tick)

    let dt = (now - this.last) / 1000
    this.last = now
    if (!Number.isFinite(dt) || dt < 0) dt = 0
    if (dt > 0.25) dt = 0.25
    this.acc += dt

    let steps = 0
    while (this.acc >= this.step && steps < this.maxSteps) {
      this.update(this.step)
      this.acc -= this.step
      steps += 1
    }
    // Если не успели — не копим долг, иначе игра «догоняет» рывком.
    if (steps === this.maxSteps) this.acc = 0

    this.render(Math.min(this.acc / this.step, 1))
  }
}
