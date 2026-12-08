# Matrice de tests — KitchenOS L1

> Fichier GÉNÉRÉ par `node scripts/build-matrix.mjs` à partir de `evidence/runs/vitest.json` et `evidence/runs/playwright.json`. Ne pas éditer à la main.
> Un test non exécuté = NOT_RUN. BLOCKED = dépendance externe non autorisée. Aucun pourcentage d’avancement.

Exécution vitest : 72/72 passés, 0 échec(s) — 2026-12-08T15:57:25.346Z.
Exécution Playwright : 15 passés, 0 échec(s), 0 ignoré(s) — 2026-12-08T15:57:31.719Z.

Exigences : 151 — PASS 76 · FAIL 0 · NOT_RUN 73 · BLOCKED 2.

| ID | Source | Lot | Exigence | Statut exigence | Propriétaire | Résultat | Tests | Preuve | Note |
|---|---|---|---|---|---|---|---|---|---|
| T01 | PRD §7 | L1 | rectangle 4000×3000 = 12 m² | DECLARED | CTO | **PASS** | 4 | packages/passport/test/passport.test.ts (vitest) + packages/rules/test/rules.test.ts (vitest) + packages/geometry/test/geometry.test.ts (vitest) + apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| T02 | PRD §7 | L1 | L calcul surface indépendant | DECLARED | CTO | **PASS** | 1 | packages/geometry/test/geometry.test.ts (vitest) |  |
| T03 | PRD §7 | L1 | polygone auto-intersectant rejeté | DECLARED | CTO | **PASS** | 2 | packages/rules/test/rules.test.ts (vitest) + packages/geometry/test/geometry.test.ts (vitest) |  |
| T04 | PRD §7 | L1 | mur 3200 vs somme 3350 écart 150, aucune correction | DECLARED | CTO | **PASS** | 4 | packages/passport/test/passport.test.ts (vitest) + packages/rules/test/rules.test.ts (vitest) + packages/geometry/test/geometry.test.ts (vitest) + apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| T05 | PRD §7 | L1 | ouverture hors mur rejetée | DECLARED | CTO | **PASS** | 3 | packages/rules/test/rules.test.ts (vitest) + packages/geometry/test/geometry.test.ts (vitest) + apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| T06 | PRD §7 | L1 | mm/cm inversés signalés | DECLARED | Julien (seuils H-14) | **PASS** | 1 | packages/rules/test/rules.test.ts (vitest) |  |
| T07 | PRD §7 | L1 | sens d'ouverture inconnu reste inconnu | DECLARED | CTO | **PASS** | 1 | packages/rules/test/rules.test.ts (vitest) |  |
| T08 | PRD §7 | L1/L3 | collision modules signalée | DECLARED | CTO | **PASS** | 1 | packages/geometry/test/geometry.test.ts (vitest) | Partiel : noyau SAT testé en L1  |
| T09 | PRD §7 | L3 | modèle 2D/3D partage coordonnées | DECLARED | CTO | **NOT_RUN** | 0 |  | Pas de vue 3D en L1 (L3) |
| T10 | PRD §7 | L4 | changement façade ne change pas dimensions sauf règle explicite | DECLARED | CTO | **NOT_RUN** | 0 |  | Matières/façades = L4 |
| T11 | PRD §7 | L3 | référence absente jamais inventée | DECLARED | CTO | **NOT_RUN** | 0 |  | Aucun catalogue en L1 (L3) |
| T12 | PRD §7 | L9 | catalogue périmé signalé | DECLARED | CTO | **NOT_RUN** | 0 |  | Catalogue commercial = L9 |
| T13 | PRD §7 | L5+ | OCR ambigu exige confirmation | DECLARED | CTO | **NOT_RUN** | 0 |  | Aucun OCR en L1 (image de référence affichée seulement) |
| T14 | PRD §7 | L1 | PDF même révision que modèle | DECLARED | CTO | **PASS** | 2 | packages/passport/test/passport.test.ts (vitest) + apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| T15 | PRD §7 | G0 | export Winner round-trip réel seulement si accès | DECLARED | Julien (accès/contrat) | **BLOCKED** | 0 |  | Aucun compte, extension ni environnement de test autorisé (docs/G0_WINNER_REPORT.md) |
| T16 | PRD §7 | G0 | perte ouverture signalée | DECLARED | Julien (accès/contrat) | **BLOCKED** | 0 |  | Dépend de l'import Winner réel (G0) |
| T17 | PRD §7 | L1 | modification invalide ancien export | DECLARED | CTO | **PASS** | 1 | packages/passport/test/passport.test.ts (vitest) |  |
| T18 | PRD §7 | L2+ | panne IA utilisation manuelle | DECLARED | CTO | **NOT_RUN** | 0 |  | Aucune IA intégrée en L1 : usage entièrement manuel, rien à mettre en panne |
| T19 | PRD §7 | L2 | partage sans accord refusé | DECLARED | CTO | **NOT_RUN** | 0 |  | Partage = L2 |
| T20 | PRD §7 | L5 | accès croisé partenaires refusé | DECLARED | CTO | **NOT_RUN** | 0 |  | Partenaires = L5  |
| T21 | PRD §7 | L5 | double clic envoi idempotent | DECLARED | CTO | **NOT_RUN** | 0 |  | Envoi = L5  |
| T22 | PRD §7 | L5 | adresse invalide et échec email visibles | DECLARED | CTO | **NOT_RUN** | 0 |  | Email = L5 (aucun envoi réel autorisé) |
| T23 | PRD §7 | L6 | double facturation abonnement évitée | DECLARED | Julien (budget/contrat) | **NOT_RUN** | 0 |  | Abonnement = L6 |
| T24 | PRD §7 | L5 | rendez-vous reporté sans frais spécifiques | DECLARED | Julien | **NOT_RUN** | 0 |  | RDV = L5 |
| T25 | PRD §7 | L5 | conflit présence reste non confirmé | DECLARED | CTO | **NOT_RUN** | 0 |  | RDV = L5 |
| T26 | PRD §7 | L6 | client déjà magasin non facturé en acquisition | DECLARED | Julien | **NOT_RUN** | 0 |  | Acquisition = L6/L8 |
| T27 | PRD §7 | L1 | budget inconnu conservé | DECLARED | CTO | **PASS** | 2 | packages/domain/test/domain.test.ts (vitest) + packages/passport/test/passport.test.ts (vitest) |  |
| T28 | PRD §7 | L1 | test mobile | DECLARED | CTO | **PASS** | 1 | apps/web/e2e/mobile.spec.ts (playwright:desktop-chromium) | Émulation Pixel 7 sous Chromium, pas un appareil physique |
| T29 | PRD §7 | L1 | navigation clavier | DECLARED | CTO | **PASS** | 1 | apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) | Pas d'audit RGAA/WCAG complet |
| T30 | PRD §7 | L2 | suppression/révocation lien | DECLARED | CTO | **NOT_RUN** | 0 |  | Liens de partage = L2 |
| T31 | PRD §7 | L1 | aucun secret dans logs | DECLARED | CTO | **PASS** | 3 | tests/secrets.test.ts (vitest) |  |
| A01 | Atelier 01 | L2 | liste de Noël avant budget | DECLARED | Julien | **NOT_RUN** | 0 |  | Découverte = L2 |
| A02 | Atelier 01 | L1 | budget inconnu ne bloque pas exploration | DECLARED | Julien | **PASS** | 1 | apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| A03 | Atelier 01 | L3+ | choix des appareils modifie estimation uniquement si prix sourcé | DECLARED | Julien | **NOT_RUN** | 0 |  | Aucun prix en L1 (D01) |
| A04 | Atelier 01 | L4 | choix de façade conserve géométrie sauf règle vérifiée | DECLARED | Julien | **NOT_RUN** | 0 |  | L4 |
| A05 | Atelier 01 | L1 | ouverture avec allège inconnue = UNKNOWN | DECLARED | Julien | **PASS** | 1 | packages/rules/test/rules.test.ts (vitest) |  |
| A06 | Atelier 01 | L3 | obstacle fixe non supprimé par assistant sans accord | DECLARED | Julien | **NOT_RUN** | 0 |  | Aucun assistant en L1 |
| A07 | Atelier 01 | L1 | marche non supportée signalée et non exportée silencieusement | DECLARED | Julien | **PASS** | 1 | packages/rules/test/rules.test.ts (vitest) |  |
| A08 | Atelier 01 | L3 | édition 2D mise à jour 3D | DECLARED | Julien | **NOT_RUN** | 0 |  | L3 |
| A09 | Atelier 01 | L4 | variantes annulables | DECLARED | Julien | **NOT_RUN** | 0 |  | Variantes = L4 (annuler/refaire des saisies testé : L1-UI-01) |
| A10 | Atelier 01 | L2 | dossier professionnel préserve souhaits/arbitrages/inconnues | DECLARED | Julien | **NOT_RUN** | 0 |  | Partiel : inconnues préservées (L1-PASS-01)  |
| A11 | Atelier 01 | L2 | aucun profilage psychologique caché | DECLARED | Julien | **NOT_RUN** | 0 |  | Découverte = L2  |
| A12 | Atelier 01 | L1 | simulation ne se présente pas comme commande | DECLARED | Julien | **PASS** | 1 | packages/passport/test/passport.test.ts (vitest) |  |
| A13 | Atelier 01 | L3 | possibilité parcours assisté et libre | DECLARED | Julien | **NOT_RUN** | 0 |  | L3 |
| A14 | Atelier 01 | L1 | devis final reste professionnel | DECLARED | Julien | **PASS** | 1 | packages/passport/test/passport.test.ts (vitest) |  |
| M02-01 | Atelier 02 | L2 | Client parle d'îlot avant budget | DECLARED | Julien | **NOT_RUN** | 0 |  | Souhaits = L2 |
| M02-02 | Atelier 02 | L2 | Préférence modifiée → révision historisée | DECLARED | Julien | **NOT_RUN** | 0 |  | Préférences = L2  |
| M02-03 | Atelier 02 | L1/L3 | Client refuse suggestion → aucune réinsertion automatique | DECLARED | Julien | **PASS** | 1 | apps/web/lib/editor-state.test.ts (vitest) | Proxy L1 : élément retiré jamais réinséré  |
| M02-04 | Atelier 02 | L1 | Évier existant sans réseaux → arrivée et évacuation inconnues | DECLARED | Julien | **PASS** | 1 | packages/rules/test/rules.test.ts (vitest) |  |
| M02-05 | Atelier 02 | L3 | Évier souhaité déplacé | DECLARED | Julien | **NOT_RUN** | 0 |  | Implantation = L3 |
| M02-06 | Atelier 02 | L1 | Aucune prise renseignée → esquisse possible, validation non acquise | DECLARED | Julien | **PASS** | 1 | packages/rules/test/rules.test.ts (vitest) |  |
| M02-07 | Atelier 02 | L3 | Fenêtre présente, évier ailleurs → aucun ancrage imposé | DECLARED | Julien | **NOT_RUN** | 0 |  | L3 |
| M02-08 | Atelier 02 | L3 | Îlot chevauche mur connu → collision signalée | DECLARED | Julien | **NOT_RUN** | 0 |  | L3 (noyau SAT prêt : T08) |
| M02-09 | Atelier 02 | L3 | Passage insuffisant selon règle sourcée | DECLARED | Julien | **NOT_RUN** | 0 |  | Règles de passage différées  |
| M02-10 | Atelier 02 | L3 | Plan modifié en 2D → 3D et dossier même révision | DECLARED | Julien | **NOT_RUN** | 0 |  | 3D = L3  |
| M02-11 | Atelier 02 | L2 | Arrière-cuisine non renseignée → inconnu | DECLARED | Julien | **NOT_RUN** | 0 |  | L2 |
| M02-12 | Atelier 02 | L2 | Dossier : mesures déclarées / inconnues / souhaits / préliminaire | DECLARED | Julien | **NOT_RUN** | 0 |  | Partiel : déclaré vs inconnu dans le PDF (L1-PASS-01/03)  |
| M02-13 | Atelier 02 | L1 | Pas de métré professionnel → aucun statut prêt pour exécution | DECLARED | Julien | **PASS** | 1 | packages/passport/test/passport.test.ts (vitest) |  |
| M02-14 | Atelier 02 | L3 | IA propose meuble inexistant → aucun SKU/tarif inventé | DECLARED | Julien | **NOT_RUN** | 0 |  | Aucune IA ni catalogue en L1 |
| M03-01 | Atelier 03 | L3 | Passage 890 mm → alerte confort cible 900, pas PMR | DECLARED | Julien | **NOT_RUN** | 0 |  | Règles de passage = L3 |
| M03-02 | Atelier 03 | L3 | Passage 900 mm → cible confort, pas de certificat PMR | DECLARED | Julien | **NOT_RUN** | 0 |  | L3 |
| M03-03 | Atelier 03 | L3 | Débord de plan inconnu → passage non certifié | DECLARED | Julien | **NOT_RUN** | 0 |  | L3 |
| M03-04 | Atelier 03 | L3 | Porte ouverte heurte objet connu | DECLARED | Julien | **NOT_RUN** | 0 |  | L3 (débattement de porte non modélisé en L1) |
| M03-05 | Atelier 03 | L3 | Débattement appareil inconnu → pas de faux PASS | DECLARED | Julien | **NOT_RUN** | 0 |  | L3 |
| M03-06 | Atelier 03 | L3 | Client refuse modification de confort | DECLARED | Julien | **NOT_RUN** | 0 |  | L3 |
| M03-07 | Atelier 03 | L3 | Collision certaine → à corriger, alternatives non imposées | DECLARED | Julien | **NOT_RUN** | 0 |  | L3 |
| M03-08 | Atelier 03 | L3 | Budget sans tarif catalogue → aucun prix inventé | DECLARED | Julien | **NOT_RUN** | 0 |  | Aucun prix en L1 (L1-ARCH-04) |
| M03-09 | Atelier 03 | L3 | Pose non chiffrée → total incomplet, pas de zéro | DECLARED | Julien | **NOT_RUN** | 0 |  | Aucun chiffrage en L1 |
| M03-10 | Atelier 03 | L4 | Priorité électroménager dans les variantes | DECLARED | Julien | **NOT_RUN** | 0 |  | L4 |
| M03-11 | Atelier 03 | L4 | Variante retire indispensable → confirmation | DECLARED | Julien | **NOT_RUN** | 0 |  | L4 |
| M03-12 | Atelier 03 | L3 | Budget dépassé sur postes vérifiés | DECLARED | Julien | **NOT_RUN** | 0 |  | L3 |
| M03-13 | Atelier 03 | L2 | Lien Pinterest conservé sans appropriation | DECLARED | Julien | **NOT_RUN** | 0 |  | L2 |
| M03-14 | Atelier 03 | L1 | Photo avec données privées → transmission seulement sur choix explicite | DECLARED | Julien | **PASS** | 1 | apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) | L1 : photo jamais enregistrée ni transmise |
| M03-15 | Atelier 03 | L1 | Export Winner indisponible → PDF utilisable, statut honnête | DECLARED | Julien | **PASS** | 1 | apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| M03-16 | Atelier 03 | L5 | Révision modifiée après envoi → ancienne identifiable, nouvel envoi explicite | DECLARED | Julien | **NOT_RUN** | 0 |  | Partiel : export périmé identifié (T17)  |
| M04-01 | Atelier 04 | L5 | Plan complet, financement incertain | DECLARED | Julien | **NOT_RUN** | 0 |  | Parcours partenaire = L5 |
| M04-02 | Atelier 04 | L5 | Pas de plan, échéance proche | DECLARED | Julien | **NOT_RUN** | 0 |  | L5 |
| M04-03 | Atelier 04 | L2 | Client refuse partage → aucun envoi | DECLARED | Julien | **NOT_RUN** | 0 |  | L2 (aucun envoi possible en L1) |
| M04-04 | Atelier 04 | L6 | Prospect magasin QR → canal magasin | DECLARED | Julien | **NOT_RUN** | 0 |  | L6 |
| M04-05 | Atelier 04 | L5 | Doublon même magasin | DECLARED | Julien | **NOT_RUN** | 0 |  | L5 |
| M04-06 | Atelier 04 | L5 | Rendez-vous annulé | DECLARED | Julien | **NOT_RUN** | 0 |  | L5 |
| M04-07 | Atelier 04 | L6 | Statut vente absent → inconnu | DECLARED | Julien | **NOT_RUN** | 0 |  | L6 |
| M04-08 | Atelier 04 | L7 | Préparation vendeur incluse dans temps net | DECLARED | Julien | **NOT_RUN** | 0 |  | Mesure pilote L7 |
| M04-09 | Atelier 04 | L5 | Magasin sans créneau → pas de réservation fictive | DECLARED | Julien | **NOT_RUN** | 0 |  | L5 |
| M04-10 | Atelier 04 | L6 | Abonnement actif → pas de frais par lead | DECLARED | Julien | **NOT_RUN** | 0 |  | L6 |
| M04-11 | Atelier 04 | L8 | CAC > contribution → pause acquisition | DECLARED | Julien | **NOT_RUN** | 0 |  | L8 |
| M04-12 | Atelier 04 | L3 | Passage ambigu → aucune validation inventée | DECLARED | Julien | **NOT_RUN** | 0 |  | L3 |
| M04-13 | Atelier 04 | L5 | Client change de magasin → nouveau consentement | DECLARED | Julien | **NOT_RUN** | 0 |  | L5 |
| M04-14 | Atelier 04 | L1 | Export Winner non vérifié → PDF disponible, aucun mensonge d'intégration | DECLARED | Julien | **PASS** | 1 | apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| M05-01 | Atelier 05 | L1 | Client déclare 15k → budget enregistré, aucun devis ni prix par module | DECLARED | Julien | **PASS** | 1 | packages/passport/test/passport.test.ts (vitest) |  |
| M05-02 | Atelier 05 | L5 | Deux revendeurs mêmes modules → aucune comparaison prix | DECLARED | Julien | **NOT_RUN** | 0 |  | L5 |
| M05-03 | Atelier 05 | L5 | Prospect organique choisit A → A seul reçoit | DECLARED | Julien | **NOT_RUN** | 0 |  | L5 |
| M05-04 | Atelier 05 | L5 | Prospect veut B après A → consentement distinct | DECLARED | Julien | **NOT_RUN** | 0 |  | L5 |
| M05-05 | Atelier 05 | L6 | Lien propre magasin A | DECLARED | Julien | **NOT_RUN** | 0 |  | L6 |
| M05-06 | Atelier 05 | L5 | Territoire sans partenaire → dossier conservé | DECLARED | Julien | **NOT_RUN** | 0 |  | L5 |
| M05-07 | Atelier 05 | L5 | Partenaire saturé → pas de réservation fictive | DECLARED | Julien | **NOT_RUN** | 0 |  | L5 |
| M05-08 | Atelier 05 | L3 | Module générique → aucune référence fabricant inventée | DECLARED | Julien | **NOT_RUN** | 0 |  | L3 |
| M05-09 | Atelier 05 | L3 | Variante hors corpus → avertissement, mapping humain | DECLARED | Julien | **NOT_RUN** | 0 |  | L3 |
| M05-10 | Atelier 05 | L9 | Catalogue non autorisé → import interdit | DECLARED | Julien | **NOT_RUN** | 0 |  | L9 |
| M05-11 | Atelier 05 | L3 | Prix/remise demandés à IA → renvoi au magasin | DECLARED | Julien | **NOT_RUN** | 0 |  | Aucune IA en L1 |
| M05-12 | Atelier 05 | L5 | Partenaire demande visibilité concurrent → interdit | DECLARED | Julien | **NOT_RUN** | 0 |  | L5 |
| M05-13 | Atelier 05 | L6 | Abonnement expiré → pas d'envoi auto, dossier accessible | DECLARED | Julien | **NOT_RUN** | 0 |  | L6 |
| M05-14 | Atelier 05 | L1 | Export Winner non qualifié → fallback PDF, statut honnête | DECLARED | Julien | **PASS** | 1 | apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| L1-API-01 | CTO (dérivée L1) | L1 | révision obsolète → 409, aucune écriture | HYPOTHESIS | CTO | **PASS** | 1 | packages/domain/test/domain.test.ts (vitest) |  |
| L1-API-02 | CTO (dérivée L1) | L1 | données invalides → 422 ; accès croisé tenant → 403 ; absent → 404 | HYPOTHESIS | CTO | **PASS** | 1 | packages/domain/test/domain.test.ts (vitest) |  |
| L1-API-03 | CTO (dérivée L1) | L1 | double soumission (même clé, même charge) idempotente ; même clé autre charge → 422 | HYPOTHESIS | CTO | **PASS** | 1 | packages/domain/test/domain.test.ts (vitest) |  |
| L1-API-04 | CTO (dérivée L1) | L1 | révisions immuables (gel profond) et empreinte par révision | HYPOTHESIS | CTO | **PASS** | 1 | packages/domain/test/domain.test.ts (vitest) |  |
| L1-ARCH-01 | CTO (dérivée L1) | L1 | le noyau géométrique n’importe aucun module (zéro dépendance) | HYPOTHESIS | CTO | **PASS** | 1 | tests/architecture.test.ts (vitest) |  |
| L1-ARCH-02 | CTO (dérivée L1) | L1 | aucun paquet métier n’importe React, Next ou un client réseau | HYPOTHESIS | CTO | **PASS** | 1 | tests/architecture.test.ts (vitest) |  |
| L1-ARCH-03 | CTO (dérivée L1) | L1 | l’application web n’appelle aucun service distant (fetch/XHR/WebSocket) | HYPOTHESIS | CTO | **PASS** | 1 | tests/architecture.test.ts (vitest) |  |
| L1-ARCH-04 | CTO (dérivée L1) | L1 | D01 : le modèle de domaine ne porte aucun champ de prix cuisine | HYPOTHESIS | CTO | **PASS** | 1 | tests/architecture.test.ts (vitest) |  |
| L1-ARCH-05 | CTO (dérivée L1) | L1 | aucun export nommé Winner tant que G0 n’est pas qualifié (code applicatif et paquets) | HYPOTHESIS | CTO | **PASS** | 1 | tests/architecture.test.ts (vitest) |  |
| L1-DOM-01 | CTO (dérivée L1) | L1 | JSON canonique indépendant de l’ordre des clés ; SHA-256 vecteur connu | HYPOTHESIS | CTO | **PASS** | 1 | packages/domain/test/domain.test.ts (vitest) |  |
| L1-DOM-02 | CTO (dérivée L1) | L1 | la moindre modification change l’empreinte de contenu | HYPOTHESIS | CTO | **PASS** | 1 | packages/domain/test/domain.test.ts (vitest) |  |
| L1-DOM-03 | CTO (dérivée L1) | L1 | contenu valide accepté | HYPOTHESIS | CTO | **PASS** | 1 | packages/domain/test/domain.test.ts (vitest) |  |
| L1-DOM-04 | CTO (dérivée L1) | L1 | inconnue portant une valeur, cote non entière, angle plat, mur fantôme → refus détaillé | HYPOTHESIS | CTO | **PASS** | 1 | packages/domain/test/domain.test.ts (vitest) |  |
| L1-DOM-05 | CTO (dérivée L1) | L1 | identifiants dupliqués refusés | HYPOTHESIS | CTO | **PASS** | 1 | packages/domain/test/domain.test.ts (vitest) |  |
| L1-DOM-06 | CTO (dérivée L1) | L1 | gabarit : longueurs inconnues, angles marqués « preset_assumption » | HYPOTHESIS | CTO | **PASS** | 1 | packages/domain/test/domain.test.ts (vitest) |  |
| L1-FIX-01 | CTO (dérivée L1) | L1 | toutes les fixtures sont structurellement valides et marquées synthétiques | HYPOTHESIS | CTO | **PASS** | 1 | packages/rules/test/rules.test.ts (vitest) |  |
| L1-GEO-01 | CTO (dérivée L1) | L1 | inconnue jamais remplacée par 0 : tracé incomplet, pas d’aire | HYPOTHESIS | CTO | **PASS** | 1 | packages/geometry/test/geometry.test.ts (vitest) |  |
| L1-GEO-02 | CTO (dérivée L1) | L1 | sens horaire refusé (convention CCW documentée) | HYPOTHESIS | CTO | **PASS** | 1 | packages/geometry/test/geometry.test.ts (vitest) |  |
| L1-GEO-03 | CTO (dérivée L1) | L1 | mur biais (7-24-25) : angles non droits, fermeture < 1e-6 mm | HYPOTHESIS | CTO | **PASS** | 1 | packages/geometry/test/geometry.test.ts (vitest) |  |
| L1-GEO-04 | CTO (dérivée L1) | L1 | angle arrondi à 0,1° sur mur biais : écart > tolérance, signalé | HYPOTHESIS | CTO | **PASS** | 1 | packages/geometry/test/geometry.test.ts (vitest) |  |
| L1-NET-01 | CTO (dérivée L1) | L1 | aucune requête hors de l’origine locale pendant un parcours complet | HYPOTHESIS | CTO | **PASS** | 1 | apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| L1-PASS-01 | CTO (dérivée L1) | L1 | inconnues collectées avec chemin et motif (F06 : sens et allège) | HYPOTHESIS | CTO | **PASS** | 1 | packages/passport/test/passport.test.ts (vitest) |  |
| L1-PASS-02 | CTO (dérivée L1) | L1 | export JSON versionné, vérifiable ; altération détectée | HYPOTHESIS | CTO | **PASS** | 1 | packages/passport/test/passport.test.ts (vitest) |  |
| L1-PASS-03 | CTO (dérivée L1) | L1 | cotes inconnues imprimées « ? (inconnu) », jamais 0 | HYPOTHESIS | CTO | **PASS** | 1 | packages/passport/test/passport.test.ts (vitest) |  |
| L1-PASS-04 | CTO (dérivée L1) | L1 | rendu déterministe : mêmes entrées → mêmes octets (golden) | HYPOTHESIS | CTO | **PASS** | 1 | packages/passport/test/passport.test.ts (vitest) |  |
| L1-PASS-05 | CTO (dérivée L1) | L1 | toutes les fixtures se rendent sans exception (y compris auto-intersectant, cm, incomplet) | HYPOTHESIS | CTO | **PASS** | 1 | packages/passport/test/passport.test.ts (vitest) |  |
| L1-PASS-06 | CTO (dérivée L1) | L1 | échelle normalisée choisie si possible, sinon signalée « ajustée » | HYPOTHESIS | CTO | **PASS** | 1 | packages/passport/test/passport.test.ts (vitest) |  |
| L1-PERF-01 | CTO (dérivée L1) | L1 | latence saisie → plan redessiné (mesure, conteneur headless) | HYPOTHESIS | CTO | **PASS** | 1 | apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| L1-PROP-01 | CTO (dérivée L1) | L1 | relevé ↔ polygone : aller-retour ferme et conserve l’aire | HYPOTHESIS | CTO | **PASS** | 1 | packages/geometry/test/geometry.test.ts (vitest) |  |
| L1-PROP-02 | CTO (dérivée L1) | L1 | aire invariante par transformation rigide ; orientation inversée = aire opposée | HYPOTHESIS | CTO | **PASS** | 1 | packages/geometry/test/geometry.test.ts (vitest) |  |
| L1-PROP-03 | CTO (dérivée L1) | L1 | rectangle W×H quelconque : aire exacte W·H, fermeture exacte | HYPOTHESIS | CTO | **PASS** | 1 | packages/geometry/test/geometry.test.ts (vitest) |  |
| L1-PROP-04 | CTO (dérivée L1) | L1 | polygone convexe jamais signalé auto-intersectant | HYPOTHESIS | CTO | **PASS** | 1 | packages/geometry/test/geometry.test.ts (vitest) |  |
| L1-PROP-05 | CTO (dérivée L1) | L1 | SAT symétrique et nulle après éloignement | HYPOTHESIS | CTO | **PASS** | 1 | packages/geometry/test/geometry.test.ts (vitest) |  |
| L1-RUL-01 | CTO (dérivée L1) | L1 | F06 : chevauchement de 300 mm entre ovl1 et ovl2 détecté | HYPOTHESIS | CTO | **PASS** | 1 | packages/rules/test/rules.test.ts (vitest) |  |
| L1-RUL-02 | CTO (dérivée L1) | L1 | F08 : radiateur sous fenêtre sans conflit de hauteur → PASS (pas de faux FAIL) | HYPOTHESIS | CTO | **PASS** | 1 | packages/rules/test/rules.test.ts (vitest) |  |
| L1-RUL-03 | CTO (dérivée L1) | L1 | F09 incomplet : UNKNOWN (jamais PASS) pour fermeture, aire non calculée | HYPOTHESIS | CTO | **PASS** | 1 | packages/rules/test/rules.test.ts (vitest) |  |
| L1-RUL-04 | CTO (dérivée L1) | L1 | aucun verdict global ; aucune sévérité ne bloque l’exploration | HYPOTHESIS | CTO | **PASS** | 1 | packages/rules/test/rules.test.ts (vitest) |  |
| L1-RUL-05 | CTO (dérivée L1) | L1 | règles versionnées avec source et statut de source ; évaluation déterministe | HYPOTHESIS | CTO | **PASS** | 1 | packages/rules/test/rules.test.ts (vitest) |  |
| L1-RUL-06 | CTO (dérivée L1) | L1 | F04 mur biais : fermeture PASS, angles non droits acceptés | HYPOTHESIS | CTO | **PASS** | 1 | packages/rules/test/rules.test.ts (vitest) |  |
| L1-UI-01 | CTO (dérivée L1) | L1 | annuler / refaire restaurent exactement l’état précédent | HYPOTHESIS | CTO | **PASS** | 2 | apps/web/lib/editor-state.test.ts (vitest) + apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| L1-UI-01b | CTO (dérivée L1) | L1 | frappes successives d’un même champ regroupées (< 1,5 s) en une entrée | HYPOTHESIS | CTO | **PASS** | 1 | apps/web/lib/editor-state.test.ts (vitest) |  |
| L1-UI-02 | CTO (dérivée L1) | L1 | sauvegarde puis restauration à l’identique | HYPOTHESIS | CTO | **PASS** | 2 | apps/web/lib/workspace.test.ts (vitest) + apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| L1-UI-02b | CTO (dérivée L1) | L1 | champ vidé → inconnu (jamais 0), provenance utilisateur horodatée | HYPOTHESIS | CTO | **PASS** | 1 | apps/web/lib/editor-state.test.ts (vitest) |  |
| L1-UI-03b | CTO (dérivée L1) | L1 | suppression d’un mur : ses ouvertures sont retirées, jamais réaffectées ailleurs | HYPOTHESIS | CTO | **PASS** | 1 | apps/web/lib/editor-state.test.ts (vitest) |  |
| L1-UI-04 | CTO (dérivée L1) | L1 | saisie invalide signalée sur place, aucune valeur transmise | HYPOTHESIS | CTO | **PASS** | 1 | apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| L1-UI-05 | CTO (dérivée L1) | L1 | deux onglets : le second enregistrement obsolète → 409, rien d’écrasé | HYPOTHESIS | CTO | **PASS** | 2 | apps/web/lib/workspace.test.ts (vitest) + apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| L1-UI-06 | CTO (dérivée L1) | L1 | stockage corrompu détecté, jamais écrasé silencieusement | HYPOTHESIS | CTO | **PASS** | 2 | apps/web/lib/workspace.test.ts (vitest) + apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
| L1-UI-07 | CTO (dérivée L1) | L1 | import JSON : export intègre accepté, export altéré refusé | HYPOTHESIS | CTO | **PASS** | 1 | apps/web/e2e/l1.spec.ts (playwright:desktop-chromium) |  |
