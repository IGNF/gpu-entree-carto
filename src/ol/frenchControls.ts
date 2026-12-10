/**
 * Contrôles OpenLayers natifs aux libellés français, alignés sur le zoom Géoplateforme de la carte
 * principale (« Zoomer » / « Dézoomer ») : symbole masqué aux lecteurs d’écran, le nom accessible
 * vient de l’info-bulle (`title`).
 */
import Zoom from 'ol/control/Zoom'
import type { Options as RotateOptions } from 'ol/control/Rotate'

export const ZOOM_IN_LABEL = 'Zoomer'
export const ZOOM_OUT_LABEL = 'Dézoomer'
export const ROTATE_LABEL = 'Réorienter la carte vers le nord'

function hiddenSymbol(text: string): HTMLElement {
  const span = document.createElement('span')
  span.textContent = text
  span.setAttribute('aria-hidden', 'true')
  return span
}

export function createFrenchZoomControl(): Zoom {
  return new Zoom({
    zoomInLabel: hiddenSymbol('+'),
    zoomOutLabel: hiddenSymbol('–'),
    zoomInTipLabel: ZOOM_IN_LABEL,
    zoomOutTipLabel: ZOOM_OUT_LABEL,
  })
}

/** Options du `Rotate` créé par `defaults()` (sinon « Reset rotation »). */
export function frenchRotateOptions(): RotateOptions {
  return { tipLabel: ROTATE_LABEL, label: hiddenSymbol('⇧') }
}
