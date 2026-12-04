// Dev-проверка энергии и рекламных наград.
import { writeFileSync } from 'node:fs'

const base = process.argv[2] ?? 'http://localhost:5180'
const prefix = process.argv[3] ?? 'energy'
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
  gold: 200, items: {}, adReadyAt: 0, goldAdReadyAt: 0,
  energy: 2, energyAt: Date.now(), energyAdReadyAt: 0
}))`)
await send('Page.navigate', { url: `${base}/` })
await sleep(1100)

console.log('menu:', await evaluate('JSON.stringify({ phase: window.__game.phase, meta: window.__game.meta })'))
await shot('menu')

// Забег стоит 1 энергию.
await click(195, 515, 700)
console.log('after start:', await evaluate('JSON.stringify({ phase: window.__game.phase, energy: window.__game.meta.energy })'))

// Возвращаемся в меню и обнуляем энергию.
await send('Page.navigate', { url: `${base}/` })
await sleep(900)
await evaluate('window.__game.meta.energy = 0; window.__game.meta.energyAt = Date.now()')
await sleep(200)
await click(195, 515)
console.log('no energy:', await evaluate('JSON.stringify({ phase: window.__game.phase, energy: window.__game.meta.energy, notice: window.__game.energyNotice })'))
await shot('no-energy')

// Реклама за энергию: чип справа от строки.
await click(335, 411, 500)
console.log('ad energy:', await evaluate('JSON.stringify({ phase: window.__game.phase })'))
await shot('ad')
await sleep(3300)
console.log('energy ad reward:', await evaluate('JSON.stringify({ phase: window.__game.phase, energy: window.__game.meta.energy, notice: window.__game.energyNotice })'))
await shot('energy-got')

// Магазин: покупка сундука и рекламные награды.
await click(195, 578)
await shot('shop')
await click(195, 240, 500)
console.log('loot:', await evaluate('JSON.stringify({ phase: window.__game.phase, loot: window.__game.loot, gold: window.__game.meta.gold })'))
await shot('loot')
await click(195, 700)
await click(195, 294)
await sleep(3300)
await click(195, 700)
await click(195, 344)
await sleep(3300)
console.log('after ad gold:', await evaluate('JSON.stringify({ phase: window.__game.phase, meta: window.__game.meta, message: window.__game.metaMessage })'))
await shot('shop2')
await click(195, 783)

// Перезагрузка — энергия и кулдауны сохраняются.
await send('Page.navigate', { url: `${base}/` })
await sleep(1000)
console.log('reload:', await evaluate('JSON.stringify(window.__game.meta)'))

if (problems.length) {
  console.log('PROBLEMS:')
  for (const p of problems) console.log(' -', p)
} else {
  console.log('no errors')
}

ws.close()
