// Dev-проверка M5: звук/мьют, виньетка низкого HP, вспышка босса.
import { writeFileSync } from 'node:fs'

const base = process.argv[2] ?? 'http://localhost:5180'
const prefix = process.argv[3] ?? 'juice'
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
await sleep(1200)
await shot('menu')

// Мьют: кнопка в правом нижнем углу.
console.log('muted before:', await evaluate(`localStorage.getItem('arrowfall.muted')`))
await click(363, 807)
console.log('muted after:', await evaluate(`localStorage.getItem('arrowfall.muted')`))
await shot('muted')

await send('Page.navigate', { url: `${base}/` })
await sleep(900)
console.log('muted reload:', await evaluate(`localStorage.getItem('arrowfall.muted')`))
await click(363, 807)
console.log('unmuted:', await evaluate(`localStorage.getItem('arrowfall.muted')`))

// Низкое HP: виньетка.
await send('Page.navigate', { url: `${base}/?play=1&hp=20&nofire=1` })
await sleep(2200)
console.log('low hp:', await evaluate('JSON.stringify({ hp: window.__game.sim.hero.hp, max: window.__game.sim.hero.maxHp })'))
await shot('lowhp')

// Смерть босса: проверить hit-stop/вспышку и отсутствие ошибок.
await send('Page.navigate', { url: `${base}/?play=1&room=5` })
await sleep(2500)
await evaluate('window.__game.sim.boss.hp = 1')
await sleep(900)
console.log('boss down:', await evaluate(`JSON.stringify({
  cleared: window.__game.sim.cleared,
  boss: window.__game.sim.boss,
  flash: window.__game.flash,
  phase: window.__game.phase
})`))
await shot('bossdown')

if (problems.length) {
  console.log('PROBLEMS:')
  for (const p of problems) console.log(' -', p)
} else {
  console.log('no errors')
}

ws.close()
