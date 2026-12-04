export const STAGE = {
  step: 1 / 60,
  maxSteps: 6,
} as const

export const HERO = {
  radius: 15,
  speed: 210,
  maxHp: 100,
  invulnTime: 0.7,
  standThreshold: 0.18,
  aimLength: 27,
} as const

export const ENEMY = {
  spawnTime: 0.4,
  contactCooldown: 0.9,
} as const

export type EnemyKind = 'grunt' | 'runner' | 'shooter' | 'tank' | 'boss'

export interface EnemyKindDef {
  hp: number
  speedMin: number
  speedMax: number
  radius: number
  contactDamage: number
  body: string
  accent: string
  /** Вес при выборе типа для волны. */
  weight: number
  /** С какой комнаты появляется. */
  minRoom: number
  shootInterval?: number
  bulletSpeed?: number
  bulletDamage?: number
  keepDistance?: number
  /** Милишники: перезарядка удара и замах. */
  attackCooldown?: number
  windupTime?: number
}

export const ENEMY_KINDS: Record<EnemyKind, EnemyKindDef> = {
  grunt: {
    hp: 44,
    speedMin: 68,
    speedMax: 96,
    radius: 16,
    contactDamage: 12,
    body: '#ff4d6d',
    accent: '#54101d',
    weight: 60,
    minRoom: 1,
    attackCooldown: 1.15,
    windupTime: 0.38,
  },
  runner: {
    hp: 26,
    speedMin: 135,
    speedMax: 168,
    radius: 13,
    contactDamage: 10,
    body: '#ff9f43',
    accent: '#5a2a0a',
    weight: 26,
    minRoom: 3,
    attackCooldown: 0.95,
    windupTime: 0.28,
  },
  shooter: {
    hp: 38,
    speedMin: 50,
    speedMax: 64,
    radius: 15,
    contactDamage: 8,
    body: '#b06bff',
    accent: '#2f1450',
    weight: 22,
    minRoom: 4,
    shootInterval: 2.4,
    bulletSpeed: 235,
    bulletDamage: 9,
    keepDistance: 205,
  },
  tank: {
    hp: 115,
    speedMin: 34,
    speedMax: 44,
    radius: 22,
    contactDamage: 18,
    body: '#c0392b',
    accent: '#3a0d0a',
    weight: 16,
    minRoom: 6,
    attackCooldown: 1.6,
    windupTime: 0.55,
  },
  boss: {
    hp: 600,
    speedMin: 48,
    speedMax: 48,
    radius: 34,
    contactDamage: 20,
    body: '#ff5a6e',
    accent: '#3a0a12',
    weight: 0,
    minRoom: 99,
  },
}

export const GOLD = {
  kill: {
    grunt: 1,
    runner: 1,
    shooter: 2,
    tank: 3,
    boss: 25,
  },
  /** За зачистку комнаты: GOLD.roomClear + room * 2. */
  roomClear: 8,
} as const

export const ROOM = {
  baseWaves: 2,
  extraWaveEvery: 3,
  maxWaves: 3,
  baseEnemies: 2,
  extraEnemyEvery: 3,
  maxEnemies: 5,
  betweenWaves: 0.9,
  doorRadius: 28,
  healOnClear: 8,
  bossEvery: 5,
} as const
