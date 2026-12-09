import type { FeatureLike } from 'ol/Feature'
import { LineString } from 'ol/geom'
import Style, { type StyleLike } from 'ol/style/Style'
import Stroke from 'ol/style/Stroke'

function resolve(base: StyleLike, feature: FeatureLike, resolution: number): Style[] {
  const r = typeof base === 'function' ? base(feature, resolution) : base
  const list = Array.isArray(r) ? r : [r]
  return list.filter((x): x is Style => x instanceof Style)
}

function withStroke(style: Style, dash: boolean, geometry: LineString): Style {
  const stroke = style.getStroke()
  return new Style({
    geometry,
    stroke: stroke
      ? new Stroke({
          color: stroke.getColor() ?? undefined,
          width: stroke.getWidth(),
          lineDash: dash ? (stroke.getLineDash() ?? undefined) : undefined,
        })
      : undefined,
  })
}

/**
 * Tracé en cours (souris et doigt) : segments déjà posés en trait plein, seul le segment qui suit le doigt
 * reste en pointillé. Autres géométries : style de base inchangé.
 * `polygon` : le `Draw` est de type Polygon (contour fermant = dernier sommet → premier).
 */
export function placedSegmentsStyle(base: StyleLike, polygon = false): StyleLike {
  return (feature, resolution) => {
    const styles = resolve(base, feature, resolution)
    const geom = feature.getGeometry()
    if (geom?.getType() === 'LineString') {
      const coords = (geom as LineString).getCoordinates()
      if (coords.length < 3) return styles
      const last = coords.length - 1
      return styles.flatMap((s) => [
        withStroke(s, false, new LineString(coords.slice(0, last))),
        withStroke(s, true, new LineString(coords.slice(last - 1))),
      ])
    }
    if (polygon && geom?.getType() === 'Polygon') {
      const ring = (geom as unknown as { getCoordinates(): number[][][] }).getCoordinates()[0] ?? []
      if (ring.length < 3) return styles
      // Fond conservé ; contour = ligne d'esquisse + segment de fermeture en pointillé.
      return styles.flatMap((s) => {
        const fill = new Style({ fill: s.getFill() ?? undefined })
        return [fill, withStroke(s, true, new LineString([ring[ring.length - 2], ring[0]]))]
      })
    }
    return styles
  }
}
