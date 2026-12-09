import type MapBrowserEvent from 'ol/MapBrowserEvent'
import Modify from 'ol/interaction/Modify'

/**
 * `Modify` dont le glissé de sommet peut être verrouillé (mode « Supprimer un sommet » : un sommet
 * touché ne doit pas être déplaçable, seulement supprimé au simple clic / tap).
 */
export class LockableModify extends Modify {
  locked = false

  override handleDragEvent(evt: MapBrowserEvent): void {
    if (this.locked) return
    super.handleDragEvent(evt)
  }
}
