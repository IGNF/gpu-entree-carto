import type OlMap from 'ol/Map'
import { mergeMapLayerCanvases } from '@/lib/map/print/mapExport'
import { isTouchPointerType, markTouchSeen } from './touchUtils'

const SIZE = 56
/** Distance entre le doigt et le centre de la loupe. */
const GAP = 64
const ZOOM = 2
const MARGIN = 4
/** Épaisseur de la bordure (CSS) : le canvas occupe le reste. */
const BORDER = 2
/** Opacité relative des features dessinées dans la loupe (le fond de carte reste lisible). */
const FEATURE_OPACITY = 0.5

export interface MagnifierPlacement {
  left: number
  top: number
}

/**
 * Position (coin haut-gauche) de la loupe : au-dessus du doigt ; près du bord haut elle passe
 * sur le côté (jamais dessous, masqué par la main) ; toujours contenue dans la carte.
 */
export function magnifierPlacement(
  finger: { x: number; y: number },
  view: { width: number; height: number },
  size = SIZE,
  gap = GAP,
): MagnifierPlacement {
  const half = size / 2
  const clampX = (x: number) => Math.max(MARGIN + half, Math.min(view.width - MARGIN - half, x))
  let cx = clampX(finger.x)
  let cy = finger.y - gap
  if (cy - half < MARGIN) {
    cx = clampX(finger.x < view.width / 2 ? finger.x + gap : finger.x - gap)
    cy = Math.max(MARGIN + half, finger.y)
  }
  return { left: cx - half, top: Math.min(cy, view.height - MARGIN - half) - half }
}

const END_EVENTS = ['pointerup', 'pointercancel'] as const

const instances = new WeakMap<OlMap, TouchMagnifier>()

/** Une seule loupe par carte, activée tant qu’au moins un outil la réclame. */
export function acquireTouchMagnifier(map: OlMap, gate?: MagnifierGate): () => void {
  let magnifier = instances.get(map)
  if (!magnifier) {
    magnifier = new TouchMagnifier(map)
    instances.set(map, magnifier)
  }
  return magnifier.acquire(gate)
}

/**
 * Condition d'affichage évaluée au toucher (pixel carte) : sans porte, la loupe s'affiche pour tout
 * toucher ; avec porte (ex. outil Modifier), seulement si elle renvoie `true` (élément à manipuler).
 */
export type MagnifierGate = (pixel: [number, number]) => boolean

/**
 * Loupe au-dessus du doigt : recopie (×2) les canvas de la carte autour du point touché, avec un
 * réticule. Tactile seulement ; visible pendant tout le toucher (même quand la carte se déplace ou
 * pivote) et suit le doigt qui bouge.
 */
export class TouchMagnifier {
  private readonly root: HTMLElement
  private readonly canvas: HTMLCanvasElement
  private readonly users = new Set<{ gate?: MagnifierGate }>()
  /** Le toucher en cours a passé la porte : la loupe est affichée jusqu'à son relâchement. */
  private armed = false
  private bound = false
  private readonly pointers = new Set<number>()
  private finger: { x: number; y: number } | null = null
  private raf = 0
  private prevTouchAction = ''

  constructor(private readonly map: OlMap) {
    this.root = document.createElement('div')
    this.root.className = 'ec-touch-magnifier'
    this.root.hidden = true
    this.root.setAttribute('aria-hidden', 'true')
    this.canvas = document.createElement('canvas')
    this.canvas.className = 'ec-touch-magnifier__canvas'
    // Inline : ol.css applique `.ol-viewport canvas { all: unset }`, qui annule la taille CSS de la classe
    // (le canvas gardait sa taille native et la loupe montrait un coin décentré).
    this.canvas.style.display = 'block'
    this.canvas.style.width = this.canvas.style.height = '100%'
    // La croix est dessinée dans le canvas (pas en CSS) : WebKit / iOS perd parfois les calques
    // enfants (filtre, dégradés) d'un élément arrondi dont le canvas est redessiné à chaque image.
    this.root.append(this.canvas)
  }

  acquire(gate?: MagnifierGate): () => void {
    const user = { gate }
    this.users.add(user)
    if (this.users.size === 1) this.bind()
    return () => {
      if (!this.users.delete(user)) return
      if (!this.users.size) this.unbind()
    }
  }

  destroy(): void {
    this.users.clear()
    this.unbind()
  }

  private viewport(): HTMLElement {
    return this.map.getViewport() as HTMLElement
  }

  private bind(): void {
    if (this.bound) return
    const vp = this.viewport()
    // Hors du viewport (overflow / empilement) : les barres d'outils et popups ne la recouvrent pas.
    document.body.appendChild(this.root)
    // Sans cela le navigateur prend le glissé (défilement) et émet pointercancel : loupe et tracé coupés.
    this.prevTouchAction = vp.style.touchAction
    vp.style.touchAction = 'none'
    // Appui long : le menu contextuel annule le pointeur (pointercancel) et couperait le geste.
    vp.addEventListener('contextmenu', this.onContextMenu, true)
    // iOS / Safari : un appui prolongé puis un glissé déclenche loupe de texte, menu de l'image ou
    // défilement et annule le pointeur (pointercancel) : on les neutralise sur le canvas de la carte.
    vp.style.setProperty('-webkit-touch-callout', 'none')
    vp.style.setProperty('-webkit-user-select', 'none')
    vp.style.setProperty('user-select', 'none')
    vp.addEventListener('touchstart', this.onTouchBlock, { capture: true, passive: false })
    vp.addEventListener('touchmove', this.onTouchBlock, { capture: true, passive: false })
    vp.addEventListener('pointerdown', this.onDown, true)
    // Mouvement sur window : le doigt peut passer au-dessus d'une barre d'outils ou d'un popup.
    window.addEventListener('pointermove', this.onMove, true)
    document.addEventListener('visibilitychange', this.onInterrupt)
    // Fin de geste captée sur window : relâchement hors carte ou sur un popup.
    for (const type of END_EVENTS) window.addEventListener(type, this.onEnd, true)
    this.bound = true
  }

  private unbind(): void {
    if (!this.bound) return
    const vp = this.viewport()
    vp.removeEventListener('contextmenu', this.onContextMenu, true)
    vp.removeEventListener('touchstart', this.onTouchBlock, true)
    vp.removeEventListener('touchmove', this.onTouchBlock, true)
    vp.removeEventListener('pointerdown', this.onDown, true)
    window.removeEventListener('pointermove', this.onMove, true)
    document.removeEventListener('visibilitychange', this.onInterrupt)
    for (const type of END_EVENTS) window.removeEventListener(type, this.onEnd, true)
    vp.style.touchAction = this.prevTouchAction
    vp.style.removeProperty('-webkit-touch-callout')
    vp.style.removeProperty('-webkit-user-select')
    vp.style.removeProperty('user-select')
    this.root.remove()
    this.hide()
    this.pointers.clear()
    this.bound = false
  }

  private local(evt: PointerEvent): { x: number; y: number } {
    const rect = this.viewport().getBoundingClientRect()
    return { x: evt.clientX - rect.left, y: evt.clientY - rect.top }
  }

  private readonly onDown = (evt: PointerEvent): void => {
    if (!isTouchPointerType(evt.pointerType)) return
    markTouchSeen()
    // Doigt primaire = premier doigt : repartir de zéro (un pointerup perdu ne doit pas masquer la loupe).
    if (evt.isPrimary) this.pointers.clear()
    this.pointers.add(evt.pointerId)
    const p = this.local(evt)
    this.finger = p
    // Premier doigt : la porte décide ; doigts suivants : on garde la décision du premier.
    if (this.pointers.size === 1) {
      this.armed = [...this.users].some((u) => !u.gate || u.gate([p.x, p.y]))
    }
    if (this.armed) this.show()
  }

  private readonly onMove = (evt: PointerEvent): void => {
    if (!isTouchPointerType(evt.pointerType)) return
    // Identifiant inconnu mais toucher armé (le navigateur a changé l'id du doigt) : on l'adopte.
    if (!this.pointers.has(evt.pointerId)) {
      if (!this.armed) return
      this.pointers.add(evt.pointerId)
    }
    this.finger = this.local(evt)
  }

  /** Fenêtre masquée / perdue : plus de pointeurs fiables. */
  private readonly onInterrupt = (): void => {
    this.pointers.clear()
    this.hide()
  }

  /** Touché sur le canvas de la carte : pas de geste natif (sélection, callout, défilement). */
  private readonly onTouchBlock = (evt: TouchEvent): void => {
    if (evt.cancelable && evt.target instanceof HTMLCanvasElement) evt.preventDefault()
  }

  private readonly onContextMenu = (evt: Event): void => {
    if (this.pointers.size) evt.preventDefault()
  }

  private readonly onEnd = (evt: PointerEvent): void => {
    this.pointers.delete(evt.pointerId)
    if (!this.pointers.size) this.hide()
  }

  private show(): void {
    this.root.hidden = false
    if (!this.raf) this.raf = requestAnimationFrame(this.frame)
  }

  private hide(): void {
    this.armed = false
    this.root.hidden = true
    if (this.raf) cancelAnimationFrame(this.raf)
    this.raf = 0
    this.finger = null
  }

  private readonly frame = (): void => {
    this.raf = 0
    if (this.root.hidden || !this.finger) return
    try {
      this.render(this.finger)
    } catch {
      // Un échec de rendu ponctuel ne doit pas figer ni faire disparaître la loupe.
    }
    this.raf = requestAnimationFrame(this.frame)
  }

  private render(finger: { x: number; y: number }): void {
    const vp = this.viewport()
    const rect = vp.getBoundingClientRect()
    const place = magnifierPlacement(finger, { width: vp.clientWidth, height: vp.clientHeight })
    this.root.style.width = this.root.style.height = `${SIZE}px`
    this.root.style.transform = `translate(${rect.left + place.left}px, ${rect.top + place.top}px)`
    const dpr = window.devicePixelRatio || 1
    const px = Math.round((SIZE - 2 * BORDER) * dpr)
    if (this.canvas.width !== px) this.canvas.width = this.canvas.height = px
    const ctx = this.canvas.getContext('2d')
    if (!ctx) return
    // Point touché au centre de la loupe, agrandi ×ZOOM.
    // Tous les canvas de la carte (couches de croquis / mesure à className propre), hors la loupe.
    const canvases = [...vp.querySelectorAll('canvas')].filter((c) => !this.root.contains(c))
    // Features (couches `ec-sketch-*` et tout ce qui est rendu au-dessus : esquisse, poignées) estompées.
    const firstFeature = canvases.findIndex((c) =>
      /(^|\s)ec-sketch/.test(c.parentElement?.className ?? ''),
    )
    mergeMapLayerCanvases(vp, ctx, dpr, {
      baseTransform: [
        ZOOM,
        0,
        0,
        ZOOM,
        px / 2 - ZOOM * finger.x * dpr,
        px / 2 - ZOOM * finger.y * dpr,
      ],
      layerCanvases: canvases,
      opacityFactor: (c) =>
        firstFeature >= 0 && canvases.indexOf(c) >= firstFeature ? FEATURE_OPACITY : 1,
    })
    drawCrosshair(ctx, px / 2, dpr)
  }
}

/** Croix rouge DSFR (liseré blanc) au centre : point qui sera posé. */
function drawCrosshair(ctx: CanvasRenderingContext2D, center: number, dpr: number): void {
  const arm = 11 * dpr
  const stroke = (color: string, width: number): void => {
    ctx.strokeStyle = color
    ctx.lineWidth = width * dpr
    ctx.lineCap = 'butt'
    ctx.beginPath()
    ctx.moveTo(center - arm, center)
    ctx.lineTo(center + arm, center)
    ctx.moveTo(center, center - arm)
    ctx.lineTo(center, center + arm)
    ctx.stroke()
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  stroke('#ffffff', 4)
  stroke('#e1000f', 2)
}
