import { describe, expect, it } from 'vitest'
import Feature from 'ol/Feature'
import { LineString, Point, Polygon } from 'ol/geom'
import Style from 'ol/style/Style'
import Stroke from 'ol/style/Stroke'
import { placedSegmentsStyle } from './placedSegmentsStyle'

const base = new Style({ stroke: new Stroke({ color: '#000091', width: 2, lineDash: [6, 4] }) })
const run = (geom: LineString | Polygon | Point, polygon = false): Style[] =>
  (placedSegmentsStyle(base, polygon) as (f: Feature, r: number) => Style[])(new Feature(geom), 1)

describe('placedSegmentsStyle', () => {
  it('segments posés pleins, dernier segment en pointillé', () => {
    const [solid, dashed] = run(
      new LineString([
        [0, 0],
        [1, 0],
        [2, 0],
      ]),
    )
    expect((solid.getGeometry() as LineString).getCoordinates()).toEqual([
      [0, 0],
      [1, 0],
    ])
    expect(solid.getStroke()?.getLineDash()).toBeFalsy()
    expect((dashed.getGeometry() as LineString).getCoordinates()).toEqual([
      [1, 0],
      [2, 0],
    ])
    expect(dashed.getStroke()?.getLineDash()).toEqual([6, 4])
  })

  it('polygone = fond + fermeture en pointillé ; point inchangé', () => {
    const ring = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
    ]
    const styles = run(new Polygon([ring]), true)
    expect(styles).toHaveLength(2)
    expect(styles[0].getStroke()).toBeNull()
    expect((styles[1].getGeometry() as LineString).getCoordinates()).toEqual([
      [1, 1],
      [0, 0],
    ])
    expect(run(new Point([0, 0]))).toEqual([base])
  })
})
