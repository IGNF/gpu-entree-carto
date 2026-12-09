/** Détection et tolérances tactiles (par événement : la souris garde son comportement). */

type EventLike = { originalEvent?: Event } | null | undefined

let touchSeen = false
const listeners = new Set<() => void>()

export function isTouchPointerType(pointerType: string | undefined): boolean {
  return pointerType === 'touch' || pointerType === 'pen'
}

/** L’événement carte OL (ou DOM `pointer*`) vient-il d’un doigt / stylet ? */
export function isTouchEvent(evt: EventLike | PointerEvent): boolean {
  if (!evt) return false
  const original = 'originalEvent' in evt ? evt.originalEvent : evt
  return isTouchPointerType((original as PointerEvent | undefined)?.pointerType)
}

/** Mémorise qu’un doigt a touché la carte (portables hybrides) et prévient les abonnés. */
export function markTouchSeen(): void {
  if (touchSeen) return
  touchSeen = true
  for (const cb of [...listeners]) cb()
}

/** Écran principalement tactile, ou doigt déjà vu sur la carte pendant la session. */
export function isTouchEnvironment(): boolean {
  if (touchSeen) return true
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
}

/** Prévient (une fois) quand un doigt est vu pour la première fois ; renvoie le désabonnement. */
export function onTouchEnvironment(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** Tolérance de pointage : agrandie au doigt (×2, plafonnée), inchangée à la souris. */
export function touchTolerance(base: number, evt?: EventLike | PointerEvent, max = 36): number {
  return isTouchEvent(evt) ? Math.min(base * 2, Math.max(base, max)) : base
}

/** Tolérance statique (options d’interaction construites avant tout événement). */
export function environmentTolerance(base: number, max = 36): number {
  return isTouchEnvironment() ? Math.min(base * 2, Math.max(base, max)) : base
}

/** Réinitialisation (tests). */
export function resetTouchSeenForTests(): void {
  touchSeen = false
  listeners.clear()
}
