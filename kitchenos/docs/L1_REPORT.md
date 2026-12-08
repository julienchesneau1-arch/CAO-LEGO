# Rapport de lot — L0 + L1 (Room + Passport local)

- Date : 2026-12-08.
- Branche : `claude/new-session-r27gu0`.
- Statut : **livré pour revue L1**. Élargissement arrêté ici (PRD §12).

## 1. Périmètre

**Inclus**
- **L0** : ADR-001 build/buy ; G0 Winner avec sources officielles (**BLOCKED**) ; contrats géométriques ; modèle canonique ; corpus gelé F01–F09 ; registre d'hypothèses.
- **L1** :
  - règles versionnées ;
  - Passport (PDF coté déterministe et export JSON à empreintes) ;
  - éditeur Room local : murs et angles, gabarits rectangle / L, portes et fenêtres, obstacles, niveaux, budget déclaratif, annuler / refaire, zoom, erreurs sur place, révisions immuables, conflit entre onglets, récupération du stockage, import JSON vérifié ;
  - E2E desktop et mobile émulé.

**Exclu** (NOT_RUN, motif par exigence dans `docs/TEST_MATRIX.md`)
- 3D, modules, catalogue, règles de passage.
- Partage, partenaires, RDV, email, abonnement.
- IA, OCR.
- Toute intégration Winner.

## 2. Commits

| Commit | Contenu |
|---|---|
| `d6055e0` | KitchenOS L0/L1 : code, tests, documents, preuves (107 fichiers, sous `kitchenos/` + 1 ligne dans `.dockerignore`) |
| (ce commit) | Ce rapport |

## 3. Commandes exactes

```bash
cd kitchenos
npm ci                     # 155 paquets, versions figées (package-lock.json)
npm run verify             # = node scripts/verify.mjs
# Étapes individuelles :
npm run typecheck
npx vitest run --reporter=default --reporter=json --outputFile.json=evidence/runs/vitest.json
npx vitest run --config scripts/vitest.scripts.config.ts      # Passports PDF/JSON des fixtures
npm run build -w @kitchenos/web                               # NEXT_TELEMETRY_DISABLED=1
npx playwright test --trace off                               # sert apps/web/out sur 127.0.0.1:3100
node scripts/build-matrix.mjs
npm audit --json
node scripts/license-scan.mjs
```

## 4. Résultats

Résultats bruts dans `evidence/runs/`.

| Contrôle | Résultat |
|---|---|
| Typecheck (racine + web, TS strict) | OK |
| Tests unitaires et de propriétés (vitest, fast-check seed 20261208) | **72/72 PASS** |
| E2E Playwright (Chromium headless, desktop 1440×900 + Pixel 7 émulé) | **15/15 PASS** |
| `npm audit` | **0 vulnérabilité** |
| Licences (dépendances de production) | 0 copyleft fort, 0 licence absente |
| Exigences PRD (T, A, M02–M05 : 103) | **PASS 28** · FAIL 0 · NOT_RUN 73 · BLOCKED 2 (T15, T16) |
| Exigences techniques dérivées L1-* (48) | PASS 48 · FAIL 0 |
| Latence saisie → plan (L1-PERF-01, 50 échantillons) | p50 1,2 ms · **p95 1,7 ms** · max 2,9 ms |

**Lecture de la latence**
- Mesure faite en conteneur cloud headless : Xeon 2,3 GHz × 4, Chromium 158.
- Ce n'est **pas** le desktop de référence du PRD §9, qui reste non déclaré.
- Aucune conclusion SLA n'en est tirée.

**Exigences PRD en PASS**
- T01, T02, T03, T04, T05, T06, T07, T08 (partiel : noyau SAT, modules en L3), T14, T17, T27, T28 (émulation), T29, T31.
- A02, A05, A07, A12, A14.
- M02-03 (proxy L1), M02-04, M02-06, M02-13.
- M03-14, M03-15, M04-14, M05-01, M05-14.

**Reproductibilité**
- Un clone propre suivi de `npm ci && npm run verify` → toutes les étapes OK.
- Les 18 Passports des fixtures (PDF + JSON) sont **identiques à l'octet** aux fichiers versionnés. Seuls les journaux horodatés diffèrent.
- Exemple : `sha256(evidence/passport/F01.pdf) = 8b8ab01f4e42e537159e9b35c8aa2132092431493bdb8624ba54f2e6282faa4a`.

## 5. Preuves

| Preuve | Emplacement |
|---|---|
| Matrice générée depuis les rapports d'exécution | `docs/TEST_MATRIX.md`, `evidence/runs/matrix.csv` |
| Rapports bruts | `evidence/runs/vitest.json`, `playwright.json`, `*.log`, `environment.json`, `perf.json`, `licenses.json` |
| Passports des fixtures | `evidence/passport/F01–F09.pdf/.json` (synthétiques, mention FICTIF) |
| Captures réelles | `evidence/screenshots/` : T01 desktop, T04 écart de fermeture, T28 accueil et relevé mobile |
| Sources Winner | `docs/G0_WINNER_REPORT.md` : URL, dates de mise à jour, horodatage de lecture, SHA-256, citations verbatim |

## 6. Dette (connue, assumée)

| # | Point | État |
|---|---|---|
| 1 | Lint et CI | Pas de linter ni de pipeline CI |
| 2 | Navigateurs | E2E sur Chromium uniquement : Firefox / WebKit NOT_RUN |
| 3 | Mobile | Émulation seulement, pas d'appareil physique |
| 4 | Accessibilité | Pas d'audit RGAA/WCAG ni de test lecteur d'écran |
| 5 | Import de référence | PRD L1 : « Import PDF/photo en référence manuelle ». Seules les images (PNG / JPEG / WebP) sont gérées ; **référence PDF non faite** |
| 6 | Obstacles | Collision avec les autres murs non vérifiée (H-18) |
| 7 | Budget | Le périmètre (mobilier, électroménager, plan de travail) n'est pas éditable dans l'UI. Il reste vide (non déclaré) pour un projet créé dans l'UI |
| 8 | Débattement de porte | Non modélisé en 2D (règles M03-04 en L3) |
| 9 | Plan | Cotes des murs verticaux tournées à 90°, lisibles en penchant la tête : convention à valider |
| 10 | Dépôt | KitchenOS hébergé dans un dépôt sans rapport (CAO-LEGO) |

## 7. UNKNOWN

- Schéma JSON Winner, prix de l'extension, droit d'intégration, environnement de test (H-02, H-08).
- Ampleur des pertes d'attributs à l'import Winner (H-06).
- Desktop de référence pour la performance (H-23).
- Source réglementaire distinguant la cible de confort 900 mm et le PMR (H-20).
- Convention métier de la position d'ouverture (H-10).
- Seuils de tolérance et d'heuristique cm (H-12, H-14).

## 8. Questions (3 max)

1. **Dépôt** : faut-il déplacer `kitchenos/` vers un dépôt dédié, ou le garder dans CAO-LEGO ?
2. **Seuils métier** : valides-tu H-10 (position mesurée du début du mur au premier tableau), H-12 (tolérance de fermeture 1 mm) et H-14 (suspicion cm si tous les murs < 1000 mm, ou un mur < 0,125 × médiane) ?
3. **Winner** : lances-tu la demande à l'éditeur listée dans `docs/G0_WINNER_REPORT.md` §5 (schéma, extension, droit, bac à sable) ?

### Réponses de Julien (2026-12-08)

| Question | Décision | Suite |
|---|---|---|
| Q1 Dépôt | Dépôt privé dédié | Historique extrait (`git subtree split`). La création du dépôt est refusée au jeton de la session (HTTP 403) : Julien crée le dépôt vide, puis le transfert est fait |
| Q2 Seuils | H-10, H-12, H-14 validés | Statut DECLARED ; R-ROOM-002 et R-UNIT-001 en 1.0.1 ; jeu de règles 0.1.1-L1 ; golden PDF mis à jour (commit `fa9631f`) |
| Q3 Winner | HOLD prolongé | Aucune demande à l'éditeur ; démonstrations G2 sur le PDF / JSON générique |

## 9. Prochaine décision (Julien)

**Revue L1 → GO / NO-GO.**
- Le PRD §8 conditionne l'ampleur L3–L6 à G2 / G3.
- Option recommandée :
  - utiliser ce prototype tel quel pour les **entretiens et démonstrations G2** ;
  - ouvrir l'**ADR-002 persistance / RGPD** (Supabase ou autre) seulement si L2 est décidé.
