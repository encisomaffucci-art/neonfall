import { DEFAULT_WEAPON, WEAPONS, type WeaponStats } from './weapons'
import type { UpgradeIcon } from './upgrades'

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'
export type EquipSlot = 'weapon' | 'armor'

export interface MetaState {
  gold: number
  items: Record<string, number>
  /** Надетое снаряжение: id предмета в слоте. */
  equipped: { weapon: string | null; armor: string | null }
  /** Timestamp, когда снова доступен сундук за рекламу. */
  adReadyAt: number
  /** Timestamp, когда снова доступно золото за рекламу. */
  goldAdReadyAt: number
  /** Энергия: текущее значение и время последнего тика. */
  energy: number
  energyAt: number
  /** Timestamp, когда снова доступна энергия за рекламу. */
  energyAdReadyAt: number
}

export interface MetaBonus {
  damage: number
  hp: number
  speed: number
  fireRate: number
  crit: number
  lifesteal: number
  armor: number
}

export interface ItemDef {
  id: string
  name: string
  icon: UpgradeIcon
  color: string
  rarity: Rarity
  maxLevel: number
  bonus: (level: number) => Partial<MetaBonus>
  bonusText: (level: number) => string
  /** Если задан — предмет экипируется в слот. Без слота — реликвия. */
  slot?: EquipSlot
  weapon?: WeaponStats
  note?: string
}

export const CHEST_COST = 60
export const GOLD_AD_REWARD = 60
export const AD_COOLDOWN_MS = 120_000

export const MAX_ENERGY = 10
export const ENERGY_REGEN_MS = 180_000
export const RUN_ENERGY_COST = 1
export const ENERGY_AD_REWARD = 3
export const AD_DURATION = 3
export const REFUND_GOLD = 30

export const RARITY_INFO: Record<
  Rarity,
  { label: string; color: string; weight: number }
> = {
  common: { label: 'ОБЫЧНЫЙ', color: '#b8c8e0', weight: 55 },
  rare: { label: 'РЕДКИЙ', color: '#6ab0ff', weight: 30 },
  epic: { label: 'ЭПИЧЕСКИЙ', color: '#c084ff', weight: 12 },
  legendary: { label: 'ЛЕГЕНДАРНЫЙ', color: '#ffb347', weight: 3 },
}

export const ITEMS: ItemDef[] = [
  {
    id: 'fang',
    name: 'Чип урона',
    icon: 'arrow',
    color: '#d9b26a',
    rarity: 'common',
    maxLevel: 5,
    bonus: (level) => ({ damage: 0.06 * level }),
    bonusText: (level) => `+${6 * level}% урона`,
  },
  {
    id: 'heart',
    name: 'Биомодуль',
    icon: 'heart',
    color: '#ff8fa3',
    rarity: 'common',
    maxLevel: 5,
    bonus: (level) => ({ hp: 10 * level }),
    bonusText: (level) => `+${10 * level} макс. HP`,
  },
  {
    id: 'feather',
    name: 'Сервоускоритель',
    icon: 'bolt',
    color: '#8fe3b0',
    rarity: 'common',
    maxLevel: 5,
    bonus: (level) => ({ speed: 0.04 * level }),
    bonusText: (level) => `+${4 * level}% скорости`,
  },
  {
    id: 'string',
    name: 'Охладитель',
    icon: 'chevrons',
    color: '#9df3ff',
    rarity: 'common',
    maxLevel: 5,
    bonus: (level) => ({ fireRate: 0.04 * level }),
    bonusText: (level) => `+${4 * level}% темпа`,
  },
  {
    id: 'bloodstone',
    name: 'Нанорепликатор',
    icon: 'drop',
    color: '#ff5a6e',
    rarity: 'rare',
    maxLevel: 5,
    bonus: (level) => ({ lifesteal: 1 * level }),
    bonusText: (level) => `+${level} HP за убийство`,
  },
  {
    id: 'eye',
    name: 'Прицельный модуль',
    icon: 'star',
    color: '#ffd166',
    rarity: 'rare',
    maxLevel: 5,
    bonus: (level) => ({ crit: 0.04 * level }),
    bonusText: (level) => `+${4 * level}% крита`,
  },
  {
    id: 'gloves',
    name: 'Боевые импланты',
    icon: 'arrows',
    color: '#ff9f68',
    rarity: 'rare',
    maxLevel: 5,
    bonus: (level) => ({ damage: 0.08 * level }),
    bonusText: (level) => `+${8 * level}% урона`,
  },
  {
    id: 'blade',
    name: 'Плазменный резак',
    icon: 'burst',
    color: '#ff8a4c',
    rarity: 'epic',
    maxLevel: 5,
    bonus: (level) => ({ damage: 0.12 * level }),
    bonusText: (level) => `+${12 * level}% урона`,
  },
  {
    id: 'titan',
    name: 'Ядро титана',
    icon: 'heart',
    color: '#ff4d6d',
    rarity: 'epic',
    maxLevel: 5,
    bonus: (level) => ({ hp: 25 * level }),
    bonusText: (level) => `+${25 * level} макс. HP`,
  },
  {
    id: 'chronos',
    name: 'Хронос',
    icon: 'chevrons',
    color: '#ffd166',
    rarity: 'legendary',
    maxLevel: 5,
    bonus: (level) => ({ damage: 0.05 * level, fireRate: 0.05 * level }),
    bonusText: (level) => `+${5 * level}% урона и темпа`,
  },

  // ── Снаряжение: оружие ─────────────────────────────────
  {
    id: 'moonbow',
    name: 'Импульсный пистолет',
    icon: 'arrow',
    color: '#9df3ff',
    rarity: 'rare',
    maxLevel: 5,
    slot: 'weapon',
    weapon: WEAPONS.pistol,
    note: 'Надёжный импульсный пистолет.',
    bonus: (level) => ({ damage: 0.04 * level }),
    bonusText: (level) => `+${4 * level}% урона`,
  },
  {
    id: 'knives',
    name: 'Плазменный SMG',
    icon: 'arrows',
    color: '#ff9f68',
    rarity: 'rare',
    maxLevel: 5,
    slot: 'weapon',
    weapon: WEAPONS.smg,
    note: 'Шквал плазмы, бьёт вблизи.',
    bonus: (level) => ({ fireRate: 0.04 * level }),
    bonusText: (level) => `+${4 * level}% темпа`,
  },
  {
    id: 'staff',
    name: 'Рельсотрон',
    icon: 'pierce',
    color: '#c9a7ff',
    rarity: 'epic',
    maxLevel: 5,
    slot: 'weapon',
    weapon: WEAPONS.railgun,
    note: 'Пробивает цели насквозь.',
    bonus: (level) => ({ damage: 0.05 * level }),
    bonusText: (level) => `+${5 * level}% урона`,
  },
  {
    id: 'crossbow',
    name: 'Дробовик «Шторм»',
    icon: 'burst',
    color: '#ffd166',
    rarity: 'epic',
    maxLevel: 5,
    slot: 'weapon',
    weapon: WEAPONS.shotgun,
    note: 'Веер плазмы в упор.',
    bonus: (level) => ({ damage: 0.08 * level }),
    bonusText: (level) => `+${8 * level}% урона`,
  },

  // ── Снаряжение: броня ──────────────────────────────────
  {
    id: 'cloak',
    name: 'Лёгкий экзоскелет',
    icon: 'bolt',
    color: '#8fe3b0',
    rarity: 'common',
    maxLevel: 5,
    slot: 'armor',
    note: 'Не сковывает движение.',
    bonus: (level) => ({ hp: 10 * level, speed: 0.01 * level }),
    bonusText: (level) => `+${10 * level} HP · +${level}% скорости`,
  },
  {
    id: 'mail',
    name: 'Броня агента',
    icon: 'heart',
    color: '#9df3ff',
    rarity: 'rare',
    maxLevel: 5,
    slot: 'armor',
    note: 'Гасит часть урона.',
    bonus: (level) => ({ hp: 18 * level, armor: 1 * level }),
    bonusText: (level) => `+${18 * level} HP · ${level} брони`,
  },
  {
    id: 'plate',
    name: 'Тяжёлый экзоскелет',
    icon: 'heart',
    color: '#ff8fa3',
    rarity: 'epic',
    maxLevel: 5,
    slot: 'armor',
    note: 'Много HP и брони.',
    bonus: (level) => ({ hp: 30 * level, armor: 2 * level }),
    bonusText: (level) => `+${30 * level} HP · ${2 * level} брони`,
  },
]

export const RELICS = ITEMS.filter((item) => !item.slot)
export const GEAR = ITEMS.filter((item) => item.slot)

export function metaBonus(meta: MetaState): MetaBonus {
  const total: MetaBonus = {
    damage: 0,
    hp: 0,
    speed: 0,
    fireRate: 0,
    crit: 0,
    lifesteal: 0,
    armor: 0,
  }

  for (const item of ITEMS) {
    const level = meta.items[item.id] ?? 0
    if (level <= 0) continue
    // Экипировка работает только в своём слоте, реликвии — всегда.
    if (item.slot && meta.equipped[item.slot] !== item.id) continue
    const bonus = item.bonus(level)
    total.damage += bonus.damage ?? 0
    total.hp += bonus.hp ?? 0
    total.speed += bonus.speed ?? 0
    total.fireRate += bonus.fireRate ?? 0
    total.crit += bonus.crit ?? 0
    total.lifesteal += bonus.lifesteal ?? 0
    total.armor += bonus.armor ?? 0
  }

  return total
}

export function itemDef(id: string | null): ItemDef | null {
  if (!id) return null
  return ITEMS.find((item) => item.id === id) ?? null
}

export function weaponFor(meta: MetaState): WeaponStats {
  const def = itemDef(meta.equipped.weapon)
  return def?.weapon ?? DEFAULT_WEAPON
}

export function equipItem(meta: MetaState, id: string): boolean {
  const def = itemDef(id)
  if (!def?.slot) return false
  if ((meta.items[id] ?? 0) <= 0) return false
  meta.equipped[def.slot] = id
  return true
}

export type LootResult =
  | { kind: 'item'; def: ItemDef; level: number; isNew: boolean }
  | { kind: 'refund'; amount: number }

export function openLoot(meta: MetaState): LootResult {
  const available = ITEMS.filter((item) => (meta.items[item.id] ?? 0) < item.maxLevel)
  if (available.length === 0) {
    meta.gold += REFUND_GOLD
    return { kind: 'refund', amount: REFUND_GOLD }
  }

  const roll = Math.random() * 100
  let rarity: Rarity = 'legendary'
  let acc = 0
  for (const key of ['common', 'rare', 'epic', 'legendary'] as Rarity[]) {
    acc += RARITY_INFO[key].weight
    if (roll < acc) {
      rarity = key
      break
    }
  }

  let pool = available.filter((item) => item.rarity === rarity)
  if (pool.length === 0) pool = available

  const def = pool[Math.floor(Math.random() * pool.length)]
  const level = (meta.items[def.id] ?? 0) + 1
  meta.items[def.id] = level

  // Первое снаряжение в пустом слоте надевается автоматически.
  if (def.slot && !meta.equipped[def.slot]) meta.equipped[def.slot] = def.id

  return { kind: 'item', def, level, isNew: level === 1 }
}

function freshMeta(): MetaState {
  return {
    gold: 0,
    items: {},
    equipped: { weapon: null, armor: null },
    adReadyAt: 0,
    goldAdReadyAt: 0,
    energy: MAX_ENERGY,
    energyAt: Date.now(),
    energyAdReadyAt: 0,
  }
}

export function refreshEnergy(meta: MetaState, now = Date.now()): boolean {
  if (meta.energy >= MAX_ENERGY) {
    meta.energyAt = now
    return false
  }
  const elapsed = now - meta.energyAt
  if (elapsed < ENERGY_REGEN_MS) return false

  const gained = Math.floor(elapsed / ENERGY_REGEN_MS)
  meta.energy = Math.min(MAX_ENERGY, meta.energy + gained)
  meta.energyAt =
    meta.energy >= MAX_ENERGY ? now : meta.energyAt + gained * ENERGY_REGEN_MS
  return true
}

export function energyNextMs(meta: MetaState, now = Date.now()): number {
  if (meta.energy >= MAX_ENERGY) return 0
  return Math.max(0, ENERGY_REGEN_MS - (now - meta.energyAt))
}

export function loadMeta(): MetaState {
  try {
    const raw = localStorage.getItem('arrowfall.meta.v1')
    if (!raw) return freshMeta()
    const parsed = JSON.parse(raw) as Partial<MetaState>
    const meta = freshMeta()
    meta.gold = Math.max(0, Math.floor(Number(parsed.gold) || 0))
    meta.adReadyAt = Math.max(0, Number(parsed.adReadyAt) || 0)
    meta.goldAdReadyAt = Math.max(0, Number(parsed.goldAdReadyAt) || 0)
    meta.energy = Math.max(
      0,
      Math.min(MAX_ENERGY, Math.floor(Number(parsed.energy ?? MAX_ENERGY))),
    )
    meta.energyAt = Math.max(0, Number(parsed.energyAt) || Date.now())
    meta.energyAdReadyAt = Math.max(0, Number(parsed.energyAdReadyAt) || 0)

    const saved = parsed.items
    if (saved && typeof saved === 'object') {
      for (const item of ITEMS) {
        const level = Math.floor(Number((saved as Record<string, unknown>)[item.id]) || 0)
        meta.items[item.id] = Math.max(0, Math.min(item.maxLevel, level))
      }
    }

    const equipped = parsed.equipped
    if (equipped && typeof equipped === 'object') {
      for (const slot of ['weapon', 'armor'] as const) {
        const id = (equipped as Record<string, unknown>)[slot]
        const def =
          typeof id === 'string'
            ? ITEMS.find((item) => item.id === id && item.slot === slot)
            : undefined
        meta.equipped[slot] = def && (meta.items[def.id] ?? 0) > 0 ? def.id : null
      }
    }

    refreshEnergy(meta)
    return meta
  } catch {
    return freshMeta()
  }
}

export function saveMeta(meta: MetaState): void {
  try {
    localStorage.setItem('arrowfall.meta.v1', JSON.stringify(meta))
  } catch {
    /* приватный режим — прогресс не сохранится */
  }
}
