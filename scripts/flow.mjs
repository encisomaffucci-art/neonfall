// Dev-проверка M1: комната → зачистка → выход → следующая комната.
import { writeFileSync } from 'node:fs'

const url = process.argv[2] ?? 'http://localhost:5180/?play=1'
const prefix = process.argv[3] ?? 'flow'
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

await send('Page.enable')
await send('Runtime.enable')
await send('Log.enable')
await send('Emulation.setDeviceMetricsOverride', {
  width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844,
})
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
await send('Page.navigate', { url })

// Ждём полной зачистки первой комнаты (2 волны).
await sleep(12000)
await shot('cleared')

// Ведём палец вверх к порталу.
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
await sleep(1200)
await shot('room2')

const state = await send('Runtime.evaluate', {
  expression: 'JSON.stringify({inner:[innerWidth,innerHeight]})',
  returnByValue: true,
})
console.log('state', state.result?.value)
if (problems.length) {
  console.log('PROBLEMS:')
  for (const p of problems) console.log(' -', p)
} else {
  console.log('no errors')
}

ws.close()
