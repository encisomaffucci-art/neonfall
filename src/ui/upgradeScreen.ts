import { clamp, TAU } from '../core/math'
import type { UpgradeDef, UpgradeIcon } from '../game/upgrades'
import type { Viewport } from '../render/canvas'
import { roundRect } from '../render/draw'

export interface UpgradeCard {
  def: UpgradeDef
  x: number
  y: number
  w: number
  h: number
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

export function layoutUpgradeCards(
  view: Viewport,
  choices: UpgradeDef[],
): UpgradeCard[] {
  const { w, h } = view
  const cardW = Math.min(w - 36, 420)
  const cardH = clamp(h * 0.13, 86, 112)
  const gap = 14
  const total = choices.length * cardH + Math.max(0, choices.length - 1) * gap
  const startY = Math.max(h * 0.23, (h - total) / 2)

  return choices.map((def, index) => ({
    def,
    x: (w - cardW) / 2,
    y: startY + index * (cardH + gap),
    w: cardW,
    h: cardH,
  }))
}

export function hitTestUpgrade(
  cards: UpgradeCard[],
  x: number,
  y: number,
): UpgradeDef | null {
  for (const card of cards) {
    if (x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) {
      return card.def
    }
  }
  return null
}

export function drawUpgradeScreen(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  cards: UpgradeCard[],
  owned: Record<string, number>,
  pulse: number,
  room: number,
): void {
  const { w, h, safe } = view

  ctx.save()
  ctx.fillStyle = 'rgba(5,8,14,0.95)'
  ctx.fillRect(0, 0, w, h)

  ctx.textAlign = 'center'
  ctx.font = `700 10px ${FONT}`
  ctx.fillStyle = 'rgba(120,220,255,0.6)'
  ctx.fillText(`КОМНАТА ${room} ЗАЧИЩЕНА`, w / 2, h * 0.115)

  ctx.font = `800 ${Math.min(21, w * 0.055)}px ${FONT}`
  ctx.fillStyle = '#eafcff'
  ctx.fillText('ВЫБЕРИ УЛУЧШЕНИЕ', w / 2, h * 0.155)

  for (const card of cards) {
    drawCard(ctx, card, owned[card.def.id] ?? 0)
  }

  ctx.textAlign = 'center'
  ctx.globalAlpha = 0.45 + 0.55 * pulse
  ctx.font = `600 13px ${FONT}`
  ctx.fillStyle = '#a8f0ff'
  ctx.fillText('Коснись карты', w / 2, h - safe.bottom - 42)
  ctx.globalAlpha = 1
  ctx.restore()
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  card: UpgradeCard,
  owned: number,
): void {
  const { def } = card

  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 14
  ctx.shadowOffsetY = 5
  roundRect(ctx, card.x, card.y, card.w, card.h, 16)
  ctx.fillStyle = 'rgba(17,25,39,0.97)'
  ctx.fill()
  ctx.restore()

  roundRect(ctx, card.x + 1, card.y + 1, card.w - 2, card.h - 2, 15)
  ctx.strokeStyle = hexToRgba(def.color, 0.45)
  ctx.lineWidth = 1.5
  ctx.stroke()

  const cy = card.y + card.h / 2
  const iconX = card.x + 46

  ctx.beginPath()
  ctx.arc(iconX, cy, 27, 0, TAU)
  ctx.fillStyle = hexToRgba(def.color, 0.13)
  ctx.fill()
  drawGlyph(ctx, def.icon, iconX, cy, 19, def.color)

  ctx.textAlign = 'left'
  ctx.font = `700 8px ${FONT}`
  ctx.fillStyle =
    def.group === 'element'
      ? hexToRgba(def.color, 0.9)
      : 'rgba(150,180,215,0.5)'
  ctx.fillText(
    def.group === 'weapon' ? 'ОРУЖИЕ' : def.group === 'element' ? 'СТИХИЯ' : 'ГЕРОЙ',
    card.x + 88,
    card.y + 15,
  )

  ctx.font = `700 16px ${FONT}`
  ctx.fillStyle = '#eaf6ff'
  ctx.fillText(def.name, card.x + 88, cy - 18)

  ctx.font = `500 12px ${FONT}`
  ctx.fillStyle = 'rgba(182,206,232,0.78)'
  const lines = wrapText(ctx, def.desc, card.w - 106)
  lines.slice(0, 2).forEach((line, index) => {
    ctx.fillText(line, card.x + 88, cy + 7 + index * 16)
  })

  if (def.max > 1) {
    ctx.textAlign = 'right'
    ctx.font = `700 10px ${FONT}`
    ctx.fillStyle = hexToRgba(def.color, 0.85)
    ctx.fillText(`${owned}/${def.max}`, card.x + card.w - 14, card.y + 15)
  }
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(' ')
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

function hexToRgba(hex: string, alpha: number): string {
  const value = hex.replace('#', '')
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

export function drawGlyph(
  ctx: CanvasRenderingContext2D,
  icon: UpgradeIcon,
  cx: number,
  cy: number,
  s: number,
  color: string,
): void {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  switch (icon) {
    case 'arrow':
      ctx.beginPath()
      ctx.moveTo(0, s * 0.85)
      ctx.lineTo(0, -s * 0.35)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-s * 0.55, -s * 0.15)
      ctx.lineTo(0, -s * 0.9)
      ctx.lineTo(s * 0.55, -s * 0.15)
      ctx.closePath()
      ctx.fill()
      break
    case 'chevrons':
      for (const dy of [-0.2, 0.42]) {
        ctx.beginPath()
        ctx.moveTo(-s * 0.62, dy * s + s * 0.35)
        ctx.lineTo(0, dy * s - s * 0.25)
        ctx.lineTo(s * 0.62, dy * s + s * 0.35)
        ctx.stroke()
      }
      break
    case 'arrows':
      for (const dx of [-s * 0.62, 0, s * 0.62]) {
        ctx.beginPath()
        ctx.moveTo(dx, s * 0.85)
        ctx.lineTo(dx, -s * 0.15)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(dx - s * 0.26, 0)
        ctx.lineTo(dx, -s * 0.5)
        ctx.lineTo(dx + s * 0.26, 0)
        ctx.closePath()
        ctx.fill()
      }
      break
    case 'fan':
      for (const spread of [-0.5, 0, 0.5]) {
        ctx.save()
        ctx.rotate(spread)
        ctx.beginPath()
        ctx.moveTo(0, s * 0.8)
        ctx.lineTo(0, -s * 0.2)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(-s * 0.26, 0)
        ctx.lineTo(0, -s * 0.55)
        ctx.lineTo(s * 0.26, 0)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
      break
    case 'pierce':
      ctx.beginPath()
      ctx.arc(0, 0, s * 0.5, 0, TAU)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-s, 0)
      ctx.lineTo(s * 0.7, 0)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(s * 0.3, -s * 0.3)
      ctx.lineTo(s * 0.9, 0)
      ctx.lineTo(s * 0.3, s * 0.3)
      ctx.closePath()
      ctx.fill()
      break
    case 'star':
    case 'burst': {
      const points = icon === 'star' ? 5 : 8
      const inner = icon === 'star' ? 0.45 : 0.55
      ctx.beginPath()
      for (let i = 0; i < points * 2; i += 1) {
        const angle = -Math.PI / 2 + (i * Math.PI) / points
        const radius = i % 2 === 0 ? s * 0.95 : s * inner
        const x = Math.cos(angle) * radius
        const y = Math.sin(angle) * radius
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fill()
      break
    }
    case 'bolt':
      ctx.beginPath()
      ctx.moveTo(-s * 0.2, -s)
      ctx.lineTo(s * 0.55, -s * 0.1)
      ctx.lineTo(0, -s * 0.1)
      ctx.lineTo(s * 0.2, s)
      ctx.lineTo(-s * 0.55, s * 0.1)
      ctx.lineTo(0, s * 0.1)
      ctx.closePath()
      ctx.fill()
      break
    case 'heart':
      ctx.beginPath()
      ctx.moveTo(0, s * 0.8)
      ctx.bezierCurveTo(-s * 1.1, -s * 0.05, -s * 0.55, -s * 0.95, 0, -s * 0.35)
      ctx.bezierCurveTo(s * 0.55, -s * 0.95, s * 1.1, -s * 0.05, 0, s * 0.8)
      ctx.fill()
      break
    case 'drop':
      ctx.beginPath()
      ctx.moveTo(0, -s * 0.95)
      ctx.quadraticCurveTo(s * 0.8, 0, s * 0.5, s * 0.4)
      ctx.arc(0, s * 0.4, s * 0.5, 0, Math.PI)
      ctx.quadraticCurveTo(-s * 0.8, 0, 0, -s * 0.95)
      ctx.fill()
      break
    case 'snow':
      for (let i = 0; i < 3; i += 1) {
        const angle = (i * Math.PI) / 3 + Math.PI / 2
        ctx.beginPath()
        ctx.moveTo(Math.cos(angle) * s * 0.9, Math.sin(angle) * s * 0.9)
        ctx.lineTo(-Math.cos(angle) * s * 0.9, -Math.sin(angle) * s * 0.9)
        ctx.stroke()
      }
      break
    case 'flame':
      ctx.beginPath()
      ctx.moveTo(0, s * 0.95)
      ctx.bezierCurveTo(-s * 0.95, s * 0.2, -s * 0.25, -s * 0.45, s * 0.05, -s * 0.95)
      ctx.bezierCurveTo(s * 0.2, -s * 0.35, s * 0.85, -s * 0.1, s * 0.55, s * 0.45)
      ctx.bezierCurveTo(s * 0.4, s * 0.8, s * 0.15, s * 0.85, 0, s * 0.95)
      ctx.fill()
      break
    case 'poison':
      ctx.beginPath()
      ctx.arc(0, s * 0.15, s * 0.58, 0, TAU)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(-s * 0.62, -s * 0.35, s * 0.2, 0, TAU)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(s * 0.55, -s * 0.5, s * 0.14, 0, TAU)
      ctx.fill()
      break
    case 'chain':
      ctx.beginPath()
      ctx.moveTo(-s * 0.85, -s * 0.7)
      ctx.lineTo(-s * 0.2, -s * 0.15)
      ctx.lineTo(s * 0.25, -s * 0.6)
      ctx.lineTo(s * 0.8, s * 0.15)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(s * 0.8, s * 0.15)
      ctx.lineTo(s * 0.35, s * 0.15)
      ctx.lineTo(s * 0.55, s * 0.6)
      ctx.stroke()
      break
    case 'orbit':
      ctx.beginPath()
      ctx.ellipse(0, 0, s * 0.95, s * 0.5, -0.5, 0, TAU)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(-s * 0.62, s * 0.42, s * 0.16, 0, TAU)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(s * 0.62, -s * 0.42, s * 0.16, 0, TAU)
      ctx.fill()
      break
    case 'double':
      ctx.beginPath()
      ctx.moveTo(0, s * 0.05)
      ctx.lineTo(0, -s * 0.9)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-s * 0.4, -s * 0.42)
      ctx.lineTo(0, -s * 0.95)
      ctx.lineTo(s * 0.4, -s * 0.42)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(0, -s * 0.05)
      ctx.lineTo(0, s * 0.9)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-s * 0.4, s * 0.42)
      ctx.lineTo(0, s * 0.95)
      ctx.lineTo(s * 0.4, s * 0.42)
      ctx.closePath()
      ctx.fill()
      break
  }

  ctx.restore()
}
