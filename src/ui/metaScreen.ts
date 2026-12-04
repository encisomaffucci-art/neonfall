import { TAU } from '../core/math'
import {
  CHEST_COST,
  ENERGY_AD_REWARD,
  GOLD_AD_REWARD,
  RELICS,
  RARITY_INFO,
  type ItemDef,
  type LootResult,
  type MetaState,
} from '../game/meta'
import type { Viewport } from '../render/canvas'
import { roundRect } from '../render/draw'
import { drawGlyph } from './upgradeScreen'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface ChestLayout {
  buy: Rect
  ad: Rect
  adGold: Rect
  gear: Rect
  back: Rect
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

export function layoutChests(view: Viewport): ChestLayout {
  const { w, h } = view
  const bw = Math.min(240, w - 56)
  const bottomW = (w - 44) / 2
  return {
    buy: { x: (w - bw) / 2, y: h * 0.255, w: bw, h: 50 },
    ad: { x: (w - bw) / 2, y: h * 0.255 + 58, w: bw, h: 42 },
    adGold: { x: (w - bw) / 2, y: h * 0.255 + 108, w: bw, h: 42 },
    gear: { x: 16, y: h - 84, w: bottomW, h: 46 },
    back: { x: 16 + bottomW + 12, y: h - 84, w: bottomW, h: 46 },
  }
}

export function hitChest(
  layout: ChestLayout,
  x: number,
  y: number,
): 'buy' | 'adChest' | 'adGold' | 'gear' | 'back' | null {
  const inside = (r: Rect): boolean =>
    x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h
  if (inside(layout.buy)) return 'buy'
  if (inside(layout.ad)) return 'adChest'
  if (inside(layout.adGold)) return 'adGold'
  if (inside(layout.gear)) return 'gear'
  if (inside(layout.back)) return 'back'
  return null
}

export function drawChests(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  layout: ChestLayout,
  meta: MetaState,
  pulse: number,
  message: { text: string; alpha: number; color: string } | null,
): void {
  const { w, h } = view

  ctx.save()
  ctx.fillStyle = '#070a10'
  ctx.fillRect(0, 0, w, h)

  ctx.textAlign = 'center'
  ctx.font = `700 10px ${FONT}`
  ctx.fillStyle = 'rgba(120,220,255,0.6)'
  ctx.fillText('СУНДУКИ И КОЛЛЕКЦИЯ', w / 2, h * 0.055)

  ctx.font = `800 ${Math.min(26, w * 0.068)}px ${FONT}`
  ctx.fillStyle = '#eafcff'
  ctx.fillText('СУНДУКИ', w / 2, h * 0.095)

  // Золото.
  const goldY = h * 0.125
  ctx.beginPath()
  ctx.arc(w / 2 - 30, goldY, 6, 0, TAU)
  ctx.fillStyle = '#ffd166'
  ctx.fill()
  ctx.textAlign = 'left'
  ctx.font = `800 18px ${FONT}`
  ctx.fillText(String(meta.gold), w / 2 - 18, goldY)

  drawChest(ctx, w / 2, h * 0.19, pulse)

  const affordable = meta.gold >= CHEST_COST
  drawButton(ctx, layout.buy, `ОТКРЫТЬ · ${CHEST_COST}`, true, affordable, pulse)

  const chestCooldown = Math.max(0, meta.adReadyAt - Date.now())
  drawButton(
    ctx,
    layout.ad,
    chestCooldown > 0
      ? `СУНДУК ЧЕРЕЗ ${formatCooldown(chestCooldown)}`
      : 'СУНДУК ЗА РЕКЛАМУ',
    false,
    chestCooldown <= 0,
    pulse,
  )

  const goldCooldown = Math.max(0, meta.goldAdReadyAt - Date.now())
  drawButton(
    ctx,
    layout.adGold,
    goldCooldown > 0
      ? `+${GOLD_AD_REWARD} ЧЕРЕЗ ${formatCooldown(goldCooldown)}`
      : `+${GOLD_AD_REWARD} ЗОЛОТА ЗА РЕКЛАМУ`,
    false,
    goldCooldown <= 0,
    pulse,
  )

  const owned = RELICS.filter((item) => (meta.items[item.id] ?? 0) > 0).length
  ctx.textAlign = 'center'
  ctx.font = `700 10px ${FONT}`
  ctx.fillStyle = 'rgba(170,205,240,0.55)'
  ctx.fillText(`РЕЛИКВИИ · ${owned}/${RELICS.length}`, w / 2, h * 0.45)

  const tileW = (w - 32 - 10) / 2
  const tileH = Math.min(54, Math.max(40, h * 0.062))
  const gap = 8
  const gridY = h * 0.475

  RELICS.forEach((item, index) => {
    const col = index % 2
    const row = Math.floor(index / 2)
    drawItemTile(
      ctx,
      item,
      meta.items[item.id] ?? 0,
      16 + col * (tileW + 10),
      gridY + row * (tileH + gap),
      tileW,
      tileH,
    )
  })

  drawButton(ctx, layout.gear, 'СНАРЯЖЕНИЕ', false, true, pulse)
  drawButton(ctx, layout.back, 'НАЗАД', false, true, pulse)

  if (message) {
    ctx.globalAlpha = message.alpha
    ctx.textAlign = 'center'
    ctx.font = `700 13px ${FONT}`
    ctx.fillStyle = message.color
    ctx.fillText(message.text, w / 2, layout.back.y - 20)
    ctx.globalAlpha = 1
  }

  ctx.restore()
}

export function drawLoot(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  result: LootResult,
  pulse: number,
  appear: number,
): void {
  const { w, h } = view

  ctx.save()
  ctx.fillStyle = '#070a10'
  ctx.fillRect(0, 0, w, h)

  const progress = Math.max(0, Math.min(1, appear))
  ctx.save()
  ctx.globalAlpha = progress
  ctx.translate(0, (1 - progress) * 16)

  ctx.textAlign = 'center'
  ctx.font = `700 10px ${FONT}`
  ctx.fillStyle = 'rgba(120,220,255,0.6)'
  ctx.fillText('ИЗ СУНДУКА', w / 2, h * 0.1)

  const cardW = Math.min(300, w - 48)
  const cardH = 380
  const cardX = (w - cardW) / 2
  const cardY = h * 0.5 - cardH / 2 - 20

  const color =
    result.kind === 'item'
      ? RARITY_INFO[result.def.rarity].color
      : '#ffd166'

  ctx.save()
  ctx.shadowColor = rgba(color, 0.5)
  ctx.shadowBlur = 28
  roundRect(ctx, cardX, cardY, cardW, cardH, 22)
  ctx.fillStyle = 'rgba(17,25,39,0.98)'
  ctx.fill()
  ctx.restore()

  roundRect(ctx, cardX + 1, cardY + 1, cardW - 2, cardH - 2, 21)
  ctx.strokeStyle = rgba(color, 0.6)
  ctx.lineWidth = 2
  ctx.stroke()

  if (result.kind === 'refund') {
    ctx.textAlign = 'center'
    ctx.font = `700 10px ${FONT}`
    ctx.fillStyle = rgba(color, 0.85)
    ctx.fillText('КОЛЛЕКЦИЯ ПОЛНА', w / 2, cardY + 34)

    ctx.beginPath()
    ctx.arc(w / 2, cardY + 120, 44, 0, TAU)
    ctx.fillStyle = rgba(color, 0.13)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(w / 2, cardY + 120, 20, 0, TAU)
    ctx.fillStyle = color
    ctx.fill()

    ctx.font = `800 20px ${FONT}`
    ctx.fillStyle = '#eafcff'
    ctx.fillText('Всё собрано', w / 2, cardY + 200)

    ctx.font = `700 15px ${FONT}`
    ctx.fillStyle = '#ffd166'
    ctx.fillText(`+${result.amount} золота`, w / 2, cardY + 232)

    ctx.font = `500 11px ${FONT}`
    ctx.fillStyle = 'rgba(180,205,230,0.7)'
    ctx.fillText('Все предметы максимального уровня', w / 2, cardY + 262)
  } else {
    const def = result.def
    const rarity = RARITY_INFO[def.rarity]

    ctx.textAlign = 'center'
    ctx.font = `800 10px ${FONT}`
    ctx.fillStyle = rarity.color
    ctx.fillText(
      `${rarity.label}${def.slot ? (def.slot === 'weapon' ? ' · ОРУЖИЕ' : ' · БРОНЯ') : ''}`,
      w / 2,
      cardY + 32,
    )

    ctx.beginPath()
    ctx.arc(w / 2, cardY + 112, 48, 0, TAU)
    ctx.fillStyle = rgba(def.color, 0.13)
    ctx.fill()
    ctx.strokeStyle = rgba(def.color, 0.5)
    ctx.lineWidth = 1.5
    ctx.stroke()
    drawGlyph(ctx, def.icon, w / 2, cardY + 112, 26, def.color)

    ctx.font = `800 20px ${FONT}`
    ctx.fillStyle = '#eafcff'
    ctx.fillText(def.name, w / 2, cardY + 192)

    ctx.font = `700 15px ${FONT}`
    ctx.fillStyle = def.color
    ctx.fillText(def.bonusText(result.level), w / 2, cardY + 220)

    ctx.font = `700 11px ${FONT}`
    ctx.fillStyle = result.isNew ? '#7dffb0' : 'rgba(180,205,230,0.75)'
    ctx.fillText(
      result.isNew ? 'НОВЫЙ ПРЕДМЕТ' : `УРОВЕНЬ ${result.level}/5`,
      w / 2,
      cardY + 246,
    )

    if (def.note) {
      ctx.font = `500 10px ${FONT}`
      ctx.fillStyle = 'rgba(180,205,230,0.6)'
      ctx.fillText(def.note, w / 2, cardY + 270)
    }
  }

  const btnW = Math.min(200, w - 80)
  const btn = { x: (w - btnW) / 2, y: h * 0.79, w: btnW, h: 48 }
  ctx.restore()

  drawButton(ctx, btn, 'ЗАБРАТЬ', true, true, pulse)

  ctx.textAlign = 'center'
  ctx.font = `500 10px ${FONT}`
  ctx.fillStyle = 'rgba(150,180,210,0.45)'
  ctx.fillText('Коснись экрана, чтобы продолжить', w / 2, h - 40)

  ctx.restore()
}

export function drawAd(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  remaining: number,
  total: number,
  reward: 'chest' | 'gold' | 'energy',
): void {
  const { w, h } = view
  const progress = 1 - Math.max(0, Math.min(1, remaining / total))

  ctx.save()
  ctx.fillStyle = '#05070c'
  ctx.fillRect(0, 0, w, h)

  ctx.textAlign = 'center'
  ctx.font = `800 34px ${FONT}`
  ctx.fillStyle = '#eafcff'
  ctx.fillText('РЕКЛАМА', w / 2, h * 0.34)

  ctx.font = `600 13px ${FONT}`
  ctx.fillStyle = 'rgba(180,210,240,0.7)'
  ctx.fillText(
    reward === 'chest'
      ? 'Награда: сундук'
      : reward === 'gold'
        ? `Награда: +${GOLD_AD_REWARD} золота`
        : `Награда: +${ENERGY_AD_REWARD} энергии`,
    w / 2,
    h * 0.4,
  )

  const barW = Math.min(240, w - 80)
  const barX = (w - barW) / 2
  const barY = h * 0.5
  roundRect(ctx, barX, barY, barW, 8, 4)
  ctx.fillStyle = 'rgba(255,255,255,0.1)'
  ctx.fill()

  if (progress > 0) {
    roundRect(ctx, barX, barY, Math.max(8, barW * progress), 8, 4)
    ctx.fillStyle = '#43e0ff'
    ctx.fill()
  }

  ctx.font = `800 42px ${FONT}`
  ctx.fillStyle = '#9df3ff'
  ctx.fillText(String(Math.max(1, Math.ceil(remaining))), w / 2, h * 0.6)

  ctx.font = `500 10px ${FONT}`
  ctx.fillStyle = 'rgba(150,180,210,0.5)'
  ctx.fillText(
    'Демонстрационная реклама. Настоящий SDK — при упаковке.',
    w / 2,
    h * 0.72,
  )

  ctx.restore()
}

function drawChest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  pulse: number,
): void {
  ctx.save()

  ctx.beginPath()
  ctx.arc(cx, cy, 52, 0, TAU)
  ctx.fillStyle = `rgba(255,209,102,${0.08 + pulse * 0.07})`
  ctx.fill()

  // Корпус.
  roundRect(ctx, cx - 42, cy - 2, 84, 46, 10)
  ctx.fillStyle = '#7a4f2a'
  ctx.fill()
  ctx.strokeStyle = '#e0b25a'
  ctx.lineWidth = 2
  ctx.stroke()

  // Крышка.
  roundRect(ctx, cx - 48, cy - 32, 96, 34, 12)
  ctx.fillStyle = '#96613a'
  ctx.fill()
  ctx.strokeStyle = '#e0b25a'
  ctx.stroke()

  // Полосы.
  ctx.fillStyle = '#e0b25a'
  ctx.fillRect(cx - 42, cy, 84, 4)
  ctx.fillRect(cx - 8, cy - 32, 16, 76)

  // Замок.
  roundRect(ctx, cx - 9, cy + 6, 18, 20, 5)
  ctx.fillStyle = '#ffd166'
  ctx.fill()
  ctx.fillStyle = '#7a4f2a'
  ctx.fillRect(cx - 2, cy + 12, 4, 8)

  ctx.restore()
}

function drawItemTile(
  ctx: CanvasRenderingContext2D,
  def: ItemDef,
  level: number,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const owned = level > 0
  const rarity = RARITY_INFO[def.rarity]
  const cy = y + h / 2

  roundRect(ctx, x, y, w, h, 12)
  ctx.fillStyle = owned ? 'rgba(17,25,39,0.95)' : 'rgba(13,19,30,0.9)'
  ctx.fill()
  ctx.strokeStyle = owned ? rgba(rarity.color, 0.45) : 'rgba(255,255,255,0.06)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(x + 24, cy, 16, 0, TAU)
  ctx.fillStyle = rgba(owned ? rarity.color : '#8a9bb5', 0.12)
  ctx.fill()
  drawGlyph(
    ctx,
    def.icon,
    x + 24,
    cy,
    12,
    owned ? def.color : 'rgba(140,160,185,0.45)',
  )

  ctx.textAlign = 'left'
  ctx.font = `700 10.5px ${FONT}`
  ctx.fillStyle = owned ? '#eaf6ff' : 'rgba(150,170,195,0.5)'
  ctx.fillText(owned ? def.name : '???', x + 46, y + 18)

  ctx.font = `500 8px ${FONT}`
  ctx.fillStyle = 'rgba(180,205,230,0.65)'
  ctx.fillText(owned ? def.bonusText(level) : 'Не найден', x + 46, y + 32)

  for (let i = 0; i < def.maxLevel; i += 1) {
    ctx.beginPath()
    ctx.arc(x + 46 + i * 10, y + 44, 2.2, 0, TAU)
    ctx.fillStyle = i < level ? def.color : 'rgba(255,255,255,0.12)'
    ctx.fill()
  }

  ctx.textAlign = 'right'
  ctx.font = `700 8px ${FONT}`
  ctx.fillStyle = owned ? rgba(rarity.color, 0.8) : 'rgba(150,170,195,0.35)'
  ctx.fillText(owned ? `${level}/${def.maxLevel}` : '—', x + w - 8, y + 15)
}

function drawButton(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  label: string,
  primary: boolean,
  enabled: boolean,
  pulse: number,
): void {
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, rect.h / 2)

  if (primary) {
    ctx.fillStyle = enabled ? 'rgba(67,224,255,0.95)' : 'rgba(67,224,255,0.22)'
    ctx.fill()
  } else {
    ctx.fillStyle = enabled ? 'rgba(120,200,255,0.1)' : 'rgba(120,200,255,0.04)'
    ctx.fill()
    ctx.strokeStyle = enabled
      ? `rgba(120,220,255,${0.32 + 0.12 * pulse})`
      : 'rgba(120,160,200,0.12)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }

  ctx.textAlign = 'center'
  ctx.font = `700 ${primary ? 15 : 12}px ${FONT}`
  ctx.fillStyle = primary
    ? enabled
      ? '#04121a'
      : 'rgba(4,18,26,0.55)'
    : enabled
      ? '#a8e6ff'
      : 'rgba(140,170,200,0.45)'
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 0.5)
}

function formatCooldown(ms: number): string {
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function rgba(hex: string, alpha: number): string {
  const value = hex.replace('#', '')
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}
