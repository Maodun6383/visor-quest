// Phone-side settings screen (shown inside the Even app's plugin page).
import { CAST_MAPPINGS, CLASSES, CROSSHAIRS, FPS_STYLES, GAUGE_SOURCES, RPG_STYLES, classById } from './data'
import { clear, drawCrosshair, makeCanvas } from './draw'
import type { Game, Gesture, InputSource } from './engine'
import { sanitize, type Settings } from './settings'

const GESTURE_TR: Record<Gesture, string> = { tap: 'dokunma', double: 'çift dokunma', up: 'yukarı', down: 'aşağı', long: 'uzun basma' }
const SOURCE_TR: Record<InputSource, string> = { right: 'sağ sap', left: 'sol sap', ring: 'yüzük', unknown: 'gözlük' }

const opts = (rec: Record<string, string>) => Object.entries(rec).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')

export function mountUi(game: Game, env: { connected: boolean }) {
  const root = document.getElementById('settings')!
  root.innerHTML = `
    <div class="status ${env.connected ? 'ok' : ''}">${env.connected ? 'Gözlük bağlı' : 'Önizleme modu (gözlük bağlı değil)'}</div>
    <div class="testpad" aria-label="Test girişleri">
      <button data-g="tap" data-s="right">Dokun</button>
      <button data-g="tap" data-s="ring">Yüzük</button>
      <button data-g="up" data-s="right">Yukarı</button>
      <button data-g="down" data-s="right">Aşağı</button>
      <button data-g="long" data-s="right">Uzun bas</button>
    </div>
    <div class="last" id="last">&nbsp;</div>

    <section>
      <h2>Mod</h2>
      <div class="seg" id="mode">
        <button data-v="fps">FPS</button>
        <button data-v="rpg">RPG</button>
      </div>
    </section>

    <section data-for="fps">
      <h2>FPS stili</h2>
      <div class="cards" id="fpsStyle">
        ${Object.entries(FPS_STYLES).map(([k, v]) => `<button data-v="${k}"><b>${v.label}</b><span>${v.hint}</span></button>`).join('')}
      </div>
      <h2>Nişangah</h2>
      <div class="xhairs" id="crosshair">
        ${CROSSHAIRS.map(c => `<button data-v="${c.id}" aria-label="${c.label}"><canvas width="96" height="72"></canvas><span>${c.id} · ${c.label}</span></button>`).join('')}
      </div>
      <h2>Nişangah boyutu</h2>
      <div class="seg" id="crosshairSize">
        <button data-v="0.75">Küçük</button><button data-v="1">Orta</button><button data-v="1.3">Büyük</button>
      </div>
    </section>

    <section data-for="rpg">
      <h2>RPG stili</h2>
      <div class="cards" id="rpgStyle">
        ${Object.entries(RPG_STYLES).map(([k, v]) => `<button data-v="${k}"><b>${v.label}</b><span>${v.hint}</span></button>`).join('')}
      </div>
      <h2>Sınıf</h2>
      <div class="cards three" id="classId">
        ${CLASSES.map(c => `<button data-v="${c.id}"><b>${c.name}</b><span>${c.tr}</span><span>${c.role}</span></button>`).join('')}
      </div>
      <h2>Güçler</h2>
      <label>1. güç <select id="power0"></select></label>
      <label>2. güç <select id="power1"></select></label>
      <h2>Kontrol eşlemesi</h2>
      <label><select id="mapping">${opts(CAST_MAPPINGS)}</select></label>
    </section>

    <section>
      <h2>Göstergeler</h2>
      <label>Can barı <select id="hpSource">${opts(GAUGE_SOURCES)}</select></label>
      <label>İkinci bar (zırh / kalkan / MP) <select id="secondSource">${opts(GAUGE_SOURCES)}</select></label>
    </section>

    <section class="help">
      <h2>Kontroller</h2>
      <p><b>FPS:</b> dokun = ateş · yukarı = nişangah değiştir · aşağı = şarjör değiştir</p>
      <p><b>RPG:</b> dokun = güç (eşlemeye göre) · yukarı/aşağı = aktif gücü değiştir</p>
      <p><b>Her yerde:</b> uzun bas = FPS ↔ RPG · çift dokun = çıkış</p>
    </section>`

  const $ = <T extends HTMLElement>(sel: string) => root.querySelector(sel) as T
  const set = (patch: Partial<Settings>) => {
    const s = sanitize({ ...game.settings, ...patch })
    game.setSettings(s, true)
    update(s)
  }

  // Crosshair thumbnails
  const thumb = makeCanvas()
  root.querySelectorAll<HTMLButtonElement>('#crosshair button').forEach(btn => {
    const id = Number(btn.dataset.v)
    clear(thumb.ctx)
    drawCrosshair(thumb.ctx, id, 1, 0, '#86ff9f')
    const c = btn.querySelector('canvas')!.getContext('2d')!
    c.fillStyle = '#000'; c.fillRect(0, 0, 96, 72)
    c.drawImage(thumb.canvas, 96, 36, 96, 72, 0, 0, 96, 72)
  })

  const bindGroup = (id: keyof Settings, parse: (v: string) => unknown = v => v) => {
    $(`#${id}`).addEventListener('click', e => {
      const btn = (e.target as HTMLElement).closest('button')
      if (btn?.dataset.v) set({ [id]: parse(btn.dataset.v) } as Partial<Settings>)
    })
  }
  bindGroup('mode')
  $('#fpsStyle').addEventListener('click', e => {
    const btn = (e.target as HTMLElement).closest('button')
    const v = btn?.dataset.v as keyof typeof FPS_STYLES | undefined
    if (v) set({ fpsStyle: v, crosshair: FPS_STYLES[v].crosshair })
  })
  bindGroup('crosshair', Number)
  bindGroup('crosshairSize', Number)
  bindGroup('rpgStyle')
  root.querySelector('#classId')!.addEventListener('click', e => {
    const btn = (e.target as HTMLElement).closest('button')
    if (btn?.dataset.v) set({ classId: btn.dataset.v, powers: classById(btn.dataset.v).defaults })
  })
  $('#power0').addEventListener('change', e => {
    const v = (e.target as HTMLSelectElement).value
    const [, b] = game.settings.powers
    set({ powers: [v, b === v ? game.settings.powers[0] : b] })
  })
  $('#power1').addEventListener('change', e => {
    const v = (e.target as HTMLSelectElement).value
    const [a] = game.settings.powers
    set({ powers: [a === v ? game.settings.powers[1] : a, v] })
  })
  for (const id of ['mapping', 'hpSource', 'secondSource'] as const) {
    $(`#${id}`).addEventListener('change', e => set({ [id]: (e.target as HTMLSelectElement).value } as Partial<Settings>))
  }

  root.querySelectorAll<HTMLButtonElement>('.testpad button').forEach(btn => {
    btn.addEventListener('click', () => {
      const g = btn.dataset.g as Gesture
      const s = btn.dataset.s as InputSource
      flashInput(g, s)
      game.input(g, s)
    })
  })

  function markGroup(id: string, value: string): void {
    root.querySelectorAll<HTMLButtonElement>(`#${id} button`).forEach(b => {
      const on = b.dataset.v === value
      b.classList.toggle('on', on)
      b.setAttribute('aria-pressed', String(on))
    })
  }

  function update(s: Settings): void {
    markGroup('mode', s.mode)
    markGroup('fpsStyle', s.fpsStyle)
    markGroup('crosshair', String(s.crosshair))
    markGroup('crosshairSize', String(s.crosshairSize))
    markGroup('rpgStyle', s.rpgStyle)
    markGroup('classId', s.classId)
    root.querySelectorAll<HTMLElement>('section[data-for]').forEach(sec => { sec.hidden = sec.dataset.for !== s.mode })
    const cls = classById(s.classId)
    const powerOpts = cls.powers.map(p => `<option value="${p.id}">${p.name} · ${p.cd} sn</option>`).join('')
    for (const i of [0, 1] as const) {
      const sel = $<HTMLSelectElement>(`#power${i}`)
      if (sel.dataset.cls !== cls.id) { sel.innerHTML = powerOpts; sel.dataset.cls = cls.id }
      sel.value = s.powers[i]
    }
    $<HTMLSelectElement>('#mapping').value = s.mapping
    $<HTMLSelectElement>('#hpSource').value = s.hpSource
    $<HTMLSelectElement>('#secondSource').value = s.secondSource
  }

  let lastTimer = 0
  function flashInput(g: Gesture, src: InputSource): void {
    const el = $('#last')
    el.textContent = `Son giriş: ${SOURCE_TR[src]} · ${GESTURE_TR[g]}`
    clearTimeout(lastTimer)
    lastTimer = window.setTimeout(() => { el.innerHTML = '&nbsp;' }, 2500)
  }

  update(game.settings)
  return { update, flashInput }
}
