import { describe, expect, it } from 'vitest'
import Observable from 'ol/Observable'
import type OlMap from 'ol/Map'
import type Draw from 'ol/interaction/Draw'
import type MapBrowserEvent from 'ol/MapBrowserEvent'
import { attachDrawHelpTooltip } from './DrawHelpTooltip'

class FakeMap extends Observable {
  overlays: { getElement(): HTMLElement }[] = []
  viewport = document.createElement('div')
  addOverlay(o: { getElement(): HTMLElement }) {
    this.overlays.push(o)
    document.body.appendChild(o.getElement())
  }
  removeOverlay(o: { getElement(): HTMLElement }) {
    this.overlays = this.overlays.filter((x) => x !== o)
    o.getElement().remove()
  }
  getViewport() {
    return this.viewport
  }
}

import { LineString, Polygon } from 'ol/geom'
const geom = new LineString([
  [0, 0],
  [1, 1],
])
const move = (pointerType: string) =>
  ({
    type: 'pointermove',
    coordinate: [1, 2],
    originalEvent: { pointerType },
  }) as unknown as MapBrowserEvent

describe('attachDrawHelpTooltip', () => {
  it('visible à la souris pendant le tracé, masquée à la fin, jamais au tactile', () => {
    const map = new FakeMap()
    const draw = new Observable() as unknown as Draw
    const detach = attachDrawHelpTooltip(map as unknown as OlMap, draw)
    const el = map.overlays[0].getElement()
    expect(el.textContent).toBe('Double-cliquez pour terminer')
    map.dispatchEvent(move('mouse'))
    expect(el.hidden).toBe(true) // pas de tracé en cours
    draw.dispatchEvent({ type: 'drawstart', feature: { getGeometry: () => geom } } as never)
    map.dispatchEvent(move('touch'))
    expect(el.hidden).toBe(true)
    map.dispatchEvent(move('mouse'))
    expect(el.hidden).toBe(false)
    draw.dispatchEvent('drawend')
    expect(el.hidden).toBe(true)
    detach()
    expect(map.overlays).toHaveLength(0)
  })
})

describe('attachDrawHelpTooltip — seuil de sommets', () => {
  it('polygone : masquée tant que 2 sommets ne sont pas posés', () => {
    const map = new FakeMap()
    const draw = new Observable() as unknown as Draw
    attachDrawHelpTooltip(map as unknown as OlMap, draw, undefined, 2)
    const el = map.overlays[0].getElement()
    const ring = [
      [0, 0],
      [0, 0],
      [0, 0],
    ]
    const poly = new Polygon([ring]) // 1 sommet posé
    draw.dispatchEvent({ type: 'drawstart', feature: { getGeometry: () => poly } } as never)
    map.dispatchEvent(move('mouse'))
    expect(el.hidden).toBe(true)
    poly.setCoordinates([
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
      ],
    ]) // 2 sommets posés
    map.dispatchEvent(move('mouse'))
    expect(el.hidden).toBe(false)
  })
})
