export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}

let probe: HTMLDivElement | null = null

/**
 * Читает env(safe-area-inset-*) через скрытый элемент.
 * Нужно, чтобы HUD не заезжал под «чёлку» и домашний индикатор iPhone.
 */
export function readSafeArea(): Insets {
  if (!probe) {
    probe = document.createElement('div')
    probe.style.cssText =
      'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);'
    document.body.appendChild(probe)
  }
  const cs = getComputedStyle(probe)
  return {
    top: parseFloat(cs.paddingTop) || 0,
    right: parseFloat(cs.paddingRight) || 0,
    bottom: parseFloat(cs.paddingBottom) || 0,
    left: parseFloat(cs.paddingLeft) || 0,
  }
}
