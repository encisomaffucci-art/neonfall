export const TAU = Math.PI * 2

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function dist2(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax
  const dy = by - ay
  return dx * dx + dy * dy
}

export function normalize(x: number, y: number): { x: number; y: number; len: number } {
  const len = Math.hypot(x, y)
  if (len < 1e-6) return { x: 0, y: 0, len: 0 }
  return { x: x / len, y: y / len, len }
}
