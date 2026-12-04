import type { EnemyKind } from './config'

export interface ChapterTheme {
  name: string
  accent: string
  bgTop: string
  bgBottom: string
  bossAccent: string
  bossName: string
}

export const CHAPTERS: ChapterTheme[] = [
  {
    name: 'НИЖНИЙ ГОРОД',
    accent: '#43e0ff',
    bgTop: '#101d2e',
    bgBottom: '#06090e',
    bossAccent: '#ff5a6e',
    bossName: 'ЦЕНТУРИОН',
  },
  {
    name: 'НЕКСУС-ТАУЭР',
    accent: '#9d7bff',
    bgTop: '#161a33',
    bgBottom: '#08080f',
    bossAccent: '#6ab0ff',
    bossName: 'КОРПОРАТИВНЫЙ СТРАЖ',
  },
  {
    name: 'СЕРВЕРНОЕ ЯДРО',
    accent: '#7dffb0',
    bgTop: '#0c221c',
    bgBottom: '#050b09',
    bossAccent: '#7dffb0',
    bossName: 'ЯДРО ИИ',
  },
]

export const SETTING = {
  title: 'НЕОН-СЕКТОР',
  gameTitle: 'NEONFALL',
  enemies: {
    grunt: 'Дрон',
    runner: 'Сканер',
    shooter: 'Турель',
    tank: 'Бронебот',
    boss: 'Страж',
  },
} as const

const CHAPTER_ROOMS = 5

export function chapterNumber(room: number): number {
  return Math.floor((room - 1) / CHAPTER_ROOMS) + 1
}

export function chapterIndex(room: number): number {
  return (chapterNumber(room) - 1) % CHAPTERS.length
}

export function chapterTheme(room: number): ChapterTheme {
  return CHAPTERS[chapterIndex(room)]
}

export function chapterName(room: number): string {
  return chapterTheme(room).name
}

export function isChapterStart(room: number): boolean {
  return (room - 1) % CHAPTER_ROOMS === 0
}

export function bossNameFor(room: number): string {
  return chapterTheme(room).bossName
}

export function enemyName(kind: EnemyKind): string {
  return SETTING.enemies[kind]
}

export function withAlpha(hex: string, alpha: number): string {
  const value = hex.replace('#', '')
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}
