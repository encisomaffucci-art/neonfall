// Dev-проверка стрелка: телеграф, снаряд, урон герою.
import { writeFileSync } from 'node:fs'

const base = process.argv[2] ?? 'http://localhost:5180'
const prefix = process.argv[3] ?? 'shooter'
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
await sleep(1400)

await evaluate(`(() => {
  const s = window.__game.sim
  s.hero.x = 195; s.hero.y = 430
  s.enemies.length = 0
  s.spawnEnemy('shooter', 195, 200)
  const e = s.enemies[0]
  e.spawn = 0; e.fireCd = 0.1
})()`)

await sleep(900)
console.log('telegraph/bullet:', await evaluate(`JSON.stringify({
  bullets: window.__game.sim.bullets.length,
  telegraph: window.__game.sim.enemies[0]?.telegraph,
  hp: window.__game.sim.hero.hp
})`))
await shot('shot')

await sleep(1800)
console.log('after bullet:', await evaluate(`JSON.stringify({
  hp: window.__game.sim.hero.hp,
  bullets: window.__game.sim.bullets.length,
  dist: Math.round(Math.hypot(
    window.__game.sim.enemies[0].x - window.__game.sim.hero.x,
    window.__game.sim.enemies[0].y - window.__game.sim.hero.y
  ))
})`))
await shot('hit')

if (problems.length) {
  console.log('PROBLEMS:')
  for (const p of problems) console.log(' -', p)
} else {
  console.log('no errors')
}

ws.close()
