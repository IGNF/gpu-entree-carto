/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import config from '@/lib/config'
import {
  documentDetailsUrl,
  fetchDocumentForMap,
  readDocumentIdFromLocation,
} from '@/lib/demo/demoDocument'

const ID = '739310b51d368195603b444ff84431b3'

afterEach(() => {
  vi.unstubAllGlobals()
  delete config.apiDocumentDetailsUrl
  window.history.replaceState(null, '', '/')
})

describe('document de la démo Fiche info', () => {
  it('lit ?documentId= seulement s’il a le format gpu-site (32 hexadécimaux)', () => {
    window.history.replaceState(null, '', `/fiche-info?documentId=${ID}#x`)
    expect(readDocumentIdFromLocation()).toBe(ID)
    window.history.replaceState(null, '', '/fiche-info?documentId=abc')
    expect(readDocumentIdFromLocation()).toBeNull()
  })

  it('URL des détails : identifiant à la place du substitut de gpu.config', () => {
    expect(documentDetailsUrl(ID)).toBeNull()
    config.apiDocumentDetailsUrl =
      '/__gpu_dev_proxy__/api/document/00000000000000000000000000000000/details'
    expect(documentDetailsUrl(ID)).toBe(`/__gpu_dev_proxy__/api/document/${ID}/details`)
  })

  it('détails → document (statut, type, nom) et emprise ; 404 → null', async () => {
    config.apiDocumentDetailsUrl = '/api/document/00000000000000000000000000000000/details'
    const details = {
      id: ID,
      status: 'document.preview',
      type: 'PLU',
      name: 'DU_31526',
      title: 'PLU',
      bbox: [1.2375699, 43.566067, 1.293466, 43.5875781],
    }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(details))))
    expect(await fetchDocumentForMap(ID)).toEqual({
      document: { id: ID, status: 'document.preview', type: 'PLU', name: 'DU_31526' },
      bbox: details.bbox,
    })

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ ...details, bbox: null }))),
    )
    expect((await fetchDocumentForMap(ID))?.bbox).toBeNull()

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 404 })))
    expect(await fetchDocumentForMap(ID)).toBeNull()

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 500 })))
    await expect(fetchDocumentForMap(ID)).rejects.toThrow()
  })
})
