import { TAU } from '../core/math'
import { GEAR, RARITY_INFO, itemDef, type ItemDef, type MetaState } from '../game/meta'
import type { Viewport } from '../render/canvas'
import { roundRect } from '../render/draw'
import { drawGlyph } from './upgradeScreen'

export interface GearRect {
  x: number
  y: number
  w: number
  h: number
}

export interface GearRow {
  def: ItemDef
  level: number
  equipped: boolean
  x: number
  y: number
  w: number
  h: number
}

export interface GearLayout {
  weapon: GearRect
  armor: GearRect
  rows: GearRow[]
  back: GearRect
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

export function layoutGear(view: Viewport, meta: MetaState): GearLayout {
  const { w, h } = view
  const cardW = Math.min(w - 32, 430)
  const cardX = (w - cardW) / 2
  const tileW = (w - 32 - 10) / 2
  const tileH = 54
  const gridY = h * 0.44

  const owned = GEAR.filter((item) => (meta.items[item.id] ?? 0) > 0)
  const rows = owned.map((def, index) => ({
    def,
    level: meta.items[def.id] ?? 0,
    equipped: def.slot ? meta.equipped[def.slot] === def.id : false,
    x: 16 + (index % 2) * (tileW + 10),
    y: gridY + Math.floor(index / 2) * (tileH + 8),
    w: tileW,
    h: tileH,
  }))

  const backW = Math.min(200, w - 80)
  return {
    weapon: { x: cardX, y: h * 0.155, w: cardW, h: 76 },
    armor: { x: cardX, y: h * 0.155 + 86, w: cardW, h: 76 },
    rows,
    back: { x: (w - backW) / 2, y: h - 84, w: backW, h: 46 },
  }
}

export function hitGearRow(
  layout: GearLayout,
  x: number,
  y: number,
): GearRow | null {
  for (const row of layout.rows) {
    if (x >= row.x && x <= row.x + row.w && y >= row.y && y <= row.y + row.h) {
      return row
    }
  }
  return null
}

export function hitGearBack(
  layout: GearLayout,
  x: number,
  y: number,
): boolean {
  const b = layout.back
  return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h
}

export function drawGear(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  layout: GearLayout,
  meta: MetaState,
  pulse: number,
): void {
  const { w, h } = view

  ctx.save()
  ctx.fillStyle = '#070a10'
  ctx.fillRect(0, 0, w, h)

  ctx.textAlign = 'center'
  ctx.font = `700 10px ${FONT}`
  ctx.fillStyle = 'rgba(120,220,255,0.6)'
  ctx.fillText('ЭКИПИРОВКА', w / 2, h * 0.07)

  ctx.font = `800 ${Math.min(26, w * 0.068)}px ${FONT}`
  ctx.fillStyle = '#eafcff'
  ctx.fillText('СНАРЯЖЕНИЕ', w / 2, h * 0.11)

  const goldY = h * 0.14
  ctx.beginPath()
  ctx.arc(w / 2 - 30, goldY, 6, 0, TAU)
  ctx.fillStyle = '#ffd166'
  ctx.fill()
  ctx.textAlign = 'left'
  ctx.font = `800 17px ${FONT}`
  ctx.fillStyle = '#ffd166'
  ctx.fillText(String(meta.gold), w / 2 - 18, goldY)

  drawSlot(ctx, layout.weapon, 'ОРУЖИЕ', meta, 'weapon')
  drawSlot(ctx, layout.armor, 'БРОНЯ', meta, 'armor')

  const owned = layout.rows.length
  ctx.textAlign = 'center'
  ctx.font = `700 10px ${FONT}`
  ctx.fillStyle = 'rgba(170,205,240,0.55)'
  ctx.fillText(`ИНВЕНТАРЬ · ${owned}/${GEAR.length}`, w / 2, h * 0.405)

  if (owned === 0) {
    ctx.font = `500 11px ${FONT}`
    ctx.fillStyle = 'rgba(180,205,230,0.55)'
    ctx.fillText('Пока пусто. Снаряжение выпадает из сундуков.', w / 2, layout.rows.length ? h * 0.5 : h * 0.48)
  } else {
    for (const row of layout.rows) drawGearRow(ctx, row)
  }

  const back = layout.back
  roundRect(ctx, back.x, back.y, back.w, back.h, back.h / 2)
  ctx.fillStyle = 'rgba(120,200,255,0.1)'
  ctx.fill()
  ctx.strokeStyle = `rgba(120,220,255,${0.32 + pulse * 0.12})`
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.font = `700 13px ${FONT}`
  ctx.fillStyle = '#a8e6ff'
  ctx.fillText('НАЗАД', back.x + back.w / 2, back.y + back.h / 2 + 0.5)

  ctx.restore()
}

function drawSlot(
  ctx: CanvasRenderingContext2D,
  rect: GearRect,
  label: string,
  meta: MetaState,
  slot: 'weapon' | 'armor',
): void {
  const equipped = itemDef(meta.equipped[slot])
  const level = equipped ? (meta.items[equipped.id] ?? 1) : 0
  const color = equipped ? equipped.color : '#5c6b80'

  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14)
  ctx.fillStyle = 'rgba(17,25,39,0.96)'
  ctx.fill()
  ctx.strokeStyle = equipped ? rgba(color, 0.5) : 'rgba(255,255,255,0.08)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.font = `700 8px ${FONT}`
  ctx.fillStyle = equipped ? rgba(color, 0.9) : 'rgba(150,175,205,0.5)'
  ctx.fillText(label, rect.x + 14, rect.y + 13)

  if (!equipped) {
    ctx.font = `700 13px ${FONT}`
    ctx.fillStyle = 'rgba(180,205,230,0.5)'
    ctx.fillText('НЕ ВЫБРАНО', rect.x + 14, rect.y + 42)
    ctx.font = `500 9px ${FONT}`
    ctx.fillStyle = 'rgba(150,175,205,0.45)'
    ctx.fillText('Выпадает из сундуков', rect.x + 14, rect.y + 58)
    return
  }

  const cy = rect.y + rect.h / 2
  ctx.beginPath()
  ctx.arc(rect.x + 34, cy, 20, 0, TAU)
  ctx.fillStyle = rgba(equipped.color, 0.13)
  ctx.fill()
  drawGlyph(ctx, equipped.icon, rect.x + 34, cy, 15, equipped.color)

  ctx.font = `700 14px ${FONT}`
  ctx.fillStyle = '#eaf6ff'
  ctx.fillText(equipped.name, rect.x + 62, rect.y + 36)

  ctx.font = `600 9px ${FONT}`
  ctx.fillStyle = equipped.color
  ctx.fillText(equipped.bonusText(level), rect.x + 62, rect.y + 52)

  if (equipped.note) {
    ctx.font = `500 8px ${FONT}`
    ctx.fillStyle = 'rgba(180,205,230,0.6)'
    ctx.fillText(equipped.note, rect.x + 62, rect.y + 64)
  }

  ctx.textAlign = 'right'
  ctx.font = `700 9px ${FONT}`
  ctx.fillStyle = rgba(color, 0.85)
  ctx.fillText(`${level}/${equipped.maxLevel}`, rect.x + rect.w - 14, rect.y + 15)
}

function drawGearRow(ctx: CanvasRenderingContext2D, row: GearRow): void {
  const { def, level } = row
  const rarity = RARITY_INFO[def.rarity]
  const cy = row.y + row.h / 2

  roundRect(ctx, row.x, row.y, row.w, row.h, 12)
  ctx.fillStyle = 'rgba(17,25,39,0.95)'
  ctx.fill()
  ctx.strokeStyle = rgba(def.color, row.equipped ? 0.7 : 0.32)
  ctx.lineWidth = row.equipped ? 2 : 1.5
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(row.x + 24, cy, 16, 0, TAU)
  ctx.fillStyle = rgba(def.color, 0.13)
  ctx.fill()
  drawGlyph(ctx, def.icon, row.x + 24, cy, 12, def.color)

  ctx.textAlign = 'left'
  ctx.font = `700 10.5px ${FONT}`
  ctx.fillStyle = '#eaf6ff'
  ctx.fillText(def.name, row.x + 46, row.y + 18, row.w - 62)

  ctx.font = `500 8px ${FONT}`
  ctx.fillStyle = 'rgba(180,205,230,0.65)'
  ctx.fillText(def.bonusText(level), row.x + 46, row.y + 32)

  ctx.font = `700 7px ${FONT}`
  ctx.fillStyle = rgba(rarity.color, 0.8)
  ctx.fillText(def.slot === 'weapon' ? 'ОРУЖИЕ' : 'БРОНЯ', row.x + 46, row.y + 44)

  ctx.textAlign = 'right'
  ctx.font = `700 8px ${FONT}`
  ctx.fillStyle = 'rgba(170,200,230,0.55)'
  ctx.fillText(`${level}/${def.maxLevel}`, row.x + row.w - 8, row.y + 15)

  if (row.equipped) {
    ctx.font = `700 7px ${FONT}`
    ctx.fillStyle = '#7dffb0'
    ctx.fillText('НАДЕТО', row.x + row.w - 8, row.y + 44)
  }
}

function rgba(hex: string, alpha: number): string {
  const value = hex.replace('#', '')
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}
