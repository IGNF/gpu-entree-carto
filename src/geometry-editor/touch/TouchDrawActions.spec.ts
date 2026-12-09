import { afterEach, describe, expect, it, vi } from 'vitest'
import Draw from 'ol/interaction/Draw'
import Feature from 'ol/Feature'
import { LineString, Polygon } from 'ol/geom'
import type OlMap from 'ol/Map'
import View from 'ol/View'
import { attachTouchDrawAssist, minVerticesToFinish, placedVertexCount } from './TouchDrawActions'
import { markTouchSeen, resetTouchSeenForTests } from './touchUtils'

describe('placedVertexCount', () => {
  it('ligne : le dernier sommet suit le curseur', () => {
    expect(
      placedVertexCount(
        new LineString([
          [0, 0],
          [0, 0],
        ]),
      ),
    ).toBe(1)
    expect(
      placedVertexCount(
        new LineString([
          [0, 0],
          [1, 1],
          [1, 1],
        ]),
      ),
    ).toBe(2)
  })
  it('polygone : anneau = posés + curseur + fermeture', () => {
    const ring = [
      [0, 0],
      [0, 0],
      [0, 0],
    ]
    expect(placedVertexCount(new Polygon([ring]))).toBe(1)
    expect(
      placedVertexCount(
        new Polygon([
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [1, 1],
            [0, 0],
          ],
        ]),
      ),
    ).toBe(3)
  })
  it('minimum de sommets à valider', () => {
    expect(
      minVerticesToFinish(
        new LineString([
          [0, 0],
          [1, 1],
        ]),
      ),
    ).toBe(2)
    expect(
      minVerticesToFinish(
        new Polygon([
          [
            [0, 0],
            [1, 1],
            [0, 0],
          ],
        ]),
      ),
    ).toBe(3)
  })
})

describe('attachTouchDrawAssist', () => {
  afterEach(() => {
    resetTouchSeenForTests()
    vi.unstubAllGlobals()
    document.body.replaceChildren()
  })

  function setup(kind: 'path' | 'shape' | 'point' = 'path') {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    const viewport = document.createElement('div')
    const stop = document.createElement('div')
    stop.className = 'ol-overlaycontainer-stopevent'
    viewport.appendChild(stop)
    document.body.appendChild(viewport)
    const map = {
      getViewport: () => viewport,
      getView: () => new View({ center: [0, 0], zoom: 3 }),
    } as unknown as OlMap
    const draw = new Draw({ type: 'LineString' })
    const finish = vi.spyOn(draw, 'finishDrawing').mockReturnValue(null)
    const removeLast = vi.spyOn(draw, 'removeLastPoint').mockImplementation(() => undefined)
    const abort = vi.spyOn(draw, 'abortDrawing').mockImplementation(() => undefined)
    const detach = attachTouchDrawAssist(map, draw, kind)
    const bar = () => stop.querySelector<HTMLElement>('.ec-touch-draw-actions')
    const start = (geom: LineString) =>
      draw.dispatchEvent({ type: 'drawstart', feature: new Feature(geom) } as never)
    return { draw, finish, removeLast, abort, detach, bar, start }
  }

  it('barre masquée à la souris (aucun doigt vu), même pendant un tracé', () => {
    const t = setup()
    t.start(
      new LineString([
        [0, 0],
        [0, 0],
      ]),
    )
    expect(t.bar()!.hidden).toBe(true)
    t.detach()
  })

  it('tactile : visible pendant le tracé, actions branchées sur Draw', () => {
    const t = setup()
    markTouchSeen()
    expect(t.bar()!.hidden).toBe(true) // pas de tracé en cours
    const geom = new LineString([
      [0, 0],
      [0, 0],
    ])
    t.start(geom)
    expect(t.bar()!.hidden).toBe(false)
    const [finishBtn, backBtn, cancelBtn] = [...t.bar()!.querySelectorAll('button')]
    expect(finishBtn.disabled).toBe(true) // 1 seul sommet posé
    geom.setCoordinates([
      [0, 0],
      [1, 1],
      [1, 1],
    ])
    expect(finishBtn.disabled).toBe(false)
    finishBtn.click()
    backBtn.click()
    cancelBtn.click()
    expect(t.finish).toHaveBeenCalledOnce()
    expect(t.removeLast).toHaveBeenCalledOnce()
    expect(t.abort).toHaveBeenCalledOnce()
    t.draw.dispatchEvent({ type: 'drawend' } as never)
    expect(t.bar()!.hidden).toBe(true)
    t.detach()
    expect(t.bar()).toBeNull()
  })

  it('rectangle / disque : « Annuler » seulement ; point : aucune barre', () => {
    const shape = setup('shape')
    expect([...shape.bar()!.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
      'Annuler',
    ])
    shape.detach()
    document.body.replaceChildren()
    const point = setup('point')
    expect(point.bar()).toBeNull()
    point.detach()
  })
})
