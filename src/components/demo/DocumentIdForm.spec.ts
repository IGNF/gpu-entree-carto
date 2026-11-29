/**
 * @vitest-environment jsdom
 */
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

const fetchDoc = vi.fn()
const reload = vi.fn()
vi.mock('@/lib/demo/demoDocument', async (orig) => ({
  ...(await orig<typeof import('@/lib/demo/demoDocument')>()),
  fetchDocumentForMap: fetchDoc,
  reloadWithDocumentId: reload,
}))
const { default: DocumentIdForm } = await import('@/components/demo/DocumentIdForm.vue')

const ID = '739310b51d368195603b444ff84431b3'

afterEach(() => {
  fetchDoc.mockReset()
  reload.mockReset()
})

async function submit(value: string) {
  const wrapper = mount(DocumentIdForm)
  await wrapper.find('input').setValue(value)
  await wrapper.find('form').trigger('submit')
  await flushPromises()
  return wrapper
}

describe('DocumentIdForm', () => {
  it('document trouvé : recharge la page avec ?documentId=', async () => {
    fetchDoc.mockResolvedValue({ document: { id: ID }, bbox: null })
    const wrapper = await submit(` ${ID.toUpperCase()} `)
    expect(fetchDoc).toHaveBeenCalledWith(ID)
    expect(reload).toHaveBeenCalledWith(ID)
    expect(wrapper.find('.fr-error-text').exists()).toBe(false)
  })

  it('format invalide : message d’erreur, ni requête ni rechargement', async () => {
    const wrapper = await submit('1234')
    expect(fetchDoc).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
    expect(wrapper.find('.fr-error-text').text()).toContain('32')
    expect(wrapper.find('input').attributes('aria-invalid')).toBe('true')
  })

  it('document introuvable : message d’erreur, pas de rechargement', async () => {
    fetchDoc.mockResolvedValue(null)
    const wrapper = await submit(ID)
    expect(reload).not.toHaveBeenCalled()
    expect(wrapper.find('.fr-error-text').text()).toContain('introuvable')
  })

  it('document chargé : rappel nom / statut, bouton pour le retirer', async () => {
    const wrapper = mount(DocumentIdForm, {
      props: {
        loaded: { id: ID, name: 'DU_31526', status: 'document.preview', type: 'PLU' },
      },
    })
    expect(wrapper.find('input').element.value).toBe(ID)
    expect(wrapper.text()).toContain('DU_31526')
    expect(wrapper.text()).toContain('Prévisualisation')
    await wrapper.find('button[type="button"]').trigger('click')
    expect(reload).toHaveBeenCalledWith(null)
  })
})
