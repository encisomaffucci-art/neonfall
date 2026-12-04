import { TAU } from '../core/math'
import { clamp } from '../core/math'
import { roundRect } from '../render/draw'
import type { Viewport } from '../render/canvas'

export type Phase = 'menu' | 'playing' | 'upgrade' | 'dead' | 'meta' | 'loot' | 'ad' | 'gear'

export interface HudData {
  phase: Phase
  hp: number
  maxHp: number
  kills: number
  elapsed: number
  best: number
  hintAlpha: number
  pulse: number
  room: number
  wave: number
  wavesTotal: number
  cleared: boolean
  boss: { hp: number; maxHp: number } | null
  bossName: string | null
  chapter: number
  chapterName: string
  chapterAccent: string
  settingTitle: string
  gold: number
  totalGold: number
  energy: {
    current: number
    max: number
    nextMs: number
    adReady: boolean
    cooldownMs: number
    notice: string
    noticeAlpha: number
  }
  muted: boolean
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function formatMs(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function energyRowY(h: number, phase: 'menu' | 'dead'): number {
  return h * (phase === 'menu' ? 0.3 : 0.31) + 158
}

export function soundButtonRect(
  w: number,
  h: number,
  bottom: number,
  right: number,
): { x: number; y: number; w: number; h: number } {
  return { x: w - right - 44, y: h - bottom - 54, w: 34, h: 34 }
}

export function energyChipRect(
  w: number,
  h: number,
  phase: 'menu' | 'dead',
): { x: number; y: number; w: number; h: number } {
  return { x: w - 96, y: energyRowY(h, phase) - 11, w: 82, h: 22 }
}

export interface HudButton {
  id: 'play' | 'restart' | 'meta'
  label: string
  x: number
  y: number
  w: number
  h: number
  primary: boolean
}

function buttons(w: number, h: number, primaryId: 'play' | 'restart'): HudButton[] {
  const bw = Math.min(240, w - 56)
  const bx = (w - bw) / 2
  const by = h * 0.58
  return [
    {
      id: primaryId,
      label: primaryId === 'play' ? 'ИГРАТЬ' : 'ЗАНОВО',
      x: bx,
      y: by,
      w: bw,
      h: 52,
      primary: true,
    },
    {
      id: 'meta',
      label: 'УЛУЧШЕНИЯ',
      x: bx,
      y: by + 66,
      w: bw,
      h: 46,
      primary: false,
    },
  ]
}

export function menuButtons(w: number, h: number): HudButton[] {
  return buttons(w, h, 'play')
}

export function deathButtons(w: number, h: number): HudButton[] {
  return buttons(w, h, 'restart')
}

export function hitHudButton(
  buttonsList: HudButton[],
  x: number,
  y: number,
): HudButton | null {
  for (const button of buttonsList) {
    if (
      x >= button.x &&
      x <= button.x + button.w &&
      y >= button.y &&
      y <= button.y + button.h
    ) {
      return button
    }
  }
  return null
}

export class Hud {
  draw(ctx: CanvasRenderingContext2D, view: Viewport, d: HudData): void {
    const { w, h, safe } = view
    ctx.save()

    this.drawHp(ctx, d, safe.left, safe.top)
    this.drawStats(ctx, d, w, safe.right, safe.top)
    if (d.boss) this.drawBoss(ctx, d.boss, d.bossName ?? 'СТРАЖ', w, safe.top)

    if (d.hintAlpha > 0.01) {
      ctx.globalAlpha = d.hintAlpha
      ctx.textAlign = 'center'
      ctx.font = `600 13px ${FONT}`
      ctx.fillStyle = 'rgba(212,240,255,0.92)'
      const baseY = h - safe.bottom - 100
      ctx.fillText('Стой — ведёшь огонь', w / 2, baseY)
      ctx.fillText('Двигайся — уклоняйся', w / 2, baseY + 20)
      ctx.globalAlpha = 1
    }

    if (d.phase === 'menu' || d.phase === 'dead') {
      this.drawOverlay(ctx, d, w, h, safe.bottom, safe.right)
    }

    ctx.restore()
  }

  private drawHp(
    ctx: CanvasRenderingContext2D,
    d: HudData,
    left: number,
    top: number,
  ): void {
    const bw = 178
    const bh = 14
    const bx = left + 14
    const by = top + 18

    ctx.textAlign = 'left'
    ctx.font = `700 9px ${FONT}`
    ctx.fillStyle = 'rgba(150,220,255,0.6)'
    ctx.fillText('HP', bx + 1, by - 9)

    roundRect(ctx, bx, by, bw, bh, 7)
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.fill()

    const ratio = clamp(d.hp / d.maxHp, 0, 1)
    if (ratio > 0.001) {
      roundRect(ctx, bx, by, Math.max(bh, bw * ratio), bh, 7)
      ctx.fillStyle = ratio > 0.35 ? '#43e0ff' : '#ff5a6e'
      ctx.fill()
    }

    roundRect(ctx, bx + 0.5, by + 0.5, bw - 1, bh - 1, 6.5)
    ctx.strokeStyle = 'rgba(160,230,255,0.25)'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.font = `700 12px ${FONT}`
    ctx.fillStyle = 'rgba(228,248,255,0.9)'
    ctx.textAlign = 'left'
    ctx.fillText(String(Math.ceil(d.hp)), bx + bw + 8, by + bh / 2 + 0.5)

    ctx.font = `700 9px ${FONT}`
    ctx.fillStyle = d.chapterAccent
    ctx.fillText(
      `ГЛАВА ${d.chapter} · ${d.chapterName}`,
      bx + 1,
      by + bh + 15,
    )

    ctx.font = `600 9px ${FONT}`
    ctx.fillStyle = d.cleared ? 'rgba(120,255,205,0.95)' : 'rgba(170,205,240,0.55)'
    const roomLine = d.cleared
      ? `КОМНАТА ${d.room} · ВЫХОД ОТКРЫТ`
      : `КОМНАТА ${d.room} · ВОЛНА ${d.wave}/${d.wavesTotal}`
    ctx.fillText(roomLine, bx + 1, by + bh + 27)
  }

  private drawStats(
    ctx: CanvasRenderingContext2D,
    d: HudData,
    w: number,
    right: number,
    top: number,
  ): void {
    const x = w - right - 14
    ctx.textAlign = 'right'
    ctx.font = `800 22px ${FONT}`
    ctx.fillStyle = '#e6f4ff'
    ctx.fillText(String(d.kills), x, top + 22)

    ctx.font = `600 9px ${FONT}`
    ctx.fillStyle = 'rgba(160,205,240,0.55)'
    ctx.fillText('УБИТО', x, top + 41)

    const gold = String(d.gold)
    ctx.font = `700 11px ${FONT}`
    ctx.fillStyle = 'rgba(255,209,102,0.95)'
    ctx.fillText(gold, x, top + 58)
    const goldWidth = ctx.measureText(gold).width
    ctx.beginPath()
    ctx.arc(x - goldWidth - 9, top + 58, 4, 0, TAU)
    ctx.fillStyle = '#ffd166'
    ctx.fill()
  }

  private drawBoss(
    ctx: CanvasRenderingContext2D,
    boss: { hp: number; maxHp: number },
    name: string,
    w: number,
    top: number,
  ): void {
    const bw = Math.min(w - 64, 320)
    const bx = (w - bw) / 2
    const by = top + 88

    ctx.textAlign = 'center'
    ctx.font = `700 10px ${FONT}`
    ctx.fillStyle = 'rgba(255,150,160,0.95)'
    ctx.fillText(name, w / 2, by - 9)

    roundRect(ctx, bx, by, bw, 8, 4)
    ctx.fillStyle = 'rgba(255,255,255,0.1)'
    ctx.fill()

    const ratio = clamp(boss.hp / boss.maxHp, 0, 1)
    if (ratio > 0.001) {
      roundRect(ctx, bx, by, Math.max(8, bw * ratio), 8, 4)
      ctx.fillStyle = '#ff5a6e'
      ctx.fill()
    }

    roundRect(ctx, bx + 0.5, by + 0.5, bw - 1, 7, 3.5)
    ctx.strokeStyle = 'rgba(255,140,150,0.35)'
    ctx.lineWidth = 1
    ctx.stroke()
  }

  private drawOverlay(
    ctx: CanvasRenderingContext2D,
    d: HudData,
    w: number,
    h: number,
    safeBottom: number,
    safeRight: number,
  ): void {
    ctx.fillStyle = 'rgba(4,7,12,0.8)'
    ctx.fillRect(0, 0, w, h)

    const isMenu = d.phase === 'menu'
    const cx = w / 2
    const titleY = h * (isMenu ? 0.3 : 0.31)

    ctx.textAlign = 'center'
    ctx.shadowColor = isMenu ? 'rgba(67,224,255,0.5)' : 'rgba(255,77,109,0.5)'
    ctx.shadowBlur = 20
    ctx.font = `800 ${Math.min(44, w * 0.12)}px ${FONT}`
    ctx.fillStyle = '#eafcff'

    if (isMenu) {
      ctx.font = `700 11px ${FONT}`
      ctx.fillStyle = 'rgba(120,220,255,0.65)'
      ctx.fillText(d.settingTitle, cx, titleY - 34)
      ctx.font = `800 ${Math.min(44, w * 0.12)}px ${FONT}`
      ctx.fillStyle = '#eafcff'
      ctx.fillText('NEONFALL', cx, titleY)
    } else {
      ctx.fillText('ТЫ ПОГИБ', cx, titleY)
    }
    ctx.shadowBlur = 0

    ctx.fillStyle = isMenu ? 'rgba(67,224,255,0.85)' : 'rgba(255,90,110,0.85)'
    ctx.fillRect(cx - 28, titleY + 32, 56, 2)

    ctx.font = `500 ${Math.min(15, w * 0.038)}px ${FONT}`
    ctx.fillStyle = 'rgba(214,236,255,0.9)'

    if (isMenu) {
      ctx.fillText('Стой — ведёшь огонь.', cx, titleY + 62)
      ctx.fillText('Двигайся — уклоняйся.', cx, titleY + 84)
    } else {
      ctx.fillText(`Убито: ${d.kills}   ·   ${formatTime(d.elapsed)}`, cx, titleY + 62)
    }

    if (d.best > 0) {
      ctx.font = `700 12px ${FONT}`
      ctx.fillStyle = 'rgba(255,224,102,0.85)'
      ctx.fillText(`Рекорд: ${d.best}`, cx, titleY + 110)
    }

    const goldY = titleY + 134
    ctx.font = `700 13px ${FONT}`
    const goldText = isMenu
      ? `Золото: ${d.totalGold}`
      : `+${d.gold} за забег · всего ${d.totalGold}`
    const goldWidth = ctx.measureText(goldText).width
    const goldX = cx - goldWidth / 2
    ctx.textAlign = 'left'
    ctx.fillStyle = '#ffd166'
    ctx.fillText(goldText, goldX, goldY)
    ctx.beginPath()
    ctx.arc(goldX - 12, goldY, 5, 0, TAU)
    ctx.fillStyle = '#ffd166'
    ctx.fill()

    this.drawEnergy(ctx, d, w, h, isMenu)

    const canPlay = d.energy.current > 0
    const list = isMenu ? menuButtons(w, h) : deathButtons(w, h)
    for (const button of list) {
      const disabled = button.primary && !canPlay
      roundRect(ctx, button.x, button.y, button.w, button.h, button.h / 2)
      if (button.primary) {
        ctx.fillStyle = disabled
          ? 'rgba(67,224,255,0.2)'
          : 'rgba(67,224,255,0.95)'
        ctx.fill()
      } else {
        ctx.fillStyle = 'rgba(120,200,255,0.08)'
        ctx.fill()
        ctx.strokeStyle = `rgba(120,220,255,${0.3 + 0.12 * d.pulse})`
        ctx.lineWidth = 1.5
        ctx.stroke()
      }

      ctx.textAlign = 'center'
      ctx.font = `700 ${button.primary ? 16 : 13}px ${FONT}`
      ctx.fillStyle = button.primary
        ? disabled
          ? 'rgba(4,18,26,0.55)'
          : '#04121a'
        : '#a8e6ff'
      ctx.fillText(
        disabled ? 'НЕТ ЭНЕРГИИ' : button.label,
        button.x + button.w / 2,
        button.y + button.h / 2 + 0.5,
      )
    }

    const sound = soundButtonRect(w, h, safeBottom, safeRight)
    ctx.beginPath()
    ctx.arc(sound.x + 17, sound.y + 17, 17, 0, TAU)
    ctx.fillStyle = 'rgba(10,18,28,0.6)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,200,255,0.25)'
    ctx.lineWidth = 1
    ctx.stroke()
    drawSpeaker(ctx, sound.x + 17, sound.y + 17, d.muted)
  }

  private drawEnergy(
    ctx: CanvasRenderingContext2D,
    d: HudData,
    w: number,
    h: number,
    isMenu: boolean,
  ): void {
    const phase = isMenu ? 'menu' : 'dead'
    const e = d.energy
    const y = energyRowY(h, phase)

    const label = `ЭНЕРГИЯ ${e.current}/${e.max}`
    const timer = e.current < e.max ? `+1 ${formatMs(e.nextMs)}` : ''

    ctx.font = `700 11px ${FONT}`
    const labelWidth = ctx.measureText(label).width
    ctx.font = `500 9px ${FONT}`
    const timerWidth = timer ? ctx.measureText(` · ${timer}`).width : 0
    const total = 12 + labelWidth + timerWidth
    const x = w / 2 - total / 2

    drawBolt(ctx, x + 4, y, '#ffd166')

    ctx.textAlign = 'left'
    ctx.font = `700 11px ${FONT}`
    ctx.fillStyle = '#ffd166'
    ctx.fillText(label, x + 12, y)

    if (timer) {
      ctx.font = `500 9px ${FONT}`
      ctx.fillStyle = 'rgba(255,209,102,0.6)'
      ctx.fillText(` · ${timer}`, x + 12 + labelWidth, y)
    }

    if (e.current < e.max) {
      const chip = energyChipRect(w, h, phase)
      roundRect(ctx, chip.x, chip.y, chip.w, chip.h, chip.h / 2)
      ctx.fillStyle = e.adReady
        ? 'rgba(255,209,102,0.14)'
        : 'rgba(255,255,255,0.04)'
      ctx.fill()
      ctx.strokeStyle = e.adReady
        ? 'rgba(255,209,102,0.6)'
        : 'rgba(255,255,255,0.1)'
      ctx.lineWidth = 1
      ctx.stroke()

      if (e.adReady) {
        ctx.beginPath()
        ctx.moveTo(chip.x + 12, chip.y + 6)
        ctx.lineTo(chip.x + 12, chip.y + 16)
        ctx.lineTo(chip.x + 20, chip.y + 11)
        ctx.closePath()
        ctx.fillStyle = '#ffd166'
        ctx.fill()

        ctx.textAlign = 'right'
        ctx.font = `700 10px ${FONT}`
        ctx.fillStyle = '#ffd166'
        ctx.fillText('+3', chip.x + chip.w - 8, chip.y + chip.h / 2 + 0.5)
      } else {
        ctx.textAlign = 'center'
        ctx.font = `700 9px ${FONT}`
        ctx.fillStyle = 'rgba(255,209,102,0.5)'
        ctx.fillText(
          formatMs(e.cooldownMs),
          chip.x + chip.w / 2,
          chip.y + chip.h / 2 + 0.5,
        )
      }
    }

    if (e.notice && e.noticeAlpha > 0.01) {
      ctx.globalAlpha = e.noticeAlpha
      ctx.textAlign = 'center'
      ctx.font = `600 10px ${FONT}`
      ctx.fillStyle = '#ffb3c1'
      ctx.fillText(e.notice, w / 2, y + 19)
      ctx.globalAlpha = 1
    }
  }
}

function drawBolt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, -6)
  ctx.lineTo(4, -1)
  ctx.lineTo(0.5, -1)
  ctx.lineTo(2, 6)
  ctx.lineTo(-4, 0)
  ctx.lineTo(-0.5, 0)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawSpeaker(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  muted: boolean,
): void {
  ctx.save()
  ctx.translate(cx, cy)
  const color = muted ? 'rgba(150,170,195,0.6)' : '#a8e6ff'
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(-8, -3)
  ctx.lineTo(-4, -3)
  ctx.lineTo(1, -8)
  ctx.lineTo(1, 8)
  ctx.lineTo(-4, 3)
  ctx.lineTo(-8, 3)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = color
  ctx.lineWidth = 1.5
  if (muted) {
    ctx.beginPath()
    ctx.moveTo(5, -4)
    ctx.lineTo(11, 4)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(11, -4)
    ctx.lineTo(5, 4)
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.arc(1, 0, 5, -0.7, 0.7)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(1, 0, 9, -0.7, 0.7)
    ctx.stroke()
  }
  ctx.restore()
}
