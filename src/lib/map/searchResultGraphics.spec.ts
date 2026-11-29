/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from 'vitest'
import Feature from 'ol/Feature'
import OlMap from 'ol/Map'
import View from 'ol/View'
import Polygon from 'ol/geom/Polygon'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import type Style from 'ol/style/Style'
import { MAP_MODE_COORDINATES, MAP_MODE_PARCEL, MAP_MODE_TERRITORY } from '@/lib/map/mapMode'
import {
  MODE_EMPRISE_PROP,
  ensureModeEmpriseOnSearchLayer,
  modeEmpriseExtent,
  searchEngineLayerHostRef,
  seedModeEmpriseCacheFromFichePayload,
} from '@/lib/map/searchResultGraphics'
import { stubResizeObserver } from '@/test/olJsdom'

stubResizeObserver()

const square = (x: number, y: number, s: number) =>
  new Polygon([
    [
      [x, y],
      [x + s, y],
      [x + s, y + s],
      [x, y + s],
      [x, y],
    ],
  ])

function emprise(kind: string, x: number, s: number): Feature {
  const f = new Feature(square(x, x, s))
  f.set(MODE_EMPRISE_PROP, kind)
  return f
}

afterEach(() => {
  searchEngineLayerHostRef.value = null
})

describe('emprises sur la carte (parcelle, commune, arrondissement)', () => {
  const lonLatSquare = (x: number, s: number) => ({
    type: 'Polygon' as const,
    coordinates: [
      [
        [x, x],
        [x + s, x],
        [x + s, x + s],
        [x, x + s],
        [x, x],
      ],
    ],
  })
  const payload = {
    grid: { insee: '75101' },
    parentGridGeometry: lonLatSquare(2, 0.2),
    gridGeometry: lonLatSquare(2.05, 0.05),
    parcelGeometry: lonLatSquare(2.06, 0.001),
  }

  function hostAt() {
    const map = new OlMap({ view: new View({ center: [0, 0], zoom: 10 }) })
    const layer = new VectorLayer({ source: new VectorSource() })
    const host = { getMap: () => map, layer }
    searchEngineLayerHostRef.value = host
    return { host, source: layer.getSource()! }
  }

  it('mode Coordonnées : parcelle, commune et arrondissement affichés, sans fond', async () => {
    const { host, source } = hostAt()
    seedModeEmpriseCacheFromFichePayload(2.06, 2.06, payload)
    await ensureModeEmpriseOnSearchLayer(host, 2.06, 2.06, MAP_MODE_COORDINATES, 'k')
    const byKind = Object.fromEntries(
      source.getFeatures().map((f) => [f.get(MODE_EMPRISE_PROP), f.getStyle() as Style]),
    )
    expect(Object.keys(byKind).sort()).toEqual(['arrondissement', 'commune', 'parcel'])
    for (const style of Object.values<Style>(byKind)) expect(style.getFill()).toBeNull()
    expect(byKind.parcel.getStroke()?.getColor()).toBe('rgba(0, 0, 145, 0.9)')
    expect(byKind.parcel.getStroke()?.getLineDash()).toBeNull()
    expect(byKind.commune.getStroke()?.getColor()).toBe('rgba(200, 16, 46, 0.95)')
    expect(byKind.commune.getStroke()?.getLineDash()).toEqual([8, 8])
    expect(byKind.arrondissement.getStroke()?.getColor()).toBe('rgba(230, 126, 34, 0.95)')
    expect(byKind.arrondissement.getStroke()?.getLineDash()).toEqual([8, 8])
  })

  it('recentrage : parcelle en Parcelle, commune en Territoire, parcelle sinon commune en Coordonnées', () => {
    const parcel = emprise('parcel', 100, 10)
    const commune = emprise('commune', 0, 1000)
    expect(modeEmpriseExtent([commune, parcel], MAP_MODE_PARCEL)).toEqual([100, 100, 110, 110])
    expect(modeEmpriseExtent([commune, parcel], MAP_MODE_TERRITORY)).toEqual([0, 0, 1000, 1000])
    expect(modeEmpriseExtent([commune, parcel], MAP_MODE_COORDINATES)).toEqual([100, 100, 110, 110])
    expect(modeEmpriseExtent([commune], MAP_MODE_COORDINATES)).toEqual([0, 0, 1000, 1000])
    expect(modeEmpriseExtent([commune], MAP_MODE_PARCEL)).toBeNull()
  })
})
