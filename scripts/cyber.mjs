// Dev-проверка киберпанк-сеттинга: снаряжение, оружие, главы, босс.
import { writeFileSync } from 'node:fs'

const base = process.argv[2] ?? 'http://localhost:5180'
const prefix = process.argv[3] ?? 'cyber'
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

const click = async (x, y, wait = 350) => {
  await send('Input.dispatchMouseEvent', {
    type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1,
  })
  await sleep(70)
  await send('Input.dispatchMouseEvent', {
    type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1,
  })
  await sleep(wait)
}

await send('Page.enable')
await send('Runtime.enable')
await send('Log.enable')
await send('Emulation.setDeviceMetricsOverride', {
  width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844,
})
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })

await send('Page.navigate', { url: `${base}/` })
await sleep(500)
await evaluate(`localStorage.setItem('arrowfall.meta.v1', JSON.stringify({
  gold: 200,
  items: { moonbow: 1, crossbow: 1, mail: 1 },
  equipped: { weapon: 'moonbow', armor: 'mail' },
  adReadyAt: 0, goldAdReadyAt: 0,
  energy: 10, energyAt: Date.now(), energyAdReadyAt: 0
}))`)
await send('Page.navigate', { url: `${base}/` })
await sleep(1100)
await shot('menu')

// Магазин → снаряжение.
await click(195, 578)
await shot('chests')
await click(100, 783)
console.log('gear screen:', await evaluate('JSON.stringify({ phase: window.__game.phase, equipped: window.__game.meta.equipped })'))
await shot('gear')

// Надеваем арбалет (вторая строка инвентаря).
await click(290, 395)
console.log('after equip:', await evaluate('JSON.stringify({ equipped: window.__game.meta.equipped })'))
await shot('gear-equipped')

// Назад → назад → в бой.
await click(195, 783)
await click(287, 783)
await click(195, 515, 600)
console.log('run weapon:', await evaluate(`JSON.stringify({
  phase: window.__game.phase,
  weapon: window.__game.sim.weapon,
  armor: window.__game.sim.mods.armor,
  maxHp: window.__game.sim.hero.maxHp
})`))
await shot('run')

// Глава и босс.
await send('Page.navigate', { url: `${base}/?play=1&room=5` })
await sleep(3200)
console.log('boss room:', await evaluate('JSON.stringify({ room: window.__game.sim.room, bossHp: window.__game.sim.boss?.hp })'))
await shot('boss')

if (problems.length) {
  console.log('PROBLEMS:')
  for (const p of problems) console.log(' -', p)
} else {
  console.log('no errors')
}

ws.close()
