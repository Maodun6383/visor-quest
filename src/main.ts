import { EventSourceType, OsEventTypeList, waitForEvenAppBridge, type EvenAppBridge, type EvenHubEvent } from '@evenrealities/even_hub_sdk'
import { GlassesDisplay, PreviewDisplay } from './display'
import { Game, type Gesture, type InputSource } from './engine'
import { loadProgress, loadSettings, sanitize, useBridgeStorage } from './settings'
import { Sources } from './sources'
import { mountUi } from './ui'

const BRIDGE_TIMEOUT_MS = 2500

async function getBridge(): Promise<EvenAppBridge | null> {
  // The SDK resolves a bridge object even in a plain browser; only the Even app
  // (and the simulator) inject the WebView channel it actually talks through.
  if (!('flutter_inappwebview' in window)) return null
  return Promise.race([
    waitForEvenAppBridge().catch(() => null),
    new Promise<null>(r => setTimeout(() => r(null), BRIDGE_TIMEOUT_MS)),
  ])
}

// CLICK_EVENT is 0 and protobuf omits zero values, so a bare envelope is a tap.
// Resolve that default only inside an envelope that exists.
const typeOf = (env?: { eventType?: OsEventTypeList }): OsEventTypeList | null =>
  env ? env.eventType ?? OsEventTypeList.CLICK_EVENT : null

function sourceOf(ev: EvenHubEvent): InputSource {
  switch (ev.sysEvent?.eventSource) {
    case EventSourceType.TOUCH_EVENT_FROM_GLASSES_R: return 'right'
    case EventSourceType.TOUCH_EVENT_FROM_GLASSES_L: return 'left'
    case EventSourceType.TOUCH_EVENT_FROM_RING: return 'ring'
    default: return 'unknown'
  }
}

async function boot(): Promise<void> {
  const bridge = await getBridge()
  if (bridge) useBridgeStorage(bridge)

  const [loaded, progress] = await Promise.all([loadSettings(), loadProgress()])
  // Optional URL overrides (used for store screenshots), e.g. ?mode=rpg&rpgStyle=classic&classId=mage
  const q = new URLSearchParams(location.search)
  const override: Record<string, unknown> = {}
  for (const k of ['mode', 'fpsStyle', 'rpgStyle', 'classId', 'mapping', 'hpSource', 'secondSource']) if (q.get(k)) override[k] = q.get(k)
  if (q.get('crosshair')) override.crosshair = Number(q.get('crosshair'))
  if (q.get('powers')) override.powers = q.get('powers')!.split(',')
  const settings = Object.keys(override).length ? sanitize({ ...loaded, ...override }) : loaded
  let game: Game | null = null
  const sources = new Sources(() => game?.render())
  game = new Game(settings, progress, sources)

  const previewCanvas = document.getElementById('preview') as HTMLCanvasElement
  game.addDisplay(new PreviewDisplay(previewCanvas))

  const ui = mountUi(game, { connected: !!bridge })
  game.onSettingsChanged = s => ui.update(s)

  await sources.init(bridge)

  if (!bridge) return

  const glasses = new GlassesDisplay(bridge)
  game.addDisplay(glasses)
  game.onExitRequested = () => { void bridge.shutDownPageContainer(1) }

  bridge.onEvenHubEvent(ev => {
    const sys = typeOf(ev.sysEvent)
    const txt = typeOf(ev.textEvent)
    const lst = typeOf(ev.listEvent)
    const any = (t: OsEventTypeList) => sys === t || txt === t || lst === t
    const src = sourceOf(ev)

    // Lifecycle first: IMU/foreground events also arrive on sysEvent.
    if (sys === OsEventTypeList.FOREGROUND_ENTER_EVENT) { glasses.refresh(); return }
    if (sys === OsEventTypeList.FOREGROUND_EXIT_EVENT || sys === OsEventTypeList.IMU_DATA_REPORT) return
    if (sys === OsEventTypeList.SYSTEM_EXIT_EVENT || sys === OsEventTypeList.ABNORMAL_EXIT_EVENT) return
    if (sys === OsEventTypeList.LONG_PRESS_RELEASE_EVENT) return

    let g: Gesture | null = null
    if (any(OsEventTypeList.DOUBLE_CLICK_EVENT)) g = 'double'
    else if (sys === OsEventTypeList.LONG_PRESS_EVENT) g = 'long'
    else if (any(OsEventTypeList.SCROLL_TOP_EVENT)) g = 'up'
    else if (any(OsEventTypeList.SCROLL_BOTTOM_EVENT)) g = 'down'
    else if (any(OsEventTypeList.CLICK_EVENT)) g = 'tap'
    if (g) {
      ui.flashInput(g, src)
      game!.input(g, src)
    }
  })
}

void boot()
