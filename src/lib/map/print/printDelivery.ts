/**
 * Remise du fichier exporté. Ordinateur : téléchargement direct. Téléphone / tablette (pointeur tactile)
 * avec partage de fichiers : feuille de partage (Enregistrer dans Fichiers, AirDrop…), ouverte par un geste
 * de l’utilisateur (le partage est refusé à la fin d’un export long, sans geste récent).
 */

/** Le navigateur peut partager ces fichiers et l’appareil est tactile. */
export function canShareExportFiles(files: File[]): boolean {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false
  if (!window.matchMedia?.('(pointer: coarse)').matches) return false
  return typeof navigator.canShare === 'function' && navigator.canShare({ files })
}

/** Téléchargement par lien `<a download>`, un par fichier (à appeler dans le geste de l’utilisateur). */
export function downloadExportFiles(files: File[]): void {
  for (const file of files) {
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.download = file.name
    link.href = url
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
}

/**
 * Remise au clic sur « Récupérer » : feuille de partage sur tactile, sinon (ou si le partage échoue)
 * téléchargement. Annulation par l’utilisateur : rien d’autre. Renvoie `false` si l’annulation a eu lieu.
 */
export async function deliverExportFiles(files: File[]): Promise<boolean> {
  if (canShareExportFiles(files)) {
    try {
      await navigator.share({ files })
      return true
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return false
    }
  }
  downloadExportFiles(files)
  return true
}
