// Dev-проверка M4: золото, магазин, покупка, бонус в новом забеге и сохранение.
import { writeFileSync } from 'node:fs'

const base = process.argv[2] ?? 'http://localhost:5180'
const prefix = process.argv[3] ?? 'meta'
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

const click = async (x, y) => {
  await send('Input.dispatchMouseEvent', {
    type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1,
  })
  await sleep(70)
  await send('Input.dispatchMouseEvent', {
    type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1,
  })
  await sleep(350)
}

await send('Page.enable')
await send('Runtime.enable')
await send('Log.enable')
await send('Emulation.setDeviceMetricsOverride', {
  width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844,
})
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })

// Чистый прогресс, затем забег с быстрой смертью.
await send('Page.navigate', { url: `${base}/?play=1&hp=1&nofire=1` })
await sleep(1000)
await evaluate(`(() => {
  localStorage.removeItem('arrowfall.meta.v1')
  window.__game.meta.gold = 0
  window.__game.meta.upgrades = {}
  window.__game.sim.gold = 50
})()`)
await sleep(6000)

console.log('dead:', await evaluate(`JSON.stringify({
  phase: window.__game?.phase,
  runGold: window.__game?.sim?.gold,
  metaGold: window.__game?.meta?.gold,
  saved: JSON.parse(localStorage.getItem('arrowfall.meta.v1') || 'null')
})`))
await shot('death')

// Кнопка «УЛУЧШЕНИЯ».
await click(195, 578)
console.log('meta open:', await evaluate(`JSON.stringify({
  phase: window.__game?.phase,
  meta: window.__game?.meta
})`))
await shot('shop')

// Покупка первой строки (Сила, 25).
await click(195, 274)
console.log('bought:', await evaluate(`JSON.stringify({
  phase: window.__game?.phase,
  meta: window.__game?.meta,
  message: window.__game?.metaMessage
})`))
await shot('bought')

// Назад и новый забег.
await click(195, 783)
console.log('back:', await evaluate(`JSON.stringify({ phase: window.__game?.phase })`))
await click(195, 515)
console.log('new run:', await evaluate(`JSON.stringify({
  phase: window.__game?.phase,
  damage: window.__game?.sim?.mods?.damage,
  maxHp: window.__game?.sim?.hero?.maxHp,
  runGold: window.__game?.sim?.gold
})`))
await shot('newrun')

// Меню после перезагрузки — прогресс должен сохраниться.
await send('Page.navigate', { url: `${base}/` })
await sleep(1200)
console.log('menu:', await evaluate(`JSON.stringify({
  phase: window.__game?.phase,
  meta: window.__game?.meta,
  stored: JSON.parse(localStorage.getItem('arrowfall.meta.v1') || 'null')
})`))
await shot('menu')

if (problems.length) {
  console.log('PROBLEMS:')
  for (const p of problems) console.log(' -', p)
} else {
  console.log('no errors')
}

ws.close()
