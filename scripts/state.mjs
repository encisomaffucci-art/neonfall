// Dev: читает состояние игры через CDP.
const url = process.argv[2] ?? 'http://localhost:5180/?play=1&nofire=1'
const wait = Number(process.argv[3] ?? 1500)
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
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data)
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id)
    pending.delete(msg.id)
    if (msg.error) reject(new Error(JSON.stringify(msg.error)))
    else resolve(msg.result)
  }
})
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++nextId
    pending.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })

await send('Page.enable')
await send('Runtime.enable')
await send('Emulation.setDeviceMetricsOverride', {
  width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844,
})
await send('Page.navigate', { url })
await sleep(wait)

const expr = `JSON.stringify({
  search: location.search,
  hasGame: !!window.__game,
  noFire: window.__game?.sim?.noFire,
  kills: window.__game?.sim?.kills,
  hp: window.__game?.sim?.hero?.hp,
  phase: window.__game?.phase,
  room: window.__game?.sim?.room,
  wave: window.__game?.sim?.wave,
  enemies: window.__game?.sim?.enemies?.length
})`
const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true })
console.log(res.result?.value)
ws.close()
