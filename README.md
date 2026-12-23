# Carène, comparateur de foils

En ligne : https://kingerkagon.github.io/carene-foils/

Site indépendant, sans lien avec les marques citées. Performances estimées par calcul, non fournies par les fabricants.

    npm start      # puis http://localhost:5280
    npm test       # vérifie le solveur (ajouter -- --table pour le tableau du catalogue)

Aucune installation ni build : modules ES natifs, Three.js inclus dans `vendor/`.
Le dossier se publie tel quel sur n'importe quel hébergement statique.

- `js/catalog.js` : marques, modèles, tailles, stabs, fuselages, mâts. Une aile = une ligne.
- `js/physics.js` : réseau tourbillonnaire, panneaux 2D, traînée. Sans DOM.
- `js/scene.js` : rendu 3D. `js/charts.js` : graphiques. `js/app.js` : interface.

Surfaces et envergures viennent de fiches publiées (`src`). Profils, flèche, dièdre et calages
sont estimés par type d'aile (`SHAPES`) : la fidélité du modèle dépend d'abord de ces valeurs.

## Contours des ailes

`js/outlines.js` contient les contours en plan relevés sur les photos ou plans des marques et revendeurs
(85 modèles sur 92 ; source de chaque image dans le champ `src`). `view: 'biais'` signale une photo prise en
biais puis redressée : contour approximatif. Les autres modèles gardent un contour générique, et l'appli le dit.
Un même contour sert à toutes les tailles, sauf si une taille a le sien, avec la corde recalée sur la surface publiée.
Bords d'attaque ondulés (`tub`) : +6 % de portance maximale (`TUBERCLE_LIFT` dans `physics.js`), traînée inchangée.

## État de surface et jonctions

Réglages par foil (`FINISH` et `JOINTS` dans `physics.js`). La surface agit sur le frottement : transition vers
la turbulence plus précoce, puis rugosité. Les jonctions agissent sur la traînée des raccords. Par défaut : neuf et
bien ajusté. Portance maximale et cavitation ne changent pas avec l'état. Ce sont des ordres de grandeur, pas des notes de marque.
