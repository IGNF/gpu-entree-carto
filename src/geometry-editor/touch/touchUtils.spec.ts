import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  environmentTolerance,
  isTouchEnvironment,
  isTouchEvent,
  markTouchSeen,
  onTouchEnvironment,
  resetTouchSeenForTests,
  touchTolerance,
} from './touchUtils'

const evt = (pointerType: string) => ({ originalEvent: { pointerType } as unknown as Event })

describe('touchUtils', () => {
  afterEach(() => {
    resetTouchSeenForTests()
    vi.unstubAllGlobals()
  })

  it('reconnaît doigt et stylet, pas la souris', () => {
    expect(isTouchEvent(evt('touch'))).toBe(true)
    expect(isTouchEvent(evt('pen'))).toBe(true)
    expect(isTouchEvent(evt('mouse'))).toBe(false)
    expect(isTouchEvent(undefined)).toBe(false)
  })

  it('tolérance doublée (plafonnée) au doigt, inchangée à la souris', () => {
    expect(touchTolerance(12, evt('mouse'))).toBe(12)
    expect(touchTolerance(12, evt('touch'))).toBe(24)
    expect(touchTolerance(28, evt('touch'))).toBe(36)
    expect(touchTolerance(40, evt('touch'))).toBe(40)
  })

  it('environnement tactile : (pointer: coarse) ou doigt déjà vu', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    expect(isTouchEnvironment()).toBe(false)
    expect(environmentTolerance(10, 24)).toBe(10)
    const cb = vi.fn()
    onTouchEnvironment(cb)
    markTouchSeen()
    markTouchSeen()
    expect(cb).toHaveBeenCalledTimes(1)
    expect(isTouchEnvironment()).toBe(true)
    expect(environmentTolerance(10, 24)).toBe(20)
  })

  it('écran coarse : tactile sans doigt vu', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    expect(isTouchEnvironment()).toBe(true)
  })
})
