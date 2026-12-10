import type OlMap from 'ol/Map'
import { buildVisibleLayerFingerprint } from '@/lib/map/print/printMapRenderCache'

/** Valeurs qui déterminent le fichier exporté : deux clés égales = même export. */
export function buildPrintExportKey(parts: {
  form: object
  map: OlMap | null
  annexes: unknown
}): string {
  const view = parts.map?.getView()
  return JSON.stringify([
    parts.form,
    view && [view.getCenter(), view.getResolution(), view.getRotation()],
    parts.map?.getSize(),
    parts.map && buildVisibleLayerFingerprint(parts.map),
    parts.annexes,
  ])
}
