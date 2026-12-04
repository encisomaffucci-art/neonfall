import './style.css'
import { STAGE } from './game/config'
import { FixedLoop } from './core/loop'
import { setupCanvas } from './render/canvas'
import { Game } from './game/scene'

const root = document.getElementById('app')
if (!root) throw new Error('#app не найден')

const surface = setupCanvas(root)
surface.resize()

const game = new Game(surface)
// dev-доступ для отладки через CDP
;(window as unknown as { __game: Game }).__game = game
const loop = new FixedLoop(
  STAGE.step,
  (dt) => game.fixedUpdate(dt),
  (alpha) => game.draw(alpha),
)
loop.start()

let resizeTimer = 0
const scheduleResize = (): void => {
  window.clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(() => {
    surface.resize()
    game.onResize()
  }, 60)
}

window.addEventListener('resize', scheduleResize)
window.addEventListener('orientationchange', scheduleResize)
window.visualViewport?.addEventListener('resize', scheduleResize)

document.addEventListener('visibilitychange', () => {
  if (document.hidden) loop.pause()
  else loop.resume()
})

// iOS Safari: запрет пинч-зума и контекстного меню по долгому нажатию.
document.addEventListener('gesturestart', (event) => event.preventDefault())
document.addEventListener('contextmenu', (event) => event.preventDefault())
document.addEventListener('dblclick', (event) => event.preventDefault())
