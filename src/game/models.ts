import { TAU } from '../core/math'
import { roundRect } from '../render/draw'

/** Модели рисуются в локальных координатах «лицом вверх» и поворачиваются по angle. */

export function drawHeroModel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  time: number,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle + Math.PI / 2)

  shadow(ctx, r * 1.15, r * 0.95)

  // Ноги.
  ctx.fillStyle = '#141d2c'
  roundRect(ctx, -r * 0.62, -r * 0.1, r * 0.38, r * 1.0, r * 0.16)
  ctx.fill()
  roundRect(ctx, r * 0.24, -r * 0.1, r * 0.38, r * 1.0, r * 0.16)
  ctx.fill()

  // Плащ / корпус.
  ctx.beginPath()
  ctx.ellipse(0, r * 0.12, r * 0.95, r * 1.05, 0, 0, TAU)
  ctx.fillStyle = '#1d2a3f'
  ctx.fill()
  ctx.strokeStyle = 'rgba(67,224,255,0.55)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Плечи.
  ctx.fillStyle = '#24344d'
  roundRect(ctx, -r * 1.05, -r * 0.35, r * 0.42, r * 0.75, r * 0.18)
  ctx.fill()
  roundRect(ctx, r * 0.63, -r * 0.35, r * 0.42, r * 0.75, r * 0.18)
  ctx.fill()

  // Голова и визор.
  ctx.beginPath()
  ctx.arc(0, -r * 0.52, r * 0.46, 0, TAU)
  ctx.fillStyle = '#0e1724'
  ctx.fill()
  ctx.strokeStyle = 'rgba(157,243,255,0.8)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(0, -r * 0.5, r * 0.3, Math.PI * 1.08, Math.PI * 1.92)
  ctx.strokeStyle = '#9df3ff'
  ctx.lineWidth = 2.6
  ctx.stroke()

  // Оружие.
  ctx.fillStyle = '#101a28'
  roundRect(ctx, r * 0.36, -r * 1.55, r * 0.3, r * 1.35, r * 0.08)
  ctx.fill()
  ctx.strokeStyle = 'rgba(157,243,255,0.4)'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.fillStyle = '#43e0ff'
  ctx.fillRect(r * 0.4, -r * 1.6, r * 0.22, r * 0.22)

  // Ядро / подсветка.
  ctx.beginPath()
  ctx.arc(0, r * 0.08, r * 0.22, 0, TAU)
  ctx.fillStyle = '#43e0ff'
  ctx.fill()

  const pulse = 0.55 + 0.45 * Math.sin(time * 4)
  ctx.beginPath()
  ctx.arc(0, r * 0.08, r * 0.42, 0, TAU)
  ctx.strokeStyle = `rgba(67,224,255,${0.25 + pulse * 0.25})`
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.restore()
}

export function drawDroneModel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  time: number,
  flash: boolean,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle + Math.PI / 2)
  shadow(ctx, r * 1.2, r * 1.1)

  // Винты.
  for (let i = 0; i < 4; i += 1) {
    const a = Math.PI / 4 + (i * Math.PI) / 2
    const ax = Math.cos(a) * r * 1.05
    const ay = Math.sin(a) * r * 1.05

    ctx.strokeStyle = '#33415a'
    ctx.lineWidth = r * 0.16
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(ax, ay)
    ctx.stroke()

    ctx.save()
    ctx.translate(ax, ay)
    ctx.rotate(time * 22 + i)
    ctx.globalAlpha *= 0.55
    ctx.fillStyle = '#5a6b86'
    for (let blade = 0; blade < 2; blade += 1) {
      ctx.beginPath()
      ctx.ellipse(0, 0, r * 0.42, r * 0.09, blade * Math.PI, 0, TAU)
      ctx.fill()
    }
    ctx.restore()

    ctx.beginPath()
    ctx.arc(ax, ay, r * 0.14, 0, TAU)
    ctx.fillStyle = '#1b2638'
    ctx.fill()
  }

  // Корпус.
  ctx.beginPath()
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + Math.PI / 6
    const px = Math.cos(a) * r * 0.72
    const py = Math.sin(a) * r * 0.72
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fillStyle = flash ? '#ffffff' : '#1a2435'
  ctx.fill()
  ctx.strokeStyle = flash ? '#ffffff' : 'rgba(255,77,109,0.75)'
  ctx.lineWidth = 1.6
  ctx.stroke()

  // Глаз.
  ctx.beginPath()
  ctx.arc(0, -r * 0.28, r * 0.26, 0, TAU)
  ctx.fillStyle = flash ? '#ffd6de' : '#ff4d6d'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0, -r * 0.28, r * 0.45, 0, TAU)
  ctx.strokeStyle = 'rgba(255,77,109,0.35)'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.restore()
}

export function drawRunnerModel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  time: number,
  flash: boolean,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle + Math.PI / 2)
  shadow(ctx, r * 1.05, r * 1.0)

  // Лапы.
  ctx.strokeStyle = '#3a2b22'
  ctx.lineWidth = r * 0.15
  ctx.lineCap = 'round'
  for (let i = 0; i < 4; i += 1) {
    const side = i < 2 ? -1 : 1
    const front = i % 2 === 0 ? -1 : 1
    const swing = Math.sin(time * 12 + i * 1.7) * r * 0.22
    ctx.beginPath()
    ctx.moveTo(side * r * 0.35, front * r * 0.15)
    ctx.lineTo(side * r * 0.9 + swing, front * r * 0.75)
    ctx.stroke()
  }

  // Корпус-стрела.
  ctx.beginPath()
  ctx.moveTo(0, -r * 1.05)
  ctx.lineTo(r * 0.68, r * 0.15)
  ctx.lineTo(0, r * 0.72)
  ctx.lineTo(-r * 0.68, r * 0.15)
  ctx.closePath()
  ctx.fillStyle = flash ? '#ffffff' : '#2b2119'
  ctx.fill()
  ctx.strokeStyle = flash ? '#ffffff' : 'rgba(255,159,67,0.8)'
  ctx.lineWidth = 1.6
  ctx.stroke()

  // Полосы.
  ctx.strokeStyle = 'rgba(255,159,67,0.8)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(-r * 0.3, r * 0.2)
  ctx.lineTo(r * 0.3, r * 0.2)
  ctx.stroke()

  // Сенсор.
  ctx.beginPath()
  ctx.arc(0, -r * 0.45, r * 0.2, 0, TAU)
  ctx.fillStyle = flash ? '#ffd9b0' : '#ff9f43'
  ctx.fill()

  ctx.restore()
}

export function drawTurretModel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  time: number,
  flash: boolean,
  charging: boolean,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle + Math.PI / 2)
  shadow(ctx, r * 1.15, r * 1.0)

  // Тренога.
  ctx.strokeStyle = '#3a2f52'
  ctx.lineWidth = r * 0.18
  ctx.lineCap = 'round'
  for (let i = 0; i < 3; i += 1) {
    const a = Math.PI / 2 + (i * TAU) / 3
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95)
    ctx.stroke()
  }

  // База.
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.62, 0, TAU)
  ctx.fillStyle = flash ? '#ffffff' : '#221a35'
  ctx.fill()
  ctx.strokeStyle = 'rgba(176,107,255,0.7)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Стволы.
  ctx.fillStyle = flash ? '#ffffff' : '#151024'
  roundRect(ctx, -r * 0.42, -r * 1.5, r * 0.28, r * 1.25, r * 0.06)
  ctx.fill()
  roundRect(ctx, r * 0.14, -r * 1.5, r * 0.28, r * 1.25, r * 0.06)
  ctx.fill()

  ctx.strokeStyle = 'rgba(176,107,255,0.5)'
  ctx.lineWidth = 1
  ctx.strokeRect(-r * 0.42, -r * 1.5, r * 0.28, r * 1.25)
  ctx.strokeRect(r * 0.14, -r * 1.5, r * 0.28, r * 1.25)

  // Ядро.
  const glow = charging ? 0.9 : 0.45 + 0.2 * Math.sin(time * 4)
  ctx.beginPath()
  ctx.arc(0, -r * 0.1, r * 0.3, 0, TAU)
  ctx.fillStyle = flash ? '#ffffff' : '#b06bff'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0, -r * 0.1, r * (0.45 + glow * 0.25), 0, TAU)
  ctx.strokeStyle = `rgba(176,107,255,${glow * 0.5})`
  ctx.lineWidth = 1.2
  ctx.stroke()

  ctx.restore()
}

export function drawTankModel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  time: number,
  flash: boolean,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle + Math.PI / 2)
  shadow(ctx, r * 1.35, r * 1.2)

  // Гусеницы / ноги.
  ctx.fillStyle = '#1c1414'
  roundRect(ctx, -r * 1.05, -r * 0.5, r * 0.38, r * 1.15, r * 0.14)
  ctx.fill()
  roundRect(ctx, r * 0.67, -r * 0.5, r * 0.38, r * 1.15, r * 0.14)
  ctx.fill()

  // Плечи.
  ctx.fillStyle = flash ? '#ffffff' : '#4a2320'
  roundRect(ctx, -r * 1.15, -r * 0.55, r * 0.6, r * 0.85, r * 0.16)
  ctx.fill()
  roundRect(ctx, r * 0.55, -r * 0.55, r * 0.6, r * 0.85, r * 0.16)
  ctx.fill()

  // Корпус.
  ctx.beginPath()
  roundRect(ctx, -r * 0.75, -r * 0.65, r * 1.5, r * 1.35, r * 0.24)
  ctx.fillStyle = flash ? '#ffffff' : '#7a2f26'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,140,130,0.55)'
  ctx.lineWidth = 1.6
  ctx.stroke()

  // Пластины.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(-r * 0.55, r * 0.1)
  ctx.lineTo(r * 0.55, r * 0.1)
  ctx.moveTo(-r * 0.55, r * 0.4)
  ctx.lineTo(r * 0.55, r * 0.4)
  ctx.stroke()

  // Голова и визор.
  ctx.beginPath()
  roundRect(ctx, -r * 0.32, -r * 0.95, r * 0.64, r * 0.5, r * 0.12)
  ctx.fillStyle = flash ? '#ffffff' : '#2a1210'
  ctx.fill()
  ctx.fillStyle = flash ? '#ffd6d0' : '#ff5a4d'
  ctx.fillRect(-r * 0.26, -r * 0.8, r * 0.52, r * 0.14)

  // Болты.
  ctx.fillStyle = 'rgba(255,180,160,0.35)'
  for (const [bx, by] of [
    [-0.5, -0.35],
    [0.5, -0.35],
    [-0.5, 0.55],
    [0.5, 0.55],
  ]) {
    ctx.beginPath()
    ctx.arc(bx * r, by * r, r * 0.07, 0, TAU)
    ctx.fill()
  }

  const bob = 1 + Math.sin(time * 5) * 0.01
  ctx.scale(bob, 1)

  ctx.restore()
}

export function drawBossModel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  time: number,
  flash: boolean,
  charging: boolean,
  accent: string,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle + Math.PI / 2)
  shadow(ctx, r * 1.45, r * 1.3)

  // Внешние шипы-броня.
  ctx.save()
  ctx.rotate(Math.sin(time * 0.6) * 0.05)
  ctx.fillStyle = flash ? '#ffffff' : withAlpha(accent, 0.7)
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU
    ctx.save()
    ctx.rotate(a)
    ctx.beginPath()
    ctx.moveTo(r * 0.8, -r * 0.13)
    ctx.lineTo(r * 1.32, 0)
    ctx.lineTo(r * 0.8, r * 0.13)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()

  // Плечевые пушки.
  ctx.fillStyle = flash ? '#ffffff' : shade(accent, 0.25)
  roundRect(ctx, -r * 1.05, -r * 0.9, r * 0.42, r * 1.0, r * 0.1)
  ctx.fill()
  roundRect(ctx, r * 0.63, -r * 0.9, r * 0.42, r * 1.0, r * 0.1)
  ctx.fill()
  ctx.fillStyle = flash ? '#ffffff' : accent
  ctx.fillRect(-r * 0.98, -r * 1.02, r * 0.28, r * 0.16)
  ctx.fillRect(r * 0.7, -r * 1.02, r * 0.28, r * 0.16)

  // Корпус.
  ctx.beginPath()
  roundRect(ctx, -r * 0.72, -r * 0.75, r * 1.44, r * 1.5, r * 0.22)
  ctx.fillStyle = flash ? '#ffffff' : shade(accent, 0.35)
  ctx.fill()
  ctx.strokeStyle = withAlpha(accent, 0.6)
  ctx.lineWidth = 2
  ctx.stroke()

  // Нагрудные пластины.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(-r * 0.55, -r * 0.35)
  ctx.lineTo(r * 0.55, -r * 0.35)
  ctx.moveTo(-r * 0.55, r * 0.25)
  ctx.lineTo(r * 0.55, r * 0.25)
  ctx.stroke()

  // Реактор.
  const pulse = 0.5 + 0.5 * Math.sin(time * 5)
  const glow = charging ? 1 : pulse
  ctx.beginPath()
  ctx.arc(0, -r * 0.05, r * 0.3, 0, TAU)
  ctx.fillStyle = flash ? '#ffffff' : accent
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0, -r * 0.05, r * (0.42 + glow * 0.22), 0, TAU)
  ctx.strokeStyle = withAlpha(accent, 0.35 + glow * 0.4)
  ctx.lineWidth = 2
  ctx.stroke()

  // Голова.
  ctx.beginPath()
  roundRect(ctx, -r * 0.3, -r * 1.05, r * 0.6, r * 0.42, r * 0.1)
  ctx.fillStyle = flash ? '#ffffff' : shade(accent, 0.18)
  ctx.fill()
  ctx.fillStyle = flash ? '#ffffff' : accent
  ctx.fillRect(-r * 0.22, -r * 0.95, r * 0.44, r * 0.12)

  // Индикаторы.
  ctx.fillStyle = withAlpha(accent, 0.75)
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath()
    ctx.arc((i - 1) * r * 0.32, r * 0.55, r * 0.05, 0, TAU)
    ctx.fill()
  }

  ctx.restore()
}

function shade(hex: string, factor: number): string {
  const value = hex.replace('#', '')
  const r = Math.round(parseInt(value.slice(0, 2), 16) * factor)
  const g = Math.round(parseInt(value.slice(2, 4), 16) * factor)
  const b = Math.round(parseInt(value.slice(4, 6), 16) * factor)
  return `rgb(${r},${g},${b})`
}

function withAlpha(hex: string, alpha: number): string {
  const value = hex.replace('#', '')
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

function shadow(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
): void {
  ctx.beginPath()
  ctx.ellipse(0, ry * 0.35, rx, ry * 0.75, 0, 0, TAU)
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.fill()
}
