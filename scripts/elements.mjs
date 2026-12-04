// Dev-проверка M2.1: группы апгрейдов, стихии и параллельный залп.
import { writeFileSync } from 'node:fs'

const url = process.argv[2] ?? 'http://localhost:5180/?play=1'
const prefix = process.argv[3] ?? 'elem'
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

const cardCenterY = (index) => {
  const h = 844
  const cardH = Math.min(112, Math.max(86, h * 0.13))
  const gap = 14
  const total = 3 * cardH + 2 * gap
  const startY = Math.max(h * 0.23, (h - total) / 2)
  return startY + index * (cardH + gap) + cardH / 2
}

await send('Page.enable')
await send('Runtime.enable')
await send('Log.enable')
await send('Emulation.setDeviceMetricsOverride', {
  width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844,
})
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
await send('Page.navigate', { url })

await sleep(12000)

// К порталу.
await send('Input.dispatchMouseEvent', {
  type: 'mousePressed', x: 195, y: 620, button: 'left', buttons: 1, clickCount: 1,
})
for (let i = 1; i <= 4; i += 1) {
  await send('Input.dispatchMouseEvent', {
    type: 'mouseMoved', x: 195, y: 620 - i * 25, button: 'left', buttons: 1,
  })
  await sleep(40)
}
await sleep(2600)
await send('Input.dispatchMouseEvent', {
  type: 'mouseReleased', x: 195, y: 520, button: 'left', buttons: 0, clickCount: 1,
})
await sleep(900)

const rawChoices = await evaluate(
  'JSON.stringify(window.__game?.choices?.map(c => ({ id: c.id, group: c.group, name: c.name })))',
)
console.log('choices:', rawChoices)
const choices = JSON.parse(rawChoices)
let pickIndex = choices.findIndex((c) => c.group === 'element')
if (pickIndex < 0) pickIndex = 0
console.log('picking:', choices[pickIndex]?.id)
await shot('choice')

await send('Input.dispatchMouseEvent', {
  type: 'mousePressed', x: 195, y: cardCenterY(pickIndex), button: 'left', buttons: 1, clickCount: 1,
})
await sleep(80)
await send('Input.dispatchMouseEvent', {
  type: 'mouseReleased', x: 195, y: cardCenterY(pickIndex), button: 'left', buttons: 0, clickCount: 1,
})
await sleep(1200)

console.log('mods:', await evaluate('JSON.stringify(window.__game?.sim?.mods)'))

// Параллельный залп: 4 стрелы, все строго вправо (угол 0).
console.log('parallel volley:', await evaluate(`(() => {
  const s = window.__game.sim
  s.mods.extraArrows = 3
  s.mods.fanArrows = 0
  s.arrows.length = 0
  s.shoot(0)
  return JSON.stringify(s.arrows.map(a => [Math.round(a.vx), Math.round(a.vy), Math.round(a.y)]))
})()`))

// Веер: базовые 4 + две под ±9°.
console.log('fan volley:', await evaluate(`(() => {
  const s = window.__game.sim
  s.mods.fanArrows = 1
  s.arrows.length = 0
  s.shoot(0)
  return JSON.stringify(s.arrows.map(a => Math.round(Math.atan2(a.vy, a.vx) * 180 / Math.PI)))
})()`))

await sleep(800)
await shot('picked')

if (problems.length) {
  console.log('PROBLEMS:')
  for (const p of problems) console.log(' -', p)
} else {
  console.log('no errors')
}

ws.close()
