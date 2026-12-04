export interface WeaponStats {
  /** Секунд между выстрелами. */
  fireInterval: number
  damage: number
  arrowSpeed: number
  /** Базовое число снарядов (летят параллельно). */
  count: number
  /** Базовое число пар в веере (дробовик). */
  fan: number
  /** Шаг веера, радианы. */
  spread: number
  life: number
  /** Сколько врагов пробивает снаряд сверх обычного. */
  pierce: number
}

export const WEAPONS: Record<string, WeaponStats> = {
  pistol: {
    fireInterval: 0.3,
    damage: 15,
    arrowSpeed: 760,
    count: 1,
    fan: 0,
    spread: 0.14,
    life: 1.5,
    pierce: 0,
  },
  smg: {
    fireInterval: 0.13,
    damage: 7,
    arrowSpeed: 860,
    count: 1,
    fan: 0,
    spread: 0.12,
    life: 0.7,
    pierce: 0,
  },
  shotgun: {
    fireInterval: 0.62,
    damage: 12,
    arrowSpeed: 720,
    count: 1,
    fan: 2,
    spread: 0.13,
    life: 0.9,
    pierce: 0,
  },
  railgun: {
    fireInterval: 0.78,
    damage: 48,
    arrowSpeed: 1150,
    count: 1,
    fan: 0,
    spread: 0.1,
    life: 1.6,
    pierce: 2,
  },
}

export const DEFAULT_WEAPON: WeaponStats = WEAPONS.pistol
