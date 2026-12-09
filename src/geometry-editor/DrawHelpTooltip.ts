import type OlMap from 'ol/Map'
import type Draw from 'ol/interaction/Draw'
import type MapBrowserEvent from 'ol/MapBrowserEvent'
import Overlay from 'ol/Overlay'
import type { Geometry } from 'ol/geom'
import type { DrawEvent } from 'ol/interaction/Draw'
import { placedVertexCount } from './touch/TouchDrawActions'
import { isTouchEvent } from './touch/touchUtils'

/**
 * Infobulle d'aide sous le point en cours de tracé (souris seulement) : entre `drawstart` et
 * `drawend` / `drawabort`, elle suit le curseur. Renvoie la fonction de détachement.
 */
export function attachDrawHelpTooltip(
  map: OlMap,
  draw: Draw,
  text = 'Double-cliquez pour terminer',
  /** Sommets posés requis avant d'afficher l'infobulle (2 pour un polygone). */
  minPlaced = 0,
): () => void {
  const element = document.createElement('div')
  element.className = 'ec-draw-help'
  element.setAttribute('aria-hidden', 'true')
  element.textContent = text
  element.hidden = true
  const overlay = new Overlay({
    element,
    positioning: 'top-center',
    offset: [0, 18],
    stopEvent: false,
  })
  map.addOverlay(overlay)

  let drawing = false
  let geometry: Geometry | null = null
  const hide = (): void => {
    element.hidden = true
    overlay.setPosition(undefined)
  }
  const onMove = (evt: MapBrowserEvent): void => {
    if (!drawing) return
    if (isTouchEvent(evt) || placedVertexCount(geometry) < minPlaced) return hide()
    element.hidden = false
    overlay.setPosition(evt.coordinate)
  }
  const onStart = (evt: DrawEvent): void => {
    geometry = evt.feature.getGeometry() ?? null
    drawing = true
  }
  const onStop = (): void => {
    drawing = false
    geometry = null
    hide()
  }
  const viewport = map.getViewport() as HTMLElement
  viewport.addEventListener('pointerleave', hide)
  map.on('pointermove', onMove)
  draw.on('drawstart', onStart)
  draw.on('drawend', onStop)
  draw.on('drawabort', onStop)

  return () => {
    onStop()
    viewport.removeEventListener('pointerleave', hide)
    map.un('pointermove', onMove)
    draw.un('drawstart', onStart)
    draw.un('drawend', onStop)
    draw.un('drawabort', onStop)
    map.removeOverlay(overlay)
  }
}
