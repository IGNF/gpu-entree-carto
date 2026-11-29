import { afterEach, describe, expect, it } from 'vitest'
import config from '@/lib/config'
import {
  preferFicheInfoV2CombinedFetch,
  resolveFicheInfoCombinedFetchUrl,
  resolveFicheInfoFetchUrl,
} from '@/lib/fiche/ficheInfoApiUrls'
import { MAP_MODE_PARCEL, MAP_MODE_TERRITORY } from '@/lib/map/mapMode'

describe('ficheInfoApiUrls — fetch combiné', () => {
  afterEach(() => {
    delete (config as { apiFicheInfoUrl?: string }).apiFicheInfoUrl
    delete (config as { apiFicheInfoCombinedUrl?: string }).apiFicheInfoCombinedUrl
    delete (config as { apiFicheInfoPreferCombined?: boolean }).apiFicheInfoPreferCombined
  })

  it('active le combiné quand apiFicheInfoCombinedUrl est configurée', () => {
    ;(config as { apiFicheInfoUrl?: string }).apiFicheInfoUrl = '/api/fiche-info'
    ;(config as { apiFicheInfoCombinedUrl?: string }).apiFicheInfoCombinedUrl = '/api/fiche-info'
    expect(preferFicheInfoV2CombinedFetch()).toBe(true)
    expect(resolveFicheInfoCombinedFetchUrl()).toBe('/api/fiche-info?scope=both')
  })

  it('désactive si apiFicheInfoPreferCombined vaut false', () => {
    ;(config as { apiFicheInfoUrl?: string }).apiFicheInfoUrl = '/api/fiche-info/territoire'
    ;(config as { apiFicheInfoCombinedUrl?: string }).apiFicheInfoCombinedUrl = '/api/fiche-info'
    ;(config as { apiFicheInfoPreferCombined?: boolean }).apiFicheInfoPreferCombined = false
    expect(preferFicheInfoV2CombinedFetch()).toBe(false)
  })

  it('périmètre en paramètre scope sur apiFicheInfoUrl seule', () => {
    ;(config as { apiFicheInfoUrl?: string }).apiFicheInfoUrl = '/api/fiche-info/'
    expect(preferFicheInfoV2CombinedFetch()).toBe(true)
    expect(resolveFicheInfoCombinedFetchUrl()).toBe('/api/fiche-info?scope=both')
    expect(resolveFicheInfoFetchUrl(MAP_MODE_TERRITORY)).toBe('/api/fiche-info?scope=territoire')
    expect(resolveFicheInfoFetchUrl(MAP_MODE_PARCEL)).toBe('/api/fiche-info?scope=parcelle')
  })

  it('retire un ancien suffixe de périmètre de la config', () => {
    ;(config as { apiFicheInfoUrl?: string }).apiFicheInfoUrl = '/api/fiche-info/territoire'
    expect(resolveFicheInfoFetchUrl(MAP_MODE_PARCEL)).toBe('/api/fiche-info?scope=parcelle')
  })
})
