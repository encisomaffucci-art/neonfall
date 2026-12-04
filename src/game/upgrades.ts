export type UpgradeIcon =
  | 'arrow'
  | 'chevrons'
  | 'arrows'
  | 'fan'
  | 'pierce'
  | 'star'
  | 'burst'
  | 'bolt'
  | 'heart'
  | 'drop'
  | 'snow'
  | 'chain'
  | 'flame'
  | 'poison'
  | 'orbit'
  | 'double'

export type UpgradeGroup = 'weapon' | 'element' | 'stat'

/** Модификаторы забега. Живут в Sim, сбрасываются на новом забеге. */
export interface Mods {
  damage: number
  fireRate: number
  moveSpeed: number
  extraArrows: number
  fanArrows: number
  pierce: number
  critChance: number
  critMul: number
  lifesteal: number
  armor: number
  /** Стихии — постоянные эффекты попаданий. */
  chainDamage: number
  burnDps: number
  poisonPct: number
  slow: number
  slowTime: number
  orbits: number
  back: boolean
}

export function createMods(): Mods {
  return {
    damage: 1,
    fireRate: 1,
    moveSpeed: 1,
    extraArrows: 0,
    fanArrows: 0,
    pierce: 0,
    critChance: 0.05,
    critMul: 2,
    lifesteal: 0,
    armor: 0,
    chainDamage: 0,
    burnDps: 0,
    poisonPct: 0,
    slow: 0,
    slowTime: 0,
    orbits: 0,
    back: false,
  }
}

export interface UpgradeDef {
  id: string
  name: string
  desc: string
  color: string
  icon: UpgradeIcon
  group: UpgradeGroup
  /** Сколько раз апгрейд может выпасть за забег. */
  max: number
  apply: (mods: Mods) => void
  maxHp?: number
  heal?: number
}

export const UPGRADES: UpgradeDef[] = [
  // ── Оружие ──────────────────────────────────────────────
  {
    id: 'multishot',
    name: 'Сдвоенный выстрел',
    desc: '+1 снаряд вперёд',
    color: '#ff9f68',
    icon: 'arrows',
    group: 'weapon',
    max: 3,
    apply: (m) => {
      m.extraArrows += 1
    },
  },
  {
    id: 'fan',
    name: 'Веер плазмы',
    desc: '+2 снаряда под углом',
    color: '#ffc48a',
    icon: 'fan',
    group: 'weapon',
    max: 2,
    apply: (m) => {
      m.fanArrows += 1
    },
  },
  {
    id: 'firerate',
    name: 'Охлаждение',
    desc: '+18% скорости стрельбы',
    color: '#9df3ff',
    icon: 'chevrons',
    group: 'weapon',
    max: 5,
    apply: (m) => {
      m.fireRate += 0.18
    },
  },
  {
    id: 'pierce',
    name: 'Бронебойные',
    desc: 'Пробивают +1 врага',
    color: '#c9a7ff',
    icon: 'pierce',
    group: 'weapon',
    max: 3,
    apply: (m) => {
      m.pierce += 1
    },
  },
  {
    id: 'back',
    name: 'Выстрел назад',
    desc: 'Дополнительный снаряд назад',
    color: '#ffb3c1',
    icon: 'double',
    group: 'weapon',
    max: 1,
    apply: (m) => {
      m.back = true
    },
  },

  // ── Стихии (постоянные эффекты попаданий) ───────────────
  {
    id: 'lightning',
    name: 'Цепная молния',
    desc: 'Каждое попадание бьёт молнией соседа',
    color: '#ffe066',
    icon: 'chain',
    group: 'element',
    max: 3,
    apply: (m) => {
      m.chainDamage += 8
    },
  },
  {
    id: 'fire',
    name: 'Термозаряды',
    desc: 'Поджигает: 6 урона в секунду',
    color: '#ff8a4c',
    icon: 'flame',
    group: 'element',
    max: 3,
    apply: (m) => {
      m.burnDps += 6
    },
  },
  {
    id: 'ice',
    name: 'Криозаряды',
    desc: 'Замедляют врага при попадании',
    color: '#8fd8ff',
    icon: 'snow',
    group: 'element',
    max: 3,
    apply: (m) => {
      m.slow = Math.min(0.55, m.slow + 0.18)
      m.slowTime = 1.2
    },
  },
  {
    id: 'poison',
    name: 'Кислотные заряды',
    desc: 'Кислота: 2% макс. HP в секунду',
    color: '#8dff9a',
    icon: 'poison',
    group: 'element',
    max: 3,
    apply: (m) => {
      m.poisonPct += 0.02
    },
  },

  // ── Герой и статы ───────────────────────────────────────
  {
    id: 'damage',
    name: 'Усилитель урона',
    desc: '+20% урона',
    color: '#ffd166',
    icon: 'arrow',
    group: 'stat',
    max: 5,
    apply: (m) => {
      m.damage += 0.2
    },
  },
  {
    id: 'crit',
    name: 'Прицельный чип',
    desc: '+12% шанс критического удара',
    color: '#ff8fa3',
    icon: 'star',
    group: 'stat',
    max: 4,
    apply: (m) => {
      m.critChance += 0.12
    },
  },
  {
    id: 'critdmg',
    name: 'Критический контур',
    desc: '+50% урона от крита',
    color: '#ff5a6e',
    icon: 'burst',
    group: 'stat',
    max: 3,
    apply: (m) => {
      m.critMul += 0.5
    },
  },
  {
    id: 'speed',
    name: 'Сервоускорители',
    desc: '+10% скорости бега',
    color: '#7dffb0',
    icon: 'bolt',
    group: 'stat',
    max: 4,
    apply: (m) => {
      m.moveSpeed += 0.1
    },
  },
  {
    id: 'hp',
    name: 'Резервный корпус',
    desc: '+20 к макс. HP и лечение',
    color: '#ff6b8a',
    icon: 'heart',
    group: 'stat',
    max: 4,
    maxHp: 20,
    heal: 20,
    apply: () => {
      /* HP применяет Sim */
    },
  },
  {
    id: 'lifesteal',
    name: 'Наносбор',
    desc: '+1.5 HP за убийство',
    color: '#ff4d6d',
    icon: 'drop',
    group: 'stat',
    max: 3,
    apply: (m) => {
      m.lifesteal += 1.5
    },
  },
  {
    id: 'orbit',
    name: 'Дроны-компаньоны',
    desc: '+2 дрона кружат вокруг героя',
    color: '#a9ffcf',
    icon: 'orbit',
    group: 'stat',
    max: 2,
    apply: (m) => {
      m.orbits += 2
    },
  },
]
