import { audio } from './audio'
import {
  drawBossModel,
  drawDroneModel,
  drawHeroModel,
  drawRunnerModel,
  drawTankModel,
  drawTurretModel,
} from './models'
import {
  ENEMY,
  ENEMY_KINDS,
  HERO,
} from './config'
import { Effects } from './effects'
import { Sim, type InputState, type SimEvent } from './sim'
import type { UpgradeDef } from './upgrades'
import { Joystick } from '../ui/joystick'
import { Hud, deathButtons, energyChipRect, hitHudButton, menuButtons, soundButtonRect, type Phase } from '../ui/hud'
import { drawAd, drawChests, drawLoot, hitChest, layoutChests } from '../ui/metaScreen'
import { drawGear, hitGearBack, hitGearRow, layoutGear } from '../ui/gearScreen'
import {
  AD_COOLDOWN_MS,
  AD_DURATION,
  CHEST_COST,
  ENERGY_AD_REWARD,
  GOLD_AD_REWARD,
  MAX_ENERGY,
  RUN_ENERGY_COST,
  energyNextMs,
  equipItem,
  loadMeta,
  metaBonus,
  openLoot,
  refreshEnergy,
  saveMeta,
  weaponFor,
  type LootResult,
  type MetaState,
} from './meta'
import { SETTING, bossNameFor, chapterIndex, chapterName, chapterNumber, chapterTheme, isChapterStart, withAlpha } from './theme'
import { drawUpgradeScreen, hitTestUpgrade, layoutUpgradeCards } from '../ui/upgradeScreen'
import { clamp, lerp, normalize, TAU } from '../core/math'
import { randomSeed } from '../core/rng'
import { roundRect } from '../render/draw'
import type { Surface } from '../render/canvas'

const BEST_KEY = 'arrowfall.best'
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

function readBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY) ?? 0) || 0
  } catch {
    return 0
  }
}

function writeBest(value: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(value))
  } catch {
    /* приватный режим — просто не сохраняем рекорд */
  }
}

export class Game {
  private readonly ctx: CanvasRenderingContext2D
  private readonly sim = new Sim()
  private readonly joystick = new Joystick()
  private readonly hud = new Hud()
  private readonly effects = new Effects()
  private readonly keys = new Set<string>()

  private phase: Phase = 'menu'
  private pointerId: number | null = null
  private shake = 0
  private runTime = 0
  private anim = 0
  private best = readBest()
  private bgGradient: CanvasGradient | null = null
  private bgChapter = -1
  private bgAccent = '#43e0ff'
  private banner: { text: string; t: number } | null = null
  private transition: { dir: 'out' | 'in'; t: number } | null = null
  private choices: UpgradeDef[] | null = null
  private meta: MetaState = loadMeta()
  private metaReturn: 'menu' | 'dead' = 'menu'
  private metaMessage: { text: string; t: number; tone: 'good' | 'bad' } | null = null
  private goldBanked = false
  private loot: LootResult | null = null
  private adTime = 0
  private adKind: 'chest' | 'gold' | 'energy' = 'chest'
  private adReturn: 'menu' | 'dead' | 'meta' = 'meta'
  private energyNotice: { text: string; t: number } | null = null
  private hitStop = 0
  private flash = 0
  private lootTime = 0
  private readonly debugHp: number
  private readonly debugNoFire: boolean
  private readonly debugRoom: number

  constructor(private readonly surface: Surface) {
    this.ctx = surface.ctx
    this.sim.setBounds(surface.view.w, surface.view.h)
    this.sim.reset(randomSeed())
    this.bindInput()
    this.onResize()

    const params = new URLSearchParams(window.location.search)
    this.debugHp = Number(params.get('hp')) || 0
    this.debugNoFire = params.has('nofire')
    this.debugRoom = Number(params.get('room')) || 1

    // dev-флаги для быстрой проверки геймплея и скриншотов
    if (params.has('play')) this.startRun()
  }

  onResize(): void {
    this.sim.setBounds(this.surface.view.w, this.surface.view.h)
    this.buildBackground()
  }

  private buildBackground(): void {
    const { ctx, view } = this.surface
    const theme = chapterTheme(this.sim.room)
    const gradient = ctx.createRadialGradient(
      view.w / 2,
      view.h * 0.4,
      Math.min(view.w, view.h) * 0.1,
      view.w / 2,
      view.h * 0.5,
      Math.max(view.w, view.h) * 0.8,
    )
    gradient.addColorStop(0, theme.bgTop)
    gradient.addColorStop(1, theme.bgBottom)
    this.bgGradient = gradient
    this.bgChapter = chapterIndex(this.sim.room)
    this.bgAccent = theme.accent
  }

  fixedUpdate(dt: number): void {
    this.anim += dt
    this.effects.update(dt)
    this.shake = Math.max(0, this.shake - dt * 26)
    this.flash = Math.max(0, this.flash - dt * 2.5)

    if (refreshEnergy(this.meta)) saveMeta(this.meta)
    if (this.energyNotice) {
      this.energyNotice.t -= dt
      if (this.energyNotice.t <= 0) this.energyNotice = null
    }

    if (this.banner) {
      this.banner.t -= dt
      if (this.banner.t <= 0) this.banner = null
    }

    if (this.metaMessage) {
      this.metaMessage.t -= dt
      if (this.metaMessage.t <= 0) this.metaMessage = null
    }

    if (this.phase === 'ad') {
      this.adTime -= dt
      if (this.adTime <= 0) this.finishAd()
      return
    }

    if (this.phase === 'meta' || this.phase === 'loot' || this.phase === 'gear') {
      if (this.phase === 'loot') this.lootTime += dt
      return
    }

    // Переход между комнатами: на пике затемнения показываем апгрейды.
    if (this.transition) {
      const tr = this.transition

      if (tr.dir === 'in') {
        tr.t += dt / 0.22
        if (tr.t >= 1) this.transition = null
        return
      }

      if (this.phase === 'upgrade') return

      tr.t += dt / 0.22
      if (tr.t >= 1) {
        tr.t = 1
        const picks = this.sim.rollUpgradeChoices(3)
        if (picks.length === 0) {
          this.finishUpgrade()
          return
        }
        this.phase = 'upgrade'
        this.choices = picks
        this.joystick.reset()
        this.pointerId = null
      }
      return
    }

    if (this.phase !== 'playing') return

    this.runTime += dt
    if (this.hitStop > 0) {
      this.hitStop -= dt
    } else {
      this.sim.step(dt, this.readInput())
    }

    for (const event of this.sim.drainEvents()) this.handleEvent(event)

    if (this.sim.over && this.phase === 'playing') {
      this.phase = 'dead'
      this.joystick.reset()
      this.pointerId = null
      if (!this.goldBanked) {
        this.meta.gold += this.sim.gold
        saveMeta(this.meta)
        this.goldBanked = true
      }
      if (this.sim.kills > this.best) {
        this.best = this.sim.kills
        writeBest(this.best)
      }
    }
  }

  draw(alpha: number): void {
    const { ctx, view } = this.surface

    this.drawBackground()
    ctx.save()
    if (this.shake > 0.1) {
      ctx.translate(
        (Math.random() * 2 - 1) * this.shake,
        (Math.random() * 2 - 1) * this.shake,
      )
    }
    this.drawWorld(alpha)
    this.effects.draw(ctx)
    ctx.restore()

    this.drawJoystick()

    if (this.flash > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${(this.flash * 0.55).toFixed(3)})`
      ctx.fillRect(0, 0, view.w, view.h)
    }

    if (this.phase === 'playing') {
      const ratio = this.sim.hero.hp / this.sim.hero.maxHp
      if (ratio < 0.35) {
        const k = 1 - Math.max(0, ratio) / 0.35
        const gradient = ctx.createRadialGradient(
          view.w / 2,
          view.h / 2,
          Math.min(view.w, view.h) * 0.28,
          view.w / 2,
          view.h / 2,
          Math.max(view.w, view.h) * 0.72,
        )
        gradient.addColorStop(0, 'rgba(255,40,60,0)')
        gradient.addColorStop(
          1,
          `rgba(255,30,50,${(0.12 + 0.2 * k + 0.04 * Math.sin(this.anim * 4)).toFixed(3)})`,
        )
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, view.w, view.h)
      }
    }

    const pulse = 0.5 + 0.5 * Math.sin(this.anim * 3.2)

    if (this.banner) {
      const alpha = clamp(this.banner.t / 0.45, 0, 1)
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.textAlign = 'center'
      ctx.font = `800 22px ${FONT}`
      ctx.lineWidth = 5
      ctx.strokeStyle = 'rgba(3,8,14,0.7)'
      ctx.strokeText(this.banner.text, view.w / 2, view.h * 0.3)
      ctx.fillStyle = 'rgba(190,250,255,0.95)'
      ctx.fillText(this.banner.text, view.w / 2, view.h * 0.3)
      ctx.restore()
    }

    this.hud.draw(ctx, view, {
      phase: this.phase,
      hp: this.sim.hero.hp,
      maxHp: this.sim.hero.maxHp,
      kills: this.sim.kills,
      elapsed: this.runTime,
      best: this.best,
      hintAlpha:
        this.phase === 'playing' ? clamp((7 - this.runTime) / 1.2, 0, 1) : 0,
      pulse,
      room: this.sim.room,
      wave: this.sim.wave,
      wavesTotal: this.sim.wavesTotal,
      cleared: this.sim.cleared,
      boss:
        this.sim.boss && this.sim.boss.alive
          ? { hp: this.sim.boss.hp, maxHp: this.sim.boss.maxHp }
          : null,
      gold: this.sim.gold,
      totalGold: this.meta.gold,
      chapter: chapterNumber(this.sim.room),
      chapterName: chapterName(this.sim.room),
      chapterAccent: withAlpha(chapterTheme(this.sim.room).accent, 0.62),
      bossName:
        this.sim.boss && this.sim.boss.alive ? bossNameFor(this.sim.room) : null,
      settingTitle: SETTING.title,
      energy: {
        current: this.meta.energy,
        max: MAX_ENERGY,
        nextMs: energyNextMs(this.meta),
        adReady: Date.now() >= this.meta.energyAdReadyAt,
        cooldownMs: Math.max(0, this.meta.energyAdReadyAt - Date.now()),
        notice: this.energyNotice?.text ?? '',
        noticeAlpha: this.energyNotice
          ? clamp(this.energyNotice.t / 0.6, 0, 1)
          : 0,
      },
      muted: audio.isMuted,
    })

    if (this.transition) {
      const t = Math.min(this.transition.t, 1)
      const alpha = this.transition.dir === 'out' ? t : 1 - t
      ctx.fillStyle = `rgba(4,7,12,${alpha.toFixed(3)})`
      ctx.fillRect(0, 0, view.w, view.h)
    }

    if (this.phase === 'upgrade' && this.choices) {
      const cards = layoutUpgradeCards(view, this.choices)
      drawUpgradeScreen(ctx, view, cards, this.sim.owned, pulse, this.sim.room)
    }

    if (this.phase === 'meta') {
      const layout = layoutChests(view)
      const message = this.metaMessage
        ? {
            text: this.metaMessage.text,
            alpha: clamp(this.metaMessage.t / 0.5, 0, 1),
            color: this.metaMessage.tone === 'bad' ? '#ffb3c1' : '#7dffb0',
          }
        : null
      drawChests(ctx, view, layout, this.meta, pulse, message)
    } else if (this.phase === 'loot' && this.loot) {
      drawLoot(ctx, view, this.loot, pulse, Math.min(1, this.lootTime / 0.25))
    } else if (this.phase === 'ad') {
      drawAd(ctx, view, this.adTime, AD_DURATION, this.adKind)
    } else if (this.phase === 'gear') {
      drawGear(ctx, view, layoutGear(view, this.meta), this.meta, pulse)
    }
  }

  private bindInput(): void {
    const canvas = this.surface.canvas

    canvas.addEventListener(
      'pointerdown',
      (event: PointerEvent) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return
        event.preventDefault()
        audio.unlock()

        if (this.phase === 'ad') return

        if (this.phase === 'loot') {
          this.closeLoot()
          return
        }

        if (this.phase === 'gear') {
          const point = this.localPoint(event)
          const layout = layoutGear(this.surface.view, this.meta)
          if (hitGearBack(layout, point.x, point.y)) {
            audio.click()
            this.closeGear()
            return
          }
          const row = hitGearRow(layout, point.x, point.y)
          if (row) {
            if (equipItem(this.meta, row.def.id)) {
              saveMeta(this.meta)
              audio.upgrade()
            }
          }
          return
        }

        if (this.phase === 'meta') {
          const point = this.localPoint(event)
          const layout = layoutChests(this.surface.view)
          const hit = hitChest(layout, point.x, point.y)
          if (hit === 'back') {
            audio.click()
            this.closeMeta()
          } else if (hit === 'gear') {
            audio.click()
            this.openGear()
          } else if (hit === 'buy') this.buyChest()
          else if (hit === 'adChest') this.watchAd('chest')
          else if (hit === 'adGold') this.watchAd('gold')
          return
        }

        if (this.phase === 'upgrade') {
          if (!this.choices) return
          const point = this.localPoint(event)
          const cards = layoutUpgradeCards(this.surface.view, this.choices)
          const def = hitTestUpgrade(cards, point.x, point.y)
          if (def) this.chooseUpgrade(def)
          return
        }

        if (this.transition) return

        if (this.phase === 'menu' || this.phase === 'dead') {
          const view = this.surface.view
          const point = this.localPoint(event)
          const screen: 'menu' | 'dead' = this.phase === 'menu' ? 'menu' : 'dead'

          const sound = soundButtonRect(
            view.w,
            view.h,
            view.safe.bottom,
            view.safe.right,
          )
          if (
            point.x >= sound.x &&
            point.x <= sound.x + sound.w &&
            point.y >= sound.y &&
            point.y <= sound.y + sound.h
          ) {
            audio.toggleMuted()
            audio.click()
            return
          }

          // Чип «+3 энергии за рекламу».
          const chip = energyChipRect(view.w, view.h, screen)
          if (
            this.meta.energy < MAX_ENERGY &&
            point.x >= chip.x &&
            point.x <= chip.x + chip.w &&
            point.y >= chip.y &&
            point.y <= chip.y + chip.h
          ) {
            this.watchAd('energy')
            return
          }

          const list =
            this.phase === 'menu' ? menuButtons(view.w, view.h) : deathButtons(view.w, view.h)
          const button = hitHudButton(list, point.x, point.y)
          if (button?.id === 'meta') {
            this.openMeta(this.phase === 'menu' ? 'menu' : 'dead')
            return
          }

          if (!this.tryStart()) return
          // Первый тап сразу становится стиком: можно начать движение,
          // не отпуская палец.
          this.pointerId = event.pointerId
          this.joystick.start(event.pointerId, point.x, point.y)
          return
        }

        if (this.pointerId !== null) return

        this.pointerId = event.pointerId
        const point = this.localPoint(event)
        this.joystick.start(event.pointerId, point.x, point.y)
      },
      { passive: false },
    )

    window.addEventListener(
      'pointermove',
      (event: PointerEvent) => {
        if (event.pointerId !== this.pointerId) return
        const point = this.localPoint(event)
        this.joystick.move(event.pointerId, point.x, point.y)
      },
      { passive: true },
    )

    const release = (event: PointerEvent): void => {
      if (event.pointerId !== this.pointerId) return
      this.pointerId = null
      this.joystick.end(event.pointerId)
    }
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)

    window.addEventListener('keydown', (event: KeyboardEvent) => {
      audio.unlock()
      if (event.code === 'KeyM') {
        audio.toggleMuted()
        return
      }

      if (
        event.code === 'Space' ||
        event.code.startsWith('Arrow') ||
        event.code === 'KeyW' ||
        event.code === 'KeyA' ||
        event.code === 'KeyS' ||
        event.code === 'KeyD'
      ) {
        event.preventDefault()
      }
      if (this.phase === 'meta' || this.phase === 'gear') {
        if (event.code === 'Escape' || event.code === 'Enter') {
          if (this.phase === 'gear') this.closeGear()
          else this.closeMeta()
        }
        return
      }

      if (this.phase === 'upgrade') {
        const index =
          event.code === 'Digit1'
            ? 0
            : event.code === 'Digit2'
              ? 1
              : event.code === 'Digit3'
                ? 2
                : -1
        if (index >= 0 && this.choices && this.choices[index]) {
          this.chooseUpgrade(this.choices[index])
        }
        return
      }

      this.keys.add(event.code)
      if (
        (event.code === 'Space' || event.code === 'Enter') &&
        (this.phase === 'menu' || this.phase === 'dead')
      ) {
        this.tryStart()
      }
    })
    window.addEventListener('keyup', (event: KeyboardEvent) => {
      this.keys.delete(event.code)
    })
    window.addEventListener('blur', () => this.keys.clear())
  }

  private localPoint(event: PointerEvent): { x: number; y: number } {
    const rect = this.surface.canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  private openMeta(from: 'menu' | 'dead'): void {
    this.metaReturn = from
    this.phase = 'meta'
    this.joystick.reset()
    this.pointerId = null
    this.metaMessage = null
    this.loot = null
  }

  private closeMeta(): void {
    this.phase = this.metaReturn
    this.metaMessage = null
  }

  private openGear(): void {
    this.phase = 'gear'
    this.joystick.reset()
    this.pointerId = null
  }

  private closeGear(): void {
    this.phase = 'meta'
  }

  private buyChest(): void {
    audio.click()
    if (this.meta.gold < CHEST_COST) {
      this.showMetaMessage('Не хватает золота', 'bad')
      return
    }
    this.meta.gold -= CHEST_COST
    this.grantLoot()
  }

  private watchAd(kind: 'chest' | 'gold' | 'energy'): void {
    audio.click()
    const now = Date.now()
    const readyAt =
      kind === 'chest'
        ? this.meta.adReadyAt
        : kind === 'gold'
          ? this.meta.goldAdReadyAt
          : this.meta.energyAdReadyAt

    if (now < readyAt) {
      if (kind === 'energy') this.setEnergyNotice('Реклама пока недоступна')
      else this.showMetaMessage('Реклама пока недоступна', 'bad')
      return
    }

    if (kind === 'chest') this.meta.adReadyAt = now + AD_COOLDOWN_MS
    else if (kind === 'gold') this.meta.goldAdReadyAt = now + AD_COOLDOWN_MS
    else this.meta.energyAdReadyAt = now + AD_COOLDOWN_MS

    saveMeta(this.meta)
    this.adKind = kind
    this.adReturn =
      this.phase === 'menu' || this.phase === 'dead' ? this.phase : 'meta'
    this.adTime = AD_DURATION
    this.phase = 'ad'
  }

  private finishAd(): void {
    const back = this.adReturn

    if (this.adKind === 'chest') {
      this.grantLoot()
      return
    }

    if (this.adKind === 'gold') {
      this.meta.gold += GOLD_AD_REWARD
      saveMeta(this.meta)
      this.phase = back
      this.showMetaMessage(`Реклама: +${GOLD_AD_REWARD} золота`)
      audio.energy()
      return
    }

    const wasFull = this.meta.energy >= MAX_ENERGY
    this.meta.energy = Math.min(MAX_ENERGY, this.meta.energy + ENERGY_AD_REWARD)
    if (wasFull) this.meta.energyAt = Date.now()
    saveMeta(this.meta)
    this.phase = back
    this.setEnergyNotice(`Реклама: +${ENERGY_AD_REWARD} энергии`)
    audio.energy()
  }

  private grantLoot(): void {
    const result = openLoot(this.meta)
    saveMeta(this.meta)
    this.loot = result
    this.phase = 'loot'
    this.lootTime = 0
    audio.chest()
    if (result.kind === 'item') {
      window.setTimeout(() => audio.loot(result.def.rarity), 160)
    } else {
      window.setTimeout(() => audio.energy(), 160)
    }
  }

  private closeLoot(): void {
    audio.click()
    this.loot = null
    this.phase = 'meta'
  }

  private showMetaMessage(text: string, tone: 'good' | 'bad' = 'good'): void {
    this.metaMessage = { text, t: 1.6, tone }
  }

  private setEnergyNotice(text: string): void {
    this.energyNotice = { text, t: 2.2 }
  }

  private tryStart(): boolean {
    const now = Date.now()
    refreshEnergy(this.meta, now)

    if (this.meta.energy < RUN_ENERGY_COST) {
      this.setEnergyNotice('Нет энергии: подожди или посмотри рекламу')
      saveMeta(this.meta)
      return false
    }

    const wasFull = this.meta.energy >= MAX_ENERGY
    this.meta.energy -= RUN_ENERGY_COST
    if (wasFull) this.meta.energyAt = now
    saveMeta(this.meta)
    this.startRun()
    return true
  }

  private startRun(): void {
    this.phase = 'playing'
    this.sim.setBounds(this.surface.view.w, this.surface.view.h)
    this.sim.reset(randomSeed())
    this.applyMeta()
    if (this.debugHp > 0) this.sim.hero.hp = Math.min(this.sim.hero.hp, this.debugHp)
    this.sim.noFire = this.debugNoFire
    if (this.debugRoom > 1) this.sim.startAtRoom(this.debugRoom)
    this.effects.clear()
    this.joystick.reset()
    this.pointerId = null
    this.runTime = 0
    this.shake = 0
    this.banner = null
    this.transition = null
    this.choices = null
    this.metaMessage = null
    this.goldBanked = false
    this.loot = null
    this.adTime = 0
    this.energyNotice = null
  }

  private applyMeta(): void {
    const bonus = metaBonus(this.meta)
    this.sim.mods.damage += bonus.damage
    this.sim.mods.fireRate += bonus.fireRate
    this.sim.mods.moveSpeed += bonus.speed
    this.sim.mods.critChance += bonus.crit
    this.sim.mods.lifesteal += bonus.lifesteal
    this.sim.mods.armor += bonus.armor
    this.sim.hero.maxHp += bonus.hp
    this.sim.hero.hp = this.sim.hero.maxHp
    this.sim.weapon = weaponFor(this.meta)
  }

  private chooseUpgrade(def: UpgradeDef): void {
    if (this.phase !== 'upgrade') return
    audio.upgrade()
    this.sim.applyUpgrade(def.id)
    this.finishUpgrade()
  }

  private finishUpgrade(): void {
    this.choices = null
    this.phase = 'playing'
    this.sim.nextRoom()
    this.effects.clear()
    for (const event of this.sim.drainEvents()) this.handleEvent(event)
    this.transition = { dir: 'in', t: 0 }
    this.shake = 0
  }

  private readInput(): InputState {
    let x = this.joystick.vector.x
    let y = this.joystick.vector.y

    const keys = this.keys
    const kx =
      (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) -
      (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0)
    const ky =
      (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) -
      (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0)

    if (kx !== 0 || ky !== 0) {
      const dir = normalize(kx, ky)
      x += dir.x
      y += dir.y
    }

    const len = Math.hypot(x, y)
    if (len > 1) {
      x /= len
      y /= len
    }
    return { x, y }
  }

  private handleEvent(event: SimEvent): void {
    switch (event.type) {
      case 'shoot':
        this.effects.spark(event.x, event.y, '255,224,102', 2)
        audio.shoot()
        break
      case 'hit':
        if (event.element === 'burn') {
          this.effects.spark(event.x, event.y, '255,150,70', 2)
          this.effects.text(event.x, event.y - 12, String(event.damage), '255,150,70', 13)
        } else if (event.element === 'poison') {
          this.effects.spark(event.x, event.y, '120,255,140', 2)
          this.effects.text(event.x, event.y - 12, String(event.damage), '120,255,140', 13)
        } else if (event.crit) {
          this.effects.spark(event.x, event.y, '255,140,90', 6)
          this.effects.text(event.x, event.y - 14, `${event.damage}!`, '255,150,90', 19)
          this.shake = Math.max(this.shake, 2)
          audio.hit(true)
        } else {
          this.effects.spark(event.x, event.y, '255,255,220', 3)
          this.effects.text(event.x, event.y - 12, String(event.damage), '255,240,160', 15)
          audio.hit(false)
        }
        break
      case 'chain':
        this.effects.addBolt(event.x1, event.y1, event.x2, event.y2)
        this.shake = Math.max(this.shake, 2)
        audio.chain()
        break
      case 'kill':
        this.effects.burst(event.x, event.y, '255,77,109', 9)
        this.shake = Math.max(this.shake, 3)
        audio.kill()
        break
      case 'hurt':
        this.effects.burst(event.x, event.y, '67,224,255', 6)
        this.shake = Math.max(this.shake, 8)
        audio.hurt()
        break
      case 'heal':
        this.effects.text(event.x, event.y - 26, `+${event.amount}`, '120,255,180', 17)
        audio.heal()
        break
      case 'wave':
        this.showBanner(`ВОЛНА ${event.wave} / ${event.total}`, 1.4)
        audio.wave()
        break
      case 'roomEnter':
        if (isChapterStart(event.room)) {
          this.showBanner(
            `ГЛАВА ${chapterNumber(event.room)} · ${chapterName(event.room)}`,
            2,
          )
        } else {
          this.showBanner(`КОМНАТА ${event.room}`, 1.7)
        }
        break
      case 'cleared':
        this.showBanner('КОМНАТА ЗАЧИЩЕНА', 2.2)
        audio.clear()
        break
      case 'door':
        if (!this.transition) {
          this.transition = { dir: 'out', t: 0 }
          this.joystick.reset()
          this.pointerId = null
          audio.door()
        }
        break
      case 'bossCast':
        this.effects.burst(event.x, event.y, '255,170,90', 5)
        this.shake = Math.max(this.shake, 3)
        audio.bossCast()
        break
      case 'bossDown':
        this.effects.burst(event.x, event.y, '255,90,110', 26)
        this.effects.burst(event.x, event.y, '255,220,150', 14)
        this.shake = Math.max(this.shake, 14)
        this.hitStop = 0.12
        this.flash = 0.6
        this.showBanner(`${bossNameFor(this.sim.room)} ПОВЕРЖЕН`, 2.4)
        audio.bossDown()
        break
      case 'over':
        audio.death()
        break
    }
  }

  private showBanner(text: string, seconds: number): void {
    this.banner = { text, t: seconds }
  }

  private drawBackground(): void {
    const { ctx, view } = this.surface

    if (chapterIndex(this.sim.room) !== this.bgChapter) this.buildBackground()

    ctx.fillStyle = this.bgGradient ?? '#070a10'
    ctx.fillRect(0, 0, view.w, view.h)

    const gap = 56
    ctx.beginPath()
    for (let x = gap; x < view.w; x += gap) {
      ctx.moveTo(x + 0.5, 0)
      ctx.lineTo(x + 0.5, view.h)
    }
    for (let y = gap; y < view.h; y += gap) {
      ctx.moveTo(0, y + 0.5)
      ctx.lineTo(view.w, y + 0.5)
    }
    ctx.strokeStyle = withAlpha(this.bgAccent, 0.06)
    ctx.lineWidth = 1
    ctx.stroke()

    const m = this.sim.margin
    roundRect(ctx, m, m, view.w - m * 2, view.h - m * 2, 20)
    ctx.strokeStyle = withAlpha(this.bgAccent, 0.18)
    ctx.lineWidth = 2
    ctx.stroke()
  }

  private drawWorld(alpha: number): void {
    const { ctx } = this
    const sim = this.sim
    const showActors = this.phase === 'playing' || this.phase === 'upgrade'

    const door = sim.door
    if (showActors && door) {
      const pulse = 0.5 + 0.5 * Math.sin(this.anim * 4)
      ctx.save()

      ctx.beginPath()
      ctx.arc(door.x, door.y, door.r + 12 + pulse * 4, 0, TAU)
      ctx.fillStyle = `rgba(67,255,190,${0.07 + pulse * 0.05})`
      ctx.fill()

      ctx.beginPath()
      ctx.arc(door.x, door.y, door.r, 0, TAU)
      ctx.lineWidth = 4
      ctx.strokeStyle = `rgba(90,255,200,${0.6 + pulse * 0.35})`
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(door.x, door.y, door.r * 0.55, 0, TAU)
      ctx.fillStyle = `rgba(90,255,200,${0.12 + pulse * 0.12})`
      ctx.fill()

      ctx.translate(door.x, door.y)
      ctx.rotate(this.anim * 1.6)
      ctx.lineWidth = 2
      ctx.strokeStyle = 'rgba(170,255,230,0.7)'
      for (let i = 0; i < 4; i += 1) {
        const start = (i * Math.PI) / 2
        ctx.beginPath()
        ctx.arc(0, 0, door.r + 7, start, start + 0.45)
        ctx.stroke()
      }
      ctx.restore()

      ctx.textAlign = 'center'
      ctx.font = `700 10px ${FONT}`
      ctx.fillStyle = 'rgba(140,255,215,0.9)'
      ctx.fillText('ВЫХОД', door.x, door.y + door.r + 18)
    }

    const hero = sim.hero
    const hx = lerp(hero.px, hero.x, alpha)
    const hy = lerp(hero.py, hero.y, alpha)

    for (const enemy of showActors ? sim.enemies : []) {
      const def = ENEMY_KINDS[enemy.kind]
      const spawnMax = enemy.kind === 'boss' ? 1 : ENEMY.spawnTime
      const grow = enemy.spawn > 0 ? 1 - enemy.spawn / spawnMax : 1
      const r = enemy.radius * (0.55 + 0.45 * grow)
      let x = lerp(enemy.px, enemy.x, alpha)
      let y = lerp(enemy.py, enemy.y, alpha)

      if (enemy.lunge > 0) {
        const angle = Math.atan2(hy - y, hx - x)
        x += Math.cos(angle) * 6 * enemy.lunge
        y += Math.sin(angle) * 6 * enemy.lunge
      }

      ctx.save()
      ctx.globalAlpha = 0.35 + 0.65 * grow

      if (enemy.spawn > 0) {
        ctx.beginPath()
        ctx.arc(x, y, enemy.radius * (1.6 - 0.4 * grow), 0, TAU)
        ctx.strokeStyle = 'rgba(255,120,145,0.45)'
        ctx.lineWidth = 2
        ctx.stroke()
      }

      ctx.beginPath()
      ctx.arc(x, y, r + 7, 0, TAU)
      ctx.fillStyle = 'rgba(255,77,109,0.13)'
      ctx.fill()

      const facing = Math.atan2(hy - y, hx - x)
      const flash = enemy.flash > 0
      const mr = r * 1.08

      if (enemy.kind === 'boss') {
        drawBossModel(
          ctx,
          x,
          y,
          mr,
          facing,
          this.anim,
          flash,
          enemy.telegraph > 0,
          chapterTheme(this.sim.room).bossAccent,
        )
      } else if (enemy.kind === 'grunt') {
        drawDroneModel(ctx, x, y, mr, facing, this.anim + enemy.phase, flash)
      } else if (enemy.kind === 'runner') {
        drawRunnerModel(ctx, x, y, mr, facing, this.anim + enemy.phase, flash)
      } else if (enemy.kind === 'shooter') {
        drawTurretModel(ctx, x, y, mr, facing, this.anim, flash, enemy.telegraph > 0)
      } else {
        drawTankModel(ctx, x, y, mr, facing, this.anim, flash)
      }

      let status: string | null = null
      if (enemy.flash > 0) status = 'rgba(255,255,255,0.9)'
      else if (enemy.burnTime > 0) status = 'rgba(255,150,70,0.9)'
      else if (enemy.poisonTime > 0) status = 'rgba(120,255,140,0.9)'
      else if (enemy.slowTime > 0) status = 'rgba(143,216,255,0.9)'
      if (status) {
        ctx.beginPath()
        ctx.arc(x, y, r + 3, 0, TAU)
        ctx.strokeStyle = status
        ctx.lineWidth = 2
        ctx.stroke()
      }

      if (enemy.windup > 0) {
        const k = 1 - enemy.windup / (def.windupTime ?? 0.4)
        ctx.beginPath()
        ctx.arc(x, y, r + 5 + (1 - k) * 12, 0, TAU)
        ctx.strokeStyle = 'rgba(255,120,145,0.9)'
        ctx.lineWidth = 2.5
        ctx.stroke()
      }

      if (enemy.kind === 'boss' && enemy.telegraph > 0) {
        const k = 1 - Math.min(1, enemy.telegraph / 0.55)
        ctx.beginPath()
        ctx.arc(x, y, r + 12 + (1 - k) * 30, 0, TAU)
        ctx.strokeStyle = 'rgba(255,90,110,0.85)'
        ctx.lineWidth = 3
        ctx.stroke()
      }

      if (enemy.kind !== 'boss' && enemy.hp < enemy.maxHp && grow > 0.99) {
        const bw = 30
        const bh = 3
        const bx = x - bw / 2
        const by = y - r - 11
        ctx.fillStyle = 'rgba(0,0,0,0.55)'
        ctx.fillRect(bx, by, bw, bh)
        ctx.fillStyle = '#ff8fa3'
        ctx.fillRect(bx, by, bw * clamp(enemy.hp / enemy.maxHp, 0, 1), bh)
      }
      ctx.restore()
    }

    for (const arrow of showActors ? sim.arrows : []) {
      const x = lerp(arrow.px, arrow.x, alpha)
      const y = lerp(arrow.py, arrow.y, alpha)
      const angle = Math.atan2(arrow.vy, arrow.vx)

      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)

      ctx.fillStyle = 'rgba(67,224,255,0.25)'
      ctx.fillRect(-24, -2, 16, 4)

      ctx.globalAlpha = 0.35
      ctx.fillStyle = '#43e0ff'
      roundRect(ctx, -11, -4.5, 20, 9, 4.5)
      ctx.fill()
      ctx.globalAlpha = 1

      ctx.fillStyle = '#bff8ff'
      roundRect(ctx, -9, -2.5, 16, 5, 2.5)
      ctx.fill()

      ctx.beginPath()
      ctx.moveTo(13, 0)
      ctx.lineTo(6, -4)
      ctx.lineTo(6, 4)
      ctx.closePath()
      ctx.fillStyle = '#eaffff'
      ctx.fill()

      ctx.restore()
    }

    for (const bullet of showActors ? sim.bullets : []) {
      const x = lerp(bullet.px, bullet.x, alpha)
      const y = lerp(bullet.py, bullet.y, alpha)

      ctx.save()
      ctx.globalAlpha = 0.22
      ctx.fillStyle = bullet.color
      ctx.beginPath()
      ctx.arc(x, y, bullet.radius + 6, 0, TAU)
      ctx.fill()

      ctx.globalAlpha = 1
      ctx.beginPath()
      ctx.arc(x, y, bullet.radius, 0, TAU)
      ctx.fill()

      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.beginPath()
      ctx.arc(x - 1.5, y - 1.5, bullet.radius * 0.35, 0, TAU)
      ctx.fill()
      ctx.restore()
    }

    if (!showActors) return

    if (hero.aiming) {
      ctx.save()
      ctx.translate(
        hx + Math.cos(hero.aim) * HERO.aimLength,
        hy + Math.sin(hero.aim) * HERO.aimLength,
      )
      ctx.rotate(hero.aim)
      ctx.beginPath()
      ctx.moveTo(7, 0)
      ctx.lineTo(-5, -5)
      ctx.lineTo(-2, 0)
      ctx.lineTo(-5, 5)
      ctx.closePath()
      ctx.fillStyle = 'rgba(200,250,255,0.95)'
      ctx.fill()
      ctx.restore()
    }

    ctx.save()
    if (hero.invuln > 0) {
      ctx.globalAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(this.anim * 28))
    }

    ctx.beginPath()
    ctx.arc(hx, hy, hero.radius + 9, 0, TAU)
    ctx.fillStyle = 'rgba(67,224,255,0.14)'
    ctx.fill()

    drawHeroModel(ctx, hx, hy, hero.radius * 1.15, hero.aim, this.anim)

    const orbitCount = sim.mods.orbits
    if (orbitCount > 0) {
      for (let i = 0; i < orbitCount; i += 1) {
        const angle = sim.orbitAngle + (i * TAU) / orbitCount
        const bx = hx + Math.cos(angle) * 48
        const by = hy + Math.sin(angle) * 48
        ctx.save()
        ctx.translate(bx, by)
        ctx.rotate(angle + Math.PI / 2)
        ctx.fillStyle = 'rgba(169,255,207,0.95)'
        ctx.beginPath()
        ctx.moveTo(0, -9)
        ctx.lineTo(5, 7)
        ctx.lineTo(-5, 7)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
    }
    ctx.restore()
  }

  private drawJoystick(): void {
    const j = this.joystick
    if (!j.active) return

    const ctx = this.ctx
    ctx.save()
    ctx.globalAlpha = 0.55

    ctx.beginPath()
    ctx.arc(j.ox, j.oy, j.radius, 0, TAU)
    ctx.fillStyle = 'rgba(157,243,255,0.07)'
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = 'rgba(157,243,255,0.7)'
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(j.kx, j.ky, 24, 0, TAU)
    ctx.fillStyle = 'rgba(157,243,255,0.55)'
    ctx.fill()

    ctx.restore()
  }
}
