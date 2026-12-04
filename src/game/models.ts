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

  aura(ctx, r * 2.0, r * 1.8, '#43e0ff', 0.12)
  shadow(ctx, r * 1.45, r * 1.25)

  // Ноги.
  ctx.fillStyle = '#0b1421'
  roundRect(ctx, -r * 0.6, r * 0.35, r * 0.42, r * 0.95, r * 0.18)
  ctx.fill()
  roundRect(ctx, r * 0.18, r * 0.35, r * 0.42, r * 0.95, r * 0.18)
  ctx.fill()

  ctx.fillStyle = '#43e0ff'
  ctx.fillRect(-r * 0.5, r * 0.9, r * 0.2, r * 0.28)
  ctx.fillRect(r * 0.28, r * 0.9, r * 0.2, r * 0.28)

  // Плащ.
  ctx.beginPath()
  ctx.moveTo(-r * 0.85, -r * 0.25)
  ctx.quadraticCurveTo(-r * 1.05, r * 0.55, -r * 0.72, r * 0.95)
  ctx.lineTo(-r * 0.18, r * 0.6)
  ctx.lineTo(0, r * 0.9)
  ctx.lineTo(r * 0.18, r * 0.6)
  ctx.lineTo(r * 0.72, r * 0.95)
  ctx.quadraticCurveTo(r * 1.05, r * 0.55, r * 0.85, -r * 0.25)
  ctx.closePath()
  ctx.fillStyle = '#101c2e'
  ctx.fill()
  ctx.strokeStyle = 'rgba(67,224,255,0.55)'
  ctx.lineWidth = 2
  ctx.stroke()

  // Торс.
  roundRect(ctx, -r * 0.55, -r * 0.6, r * 1.1, r * 1.2, r * 0.3)
  ctx.fillStyle = '#223350'
  ctx.fill()
  ctx.strokeStyle = 'rgba(4,10,18,0.9)'
  ctx.lineWidth = 3
  ctx.stroke()

  ctx.strokeStyle = 'rgba(157,243,255,0.8)'
  ctx.lineWidth = 1.5
  roundRect(ctx, -r * 0.48, -r * 0.52, r * 0.96, r * 1.04, r * 0.24)
  ctx.stroke()

  // Плечи.
  for (const side of [-1, 1]) {
    roundRect(ctx, side * r * 0.62 - (side > 0 ? 0 : r * 0.44), -r * 0.55, r * 0.46, r * 0.66, r * 0.17)
    ctx.fillStyle = '#2d4166'
    ctx.fill()
    ctx.strokeStyle = 'rgba(4,10,18,0.9)'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.strokeStyle = 'rgba(67,224,255,0.8)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }

  // Ядро.
  ctx.beginPath()
  ctx.arc(0, r * 0.02, r * 0.24, 0, TAU)
  ctx.fillStyle = '#43e0ff'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0, r * 0.02, r * 0.42, 0, TAU)
  ctx.strokeStyle = `rgba(67,224,255,${0.35 + 0.2 * Math.sin(time * 4)})`
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Голова и визор.
  ctx.beginPath()
  ctx.arc(0, -r * 0.78, r * 0.44, 0, TAU)
  ctx.fillStyle = '#0a1420'
  ctx.fill()
  ctx.strokeStyle = 'rgba(4,10,18,0.9)'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.strokeStyle = 'rgba(157,243,255,0.75)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.beginPath()
  ctx.ellipse(0, -r * 0.84, r * 0.27, r * 0.1, 0, 0, TAU)
  ctx.fillStyle = '#bff8ff'
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(0, -r * 0.84, r * 0.35, r * 0.16, 0, 0, TAU)
  ctx.fillStyle = 'rgba(67,224,255,0.22)'
  ctx.fill()

  // Оружие.
  ctx.save()
  ctx.translate(r * 0.56, -r * 0.12)
  ctx.rotate(-0.05)
  roundRect(ctx, -r * 0.14, -r * 1.65, r * 0.3, r * 1.65, r * 0.06)
  ctx.fillStyle = '#0a111c'
  ctx.fill()
  ctx.strokeStyle = 'rgba(157,243,255,0.65)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  roundRect(ctx, -r * 0.2, -r * 1.25, r * 0.42, r * 0.3, r * 0.08)
  ctx.fillStyle = '#223350'
  ctx.fill()
  ctx.strokeStyle = 'rgba(67,224,255,0.5)'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.fillStyle = '#43e0ff'
  ctx.fillRect(-r * 0.06, -r * 1.78, r * 0.16, r * 0.18)
  ctx.restore()

  // Антенна.
  ctx.strokeStyle = 'rgba(157,243,255,0.65)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(-r * 0.28, -r * 1.1)
  ctx.lineTo(-r * 0.4, -r * 1.45)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(-r * 0.4, -r * 1.47, r * 0.08, 0, TAU)
  ctx.fillStyle = '#9df3ff'
  ctx.fill()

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
  const bob = Math.sin(time * 3.2) * r * 0.05
  ctx.save()
  ctx.translate(x, y + bob)
  ctx.rotate(angle + Math.PI / 2)

  aura(ctx, r * 2.0, r * 1.8, '#ff4d6d', 0.12)
  shadow(ctx, r * 1.5, r * 1.25)

  // Винты.
  for (let i = 0; i < 4; i += 1) {
    const a = Math.PI / 4 + (i * Math.PI) / 2
    const ax = Math.cos(a) * r * 1.25
    const ay = Math.sin(a) * r * 1.25

    ctx.strokeStyle = '#1a2434'
    ctx.lineWidth = r * 0.24
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5)
    ctx.lineTo(ax, ay)
    ctx.stroke()

    ctx.save()
    ctx.translate(ax, ay)
    ctx.rotate(time * 24 + i)
    ctx.globalAlpha *= 0.45
    ctx.fillStyle = '#7a8ba6'
    for (let blade = 0; blade < 2; blade += 1) {
      ctx.beginPath()
      ctx.ellipse(0, 0, r * 0.55, r * 0.12, blade * Math.PI, 0, TAU)
      ctx.fill()
    }
    ctx.globalAlpha /= 0.45
    ctx.restore()

    ctx.beginPath()
    ctx.arc(ax, ay, r * 0.16, 0, TAU)
    ctx.fillStyle = '#0d1624'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,77,109,0.5)'
    ctx.lineWidth = 1
    ctx.stroke()
  }

  // Корпус.
  ctx.beginPath()
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU + Math.PI / 8
    const px = Math.cos(a) * r * 0.88
    const py = Math.sin(a) * r * 0.88
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fillStyle = flash ? '#ffffff' : '#141d2c'
  ctx.fill()
  ctx.strokeStyle = 'rgba(3,7,14,0.9)'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,77,109,0.75)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Панели.
  ctx.strokeStyle = 'rgba(120,150,190,0.18)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-r * 0.6, 0)
  ctx.lineTo(r * 0.6, 0)
  ctx.moveTo(0, -r * 0.6)
  ctx.lineTo(0, r * 0.6)
  ctx.stroke()

  // Глаз.
  ctx.beginPath()
  ctx.arc(0, -r * 0.3, r * 0.3, 0, TAU)
  ctx.fillStyle = flash ? '#ffd6de' : '#ff4d6d'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0, -r * 0.3, r * 0.46, 0, TAU)
  ctx.strokeStyle = 'rgba(255,77,109,0.4)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.fillStyle = 'rgba(255,180,190,0.9)'
  ctx.beginPath()
  ctx.arc(-r * 0.08, -r * 0.36, r * 0.07, 0, TAU)
  ctx.fill()

  // Антенны.
  ctx.strokeStyle = 'rgba(255,120,145,0.6)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-r * 0.45, r * 0.45)
  ctx.lineTo(-r * 0.65, r * 0.8)
  ctx.moveTo(r * 0.45, r * 0.45)
  ctx.lineTo(r * 0.65, r * 0.8)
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

  aura(ctx, r * 1.9, r * 1.6, '#ff9f43', 0.12)
  shadow(ctx, r * 1.35, r * 1.1)

  // Лапы.
  ctx.lineCap = 'round'
  for (let i = 0; i < 4; i += 1) {
    const side = i < 2 ? -1 : 1
    const front = i % 2 === 0 ? -1 : 1
    const swing = Math.sin(time * 13 + i * 1.9) * r * 0.2
    const kneeX = side * r * 0.8 + swing
    const kneeY = front * r * 0.2
    const footX = side * r * 1.1 + swing * 1.5
    const footY = front * r * 0.85

    ctx.strokeStyle = '#2a1d12'
    ctx.lineWidth = r * 0.2
    ctx.beginPath()
    ctx.moveTo(side * r * 0.4, front * r * 0.15)
    ctx.lineTo(kneeX, kneeY)
    ctx.stroke()

    ctx.strokeStyle = '#ff9f43'
    ctx.lineWidth = r * 0.07
    ctx.beginPath()
    ctx.moveTo(kneeX, kneeY)
    ctx.lineTo(footX, footY)
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(footX, footY, r * 0.1, 0, TAU)
    ctx.fillStyle = '#ffb36b'
    ctx.fill()
  }

  // Корпус.
  ctx.beginPath()
  ctx.moveTo(0, -r * 1.25)
  ctx.lineTo(r * 0.62, -r * 0.2)
  ctx.lineTo(r * 0.48, r * 0.55)
  ctx.lineTo(0, r * 0.85)
  ctx.lineTo(-r * 0.48, r * 0.55)
  ctx.lineTo(-r * 0.62, -r * 0.2)
  ctx.closePath()
  ctx.fillStyle = flash ? '#ffffff' : '#1f1812'
  ctx.fill()
  ctx.strokeStyle = 'rgba(3,7,14,0.9)'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,159,67,0.8)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Позвоночник.
  ctx.strokeStyle = 'rgba(255,179,107,0.9)'
  ctx.lineWidth = r * 0.1
  ctx.beginPath()
  ctx.moveTo(0, -r * 0.95)
  ctx.lineTo(0, r * 0.5)
  ctx.stroke()

  // Голова-сенсор.
  ctx.beginPath()
  ctx.moveTo(0, -r * 1.35)
  ctx.lineTo(r * 0.26, -r * 0.95)
  ctx.lineTo(-r * 0.26, -r * 0.95)
  ctx.closePath()
  ctx.fillStyle = '#2a1d12'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,159,67,0.7)'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(0, -r * 1.05, r * 0.13, 0, TAU)
  ctx.fillStyle = '#ffb36b'
  ctx.fill()

  // Хвост.
  ctx.strokeStyle = 'rgba(255,159,67,0.55)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(0, r * 0.8)
  ctx.lineTo(0, r * 1.2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, r * 1.24, r * 0.07, 0, TAU)
  ctx.fillStyle = '#ff9f43'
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

  aura(ctx, r * 2.0, r * 1.8, '#b06bff', 0.13)
  shadow(ctx, r * 1.4, r * 1.15)

  // Тренога.
  ctx.lineCap = 'round'
  for (let i = 0; i < 3; i += 1) {
    const a = Math.PI / 2 + (i * TAU) / 3
    const kx = Math.cos(a) * r * 0.55
    const ky = Math.sin(a) * r * 0.55
    const fx = Math.cos(a) * r * 1.15
    const fy = Math.sin(a) * r * 1.15

    ctx.strokeStyle = '#241a3a'
    ctx.lineWidth = r * 0.2
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(kx, ky)
    ctx.stroke()

    ctx.strokeStyle = '#b06bff'
    ctx.lineWidth = r * 0.06
    ctx.beginPath()
    ctx.moveTo(kx, ky)
    ctx.lineTo(fx, fy)
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(fx, fy, r * 0.09, 0, TAU)
    ctx.fillStyle = '#d9c2ff'
    ctx.fill()
  }

  // База.
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.72, 0, TAU)
  ctx.fillStyle = flash ? '#ffffff' : '#1b1430'
  ctx.fill()
  ctx.strokeStyle = 'rgba(3,7,14,0.9)'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.strokeStyle = `rgba(176,107,255,${0.5 + 0.2 * Math.sin(time * 4)})`
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Корпус башни.
  roundRect(ctx, -r * 0.55, -r * 0.85, r * 1.1, r * 1.0, r * 0.22)
  ctx.fillStyle = flash ? '#ffffff' : '#261a44'
  ctx.fill()
  ctx.strokeStyle = 'rgba(3,7,14,0.9)'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.strokeStyle = 'rgba(176,107,255,0.75)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Стволы.
  for (const side of [-1, 1]) {
    roundRect(ctx, side * r * 0.26 - (side > 0 ? 0 : r * 0.2), -r * 1.9, r * 0.2, r * 1.25, r * 0.05)
    ctx.fillStyle = flash ? '#ffffff' : '#120d20'
    ctx.fill()
    ctx.strokeStyle = 'rgba(176,107,255,0.55)'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.fillStyle = charging ? '#e6d4ff' : '#b06bff'
    ctx.fillRect(side * r * 0.26 - (side > 0 ? 0 : r * 0.2), -r * 1.92, r * 0.2, r * 0.14)
  }

  // Ядро.
  const glow = charging ? 1 : 0.45 + 0.2 * Math.sin(time * 4)
  ctx.beginPath()
  ctx.arc(0, -r * 0.3, r * 0.28, 0, TAU)
  ctx.fillStyle = flash ? '#ffffff' : '#c9a7ff'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0, -r * 0.3, r * (0.42 + glow * 0.22), 0, TAU)
  ctx.strokeStyle = `rgba(176,107,255,${0.35 + glow * 0.4})`
  ctx.lineWidth = 2
  ctx.stroke()

  // Вентиляция.
  ctx.strokeStyle = 'rgba(180,140,255,0.35)'
  ctx.lineWidth = 1
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath()
    ctx.moveTo(-r * 0.3, r * 0.1 + i * r * 0.12)
    ctx.lineTo(r * 0.3, r * 0.1 + i * r * 0.12)
    ctx.stroke()
  }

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

  aura(ctx, r * 2.1, r * 1.9, '#ff5a4d', 0.12)
  shadow(ctx, r * 1.7, r * 1.4)

  // Гусеницы.
  for (const side of [-1, 1]) {
    roundRect(ctx, side * r * 0.95 - r * 0.28, -r * 0.7, r * 0.56, r * 1.5, r * 0.2)
    ctx.fillStyle = '#150d0c'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,120,100,0.4)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.strokeStyle = 'rgba(255,120,100,0.25)'
    ctx.lineWidth = 1
    for (let i = 0; i < 4; i += 1) {
      const ty = -r * 0.5 + i * r * 0.32
      ctx.beginPath()
      ctx.moveTo(side * r * 0.95 - r * 0.22, ty)
      ctx.lineTo(side * r * 0.95 + r * 0.22, ty)
      ctx.stroke()
    }
  }

  // Плечи.
  for (const side of [-1, 1]) {
    roundRect(ctx, side * r * 0.78 - (side > 0 ? 0 : r * 0.55), -r * 0.75, r * 0.55, r * 1.0, r * 0.18)
    ctx.fillStyle = flash ? '#ffffff' : '#4a1d18'
    ctx.fill()
    ctx.strokeStyle = 'rgba(3,7,14,0.9)'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,140,110,0.65)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }

  // Корпус.
  roundRect(ctx, -r * 0.72, -r * 0.9, r * 1.44, r * 1.55, r * 0.24)
  ctx.fillStyle = flash ? '#ffffff' : '#7a2b22'
  ctx.fill()
  ctx.strokeStyle = 'rgba(3,7,14,0.9)'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,150,120,0.55)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Пластины.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(-r * 0.55, -r * 0.18)
  ctx.lineTo(r * 0.55, -r * 0.18)
  ctx.moveTo(-r * 0.55, r * 0.28)
  ctx.lineTo(r * 0.55, r * 0.28)
  ctx.stroke()

  // Ядро.
  ctx.beginPath()
  ctx.arc(0, -r * 0.05, r * 0.2, 0, TAU)
  ctx.fillStyle = '#ffb36b'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0, -r * 0.05, r * 0.34, 0, TAU)
  ctx.strokeStyle = `rgba(255,179,107,${0.35 + 0.2 * Math.sin(time * 4)})`
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Голова и визор.
  roundRect(ctx, -r * 0.32, -r * 1.15, r * 0.64, r * 0.48, r * 0.12)
  ctx.fillStyle = flash ? '#ffffff' : '#2a100d'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,140,110,0.6)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = '#ff5a4d'
  ctx.fillRect(-r * 0.24, -r * 1.0, r * 0.48, r * 0.12)

  // Кулаки.
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(side * r * 1.02, r * 0.45, r * 0.22, 0, TAU)
    ctx.fillStyle = flash ? '#ffffff' : '#3a1511'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,120,100,0.55)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }

  const bob = Math.sin(time * 5) * 0.008
  ctx.scale(1 + bob, 1 - bob)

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

  aura(ctx, r * 2.2, r * 2.0, accent, 0.14)
  shadow(ctx, r * 1.9, r * 1.6)

  // Вращающиеся сегменты брони.
  ctx.save()
  ctx.rotate(time * 0.25)
  for (let i = 0; i < 8; i += 1) {
    ctx.save()
    ctx.rotate((i / 8) * TAU)
    ctx.beginPath()
    ctx.moveTo(r * 0.95, -r * 0.16)
    ctx.lineTo(r * 1.42, -r * 0.05)
    ctx.lineTo(r * 1.42, r * 0.05)
    ctx.lineTo(r * 0.95, r * 0.16)
    ctx.closePath()
    ctx.fillStyle = flash ? '#ffffff' : shade(accent, 0.22)
    ctx.fill()
    ctx.strokeStyle = withAlpha(accent, 0.55)
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()

  // Плечевые пушки.
  for (const side of [-1, 1]) {
    roundRect(
      ctx,
      side * r * 1.0 - (side > 0 ? 0 : r * 0.5),
      -r * 1.15,
      r * 0.5,
      r * 1.15,
      r * 0.12,
    )
    ctx.fillStyle = flash ? '#ffffff' : shade(accent, 0.28)
    ctx.fill()
    ctx.strokeStyle = 'rgba(3,7,14,0.9)'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.strokeStyle = withAlpha(accent, 0.65)
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.fillStyle = accent
    ctx.fillRect(
      side * r * 1.0 - (side > 0 ? 0 : r * 0.4),
      -r * 1.25,
      r * 0.3,
      r * 0.14,
    )
  }

  // Корпус: три слоя.
  roundRect(ctx, -r * 0.85, -r * 0.95, r * 1.7, r * 1.8, r * 0.26)
  ctx.fillStyle = flash ? '#ffffff' : shade(accent, 0.32)
  ctx.fill()
  ctx.strokeStyle = 'rgba(3,7,14,0.9)'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.strokeStyle = withAlpha(accent, 0.6)
  ctx.lineWidth = 1.5
  ctx.stroke()

  roundRect(ctx, -r * 0.66, -r * 0.72, r * 1.32, r * 1.3, r * 0.2)
  ctx.strokeStyle = withAlpha(accent, 0.35)
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Пластины.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(-r * 0.6, -r * 0.3)
  ctx.lineTo(r * 0.6, -r * 0.3)
  ctx.moveTo(-r * 0.6, r * 0.3)
  ctx.lineTo(r * 0.6, r * 0.3)
  ctx.stroke()

  // Реактор.
  const pulse = 0.5 + 0.5 * Math.sin(time * 5)
  const glow = charging ? 1 : pulse
  ctx.beginPath()
  ctx.arc(0, -r * 0.02, r * 0.32, 0, TAU)
  ctx.fillStyle = flash ? '#ffffff' : accent
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0, -r * 0.02, r * (0.46 + glow * 0.2), 0, TAU)
  ctx.strokeStyle = withAlpha(accent, 0.35 + glow * 0.4)
  ctx.lineWidth = 2.5
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, -r * 0.02, r * (0.62 + glow * 0.16), 0, TAU)
  ctx.strokeStyle = withAlpha(accent, 0.2 + glow * 0.2)
  ctx.lineWidth = 1
  ctx.stroke()

  // Голова.
  roundRect(ctx, -r * 0.34, -r * 1.28, r * 0.68, r * 0.46, r * 0.1)
  ctx.fillStyle = flash ? '#ffffff' : shade(accent, 0.18)
  ctx.fill()
  ctx.strokeStyle = 'rgba(3,7,14,0.9)'
  ctx.lineWidth = 2.5
  ctx.stroke()
  ctx.fillStyle = accent
  ctx.fillRect(-r * 0.26, -r * 1.16, r * 0.52, r * 0.12)

  // Индикаторы.
  ctx.fillStyle = withAlpha(accent, 0.8)
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath()
    ctx.arc((i - 1.5) * r * 0.28, r * 0.68, r * 0.05, 0, TAU)
    ctx.fill()
  }

  ctx.restore()
}

function shadow(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
): void {
  ctx.beginPath()
  ctx.ellipse(0, ry * 0.4, rx, ry * 0.75, 0, 0, TAU)
  ctx.fillStyle = 'rgba(0,0,0,0.32)'
  ctx.fill()
}

function aura(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  color: string,
  alpha: number,
): void {
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry))
  gradient.addColorStop(0, withAlpha(color, alpha))
  gradient.addColorStop(0.6, withAlpha(color, alpha * 0.4))
  gradient.addColorStop(1, withAlpha(color, 0))
  ctx.beginPath()
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU)
  ctx.fillStyle = gradient
  ctx.fill()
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
