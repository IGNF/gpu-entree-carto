import html2canvas from 'html2canvas'

/** Facteur attributions / échelle posé sur la carte d’aperçu (voir printMapUiScale). */
const UI_SCALE_VAR = '--ec-print-ui-scale'

/** Charge l’image ; `false` si elle est introuvable ou trop lente. */
function preloadImage(url: string, timeoutMs = 5000): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new Image()
    const timer = setTimeout(() => resolve(false), timeoutMs)
    image.onload = () => {
      clearTimeout(timer)
      resolve(true)
    }
    image.onerror = () => {
      clearTimeout(timer)
      resolve(false)
    }
    image.src = url
  })
}

/**
 * Remplace chaque logo `.svg` par son `.png` voisin, en attendant son chargement (html2canvas lit
 * la taille de l’image tout de suite : sans attente, rien n’est dessiné). PNG absent : SVG conservé.
 */
export async function swapSvgLogosForPng(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll<HTMLImageElement>('img[src$=".svg"]'))
  await Promise.all(
    images.map(async (img) => {
      const pngUrl = img.src.replace(/\.svg$/, '.png')
      if (!(await preloadImage(pngUrl))) return
      img.removeAttribute('srcset')
      img.src = pngUrl
      await img.decode().catch(() => {})
    }),
  )
}

/** Attributions OL compositées sur le raster carte (export PDF/PNG). */
export async function drawAttributionOnMapExport(
  ctx: CanvasRenderingContext2D,
  mapRoot: HTMLElement,
  mapHeightPx: number,
): Promise<void> {
  const attr = mapRoot.querySelector('.ol-attribution')
  if (!(attr instanceof HTMLElement)) return

  const mapRect = mapRoot.getBoundingClientRect()
  const attrRect = attr.getBoundingClientRect()
  if (!mapRect.width || !mapRect.height || !attrRect.width || !attrRect.height) return

  const domToExportScale = mapHeightPx / mapRect.height
  const uiScale = parseFloat(getComputedStyle(mapRoot).getPropertyValue(UI_SCALE_VAR)) || 1
  const shot = await html2canvas(attr, {
    backgroundColor: null,
    scale: 1,
    useCORS: true,
    logging: false,
    // Mise en page directement à la taille d’export dans la copie : un texte de ~2 px CSS
    // agrandi après coup est placé et dessiné à des tailles différentes (lettres espacées).
    // html2canvas attend la promesse retournée par onclone (typée void dans ses types).
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    onclone: async (_doc, clonedAttr) => {
      const clonedMap = clonedAttr.closest<HTMLElement>('.ec-map-print-preview-map')
      clonedMap?.style.setProperty(UI_SCALE_VAR, String(uiScale * domToExportScale))
      // iOS dessine mal certains SVG en toile (logo IGN en aplat gris) : version PNG voisine.
      return swapSvgLogosForPng(clonedAttr)
    },
  })

  const x = (attrRect.left - mapRect.left) * domToExportScale
  const y = (attrRect.top - mapRect.top) * domToExportScale
  const w = attrRect.width * domToExportScale
  const h = attrRect.height * domToExportScale
  ctx.drawImage(shot, x, y, w, h)
}
