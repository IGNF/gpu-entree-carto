import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type OlMap from 'ol/Map'
import View from 'ol/View'
import { acquireTouchMagnifier, magnifierPlacement } from './TouchMagnifier'
import { isTouchEnvironment, resetTouchSeenForTests } from './touchUtils'

const VIEW = { width: 400, height: 700 }

describe('magnifierPlacement', () => {
  it('au-dessus du doigt, centrée dessus', () => {
    const p = magnifierPlacement({ x: 200, y: 400 }, VIEW)
    expect(p.left + 28).toBe(200)
    expect(p.top + 28).toBe(400 - 64)
  })

  it('reste dans la carte à gauche / à droite', () => {
    expect(magnifierPlacement({ x: 5, y: 400 }, VIEW).left).toBeGreaterThanOrEqual(4)
    expect(magnifierPlacement({ x: 398, y: 400 }, VIEW).left + 56).toBeLessThanOrEqual(396)
  })

  it('près du bord haut : sur le côté, jamais sous le doigt', () => {
    const left = magnifierPlacement({ x: 100, y: 30 }, VIEW)
    expect(left.left + 28).toBeGreaterThan(100) // côté droit (doigt à gauche)
    const right = magnifierPlacement({ x: 300, y: 30 }, VIEW)
    expect(right.left + 28).toBeLessThan(300) // côté gauche (doigt à droite)
    expect(left.top).toBeGreaterThanOrEqual(4)
  })
})

describe('acquireTouchMagnifier', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => undefined)
    HTMLCanvasElement.prototype.getContext = (() => null) as never
  })
  afterEach(() => {
    resetTouchSeenForTests()
    vi.unstubAllGlobals()
  })

  const fakeMap = () => {
    const viewport = document.createElement('div')
    document.body.appendChild(viewport)
    const view = new View({ center: [0, 0], zoom: 3 })
    const map = { getViewport: () => viewport, getView: () => view } as unknown as OlMap
    return { map, viewport, view }
  }
  it('touch-action none tant que la loupe est réclamée, restauré ensuite', () => {
    const { map, viewport } = fakeMap()
    viewport.style.touchAction = 'pan-x pan-y'
    const release = acquireTouchMagnifier(map)
    expect(viewport.style.touchAction).toBe('none')
    release()
    expect(viewport.style.touchAction).toBe('pan-x pan-y')
  })

  const move = (el: HTMLElement, id: number, x: number, y: number) => {
    const e = new MouseEvent('pointermove', { bubbles: true, clientX: x, clientY: y })
    Object.defineProperty(e, 'pointerType', { value: 'touch' })
    Object.defineProperty(e, 'pointerId', { value: id })
    el.dispatchEvent(e)
  }
  const press = (el: HTMLElement, pointerType: string, id = 1) => {
    const e = new MouseEvent('pointerdown', { bubbles: true, clientX: 50, clientY: 60 })
    Object.defineProperty(e, 'pointerType', { value: pointerType })
    Object.defineProperty(e, 'pointerId', { value: id })
    Object.defineProperty(e, 'isPrimary', { value: id === 1 })
    el.dispatchEvent(e)
  }

  it('affiche la loupe au doigt, jamais à la souris', () => {
    const { map, viewport } = fakeMap()
    const release = acquireTouchMagnifier(map)
    const loupe = document.querySelector<HTMLElement>('.ec-touch-magnifier')!
    expect(loupe.hidden).toBe(true)
    press(viewport, 'mouse')
    expect(loupe.hidden).toBe(true)
    expect(isTouchEnvironment()).toBe(false)
    press(viewport, 'touch')
    expect(loupe.hidden).toBe(false)
    expect(isTouchEnvironment()).toBe(true)
    release()
    expect(document.querySelector('.ec-touch-magnifier')).toBeNull()
  })

  it('visible malgré un déplacement de la carte (pan / rotation)', () => {
    const { map, viewport, view } = fakeMap()
    const release = acquireTouchMagnifier(map)
    const loupe = document.querySelector<HTMLElement>('.ec-touch-magnifier')!
    press(viewport, 'touch')
    move(viewport, 1, 400, 500)
    view.setCenter([100, 100])
    view.setRotation(1)
    expect(loupe.hidden).toBe(false)
    release()
  })

  it('appui long : menu contextuel annulé pendant un toucher seulement', () => {
    const { map, viewport } = fakeMap()
    const release = acquireTouchMagnifier(map)
    const ctx = () => {
      const e = new Event('contextmenu', { bubbles: true, cancelable: true })
      viewport.dispatchEvent(e)
      return e.defaultPrevented
    }
    expect(ctx()).toBe(false)
    press(viewport, 'touch')
    expect(ctx()).toBe(true)
    release()
  })

  it('pointerup perdu : le toucher suivant (primaire) réaffiche la loupe', () => {
    const { map, viewport } = fakeMap()
    const release = acquireTouchMagnifier(map)
    const loupe = document.querySelector<HTMLElement>('.ec-touch-magnifier')!
    press(viewport, 'touch', 1) // jamais relâché
    press(viewport, 'touch', 1)
    expect(loupe.hidden).toBe(false)
    release()
  })

  it('porte : pas de loupe si le toucher ne vise rien, loupe sinon', () => {
    const { map, viewport } = fakeMap()
    let hit = false
    const release = acquireTouchMagnifier(map, () => hit)
    const loupe = document.querySelector<HTMLElement>('.ec-touch-magnifier')!
    press(viewport, 'touch', 1)
    expect(loupe.hidden).toBe(true)
    move(viewport, 1, 80, 90) // le geste reste sans loupe
    expect(loupe.hidden).toBe(true)
    hit = true
    press(viewport, 'touch', 1) // nouveau toucher (primaire)
    expect(loupe.hidden).toBe(false)
    release()
  })

  it('mouvement capté hors de la carte (au-dessus d\u2019une barre d\u2019outils)', () => {
    const { map, viewport } = fakeMap()
    const release = acquireTouchMagnifier(map)
    press(viewport, 'touch')
    move(document.body, 1, 5, 5)
    expect(document.querySelector<HTMLElement>('.ec-touch-magnifier')!.hidden).toBe(false)
    release()
  })

  it('deux doigts : la loupe reste visible', () => {
    const { map, viewport } = fakeMap()
    const release = acquireTouchMagnifier(map)
    press(viewport, 'touch', 1)
    press(viewport, 'touch', 2)
    expect(document.querySelector<HTMLElement>('.ec-touch-magnifier')!.hidden).toBe(false)
    release()
  })
})
