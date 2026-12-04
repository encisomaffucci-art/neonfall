// Dev-проверка мили-атак с дистанции и запрета входа в героя.
import { writeFileSync } from 'node:fs'

const base = process.argv[2] ?? 'http://localhost:5180'
const prefix = process.argv[3] ?? 'melee'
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
await send('Emulation.setDeviceMetricsOverride', {
  width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844,
})
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
await send('Page.navigate', { url: `${base}/?play=1&nofire=1` })
await sleep(1600)

console.log('before:', await evaluate(`JSON.stringify({
  hp: window.__game.sim.hero.hp,
  distances: window.__game.sim.enemies.map(e => Math.round(Math.hypot(e.x - window.__game.sim.hero.x, e.y - window.__game.sim.hero.y)))
})`))

// Ставим врага в зону атаки (35 px от центра героя).
console.log('setup:', await evaluate(`(() => {
  const s = window.__game.sim
  const e = s.enemies[0]
  s.hero.x = 195; s.hero.y = 420
  e.x = 230; e.y = 420; e.spawn = 0; e.windup = 0; e.attackCd = 0
  return JSON.stringify({ hp: s.hero.hp, dist: 35 })
})()`))

await sleep(1100)
console.log('after strike:', await evaluate(`JSON.stringify({
  hp: window.__game.sim.hero.hp,
  distances: window.__game.sim.enemies.map(e => Math.round(Math.hypot(e.x - window.__game.sim.hero.x, e.y - window.__game.sim.hero.y))),
  windups: window.__game.sim.enemies.map(e => Math.round(e.windup * 100) / 100)
})`))
await shot('strike')

// Пробуем влезть в героя: через шаг должен оттолкнуться.
console.log('overlap push:', await evaluate(`(() => {
  const s = window.__game.sim
  const e = s.enemies[0]
  e.x = s.hero.x + 5; e.y = s.hero.y
  s.step(1/60, { x: 0, y: 0 })
  return JSON.stringify({
    dist: Math.round(Math.hypot(e.x - s.hero.x, e.y - s.hero.y)),
    heroesHp: s.hero.hp
  })
})()`))

if (problems.length) {
  console.log('PROBLEMS:')
  for (const p of problems) console.log(' -', p)
} else {
  console.log('no errors')
}

ws.close()
