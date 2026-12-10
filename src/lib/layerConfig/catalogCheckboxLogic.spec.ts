import { describe, expect, it } from 'vitest'
import type { TreeLayerNode } from '@/types/treeLayerNode'
import {
  applyCatalogPermalinkChanges,
  applyCatalogToggleFromPermalink,
  applyUserCatalogToggle,
  computeMapVisibilityById,
  isSameAsDescendants,
  propagateCheckedToAncestors,
  shouldPersistOnlyLegendLayerInPermalink,
} from '@/lib/layerConfig/catalogCheckboxLogic'
import { buildCatalogTreeIndex } from '@/lib/layerConfig/catalogTreeIndex'

function node(partial: TreeLayerNode): TreeLayerNode {
  return partial
}

describe('catalogCheckboxLogic', () => {
  const roots: TreeLayerNode[] = [
    node({
      id: 'du',
      title: 'DU',
      visible: false,
      gpuVirtual: true,
      children: [
        node({
          id: 'zone',
          title: 'Zonages',
          visible: false,
          gpuMapLayer: true,
        }),
        node({
          id: 'presc',
          title: 'Prescriptions',
          visible: false,
          gpuMapLayer: true,
          children: [
            node({
              id: 'presc-leaf',
              title: 'Presc leaf',
              visible: false,
              gpuMapLayer: true,
            }),
          ],
        }),
      ],
    }),
  ]

  const index = buildCatalogTreeIndex(roots)

  it('propage la coche aux descendants', () => {
    const checked: Record<string, boolean> = {}
    applyUserCatalogToggle(checked, 'du', true, index)
    expect(checked.du).toBe(true)
    expect(checked.zone).toBe(true)
    expect(checked.presc).toBe(true)
    expect(checked['presc-leaf']).toBe(true)
  })

  it('permalink : une feuille cochée ne propage pas aux frères', () => {
    const supRoots: TreeLayerNode[] = [
      node({
        id: 'sup',
        title: 'SUP',
        visible: false,
        gpuVirtual: true,
        children: [
          node({
            id: 'mh',
            title: 'Monuments historiques',
            visible: false,
            gpuMapLayer: true,
          }),
          node({
            id: 'mn',
            title: 'Monuments naturels',
            visible: false,
            gpuMapLayer: true,
          }),
        ],
      }),
    ]
    const supIndex = buildCatalogTreeIndex(supRoots)
    const checked: Record<string, boolean> = {}
    applyCatalogToggleFromPermalink(checked, 'mh', true, supIndex)
    expect(checked.mh).toBe(true)
    expect(checked.mn).toBeFalsy()
    expect(checked.sup).toBe(true)
  })

  it('init visible : parent virtual reste coché si seul enfant onlyLegend est coché', () => {
    const scotRoots: TreeLayerNode[] = [
      node({
        id: 'dev-scot',
        title: 'SCHEMA DE COHERENCE TERRITORIALE',
        visible: true,
        gpuVirtual: true,
        children: [
          node({
            id: 'dev-scot--dev-scot',
            title: 'SCHEMA DE COHERENCE TERRITORIALE',
            visible: true,
            gpuMapLayer: true,
            gpuOnlyLegend: true,
          }),
        ],
      }),
    ]
    const scotIndex = buildCatalogTreeIndex(scotRoots)
    const checked: Record<string, boolean> = {
      'dev-scot': true,
      'dev-scot--dev-scot': true,
    }
    propagateCheckedToAncestors(checked, 'dev-scot--dev-scot', scotIndex)
    expect(checked['dev-scot']).toBe(true)
    expect(checked['dev-scot--dev-scot']).toBe(true)
  })

  it('décocher la tuile SCoT WFS décocher le groupe virtual (SCoT + MEC scot)', () => {
    const scotRoots: TreeLayerNode[] = [
      node({
        id: 'dev-scot',
        title: 'SCHEMA DE COHERENCE TERRITORIALE',
        visible: false,
        gpuVirtual: true,
        children: [
          node({
            id: 'dev-scot--dev-scot',
            title: 'SCHEMA DE COHERENCE TERRITORIALE',
            visible: true,
            gpuMapLayer: true,
            gpuOnlyLegend: true,
          }),
          node({
            id: 'dev-scot--dev-mec',
            title: 'MISE EN COMPATIBILITE',
            visible: true,
            gpuMapLayer: true,
            gpuOnlyLegend: true,
            gpuForceOpacity: true,
          }),
        ],
      }),
    ]
    const scotIndex = buildCatalogTreeIndex(scotRoots)
    const checked: Record<string, boolean> = {
      'dev-scot': true,
      'dev-scot--dev-scot': true,
      'dev-scot--dev-mec': true,
    }
    applyUserCatalogToggle(checked, 'dev-scot--dev-scot', false, scotIndex)
    expect(checked['dev-scot']).toBe(false)
    expect(checked['dev-scot--dev-scot']).toBe(false)
    expect(checked['dev-scot--dev-mec']).toBe(false)
  })

  it('permalink différentiel : onlyLegend écrite seulement si elle diffère de la config', () => {
    const scotRoots: TreeLayerNode[] = [
      node({
        id: 'dev-scot',
        title: 'SCHEMA DE COHERENCE TERRITORIALE',
        visible: true,
        gpuVirtual: true,
        children: [
          node({
            id: 'dev-scot--dev-scot',
            title: 'SCHEMA DE COHERENCE TERRITORIALE',
            visible: true,
            gpuMapLayer: true,
            gpuOnlyLegend: true,
          }),
          node({
            id: 'dev-scot--dev-mec',
            title: 'MISE EN COMPATIBILITE',
            visible: true,
            gpuMapLayer: true,
            gpuOnlyLegend: true,
          }),
        ],
      }),
    ]
    const scotIndex = buildCatalogTreeIndex(scotRoots)
    const checked: Record<string, boolean> = {
      'dev-scot': true,
      'dev-scot--dev-scot': true,
      'dev-scot--dev-mec': false,
    }
    // Sélection partielle sous le groupe : la feuille cochée reste écrite.
    expect(
      shouldPersistOnlyLegendLayerInPermalink(
        'dev-scot--dev-scot',
        checked,
        scotIndex,
        false,
        true,
        true,
      ),
    ).toBe(true)
    expect(
      shouldPersistOnlyLegendLayerInPermalink(
        'dev-scot--dev-mec',
        checked,
        scotIndex,
        false,
        true,
        false,
      ),
    ).toBe(true)
    // Sélection uniforme identique à la config : rien à écrire.
    const uniform: Record<string, boolean> = {
      'dev-scot': true,
      'dev-scot--dev-scot': true,
      'dev-scot--dev-mec': true,
    }
    expect(
      shouldPersistOnlyLegendLayerInPermalink(
        'dev-scot--dev-scot',
        uniform,
        scotIndex,
        false,
        true,
        true,
      ),
    ).toBe(false)
  })

  it('décocher uniquement MEC scot laisse le SCoT WFS actif', () => {
    const scotRoots: TreeLayerNode[] = [
      node({
        id: 'dev-scot',
        title: 'SCHEMA DE COHERENCE TERRITORIALE',
        visible: false,
        gpuVirtual: true,
        children: [
          node({
            id: 'dev-scot--dev-scot',
            title: 'SCHEMA DE COHERENCE TERRITORIALE',
            visible: true,
            gpuMapLayer: true,
            gpuOnlyLegend: true,
          }),
          node({
            id: 'dev-scot--dev-mec',
            title: 'MISE EN COMPATIBILITE',
            visible: true,
            gpuMapLayer: true,
            gpuOnlyLegend: true,
          }),
        ],
      }),
    ]
    const scotIndex = buildCatalogTreeIndex(scotRoots)
    const checked: Record<string, boolean> = {
      'dev-scot': true,
      'dev-scot--dev-scot': true,
      'dev-scot--dev-mec': true,
    }
    applyUserCatalogToggle(checked, 'dev-scot--dev-mec', false, scotIndex)
    expect(checked['dev-scot--dev-scot']).toBe(true)
    expect(checked['dev-scot--dev-mec']).toBe(false)
    expect(checked['dev-scot']).toBe(true)
  })

  it('affiche les feuilles onlyLegend quand le parent virtual est coché', () => {
    const scotRoots: TreeLayerNode[] = [
      node({
        id: 'scot-v',
        title: 'SCOT',
        visible: false,
        gpuVirtual: true,
        children: [
          node({
            id: 'scot-wms',
            title: 'SCOT WMS',
            visible: false,
            gpuMapLayer: true,
            gpuOnlyLegend: true,
          }),
          node({
            id: 'mec-wms',
            title: 'MEC',
            visible: false,
            gpuMapLayer: true,
            gpuOnlyLegend: true,
          }),
        ],
      }),
    ]
    const scotIndex = buildCatalogTreeIndex(scotRoots)
    const checked: Record<string, boolean> = {}
    applyUserCatalogToggle(checked, 'scot-v', true, scotIndex)
    const opacity = { 'scot-wms': 80, 'mec-wms': 80 }
    const mapVis = computeMapVisibilityById(checked, scotIndex, opacity)
    expect(mapVis['scot-wms']).toBe(true)
    expect(mapVis['mec-wms']).toBe(true)
  })

  it('garde l’agrégat si l’opacité est alignée sur un enfant virtual intermédiaire', () => {
    const roots: TreeLayerNode[] = [
      node({
        id: 'presc',
        title: 'Prescriptions',
        visible: true,
        gpuMapLayer: true,
        children: [
          node({
            id: 'virt',
            title: 'Groupe',
            visible: true,
            gpuVirtual: true,
            children: [
              node({
                id: 'leaf',
                title: 'Leaf',
                visible: true,
                gpuMapLayer: true,
              }),
            ],
          }),
        ],
      }),
    ]
    const nestedIndex = buildCatalogTreeIndex(roots)
    const checked: Record<string, boolean> = {
      presc: true,
      virt: true,
      leaf: true,
    }
    const opacity = { presc: 45, virt: 45, leaf: 45 }
    const mapVis = computeMapVisibilityById(checked, nestedIndex, opacity)
    expect(mapVis.presc).toBe(true)
    expect(mapVis.leaf).toBe(false)
  })

  it('active l’agrégat parent quand tout le sous-arbre est coché', () => {
    const checked: Record<string, boolean> = {
      du: true,
      zone: true,
      presc: true,
      'presc-leaf': true,
    }
    expect(
      isSameAsDescendants(checked, index.nodesById.get('presc')!, index, {
        presc: 70,
        'presc-leaf': 70,
      }),
    ).toBe(true)
    const opacity = { zone: 70, presc: 70, 'presc-leaf': 70 }
    const mapVis = computeMapVisibilityById(checked, index, opacity)
    expect(mapVis.presc).toBe(true)
    expect(mapVis['presc-leaf']).toBe(false)
  })
})

describe('applyCatalogPermalinkChanges (rechargement du permalink)', () => {
  // Défauts config : tout coché (comme « Vue d’ensemble » / « Zonages »).
  const roots: TreeLayerNode[] = [
    {
      id: 'lowscale',
      title: 'Vue d’ensemble',
      visible: true,
      gpuVirtual: true,
      children: [
        { id: 'municipality', title: 'Communes', visible: true, gpuMapLayer: true },
        { id: 'document', title: 'Documents', visible: true, gpuMapLayer: true },
      ],
    },
    {
      id: 'du',
      title: 'Vue détaillée',
      visible: true,
      gpuVirtual: true,
      children: [
        { id: 'zone', title: 'Zonages', visible: true, gpuMapLayer: true },
        {
          id: 'presc',
          title: 'Prescriptions',
          visible: true,
          gpuVirtual: true,
          children: [{ id: 'presc-leaf', title: 'Presc', visible: true, gpuMapLayer: true }],
        },
      ],
    },
  ]
  const index = buildCatalogTreeIndex(roots)
  const allChecked = () =>
    Object.fromEntries([...index.nodesById.keys()].map((id) => [id, true])) as Record<
      string,
      boolean
    >

  it('groupe décoché sans descendant listé : toute la branche décochée', () => {
    const checked = allChecked()
    applyCatalogPermalinkChanges(checked, [{ id: 'lowscale', checked: false }], index)
    expect(checked).toMatchObject({ lowscale: false, municipality: false, document: false })
  })

  it('groupe décoché avec un sous-groupe listé : les enfants non listés (Zonages) restent décochés', () => {
    const checked = allChecked()
    applyCatalogPermalinkChanges(
      checked,
      [
        { id: 'presc', checked: false },
        { id: 'du', checked: false },
      ],
      index,
    )
    expect(checked).toMatchObject({ du: false, zone: false, presc: false, 'presc-leaf': false })
  })

  it('groupe coché avec un descendant listé (réglage propre) : toute la branche cochée', () => {
    const checked = Object.fromEntries([...index.nodesById.keys()].map((id) => [id, false]))
    applyCatalogPermalinkChanges(
      checked,
      [
        { id: 'du', checked: true },
        { id: 'presc-leaf', checked: true },
      ],
      index,
    )
    expect(checked).toMatchObject({ du: true, zone: true, presc: true, 'presc-leaf': true })
  })

  it('sélection partielle : seul le descendant listé est coché', () => {
    const checked = Object.fromEntries([...index.nodesById.keys()].map((id) => [id, false]))
    applyCatalogPermalinkChanges(checked, [{ id: 'presc-leaf', checked: true }], index)
    expect(checked.zone).toBe(false)
    expect(checked['presc-leaf']).toBe(true)
  })

  it('un descendant coché explicitement reste coché après la cascade du parent', () => {
    const checked = allChecked()
    applyCatalogPermalinkChanges(
      checked,
      [
        { id: 'zone', checked: true },
        { id: 'du', checked: false },
      ],
      index,
    )
    expect(checked.zone).toBe(true)
    expect(checked['presc-leaf']).toBe(false)
  })
})
