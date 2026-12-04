import { readSafeArea, type Insets } from '../core/safeArea'

export interface Viewport {
  w: number
  h: number
  dpr: number
  safe: Insets
}

export interface Surface {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  view: Viewport
  resize: () => void
}

/**
 * Canvas на весь экран с учётом Retina.
 * Логические координаты — CSS-пиксели, поэтому вёрстка и тач-зоны одинаковы
 * на всех телефонах, а DPR даёт резкую картинку.
 */
export function setupCanvas(parent: HTMLElement): Surface {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true })
  if (!ctx) throw new Error('Canvas 2D не поддерживается')
  parent.appendChild(canvas)

  const view: Viewport = { w: 0, h: 0, dpr: 1, safe: readSafeArea() }

  const resize = (): void => {
    // Размер берём у контейнера (position: fixed; inset: 0) — он совпадает
    // с видимой областью и на iPhone, и в десктопном браузере.
    const rect = parent.getBoundingClientRect()
    const w = Math.max(240, Math.round(rect.width || window.innerWidth))
    const h = Math.max(320, Math.round(rect.height || window.innerHeight))
    // 2x достаточно для резкости; 3x на iPhone только греет телефон.
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    view.w = w
    view.h = h
    view.dpr = dpr
    view.safe = readSafeArea()

    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    canvas.style.width = `${w}px`
    canvas.style.height = `${h}px`

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.textBaseline = 'middle'
  }

  return { canvas, ctx, view, resize }
}
