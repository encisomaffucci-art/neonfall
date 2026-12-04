// Dev-инструмент: снимает игру в headless-браузере через CDP.
// Запуск: node scripts/screenshot.mjs <url> <output-prefix>
import { writeFileSync } from 'node:fs'

const url = process.argv[2] ?? 'http://localhost:5180/?play=1'
const prefix = process.argv[3] ?? 'shot'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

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
    problems.push(`EXCEPTION: ${msg.params.exceptionDetails.text} ${msg.params.exceptionDetails.exception?.description ?? ''}`)
  }
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    problems.push(`LOG: ${msg.params.entry.text}`)
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    problems.push(`CONSOLE: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`)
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
  width: 390,
  height: 844,
  deviceScaleFactor: 2,
  mobile: true,
  screenWidth: 390,
  screenHeight: 844,
})
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
await send('Page.navigate', { url })
await sleep(2200)

// Стоим на месте: должны лететь стрелы.
await shot('standing')

// Ведём палец вправо (мышь → pointer events): стик и движение.
await send('Input.dispatchMouseEvent', {
  type: 'mousePressed', x: 170, y: 640, button: 'left', buttons: 1, clickCount: 1,
})
for (let i = 1; i <= 5; i += 1) {
  await send('Input.dispatchMouseEvent', {
    type: 'mouseMoved', x: 170 + i * 22, y: 640, button: 'left', buttons: 1,
  })
  await sleep(40)
}
await sleep(900)
await shot('moving')

await send('Input.dispatchMouseEvent', {
  type: 'mouseReleased', x: 280, y: 640, button: 'left', buttons: 0, clickCount: 1,
})

await sleep(600)
const status = await send('Runtime.evaluate', {
  expression: 'JSON.stringify({inner:[innerWidth,innerHeight],dpr:devicePixelRatio})',
  returnByValue: true,
})
console.log('viewport', status.result?.value)
if (problems.length) {
  console.log('PROBLEMS:')
  for (const p of problems) console.log(' -', p)
} else {
  console.log('no console errors')
}

ws.close()
