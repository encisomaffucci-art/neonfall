// Dev-проверка лутбоксов, дропа предметов и рекламных наград.
import { writeFileSync } from 'node:fs'

const base = process.argv[2] ?? 'http://localhost:5180'
const prefix = process.argv[3] ?? 'chest'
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

const click = async (x, y, wait = 320) => {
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

// Чистый прогресс и 200 золота.
await send('Page.navigate', { url: `${base}/` })
await sleep(500)
await evaluate(`localStorage.setItem('arrowfall.meta.v1', JSON.stringify({
  gold: 200, items: {}, adReadyAt: 0, goldAdReadyAt: 0
}))`)
await send('Page.navigate', { url: `${base}/` })
await sleep(1100)

console.log('start:', await evaluate('JSON.stringify(window.__game.meta)'))

// Магазин из меню.
await click(195, 578)
await shot('shop')

// Покупка сундука.
await click(195, 240)
console.log('loot 1:', await evaluate('JSON.stringify({ phase: window.__game.phase, loot: window.__game.loot, meta: window.__game.meta })'))
await shot('loot1')

// Закрыть лут.
await click(195, 700)
console.log('collection:', await evaluate('JSON.stringify({ phase: window.__game.phase, meta: window.__game.meta })'))
await shot('collection')

// Реклама за сундук.
await click(195, 294)
console.log('ad chest:', await evaluate('JSON.stringify({ phase: window.__game.phase, adTime: window.__game.adTime })'))
await shot('ad')
await sleep(3400)
console.log('loot 2:', await evaluate('JSON.stringify({ phase: window.__game.phase, loot: window.__game.loot, meta: window.__game.meta })'))
await shot('loot2')
await click(195, 700)

// Реклама за золото.
await click(195, 344)
await sleep(3400)
console.log('ad gold:', await evaluate('JSON.stringify({ phase: window.__game.phase, meta: window.__game.meta, message: window.__game.metaMessage })'))
await shot('after-gold')

// Кулдауны на кнопках и возврат.
await click(195, 783)
console.log('menu:', await evaluate('JSON.stringify({ phase: window.__game.phase, meta: window.__game.meta })'))
await shot('menu')

// Перезагрузка — прогресс должен остаться.
await send('Page.navigate', { url: `${base}/` })
await sleep(1100)
console.log('after reload:', await evaluate('JSON.stringify(window.__game.meta)'))

if (problems.length) {
  console.log('PROBLEMS:')
  for (const p of problems) console.log(' -', p)
} else {
  console.log('no errors')
}

ws.close()
