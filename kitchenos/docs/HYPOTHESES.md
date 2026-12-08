# Registre des hypothèses — KitchenOS L0/L1

**Statuts**
- **DECLARED** : affirmé par Julien ou le PRD, non vérifié.
- **HYPOTHESIS** : proposition à valider.
- **VERIFIED** : prouvé par une source citée ou un test exécuté.
- **UNKNOWN** : inconnu.

Règle : une hypothèse ne devient VERIFIED qu'avec une preuve (source datée ou test).

## Winner / G0

| ID | Énoncé | Statut | Propriétaire | Preuve / validation |
|---|---|---|---|---|
| H-01 | L'import JSON « Room definition(s) » exige une extension ajoutée au compte Winner | **VERIFIED** (doc officielle, lue le 2026-12-08) | — | G0 §2 S1 |
| H-02 | Un schéma public du JSON d'import est disponible | **UNKNOWN** : aucun schéma ni exemple lié sur la page officielle | Julien → éditeur | G0 §5, demande 1 |
| H-03 | L'import IFC n'accepte que des IFC exportés par Autodesk Revit, après activation par le support | **VERIFIED** | — | G0 §2 S2 → voie exclue |
| H-04 | .prw et .drw sont des formats de transfert entre installations Winner : ne pas les fabriquer | **VERIFIED** + règle PRD | — | G0 §2 S3 |
| H-05 | L'import .egi exige une extension, possiblement payante | **VERIFIED** | — | G0 §2 S4 |
| H-06 | Les portes et fenêtres importées en JSON prennent les paramètres par défaut de Winner (perte d'attributs probable) | **VERIFIED** (doc) ; ampleur **UNKNOWN** | CTO | Protocole G0 §4, T16 |
| H-07 | Winner exporte le plan en DXF, ce qui permet un diff automatisé de coordonnées | **VERIFIED** (doc S5) ; diff non testé | CTO | Protocole G0 §4 |
| H-08 | Prix de l'extension, droit d'intégration commerciale, restrictions | **UNKNOWN** | Julien | G0 §5 |

## Géométrie et saisie

| ID | Énoncé | Statut | Propriétaire | Preuve / validation |
|---|---|---|---|---|
| H-09 | Repère local en mm, x à droite et y en haut ; murs en sens antihoraire, intérieur à gauche ; angle intérieur saisi **en fin de mur** | HYPOTHESIS (convention CTO, réversible) | CTO ; test UX par Julien | Tests T01–T04, L1-PROP |
| H-10 | La position d'une ouverture se mesure du début du mur au premier tableau | **DECLARED** (validé par Julien le 2026-12-08) | Julien | Libellé UI ; R-OPEN-001 |
| H-11 | Résolution des longueurs : mm entiers | HYPOTHESIS | Julien | Validation `integer_mm` |
| H-12 | Tolérance de fermeture : 1 mm. C'est une tolérance de **sérialisation**, pas de métré | **DECLARED** (validé par Julien le 2026-12-08) | Julien | `DEFAULT_PARAMS.closureToleranceMm`, R-ROOM-002 v1.0.1 |
| H-13 | Tolérance sur la somme des angles : 0,01° | HYPOTHESIS | CTO | R-ROOM-003 |
| H-14 | Suspicion d'unité cm si tous les murs mesurent moins de 1000 mm, ou si un mur est inférieur à 0,125 × la médiane | **DECLARED** (validé par Julien le 2026-12-08) | Julien | R-UNIT-001 v1.0.1 (`DECLARED_OWNER`), T06 ; faux positifs possibles sur petites pièces |
| H-15 | Les angles d'un gabarit (90° / 270°) sont des suppositions, signalées jusqu'à confirmation | DECLARED (PRD : pas d'hypothèse silencieuse) | CTO | R-ROOM-004, L1-DOM-06 |
| H-16 | Un changement de niveau n'est pas dessiné en 2D. Il est signalé et bloque l'export technique, pas l'exploration | DECLARED (A07) | Julien | R-LEVEL-001, A07 |
| H-17 | Hauteur sous plafond unique par pièce (pas de rampant ni de soffite en L1) | HYPOTHESIS | Julien | Modèle `ceilingHeightMm` |
| H-18 | En L1, les obstacles sont plaqués contre un mur. La collision avec d'autres murs n'est pas vérifiée | HYPOTHESIS / dette | CTO | R-OBS-001/002 |
| H-19 | Échelles d'impression 1:10 à 1:200 sur A4 paysage | HYPOTHESIS | Julien (usage pro) | L1-PASS-06 |

## Produit, économie, qualité (PRD — non testé en L1)

| ID | Énoncé | Statut | Propriétaire | Validation prévue |
|---|---|---|---|---|
| H-20 | Passage libre de 900 mm entre linéaire et îlot = **cible de confort**, jamais conformité PMR (D08) | DECLARED | Julien | Règles de passage en L3 (M03-01/02) ; source réglementaire à fournir |
| H-21 | Abonnement par point de vente à 99 / 199 / 299 EUR HT (D05) | HYPOTHESIS | Julien | Pilote L6/L7 ; non utilisé en L1 |
| H-22 | Gain de temps de rendez-vous ≥ 30 % net médian (210 → 105 min, ambitieux) (D06) | HYPOTHESIS | Julien | Chronométrage pilote L7 |
| H-23 | Interaction p95 < 100 ms sur un desktop de référence déclaré | HYPOTHESIS (PRD §9, non SLA) | CTO ; matériel de référence fourni par Julien | Mesuré en conteneur headless (L1-PERF-01) ; desktop de référence **UNKNOWN** |
| H-24 | Budget déclaré en centimes entiers, base TTC ou HT, purement déclaratif | HYPOTHESIS | Julien | M05-01, T27 |
| H-25 | Stockage local au navigateur acceptable pour le laboratoire L1 (aucun compte, aucun serveur) | HYPOTHESIS | Julien (données) | ADR-001 ; ADR-002 en L2 |

## Technique / organisation

| ID | Énoncé | Statut | Propriétaire | Validation |
|---|---|---|---|---|
| H-26 | Next 16.5.1 en export statique est acceptable à la place de « Next 14 » par défaut (CVE critiques sur 14.x) | HYPOTHESIS (décision CTO réversible) | CTO ; information de Julien | `evidence/runs/npm-audit.log` |
| H-27 | KitchenOS vit dans un dépôt privé dédié, et non dans CAO-LEGO | **DECLARED** (décision Julien le 2026-12-08) | Julien | Dépôt `kitchenos` ; historique conservé |
