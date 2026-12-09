import type MapBrowserEvent from 'ol/MapBrowserEvent'
import Snap from 'ol/interaction/Snap'
import { isTouchEvent } from './touch/touchUtils'

/** Ctrl (ou Cmd sur Mac, où Ctrl+clic ouvre le menu contextuel) maintenu pendant l’événement. */
export function isSnapModifierPressed(evt: MapBrowserEvent): boolean {
  const e = evt.originalEvent as Partial<MouseEvent> | undefined
  return !!(e?.ctrlKey || e?.metaKey)
}

/**
 * Aimantation désactivée par défaut : active seulement tant que Ctrl est maintenu (souris) ;
 * jamais au tactile.
 */
export class ModifierSnap extends Snap {
  override handleEvent(evt: MapBrowserEvent): boolean {
    if (isTouchEvent(evt) || !isSnapModifierPressed(evt)) return true
    return super.handleEvent(evt)
  }
}
