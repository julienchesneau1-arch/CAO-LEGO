# KitchenOS — laboratoire L0/L1

Prototype local **Room + Passport** : le client relève sa pièce en millimètres et télécharge un dossier PDF daté et versionné. Le professionnel garde le métré, la conception et le devis.

**Ce que l'application ne fait pas**
- Aucun prix.
- Aucune IA.
- Aucun envoi.
- Aucun compte.
- Aucune donnée réelle.

## Démarrer

```bash
npm ci                       # Node >= 22.12
npm run build:web            # export statique → apps/web/out
node scripts/serve-static.mjs apps/web/out 3100   # http://127.0.0.1:3100
```

## Vérifier (reproductible)

```bash
npm run verify
```

La commande enchaîne ces étapes, et journalise chacune dans `evidence/runs/*.log` :

1. typecheck ;
2. tests unitaires et de propriétés ;
3. génération des Passports des fixtures ;
4. build ;
5. E2E Chromium ;
6. matrice de tests ;
7. `npm audit` ;
8. scan des licences.

## Documents

| Document | Contenu |
|---|---|
| `PLAN.md` | Plan L0 → L1 et gates |
| `docs/adr/ADR-001-architecture-build-buy.md` | Architecture, build/buy, dépendances, écart Next 16 |
| `docs/G0_WINNER_REPORT.md` | G0 Winner **BLOCKED** : sources officielles, protocole, demandes à l'éditeur |
| `docs/HYPOTHESES.md` | Registre des hypothèses |
| `docs/requirements.csv` → `docs/TEST_MATRIX.md` | Exigences ; matrice **générée** depuis les rapports d'exécution |
| `docs/L1_REPORT.md` | Rapport de lot L1 |
| `evidence/` | Passports PDF / JSON des fixtures, captures, journaux bruts, mesure de latence |

## Structure

```
packages/geometry   noyau géométrique pur (0 dépendance)
packages/domain     modèle canonique, validation, empreintes, contrat de stockage
packages/rules      règles versionnées (PASS/FAIL/UNKNOWN/NOT_APPLICABLE)
packages/passport   instantané figé, PDF déterministe, export JSON
packages/fixtures   corpus synthétique gelé F01–F09
apps/web            interface Next.js (export statique)
tests/              garde-fous d'architecture et de secrets
```
