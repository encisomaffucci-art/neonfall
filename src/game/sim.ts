import {
  ENEMY,
  ENEMY_KINDS,
  GOLD,
  HERO,
  ROOM,
  type EnemyKind,
  type EnemyKindDef,
} from './config'
import { DEFAULT_WEAPON, type WeaponStats } from './weapons'
import { createMods, UPGRADES, type Mods, type UpgradeDef } from './upgrades'
import { clamp, dist2, normalize, TAU } from '../core/math'
import { mulberry32, type Rng } from '../core/rng'

export interface InputState {
  x: number
  y: number
}

export interface HeroState {
  x: number
  y: number
  px: number
  py: number
  hp: number
  maxHp: number
  radius: number
  invuln: number
  aim: number
  moving: boolean
  aiming: boolean
}

export interface EnemyState {
  id: number
  kind: EnemyKind
  x: number
  y: number
  px: number
  py: number
  hp: number
  maxHp: number
  radius: number
  speed: number
  contactDamage: number
  alive: boolean
  flash: number
  touchCd: number
  spawn: number
  phase: number
  slowTime: number
  slowPower: number
  burnTime: number
  poisonTime: number
  dotTimer: number
  /** Стрелок / босс: перезарядка и телеграф выстрела. */
  fireCd: number
  telegraph: number
  /** Милишники: замах, перезарядка и рывок при ударе. */
  windup: number
  attackCd: number
  lunge: number
  /** Босс: рывок и номер паттерна. */
  dashTime: number
  dashVx: number
  dashVy: number
  pattern: number
}

export interface ArrowState {
  id: number
  x: number
  y: number
  px: number
  py: number
  vx: number
  vy: number
  damage: number
  radius: number
  life: number
  alive: boolean
  pierce: number
  hit: number[]
}

export interface BulletState {
  id: number
  x: number
  y: number
  px: number
  py: number
  vx: number
  vy: number
  radius: number
  damage: number
  life: number
  color: string
  alive: boolean
}

export interface DoorState {
  x: number
  y: number
  r: number
}

export type SimEvent =
  | { type: 'shoot'; x: number; y: number; angle: number }
  | { type: 'hit'; x: number; y: number; damage: number; crit?: boolean; element?: 'burn' | 'poison' }
  | { type: 'kill'; x: number; y: number }
  | { type: 'hurt'; x: number; y: number; damage: number }
  | { type: 'heal'; x: number; y: number; amount: number }
  | { type: 'chain'; x1: number; y1: number; x2: number; y2: number }
  | { type: 'wave'; wave: number; total: number }
  | { type: 'roomEnter'; room: number }
  | { type: 'cleared' }
  | { type: 'door' }
  | { type: 'bossCast'; x: number; y: number }
  | { type: 'bossDown'; x: number; y: number }
  | { type: 'over' }

type BossAttack =
  | 'radial'
  | 'aimed'
  | 'fan'
  | 'dash'
  | 'summonRunners'
  | 'summonTurrets'
  | 'spiral'
  | 'teleport'

/**
 * Вся игровая логика. Не знает про canvas, DOM и рендер —
 * поэтому её легко тестировать и позже переносить на другой движок.
 */
export class Sim {
  w = 390
  h = 844
  hero: HeroState = {
    x: 195,
    y: 490,
    px: 195,
    py: 490,
    hp: HERO.maxHp,
    maxHp: HERO.maxHp,
    radius: HERO.radius,
    invuln: 0,
    aim: -Math.PI / 2,
    moving: false,
    aiming: false,
  }
  enemies: EnemyState[] = []
  arrows: ArrowState[] = []
  bullets: BulletState[] = []
  door: DoorState | null = null
  boss: EnemyState | null = null
  mods: Mods = createMods()
  weapon: WeaponStats = DEFAULT_WEAPON
  owned: Record<string, number> = {}
  room = 1
  wave = 1
  wavesTotal: number = ROOM.baseWaves
  cleared = false
  time = 0
  kills = 0
  gold = 0
  over = false
  orbitAngle = 0
  /** dev-флаг: отключить автострельбу для проверки смерти. */
  noFire = false

  private events: SimEvent[] = []
  private rng: Rng = mulberry32(1)
  private nextId = 1
  private fireCd = 0
  private waitingNextWave = false
  private waveCountdown = 0
  private orbitCd = new Map<number, number>()

  get margin(): number {
    return Math.max(8, Math.min(this.w, this.h) * 0.02)
  }

  get isBossRoom(): boolean {
    return this.room % ROOM.bossEvery === 0
  }

  setBounds(w: number, h: number): void {
    this.w = Math.max(240, w)
    this.h = Math.max(320, h)
    const m = this.margin + this.hero.radius
    this.hero.x = clamp(this.hero.x, m, this.w - m)
    this.hero.y = clamp(this.hero.y, m, this.h - m)
    if (this.door) {
      this.door.x = clamp(this.door.x, m, this.w - m)
      this.door.y = clamp(this.door.y, m, this.h - m)
    }
  }

  reset(seed: number): void {
    this.rng = mulberry32(seed >>> 0)
    this.mods = createMods()
    this.owned = {}
    this.time = 0
    this.kills = 0
    this.gold = 0
    this.over = false
    this.events = []
    this.room = 1
    this.nextId = 1
    this.fireCd = 0
    this.orbitAngle = 0
    this.orbitCd.clear()

    const hx = this.w / 2
    this.hero = {
      x: hx,
      y: this.h * 0.72,
      px: hx,
      py: this.h * 0.72,
      hp: HERO.maxHp,
      maxHp: HERO.maxHp,
      radius: HERO.radius,
      invuln: 1,
      aim: -Math.PI / 2,
      moving: false,
      aiming: false,
    }

    this.enterRoom()
  }

  /** Dev: сразу начать с комнаты N. */
  startAtRoom(room: number): void {
    this.room = Math.max(1, room)
    this.enterRoom()
  }

  nextRoom(): void {
    this.room += 1
    this.enterRoom()
  }

  rollUpgradeChoices(count = 3): UpgradeDef[] {
    const available = UPGRADES.filter((u) => (this.owned[u.id] ?? 0) < u.max)
    const picks: UpgradeDef[] = []
    const groups: Array<'weapon' | 'element' | 'stat'> = ['weapon', 'element', 'stat']

    for (let i = groups.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.rng() * (i + 1))
      ;[groups[i], groups[j]] = [groups[j], groups[i]]
    }

    for (const group of groups) {
      if (picks.length >= count) break
      const pool = available.filter((u) => u.group === group && !picks.includes(u))
      if (pool.length === 0) continue
      picks.push(pool[Math.floor(this.rng() * pool.length)])
    }

    while (picks.length < count) {
      const pool = available.filter((u) => !picks.includes(u))
      if (pool.length === 0) break
      picks.push(pool[Math.floor(this.rng() * pool.length)])
    }

    return picks
  }

  applyUpgrade(id: string): void {
    const def = UPGRADES.find((u) => u.id === id)
    if (!def) return
    def.apply(this.mods)
    this.owned[id] = (this.owned[id] ?? 0) + 1
    if (def.maxHp) {
      this.hero.maxHp += def.maxHp
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + (def.heal ?? def.maxHp))
    }
  }

  step(dt: number, input: InputState): void {
    if (this.over) return
    this.time += dt

    const hero = this.hero
    hero.px = hero.x
    hero.py = hero.y
    hero.invuln = Math.max(0, hero.invuln - dt)
    this.fireCd = Math.max(0, this.fireCd - dt)

    for (const enemy of this.enemies) {
      enemy.flash = Math.max(0, enemy.flash - dt)
      enemy.touchCd = Math.max(0, enemy.touchCd - dt)
      enemy.slowTime = Math.max(0, enemy.slowTime - dt)
      enemy.burnTime = Math.max(0, enemy.burnTime - dt)
      enemy.poisonTime = Math.max(0, enemy.poisonTime - dt)
      if (enemy.spawn > 0) enemy.spawn = Math.max(0, enemy.spawn - dt)
    }
    this.updateDots(dt)

    if (this.waitingNextWave) {
      this.waveCountdown -= dt
      if (this.waveCountdown <= 0) {
        this.waitingNextWave = false
        this.wave += 1
        this.spawnWave()
      }
    }

    const mag = Math.hypot(input.x, input.y)
    const standing = mag < HERO.standThreshold
    hero.moving = !standing
    if (!standing) {
      const dir = normalize(input.x, input.y)
      const speed = HERO.speed * this.mods.moveSpeed
      hero.x += dir.x * speed * dt
      hero.y += dir.y * speed * dt
    }
    const m = this.margin + hero.radius
    hero.x = clamp(hero.x, m, this.w - m)
    hero.y = clamp(hero.y, m, this.h - m)

    const target = this.nearestEnemy()
    if (target) {
      hero.aim = Math.atan2(target.y - hero.y, target.x - hero.x)
      hero.aiming = standing
      if (standing && !this.noFire && this.fireCd <= 0) {
        this.fireCd = this.weapon.fireInterval / this.mods.fireRate
        this.shoot(hero.aim)
      }
    } else {
      hero.aiming = false
    }

    this.updateOrbits(dt)
    this.updateArrows(dt)
    this.updateEnemies(dt)
    this.updateBullets(dt)
    if (this.over) return

    if (this.cleared && this.door) {
      const rr = hero.radius + this.door.r * 0.6
      if (dist2(hero.x, hero.y, this.door.x, this.door.y) < rr * rr) {
        this.door = null
        this.events.push({ type: 'door' })
      }
    }

    if (this.enemies.some((e) => !e.alive)) {
      this.enemies = this.enemies.filter((e) => e.alive)
    }

    if (!this.cleared && !this.waitingNextWave && this.enemies.length === 0) {
      if (this.wave < this.wavesTotal) {
        this.waitingNextWave = true
        this.waveCountdown = ROOM.betweenWaves
      } else {
        this.clearRoom()
      }
    }
  }

  drainEvents(): SimEvent[] {
    if (this.events.length === 0) return []
    const out = this.events
    this.events = []
    return out
  }

  private enterRoom(): void {
    this.enemies = []
    this.arrows = []
    this.bullets = []
    this.boss = null
    this.door = null
    this.cleared = false
    this.waitingNextWave = false
    this.waveCountdown = 0
    this.wave = 1
    this.wavesTotal = this.isBossRoom ? 1 : this.wavesForRoom(this.room)

    const hx = this.w / 2
    const hy = this.h * 0.72
    this.hero.x = hx
    this.hero.y = hy
    this.hero.px = hx
    this.hero.py = hy
    this.hero.invuln = 1
    this.hero.aiming = false

    this.events.push({ type: 'roomEnter', room: this.room })
    this.spawnWave()
  }

  private wavesForRoom(room: number): number {
    return Math.min(
      ROOM.maxWaves,
      ROOM.baseWaves + Math.floor((room - 1) / ROOM.extraWaveEvery),
    )
  }

  private spawnWave(): void {
    if (this.isBossRoom) {
      this.spawnBoss()
      this.events.push({ type: 'wave', wave: 1, total: 1 })
      return
    }

    const strength =
      ROOM.baseEnemies +
      Math.floor((this.room - 1) / ROOM.extraEnemyEvery) +
      (this.wave - 1)
    const count = clamp(strength, 1, ROOM.maxEnemies)

    for (let i = 0; i < count; i += 1) this.spawnEnemy()
    this.events.push({ type: 'wave', wave: this.wave, total: this.wavesTotal })
  }

  private clearRoom(): void {
    this.cleared = true
    this.door = {
      x: this.w / 2,
      y: Math.max(120, this.h * 0.19),
      r: ROOM.doorRadius,
    }

    const heal = Math.min(ROOM.healOnClear, this.hero.maxHp - this.hero.hp)
    if (heal > 0) {
      this.hero.hp += heal
      this.events.push({ type: 'heal', x: this.hero.x, y: this.hero.y, amount: heal })
    }
    // В комнате босса не перетираем баннер «Страж повержен».
    if (!this.isBossRoom) this.events.push({ type: 'cleared' })
    this.gold += GOLD.roomClear + this.room * 2
  }

  private hurtHero(damage: number, x: number, y: number): void {
    if (this.hero.invuln > 0 || this.over) return
    const reduced = Math.max(1, damage - this.mods.armor)
    this.hero.hp = Math.max(0, this.hero.hp - reduced)
    this.hero.invuln = HERO.invulnTime
    this.events.push({ type: 'hurt', x, y, damage: reduced })
    if (this.hero.hp <= 0) {
      this.over = true
      this.events.push({ type: 'over' })
    }
  }

  private updateDots(dt: number): void {
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue
      if (enemy.burnTime <= 0 && enemy.poisonTime <= 0) continue

      enemy.dotTimer -= dt
      if (enemy.dotTimer > 0) continue
      enemy.dotTimer = 0.5

      let damage = 0
      if (enemy.burnTime > 0) damage += this.mods.burnDps * 0.5
      if (enemy.poisonTime > 0) damage += enemy.maxHp * this.mods.poisonPct * 0.5
      if (damage <= 0) continue

      enemy.hp -= damage
      enemy.flash = 0.06
      const element = enemy.burnTime > 0 ? 'burn' : 'poison'
      this.events.push({
        type: 'hit',
        x: enemy.x,
        y: enemy.y,
        damage: Math.max(1, Math.round(damage)),
        element,
      })
      if (enemy.hp <= 0) this.killEnemy(enemy)
    }
  }

  private updateOrbits(dt: number): void {
    for (const [id, left] of this.orbitCd) {
      const next = left - dt
      if (next <= 0) this.orbitCd.delete(id)
      else this.orbitCd.set(id, next)
    }

    const count = this.mods.orbits
    if (count <= 0) return

    this.orbitAngle = (this.orbitAngle + dt * 2.8) % TAU
    const radius = 48
    const damage = 8 * this.mods.damage

    for (let i = 0; i < count; i += 1) {
      const angle = this.orbitAngle + (i * TAU) / count
      const ox = this.hero.x + Math.cos(angle) * radius
      const oy = this.hero.y + Math.sin(angle) * radius

      for (const enemy of this.enemies) {
        if (!enemy.alive || this.orbitCd.has(enemy.id)) continue
        const rr = enemy.radius + 8
        if (dist2(ox, oy, enemy.x, enemy.y) > rr * rr) continue
        this.orbitCd.set(enemy.id, 0.35)
        this.damageEnemy(enemy, damage, ox, oy, false, true)
      }
    }
  }

  private updateArrows(dt: number): void {
    for (const arrow of this.arrows) {
      arrow.px = arrow.x
      arrow.py = arrow.y
      arrow.x += arrow.vx * dt
      arrow.y += arrow.vy * dt
      arrow.life -= dt

      if (
        arrow.life <= 0 ||
        arrow.x < -60 ||
        arrow.x > this.w + 60 ||
        arrow.y < -60 ||
        arrow.y > this.h + 60
      ) {
        arrow.alive = false
        continue
      }

      for (const enemy of this.enemies) {
        if (!enemy.alive || enemy.spawn > 0) continue
        if (arrow.hit.includes(enemy.id)) continue
        const rr = arrow.radius + enemy.radius
        // Проверка по всей траектории: иначе в упор стрела «перепрыгивает» врага.
        if (
          !this.segmentHitsCircle(
            arrow.px,
            arrow.py,
            arrow.x,
            arrow.y,
            enemy.x,
            enemy.y,
            rr,
          )
        ) {
          continue
        }

        arrow.hit.push(enemy.id)
        this.damageEnemy(enemy, arrow.damage, arrow.x, arrow.y, true, true)

        if (arrow.pierce > 0) {
          arrow.pierce -= 1
        } else {
          arrow.alive = false
          break
        }
      }
    }

    if (this.arrows.some((a) => !a.alive)) {
      this.arrows = this.arrows.filter((a) => a.alive)
    }
  }

  private updateEnemies(dt: number): void {
    const hero = this.hero
    const ramp = 1 + Math.min(0.5, this.time / 180)
    const melee: EnemyKind[] = ['grunt', 'runner', 'tank']

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue
      enemy.px = enemy.x
      enemy.py = enemy.y
      if (enemy.spawn > 0) continue

      const def = ENEMY_KINDS[enemy.kind]
      const dir = normalize(hero.x - enemy.x, hero.y - enemy.y)
      const slow = enemy.slowTime > 0 ? 1 - enemy.slowPower : 1
      const speed = enemy.speed * ramp * slow

      if (enemy.kind === 'boss') {
        this.updateBoss(enemy, dt, dir, speed)
        continue
      }

      if (enemy.kind === 'shooter') {
        this.updateShooter(enemy, dt, dir, speed, def)
      } else if (melee.includes(enemy.kind)) {
        const attackRange = hero.radius + enemy.radius + 8
        enemy.attackCd = Math.max(0, enemy.attackCd - dt)
        if (enemy.lunge > 0) enemy.lunge = Math.max(0, enemy.lunge - dt / 0.16)

        if (enemy.windup > 0) {
          // Замах: стоим на месте, удар наносится с дистанции.
          enemy.windup -= dt
          if (enemy.windup <= 0) {
            const reach = attackRange + 16
            if (dist2(enemy.x, enemy.y, hero.x, hero.y) <= reach * reach) {
              this.hurtHero(enemy.contactDamage, hero.x, hero.y)
            }
            enemy.attackCd = def.attackCooldown ?? 1.1
            enemy.lunge = 1
            if (this.over) return
          }
        } else if (dir.len > attackRange) {
          const wobbleAmp = enemy.kind === 'runner' ? 0.5 : 0.28
          const wobble = Math.sin(this.time * 2.1 + enemy.phase) * wobbleAmp
          const angle = Math.atan2(dir.y, dir.x) + wobble
          enemy.x += Math.cos(angle) * speed * dt
          enemy.y += Math.sin(angle) * speed * dt
        } else if (enemy.attackCd <= 0) {
          enemy.windup = def.windupTime ?? 0.35
        }
      }

      // Никто, кроме босса, не заходит в тело героя.
      const minDist = hero.radius + enemy.radius + 4
      const d = Math.sqrt(dist2(enemy.x, enemy.y, hero.x, hero.y))
      if (d > 0.001 && d < minDist) {
        const nx = (enemy.x - hero.x) / d
        const ny = (enemy.y - hero.y) / d
        enemy.x = hero.x + nx * minDist
        enemy.y = hero.y + ny * minDist
      }
    }

    // Мягкое расталкивание врагов между собой.
    for (let i = 0; i < this.enemies.length; i += 1) {
      const a = this.enemies[i]
      if (!a.alive) continue
      for (let j = i + 1; j < this.enemies.length; j += 1) {
        const b = this.enemies[j]
        if (!b.alive) continue
        const min = a.radius + b.radius
        const d2 = dist2(a.x, a.y, b.x, b.y)
        if (d2 <= 0.001 || d2 >= min * min) continue
        const d = Math.sqrt(d2)
        const push = (min - d) * 0.5
        const nx = (b.x - a.x) / d
        const ny = (b.y - a.y) / d
        a.x -= nx * push
        a.y -= ny * push
        b.x += nx * push
        b.y += ny * push
      }
    }

    const m = this.margin
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue
      const r = m + enemy.radius
      enemy.x = clamp(enemy.x, r, this.w - r)
      enemy.y = clamp(enemy.y, r, this.h - r)
    }

    // Контактный урон остаётся только у босса (рывок).
    for (const enemy of this.enemies) {
      if (!enemy.alive || enemy.kind !== 'boss' || enemy.spawn > 0) continue
      const rr = hero.radius + enemy.radius - 2
      if (dist2(hero.x, hero.y, enemy.x, enemy.y) > rr * rr) continue
      if (enemy.touchCd > 0 || hero.invuln > 0) continue
      enemy.touchCd = ENEMY.contactCooldown
      this.hurtHero(enemy.contactDamage, hero.x, hero.y)
      if (this.over) return
    }
  }

  private updateShooter(
    enemy: EnemyState,
    dt: number,
    dir: { x: number; y: number; len: number },
    speed: number,
    def: EnemyKindDef,
  ): void {
    if (enemy.telegraph > 0) {
      enemy.telegraph -= dt
      if (enemy.telegraph <= 0) {
        this.fireEnemyBullet(enemy, def)
        enemy.fireCd = def.shootInterval ?? 2.4
      }
      return
    }

    enemy.fireCd = Math.max(0, enemy.fireCd - dt)
    if (enemy.fireCd <= 0) enemy.telegraph = 0.5

    const keep = def.keepDistance ?? 200
    let angle = Math.atan2(dir.y, dir.x)
    if (dir.len > keep + 30) {
      // подходим
    } else if (dir.len < keep - 50) {
      angle += Math.PI
    } else {
      angle += (enemy.id % 2 === 0 ? 1 : -1) * (Math.PI / 2)
    }
    enemy.x += Math.cos(angle) * speed * dt
    enemy.y += Math.sin(angle) * speed * dt
  }

  private updateBoss(
    boss: EnemyState,
    dt: number,
    dir: { x: number; y: number; len: number },
    speed: number,
  ): void {
    if (boss.dashTime > 0) {
      boss.dashTime -= dt
      boss.x += boss.dashVx * dt
      boss.y += boss.dashVy * dt
      return
    }

    if (boss.telegraph > 0) {
      boss.telegraph -= dt
      if (boss.telegraph <= 0) this.bossAttack(boss)
      return
    }

    boss.fireCd = Math.max(0, boss.fireCd - dt)
    if (dir.len > 280) {
      boss.x += dir.x * speed * dt
      boss.y += dir.y * speed * dt
    } else if (dir.len < 170) {
      boss.x -= dir.x * speed * 0.7 * dt
      boss.y -= dir.y * speed * 0.7 * dt
    } else {
      boss.x += -dir.y * speed * 0.5 * dt
      boss.y += dir.x * speed * 0.5 * dt
    }

    if (boss.fireCd <= 0) {
      boss.telegraph = 0.55
      boss.fireCd = 2.5
      boss.pattern = (boss.pattern + 1) % this.bossPatterns().length
    }
  }

  private bossPatterns(): BossAttack[] {
    const chapter = Math.floor((this.room - 1) / 5) % 3
    if (chapter === 1) return ['summonTurrets', 'aimed', 'fan', 'dash', 'radial']
    if (chapter === 2) return ['spiral', 'radial', 'teleport', 'aimed', 'dash']
    return ['radial', 'aimed', 'fan', 'dash', 'summonRunners']
  }

  private bossAttack(boss: EnemyState): void {
    const base = Math.atan2(this.hero.y - boss.y, this.hero.x - boss.x)
    this.events.push({ type: 'bossCast', x: boss.x, y: boss.y })

    const attack = this.bossPatterns()[boss.pattern]
    switch (attack) {
      case 'radial': {
        const count = 12
        for (let i = 0; i < count; i += 1) {
          const angle = (i / count) * TAU
          this.spawnBullet(boss.x, boss.y, angle, 195, 12, '#ffb36b', 3)
        }
        break
      }
      case 'aimed': {
        for (const offset of [-0.16, 0, 0.16]) {
          this.spawnBullet(boss.x, boss.y, base + offset, 320, 10, '#ff6b8a', 2.2)
        }
        break
      }
      case 'fan': {
        const count = 5
        for (let i = 0; i < count; i += 1) {
          const angle = base + (i - (count - 1) / 2) * 0.14
          this.spawnBullet(boss.x, boss.y, angle, 285, 10, '#ffd166', 2.2)
        }
        break
      }
      case 'dash': {
        boss.dashTime = 0.34
        boss.dashVx = Math.cos(base) * 430
        boss.dashVy = Math.sin(base) * 430
        break
      }
      case 'summonRunners': {
        const count = this.room >= 10 ? 3 : 2
        for (let i = 0; i < count; i += 1) {
          const angle = -Math.PI / 2 + (i - (count - 1) / 2) * 0.6
          this.spawnEnemy(
            'runner',
            boss.x + Math.cos(angle) * 70,
            boss.y + Math.sin(angle) * 70,
          )
        }
        break
      }
      case 'summonTurrets': {
        const count = this.room >= 10 ? 2 : 1
        for (let i = 0; i < count; i += 1) {
          const angle = -Math.PI / 2 + (i - (count - 1) / 2) * 0.9
          this.spawnEnemy(
            'shooter',
            boss.x + Math.cos(angle) * 85,
            boss.y + Math.sin(angle) * 85,
          )
        }
        break
      }
      case 'spiral': {
        const rings = 3
        const perRing = 9
        for (let ring = 0; ring < rings; ring += 1) {
          for (let i = 0; i < perRing; i += 1) {
            const angle = (i / perRing) * TAU + ring * 0.24
            this.spawnBullet(
              boss.x,
              boss.y,
              angle,
              165 + ring * 18,
              10,
              '#7dffb0',
              3.2,
            )
          }
        }
        break
      }
      case 'teleport': {
        const m = this.margin + boss.radius
        const angle = this.rng() * TAU
        const distance = 190 + this.rng() * 70
        const nx = clamp(this.hero.x + Math.cos(angle) * distance, m, this.w - m)
        const ny = clamp(this.hero.y + Math.sin(angle) * distance, m, this.h - m)

        this.events.push({ type: 'bossCast', x: boss.x, y: boss.y })
        boss.x = nx
        boss.y = ny
        boss.px = nx
        boss.py = ny
        this.events.push({ type: 'bossCast', x: nx, y: ny })

        for (let i = 0; i < 8; i += 1) {
          this.spawnBullet(nx, ny, (i / 8) * TAU, 185, 10, '#7dffb0', 3)
        }
        break
      }
    }
  }

  private fireEnemyBullet(enemy: EnemyState, def: EnemyKindDef): void {
    const angle = Math.atan2(this.hero.y - enemy.y, this.hero.x - enemy.x)
    const speed = def.bulletSpeed ?? 230
    const damage = def.bulletDamage ?? 9
    this.spawnBullet(
      enemy.x + Math.cos(angle) * (enemy.radius + 6),
      enemy.y + Math.sin(angle) * (enemy.radius + 6),
      angle,
      speed,
      damage,
      '#c98bff',
      2.6,
    )
  }

  private spawnBullet(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    color: string,
    life: number,
    radius = 6,
  ): void {
    this.bullets.push({
      id: this.nextId,
      x,
      y,
      px: x,
      py: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius,
      damage,
      life,
      color,
      alive: true,
    })
    this.nextId += 1
  }

  private updateBullets(dt: number): void {
    for (const bullet of this.bullets) {
      bullet.px = bullet.x
      bullet.py = bullet.y
      bullet.x += bullet.vx * dt
      bullet.y += bullet.vy * dt
      bullet.life -= dt

      if (
        bullet.life <= 0 ||
        bullet.x < -40 ||
        bullet.x > this.w + 40 ||
        bullet.y < -40 ||
        bullet.y > this.h + 40
      ) {
        bullet.alive = false
        continue
      }

      const rr = bullet.radius + this.hero.radius
      if (
        this.segmentHitsCircle(
          bullet.px,
          bullet.py,
          bullet.x,
          bullet.y,
          this.hero.x,
          this.hero.y,
          rr,
        )
      ) {
        bullet.alive = false
        this.hurtHero(bullet.damage, this.hero.x, this.hero.y)
        if (this.over) return
      }
    }

    if (this.bullets.some((b) => !b.alive)) {
      this.bullets = this.bullets.filter((b) => b.alive)
    }
  }

  private segmentHitsCircle(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
    r: number,
  ): boolean {
    const dx = bx - ax
    const dy = by - ay
    const len2 = dx * dx + dy * dy
    let t = 0
    if (len2 > 1e-6) {
      t = ((cx - ax) * dx + (cy - ay) * dy) / len2
      t = clamp(t, 0, 1)
    }
    const px = ax + dx * t
    const py = ay + dy * t
    return dist2(px, py, cx, cy) <= r * r
  }

  private damageEnemy(
    enemy: EnemyState,
    amount: number,
    x: number,
    y: number,
    canCrit: boolean,
    allowChain: boolean,
  ): void {
    if (!enemy.alive) return

    let damage = amount
    let crit = false
    if (canCrit && this.mods.critChance > 0 && this.rng() < this.mods.critChance) {
      crit = true
      damage *= this.mods.critMul
    }

    enemy.hp -= damage
    enemy.flash = 0.09

    if (allowChain) {
      if (this.mods.slow > 0) {
        enemy.slowPower = Math.max(enemy.slowPower, this.mods.slow)
        enemy.slowTime = this.mods.slowTime
      }
      if (this.mods.burnDps > 0) enemy.burnTime = Math.max(enemy.burnTime, 2.5)
      if (this.mods.poisonPct > 0) enemy.poisonTime = Math.max(enemy.poisonTime, 4)
    }

    this.events.push({ type: 'hit', x, y, damage: Math.round(damage), crit })

    if (allowChain) this.tryChain(enemy, x, y)
    if (enemy.hp <= 0) this.killEnemy(enemy)
  }

  private tryChain(source: EnemyState, x: number, y: number): void {
    if (this.mods.chainDamage <= 0) return

    let best: EnemyState | null = null
    let bestD = 170 * 170
    for (const enemy of this.enemies) {
      if (!enemy.alive || enemy === source) continue
      const d = dist2(x, y, enemy.x, enemy.y)
      if (d < bestD) {
        bestD = d
        best = enemy
      }
    }
    if (!best) return

    this.events.push({ type: 'chain', x1: x, y1: y, x2: best.x, y2: best.y })
    this.damageEnemy(best, this.mods.chainDamage, best.x, best.y, false, false)
  }

  private nearestEnemy(): EnemyState | null {
    let best: EnemyState | null = null
    let bestD = Number.POSITIVE_INFINITY
    for (const enemy of this.enemies) {
      if (!enemy.alive || enemy.spawn > 0) continue
      const d = dist2(this.hero.x, this.hero.y, enemy.x, enemy.y)
      if (d < bestD) {
        bestD = d
        best = enemy
      }
    }
    return best
  }

  private shoot(angle: number): void {
    const hero = this.hero
    const ox = hero.x + Math.cos(angle) * (hero.radius + 2)
    const oy = hero.y + Math.sin(angle) * (hero.radius + 2)
    const count = Math.max(1, this.weapon.count + this.mods.extraArrows)
    const damage = this.weapon.damage * this.mods.damage

    const sideX = Math.cos(angle + Math.PI / 2)
    const sideY = Math.sin(angle + Math.PI / 2)
    for (let i = 0; i < count; i += 1) {
      const offset = (i - (count - 1) / 2) * 12
      this.spawnArrow(ox + sideX * offset, oy + sideY * offset, angle, damage)
    }

    const fan = this.mods.fanArrows + this.weapon.fan
    for (let i = 1; i <= fan; i += 1) {
      for (const sign of [1, -1]) {
        const a = angle + this.weapon.spread * i * sign
        const fx = hero.x + Math.cos(a) * (hero.radius + 2)
        const fy = hero.y + Math.sin(a) * (hero.radius + 2)
        this.spawnArrow(fx, fy, a, damage)
      }
    }

    if (this.mods.back) {
      this.spawnArrow(ox, oy, angle + Math.PI, damage)
    }
  }

  private spawnArrow(x: number, y: number, angle: number, damage: number): void {
    this.arrows.push({
      id: this.nextId,
      x,
      y,
      px: x,
      py: y,
      vx: Math.cos(angle) * this.weapon.arrowSpeed,
      vy: Math.sin(angle) * this.weapon.arrowSpeed,
      damage,
      radius: 6,
      life: this.weapon.life,
      alive: true,
      pierce: this.mods.pierce + this.weapon.pierce,
      hit: [],
    })
    this.nextId += 1
    this.events.push({ type: 'shoot', x, y, angle })
  }

  private killEnemy(enemy: EnemyState): void {
    enemy.alive = false
    this.kills += 1
    this.gold += GOLD.kill[enemy.kind]
    this.orbitCd.delete(enemy.id)

    if (enemy.kind === 'boss') {
      this.boss = null
      this.bullets = []
      this.events.push({ type: 'bossDown', x: enemy.x, y: enemy.y })
      for (const other of this.enemies) {
        if (other !== enemy && other.alive) {
          other.alive = false
          this.events.push({ type: 'kill', x: other.x, y: other.y })
        }
      }
    } else {
      this.events.push({ type: 'kill', x: enemy.x, y: enemy.y })
    }

    if (this.mods.lifesteal > 0) {
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + this.mods.lifesteal)
    }
  }

  private pickKind(): EnemyKind {
    const kinds = (Object.keys(ENEMY_KINDS) as EnemyKind[]).filter(
      (kind) => ENEMY_KINDS[kind].weight > 0 && this.room >= ENEMY_KINDS[kind].minRoom,
    )
    const chapter = Math.floor((this.room - 1) / 5) % 3
    const weightOf = (kind: EnemyKind): number =>
      ENEMY_KINDS[kind].weight * chapterWeight(kind, chapter)
    const total = kinds.reduce((sum, kind) => sum + weightOf(kind), 0)

    let roll = this.rng() * total
    for (const kind of kinds) {
      roll -= weightOf(kind)
      if (roll <= 0) return kind
    }
    return 'grunt'
  }

  private spawnEnemy(kind: EnemyKind = this.pickKind(), atX?: number, atY?: number): void {
    const def = ENEMY_KINDS[kind]
    const m = this.margin
    const r = def.radius
    const minX = m + r
    const maxX = this.w - m - r
    const minY = m + r
    const maxY = this.h - m - r

    let x = minX
    let y = minY
    let spawn: number = ENEMY.spawnTime

    if (atX !== undefined && atY !== undefined) {
      x = clamp(atX, minX, maxX)
      y = clamp(atY, minY, maxY)
      spawn = 0.5
    } else {
      const side = Math.floor(this.rng() * 4)
      for (let attempt = 0; attempt < 14; attempt += 1) {
        if (side === 0) {
          x = minX + this.rng() * Math.max(1, maxX - minX)
          y = minY + 50
        } else if (side === 1) {
          x = maxX
          y = minY + this.rng() * Math.max(1, maxY - minY)
        } else if (side === 2) {
          x = minX + this.rng() * Math.max(1, maxX - minX)
          y = maxY
        } else {
          x = minX
          y = minY + this.rng() * Math.max(1, maxY - minY)
        }
        if (dist2(x, y, this.hero.x, this.hero.y) > 170 * 170) break
      }
    }

    const hpMul = 1 + (this.room - 1) * 0.1
    const speedMul = 1 + Math.min(0.5, (this.room - 1) * 0.035)
    const hp = Math.round(def.hp * hpMul)
    const isMelee = kind === 'grunt' || kind === 'runner' || kind === 'tank'

    this.enemies.push({
      id: this.nextId,
      kind,
      x,
      y,
      px: x,
      py: y,
      hp,
      maxHp: hp,
      radius: r,
      speed: (def.speedMin + this.rng() * (def.speedMax - def.speedMin)) * speedMul,
      contactDamage: def.contactDamage,
      alive: true,
      flash: 0,
      touchCd: 0,
      spawn,
      phase: this.rng() * Math.PI * 2,
      slowTime: 0,
      slowPower: 0,
      burnTime: 0,
      poisonTime: 0,
      dotTimer: 0,
      fireCd: def.shootInterval ? 0.7 + this.rng() * 1.2 : 0,
      telegraph: 0,
      windup: 0,
      attackCd: isMelee ? 0.3 + this.rng() * 0.6 : 0,
      lunge: 0,
      dashTime: 0,
      dashVx: 0,
      dashVy: 0,
      pattern: 4,
    })
    this.nextId += 1
  }

  private spawnBoss(): void {
    const def = ENEMY_KINDS.boss
    const hp = Math.round(420 + this.room * 55)
    const x = this.w / 2
    const y = Math.max(160, this.h * 0.24)

    const boss: EnemyState = {
      id: this.nextId,
      kind: 'boss',
      x,
      y,
      px: x,
      py: y,
      hp,
      maxHp: hp,
      radius: def.radius,
      speed: def.speedMin,
      contactDamage: def.contactDamage,
      alive: true,
      flash: 0,
      touchCd: 0,
      spawn: 1,
      phase: 0,
      slowTime: 0,
      slowPower: 0,
      burnTime: 0,
      poisonTime: 0,
      dotTimer: 0,
      fireCd: 1.6,
      telegraph: 0,
      windup: 0,
      attackCd: 0,
      lunge: 0,
      dashTime: 0,
      dashVx: 0,
      dashVy: 0,
      pattern: 4,
    }

    this.boss = boss
    this.enemies.push(boss)
    this.nextId += 1
  }
}

/** Перекос состава врагов по главам. */
function chapterWeight(kind: EnemyKind, chapter: number): number {
  if (chapter === 1) {
    if (kind === 'shooter') return 1.7
    if (kind === 'tank') return 1.4
    if (kind === 'grunt') return 0.8
    return 1
  }
  if (chapter === 2) {
    if (kind === 'grunt') return 0.55
    if (kind === 'tank') return 1.35
    if (kind === 'shooter' || kind === 'runner') return 1.2
    return 1
  }
  if (kind === 'grunt') return 1.3
  if (kind === 'runner') return 1.2
  if (kind === 'shooter') return 0.5
  if (kind === 'tank') return 0.4
  return 1
}
