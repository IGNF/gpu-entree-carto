---
name: "impression-web-multi-appareils"
description: "Rendre une page web imprimable proprement sur smartphone, tablette et ordinateur (iOS, Android, Windows, macOS, Linux) : CSS print, @page, sauts de page, bouton Imprimer, export PDF."
---

# Impression web multi-appareils

À utiliser quand on doit rendre une page, une facture, un billet, un rapport ou un artifact HTML imprimable (ou enregistrable en PDF via « Imprimer ») sur n'importe quel appareil.

## 1. Principes

- L'impression passe toujours par le moteur du navigateur : Safari/WebKit (iOS, iPadOS, macOS), Chrome/Blink (Android, Windows, ChromeOS, Linux), Firefox/Gecko. Viser le plus petit dénominateur commun.
- Ne jamais dépendre d'une mise en page écran : écrire une feuille `@media print` dédiée.
- Sur mobile, « Imprimer » sert surtout à **enregistrer en PDF** ou partager : la sortie doit être lisible en A4 **et** en Letter.

## 2. Feuille de style d'impression de base

```css
@page {
  size: auto;            /* laisse A4/Letter selon la région */
  margin: 15mm 12mm;
}

@media print {
  html, body { background: #fff !important; color: #000; }
  body { font-size: 11pt; line-height: 1.4; }

  /* masquer l'interface */
  nav, header .menu, footer .social, .no-print, button, video, iframe,
  [role="dialog"], .cookie-banner { display: none !important; }

  /* libérer la mise en page */
  * { box-shadow: none !important; }
  .container, main { width: auto !important; max-width: none !important;
                     margin: 0 !important; padding: 0 !important; }
  .sticky, .fixed, [style*="position: fixed"] { position: static !important; }
  .scroll, .overflow { overflow: visible !important; height: auto !important; }

  /* garder les couleurs utiles (badges, graphiques) */
  .keep-color { -webkit-print-color-adjust: exact; print-color-adjust: exact; }

  /* sauts de page */
  h1, h2, h3 { break-after: avoid; page-break-after: avoid; }
  table, figure, img, pre, blockquote, .card { break-inside: avoid; page-break-inside: avoid; }
  .page-break { break-before: page; page-break-before: always; }
  p { orphans: 3; widows: 3; }

  /* tableaux longs : en-tête répété sur chaque page */
  thead { display: table-header-group; }
  tr { break-inside: avoid; }

  /* liens visibles */
  a[href^="http"]::after { content: " (" attr(href) ")"; font-size: 9pt; word-break: break-all; }
  a.no-url::after { content: ""; }

  img, svg, canvas { max-width: 100% !important; height: auto !important; }
}
```

Toujours doubler `break-*` par l'ancienne propriété `page-break-*` (Safari iOS plus ancien).

## 3. Pièges par plateforme

**iOS / iPadOS (Safari et tous les navigateurs iOS, qui sont WebKit)**
- `@page` : `margin` est respecté, `size` (paysage forcé, formats personnalisés) est souvent ignoré. Ne pas compter dessus ; concevoir en portrait.
- Les marges de `@page` et les boîtes de marge (`@top-center`, numéros de page) ne sont pas supportées : mettre en-tête/pied dans le contenu si indispensable.
- `position: fixed` en impression ne se répète pas proprement : le passer en `static`.
- `window.print()` fonctionne dans Safari mais **pas toujours dans les webviews intégrées** (Instagram, Facebook, Gmail, certaines PWA en mode standalone). Prévoir un repli : bouton « Télécharger le PDF » ou message « Ouvrez dans Safari puis Partager › Imprimer ».
- Polices web : attendre `document.fonts.ready` avant `print()`.

**Android (Chrome, Samsung Internet)**
- Impression via le service d'impression Android ; « Enregistrer au format PDF » est le cas le plus fréquent.
- `@page size` est respecté par Chrome. `window.print()` est bloqué dans de nombreuses webviews d'apps tierces : même repli que iOS.
- Les images en `loading="lazy"` non encore affichées peuvent sortir vides : les forcer avant impression (voir §4).

**Desktop (Chrome/Edge, Firefox, Safari macOS)**
- Chrome/Edge supportent le mieux `@page` (size, marges, `:first`, pages nommées). Firefox : bon support, boîtes de marge récentes. Safari macOS = mêmes limites qu'iOS.
- L'utilisateur peut désactiver « Graphiques d'arrière-plan » : ne jamais porter une information uniquement par une couleur de fond.

## 4. Bouton « Imprimer » robuste

```html
<button class="no-print" id="print-btn">Imprimer / PDF</button>
<script>
document.getElementById('print-btn').addEventListener('click', async () => {
  // charger les images différées
  document.querySelectorAll('img[loading="lazy"]').forEach(i => i.loading = 'eager');
  await Promise.all([...document.images].map(i => i.complete ? 0 :
    new Promise(r => { i.onload = i.onerror = r; })));
  if (document.fonts) await document.fonts.ready;
  try {
    window.print();
  } catch (e) {
    alert('Impression indisponible ici : ouvrez la page dans votre navigateur.');
  }
});
// ajustements de dernière minute (graphiques redimensionnés, accordéons ouverts)
window.addEventListener('beforeprint', () => {
  document.querySelectorAll('details').forEach(d => d.open = true);
});
</script>
```

- Les graphiques (Chart.js, ECharts, D3 en canvas) doivent être redessinés à la largeur papier dans `beforeprint`, sinon ils sont tronqués.
- Ne pas déclencher `print()` sans geste utilisateur : bloqué sur mobile.

## 5. Tests

1. Chrome DevTools › Rendering › *Emulate CSS media type: print*.
2. Aperçu avant impression réel en A4 **et** Letter, portrait.
3. iPhone/iPad : Safari › Partager › Imprimer (pincer l'aperçu pour voir le PDF).
4. Android : Chrome › ⋮ › Partager › Imprimer › Enregistrer en PDF.
5. Automatisé : Playwright `page.emulateMedia({ media: 'print' })` puis `page.pdf({ format: 'A4', printBackground: true })` (Chromium) et une capture WebKit en `emulateMedia` pour vérifier la mise en page Safari.

Liste de contrôle : rien de coupé à droite, pas de page blanche finale, tableaux et images non scindés, en-têtes de tableau répétés, couleurs essentielles présentes même sans arrière-plans, texte ≥ 10 pt.

## 6. Quand générer un PDF côté serveur plutôt

Si le rendu doit être identique partout (factures, documents légaux, numéros de page, en-têtes/pieds répétés), générer un PDF (Playwright/Chromium headless, Paged.js, WeasyPrint) et proposer un lien de téléchargement, en gardant `@media print` comme solution de secours.