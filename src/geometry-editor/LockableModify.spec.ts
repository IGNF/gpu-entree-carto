import { afterEach, describe, expect, it, vi } from 'vitest'
import Modify from 'ol/interaction/Modify'
import VectorSource from 'ol/source/Vector'
import type MapBrowserEvent from 'ol/MapBrowserEvent'
import { LockableModify } from './LockableModify'

describe('LockableModify', () => {
  afterEach(() => vi.restoreAllMocks())

  it('verrouillé : pas de glissé de sommet ; sinon comportement OL', () => {
    const base = vi
      .spyOn(
        Modify.prototype as unknown as { handleDragEvent: (e: MapBrowserEvent) => void },
        'handleDragEvent',
      )
      .mockReturnValue()
    const modify = new LockableModify({ source: new VectorSource() })
    const evt = {} as MapBrowserEvent
    modify.locked = true
    modify.handleDragEvent(evt)
    expect(base).not.toHaveBeenCalled()
    modify.locked = false
    modify.handleDragEvent(evt)
    expect(base).toHaveBeenCalledTimes(1)
  })
})
