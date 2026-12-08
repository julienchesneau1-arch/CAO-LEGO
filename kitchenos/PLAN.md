# PLAN — KitchenOS, laboratoire L0 → L1

- Référence : PRD KitchenOS V3.0, §8 (lots et gates) et §12 (instruction de démarrage).
- Périmètre de cette session : **L0 + L1, arrêt à la revue L1**. Aucun élargissement vers L2+ sans décision de Julien.

## Principes appliqués

- Un relevé saisi n'est **jamais corrigé ni complété en silence**. Inconnu ≠ 0. Pas de verdict global.
- Pas de prix ni de devis. Pas d'IA ni d'OCR. Aucun appel réseau. Données de démo fictives.
- Aucun export nommé Winner avant qualification G0.
- Tests réels uniquement : un test non exécuté vaut NOT_RUN ; la matrice est générée depuis les rapports d'exécution.

## L0 — Fondations : FAIT

| Étape | Livrable | Sortie |
|---|---|---|
| L0.1 | Isolation dans `kitchenos/`, puis déplacement vers un dépôt privé dédié avec son historique (décision de Julien) | Dépôt CAO-LEGO restauré à l'identique |
| L0.2 | ADR-001 architecture et build/buy | `docs/adr/ADR-001-architecture-build-buy.md` |
| L0.3 | Vérification des sources officielles Winner | `docs/G0_WINNER_REPORT.md` → **BLOCKED**, fallback PDF / JSON |
| L0.4 | Contrats géométriques et modèle canonique (`Measured<T>`, provenance, révisions) | `packages/geometry`, `packages/domain` |
| L0.5 | Corpus gelé synthétique F01–F09 | `packages/fixtures` |
| L0.6 | Registre d'hypothèses | `docs/HYPOTHESES.md` |

## L1 — Prototype Room + Passport local : FAIT, en attente de revue

| Étape | Livrable | Tests clés |
|---|---|---|
| L1.1 | 15 règles versionnées (fermeture, angles, gabarit, polygone simple, unités, ouvertures, obstacles, niveaux, réseaux) | T03–T07, A05, A07, M02-04/06 |
| L1.2 | Passport : instantané figé, PDF A4 coté déterministe, export JSON à double empreinte, détection de périmé | T14, T17, T27, M05-01, L1-PASS-* |
| L1.3 | Éditeur Room : murs (mm), angles, gabarits rectangle / L, portes et fenêtres, obstacles, niveaux, budget déclaratif, annuler / refaire, zoom, erreurs sur place | L1-UI-*, T29 |
| L1.4 | Révisions locales immuables, conflit entre onglets (409), stockage corrompu, import JSON vérifié | L1-UI-02/05/06/07 |
| L1.5 | E2E Chromium, desktop + mobile émulé, aucune requête sortante, mesure de latence | T28, T29, L1-NET-01, L1-PERF-01 |
| L1.6 | Garde-fous : architecture, absence de secrets, licences, audit npm | L1-ARCH-*, T31 |

**Condition de sortie L1** (PRD §8) : « Dossier PDF fidèle, édition, tests géométrie ».
- Preuves : `docs/TEST_MATRIX.md`, `evidence/`, `docs/L1_REPORT.md`.
- Revue : Julien.

## Gate suivante — décisions requises avant L2

| Décision | Propriétaire | Bloque |
|---|---|---|
| Dépôt dédié vs sous-dossier CAO-LEGO | Julien | **Tranché le 2026-12-08 : dépôt privé dédié** |
| Validation H-10, H-12, H-14 (convention d'ouverture, tolérance 1 mm, heuristique cm) | Julien | **Validés le 2026-12-08** (règles en v1.0.1, jeu de règles 0.1.1-L1) |
| Persistance serveur (Supabase / PostgreSQL), hébergement, RGPD (ADR-002) | Julien | L2 partage |
| Démarche éditeur Winner (G0 §5) | Julien | **HOLD prolongé le 2026-12-08** : démonstrations G2 sur le PDF / JSON générique |

## Hors périmètre de cette session (NOT_RUN, motif dans la matrice)

| Lot | Contenu |
|---|---|
| L2 | Découverte, partage |
| L3 | 3D, modules, collisions de modules, règles de passage |
| L4 | Matières |
| L5 | Partenaires, RDV, emails |
| L6 | Abonnement |
| L7+ | Pilote réel, acquisition |

## Reproduire

```bash
npm ci
npm run verify   # typecheck, unitaires, PDF fixtures, build, E2E, matrice, audit, licences → evidence/runs/
```
