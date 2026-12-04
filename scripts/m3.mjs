// Dev-проверка M3: босс, паттерны, типы врагов и выстрел в упор.
import { writeFileSync } from 'node:fs'

const base = process.argv[2] ?? 'http://localhost:5180'
const prefix = process.argv[3] ?? 'm3'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const list = await (await fetch('http://127.0.0.1:9222/json/list')).json()
const page = list.find((t) => t.type === 'page')
if (!page) throw new Error('Нет page-таргета в CDP')

const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true })
  ws.addEventListener('error', reject, { once: true })
})

let nextId = 0
const pending = new Map()
const problems = []

ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data)
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id)
    pending.delete(msg.id)
    if (msg.error) reject(new Error(JSON.stringify(msg.error)))
    else resolve(msg.result)
    return
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    problems.push(`EXCEPTION: ${msg.params.exceptionDetails.text}`)
  }
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    problems.push(`LOG: ${msg.params.entry.text}`)
  }
})

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++nextId
    pending.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })

const shot = async (name) => {
  const result = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
  const file = `${prefix}-${name}.png`
  writeFileSync(file, Buffer.from(result.data, 'base64'))
  console.log(`saved ${file}`)
}

const evaluate = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true })
  return res.result?.value
}

await send('Page.enable')
await send('Runtime.enable')
await send('Log.enable')
await send('Emulation.setDeviceMetricsOverride', {
  width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844,
})
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })

// ── Босс (комната 5) ─────────────────────────────────────
await send('Page.navigate', { url: `${base}/?play=1&room=5` })
await sleep(4200)
console.log('boss state:', await evaluate(`JSON.stringify({
  room: window.__game?.sim?.room,
  bossHp: window.__game?.sim?.boss?.hp,
  bullets: window.__game?.sim?.bullets?.length,
  enemies: window.__game?.sim?.enemies?.map(e => e.kind),
  phase: window.__game?.phase
})`))
await shot('boss')

// Добиваем босса и проверяем портал.
await evaluate(`window.__game.sim.boss.hp = 8`)
await sleep(2600)
console.log('after boss:', await evaluate(`JSON.stringify({
  cleared: window.__game?.sim?.cleared,
  boss: window.__game?.sim?.boss,
  door: window.__game?.sim?.door,
  bullets: window.__game?.sim?.bullets?.length,
  enemies: window.__game?.sim?.enemies?.length,
  kills: window.__game?.sim?.kills
})`))
await shot('boss-down')

// ── Обычная комната с новыми типами ──────────────────────
await send('Page.navigate', { url: `${base}/?play=1&room=7` })
await sleep(2600)
await evaluate(`(() => {
  const s = window.__game.sim
  s.enemies.length = 0
  s.spawnEnemy('runner', 90, 330)
  s.spawnEnemy('shooter', 300, 430)
  s.spawnEnemy('tank', 195, 240)
  for (const e of s.enemies) e.spawn = 0
})()`)
await sleep(350)
await shot('kinds')
await sleep(1300)
console.log('room 7:', await evaluate(`JSON.stringify({
  kinds: window.__game?.sim?.enemies?.map(e => e.kind),
  bullets: window.__game?.sim?.bullets?.length,
  hp: window.__game?.sim?.hero?.hp,
  windup: window.__game?.sim?.enemies?.filter(e => e.windup > 0).length
})`))
await shot('kinds2')

// ── Выстрел в упор и запрет входа в героя ────────────────
console.log('point blank:', await evaluate(`(() => {
  const s = window.__game.sim
  const e = s.enemies.find(x => x.alive && x.kind !== 'boss')
  if (!e) return 'no enemy'
  s.hero.x = 195; s.hero.y = 400
  e.x = 207; e.y = 400; e.spawn = 0
  const before = e.hp
  s.arrows.length = 0
  s.shoot(0)
  s.step(1/60, { x: 0, y: 0 })
  const dist = Math.hypot(e.x - s.hero.x, e.y - s.hero.y)
  return JSON.stringify({ before, after: e.hp, hit: e.hp < before, distance: Math.round(dist) })
})()`))

if (problems.length) {
  console.log('PROBLEMS:')
  for (const p of problems) console.log(' -', p)
} else {
  console.log('no errors')
}

ws.close()
