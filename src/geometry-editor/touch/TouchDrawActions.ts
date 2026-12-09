import type OlMap from 'ol/Map'
import type Draw from 'ol/interaction/Draw'
import type { DrawEvent } from 'ol/interaction/Draw'
import type { Geometry } from 'ol/geom'
import { acquireTouchMagnifier } from './TouchMagnifier'
import { isTouchEnvironment, markTouchSeen, onTouchEnvironment } from './touchUtils'

/** Délai OL (`dragVertexDelay`) entre l’appui et le moment où le doigt déplace le sommet. */
export const TOUCH_DRAG_VERTEX_DELAY_MS = 250

/**
 * Nature du tracé : `path` (ligne / polygone : Terminer, Dernier point, Annuler), `shape`
 * (rectangle / disque en 2 taps : Annuler), `point` (un tap : loupe seulement).
 */
export type TouchDrawKind = 'path' | 'shape' | 'point'

/** Sommets déjà posés d’un tracé en cours (le dernier suit le doigt / le curseur). */
export function placedVertexCount(geometry: Geometry | undefined | null): number {
  const type = geometry?.getType()
  const coords = (geometry as { getCoordinates?: () => unknown } | undefined)?.getCoordinates?.()
  if (type === 'LineString' && Array.isArray(coords)) return coords.length - 1
  if (type === 'Polygon' && Array.isArray(coords) && Array.isArray(coords[0])) {
    return coords[0].length - 2
  }
  return 0
}

/** Sommets minimum pour valider un tracé. */
export function minVerticesToFinish(geometry: Geometry | undefined | null): number {
  return geometry?.getType() === 'Polygon' ? 3 : 2
}

/**
 * Aide tactile pour un `Draw` : loupe au-dessus du doigt et barre d’actions (affichée seulement en
 * environnement tactile, entre le début et la fin du tracé). Renvoie la fonction de détachement.
 */
export function attachTouchDrawAssist(
  map: OlMap,
  draw: Draw,
  kind: TouchDrawKind = 'path',
): () => void {
  const releaseMagnifier = acquireTouchMagnifier(map)
  if (kind === 'point') return releaseMagnifier

  const root = document.createElement('div')
  root.className = 'ec-touch-draw-actions'
  root.hidden = true
  root.setAttribute('role', 'toolbar')
  root.setAttribute('aria-label', 'Actions du tracé en cours')

  const button = (label: string, title: string, run: () => void, primary = false) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = primary ? 'fr-btn fr-btn--sm' : 'fr-btn fr-btn--sm fr-btn--secondary'
    btn.textContent = label
    btn.title = title
    btn.setAttribute('aria-label', title)
    btn.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      run()
    })
    root.appendChild(btn)
    return btn
  }
  const finish =
    kind === 'path'
      ? button('Terminer', 'Terminer le tracé', () => draw.finishDrawing(), true)
      : null
  if (kind === 'path')
    button('Dernier point', 'Annuler le dernier point', () => draw.removeLastPoint())
  button('Annuler', 'Abandonner le tracé', () => draw.abortDrawing())

  const viewport = map.getViewport() as HTMLElement
  const host = viewport.querySelector('.ol-overlaycontainer-stopevent') ?? viewport
  host.appendChild(root)

  let drawing = false
  let geometry: Geometry | null = null
  const sync = (): void => {
    root.hidden = !(drawing && isTouchEnvironment())
    if (finish) finish.disabled = placedVertexCount(geometry) < minVerticesToFinish(geometry)
  }
  const onStart = (evt: DrawEvent): void => {
    drawing = true
    geometry = evt.feature.getGeometry() ?? null
    geometry?.on('change', sync)
    sync()
  }
  const onStop = (): void => {
    geometry?.un('change', sync)
    geometry = null
    drawing = false
    sync()
  }
  const onPointerDown = (evt: PointerEvent): void => {
    if (evt.pointerType === 'touch' || evt.pointerType === 'pen') {
      markTouchSeen()
      sync()
    }
  }
  draw.on('drawstart', onStart)
  draw.on('drawend', onStop)
  draw.on('drawabort', onStop)
  viewport.addEventListener('pointerdown', onPointerDown, true)
  const offTouch = onTouchEnvironment(sync)

  return () => {
    onStop()
    draw.un('drawstart', onStart)
    draw.un('drawend', onStop)
    draw.un('drawabort', onStop)
    viewport.removeEventListener('pointerdown', onPointerDown, true)
    offTouch()
    root.remove()
    releaseMagnifier()
  }
}
