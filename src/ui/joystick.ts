/**
 * Плавающий виртуальный стик: база появляется под пальцем в любом месте экрана.
 * Так же работает мышью на ПК — удобно тестировать.
 */
export class Joystick {
  active = false
  ox = 0
  oy = 0
  kx = 0
  ky = 0
  readonly radius = 60
  vector = { x: 0, y: 0 }

  private pointerId: number | null = null
  private readonly deadzone = 0.16

  start(pointerId: number, x: number, y: number): void {
    this.pointerId = pointerId
    this.active = true
    this.ox = x
    this.oy = y
    this.kx = x
    this.ky = y
    this.vector.x = 0
    this.vector.y = 0
  }

  move(pointerId: number, x: number, y: number): void {
    if (!this.active || pointerId !== this.pointerId) return

    const dx = x - this.ox
    const dy = y - this.oy
    const len = Math.hypot(dx, dy)
    const max = this.radius
    const clamped = Math.min(len, max)

    if (len > 0.0001) {
      this.kx = this.ox + (dx / len) * clamped
      this.ky = this.oy + (dy / len) * clamped
    } else {
      this.kx = this.ox
      this.ky = this.oy
    }

    const m = Math.min(len / max, 1)
    if (m < this.deadzone || len < 0.0001) {
      this.vector.x = 0
      this.vector.y = 0
      return
    }

    this.vector.x = dx / len
    this.vector.y = dy / len
  }

  end(pointerId: number): void {
    if (pointerId !== this.pointerId) return
    this.reset()
  }

  reset(): void {
    this.active = false
    this.pointerId = null
    this.vector.x = 0
    this.vector.y = 0
  }
}
