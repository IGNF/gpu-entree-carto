import { afterEach, describe, expect, it, vi } from 'vitest'
import Snap from 'ol/interaction/Snap'
import VectorSource from 'ol/source/Vector'
import type MapBrowserEvent from 'ol/MapBrowserEvent'
import { ModifierSnap } from './ModifierSnap'

const evt = (init: { ctrlKey?: boolean; metaKey?: boolean; pointerType?: string }) =>
  ({
    originalEvent: { ctrlKey: false, metaKey: false, pointerType: 'mouse', ...init },
  }) as unknown as MapBrowserEvent

describe('ModifierSnap', () => {
  afterEach(() => vi.restoreAllMocks())

  it('aimantation seulement avec Ctrl / Cmd (souris)', () => {
    const base = vi.spyOn(Snap.prototype, 'handleEvent').mockReturnValue(true)
    const snap = new ModifierSnap({ source: new VectorSource() })
    snap.handleEvent(evt({}))
    expect(base).not.toHaveBeenCalled()
    snap.handleEvent(evt({ ctrlKey: true }))
    snap.handleEvent(evt({ metaKey: true }))
    expect(base).toHaveBeenCalledTimes(2)
  })

  it('jamais au tactile, même avec Ctrl ; l’événement continue de se propager', () => {
    const base = vi.spyOn(Snap.prototype, 'handleEvent').mockReturnValue(true)
    const snap = new ModifierSnap({ source: new VectorSource() })
    expect(snap.handleEvent(evt({ ctrlKey: true, pointerType: 'touch' }))).toBe(true)
    expect(base).not.toHaveBeenCalled()
  })
})
