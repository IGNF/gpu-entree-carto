import { describe, expect, it } from 'vitest'
import {
  isTileSourceFailing,
  TILE_ERROR_MIN_COUNT,
  TILE_ERROR_WINDOW_MS,
} from '@/composables/useTileLoadErrors'

describe('isTileSourceFailing', () => {
  const now = 100_000
  const times = (n: number, at = now) => Array.from({ length: n }, () => at)

  it('quelques tuiles vides (404 hors emprise) ne suffisent pas', () => {
    expect(isTileSourceFailing({ errors: times(TILE_ERROR_MIN_COUNT - 1), loads: [] }, now)).toBe(
      false,
    )
  })

  it('erreurs répétées sans chargement réussi : en échec', () => {
    expect(isTileSourceFailing({ errors: times(TILE_ERROR_MIN_COUNT), loads: [] }, now)).toBe(true)
  })

  it('erreurs minoritaires face aux tuiles chargées : pas en échec', () => {
    expect(isTileSourceFailing({ errors: times(4), loads: times(20) }, now)).toBe(false)
  })

  it('erreurs sorties de la fenêtre ignorées', () => {
    const old = now - TILE_ERROR_WINDOW_MS - 1
    expect(isTileSourceFailing({ errors: times(10, old), loads: [] }, now)).toBe(false)
  })
})
