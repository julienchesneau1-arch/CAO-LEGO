# ADR-001 — Architecture L0/L1 et arbitrages build/buy

- Statut : **ACCEPTÉ pour le laboratoire L1**. Réversible. Aucune production.
- Date : 2026-12-08.
- Décideurs :
  - CTO : choix techniques réversibles ;
  - Julien : règles métier, budget, contrats, données, déploiement (PRD §12).

## Contexte

- Le PRD §5 propose un monorepo TypeScript, un noyau géométrique pur, un rendu 2D en SVG ou canvas, la 3D plus tard et PostgreSQL si persistance. Il exclut les microservices.
- La pile par défaut déclarée est TypeScript strict, Tailwind, Supabase et Next.js 14 App Router.
- Le lot L1 doit livrer un prototype Room et Passport **local**, un dossier PDF fidèle, l'édition et des tests de géométrie.
- G0 Winner est BLOCKED (voir `docs/G0_WINNER_REPORT.md`).

## Décisions

1. **Monolithe modulaire, workspaces npm** dans `kitchenos/`, en paquets isolés :

   | Paquet | Rôle | Dépendances |
   |---|---|---|
   | `@kitchenos/geometry` | Noyau pur : tracé du relevé, aire, auto-intersection, placement sur mur, SAT | **Aucune** (test L1-ARCH-01) |
   | `@kitchenos/domain` | Modèle canonique versionné, `Measured<T>` (connu / inconnu + provenance), validation, JSON canonique, SHA-256, magasin en mémoire | geometry |
   | `@kitchenos/rules` | 15 règles versionnées : PASS / FAIL / UNKNOWN / NOT_APPLICABLE, sévérité, source, sans verdict global | geometry, domain |
   | `@kitchenos/passport` | Instantané figé, PDF déterministe, export JSON avec empreintes | domain, rules, pdf-lib |
   | `@kitchenos/fixtures` | Corpus gelé synthétique F01–F09 | domain |
   | `apps/web` | Interface Room, revue et Passport | tous |

   Aucun paquet métier n'importe React, Next ni un client réseau (test L1-ARCH-02).

2. **Le relevé est la source de vérité.** Le polygone est dérivé : longueurs entières en mm, angle intérieur en fin de mur, sens antihoraire.
   - Rien n'est fermé ni corrigé automatiquement (T04).
   - Une valeur inconnue vaut `unknown` avec un motif, jamais 0 (T27, L1-PASS-03).

3. **Next.js 16.5.1 en export statique** (`output: 'export'`), et non 14.x. **Écart à la pile par défaut**, voir « Sécurité ».
   - Aucun serveur Next à l'exécution.
   - Télémétrie coupée (`NEXT_TELEMETRY_DISABLED=1`).
   - Les pages statiques sont servies par `scripts/serve-static.mjs`, sans dépendance, sur 127.0.0.1.

4. **Persistance L1 = `localStorage` du navigateur.** Le format est `kitchenos.workspace/1` :
   - brouillon et révisions immuables ;
   - `expectedRevision`, avec 409 sur conflit entre onglets ;
   - écran de récupération si les données sont corrompues.

   Le contrat (201 / 409 / 422 / 403 / 404 et idempotence) est implémenté et testé dans `InMemoryProjectStore` (L1-API-01 à 04).

   **Supabase / PostgreSQL est différé à un ADR-002 en L2.** Cela touche aux données personnelles, à l'hébergement et au budget : décision de Julien.

5. **PDF : pdf-lib** (MIT).
   - Polices standard, dates figées, `useObjectStreams: false`.
   - Rendu octet pour octet reproductible ; test golden L1-PASS-04.
   - Aucun navigateur sans interface (headless) n'est nécessaire.

6. **Rendu 2D en SVG** dérivé du même `analyzeRoom` que le PDF. Le zoom se fait par boutons et au clavier.

7. **Aucune IA, aucun OCR, aucun appel réseau** en L1 (tests L1-ARCH-03 et L1-NET-01). L'image de référence est affichée seulement : ni stockée ni transmise (M03-14).

## Build / buy

| Brique | Options étudiées | Choix L1 | Motif |
|---|---|---|---|
| Géométrie 2D (polygones, aire, intersections, SAT) | Noyau CAO (OpenCascade.js, LGPL, ~10 Mo WASM) ; libs JS de géométrie ; **maison** | **Build** (~400 lignes, 0 dépendance) | Besoins simples et bornés (≤ 64 murs) ; contrôle total des tolérances et des inconnues ; tests de propriétés (fast-check). Réévaluer en L3 (booléens, débords). |
| Rendu 2D | Canvas et lib (Konva…) ; **SVG natif** | **SVG** | Accessible (rôle img, libellé), texte net, peu d'objets en L1. |
| PDF | Impression Chrome headless ; jsPDF ; **pdf-lib** | **Buy : pdf-lib** | Déterministe, sans navigateur ni serveur, MIT. |
| 3D | Three.js (MIT) ; moteur sous licence | **Différé (L3)** | Comparatif coût, licence et fidélité à produire en L3 (PRD §5). |
| Persistance | localStorage ; Supabase ; PostgreSQL autogéré | **localStorage (L1)** | Pas de données hors du poste, aucun coût. Le contrat d'API est déjà testé. |
| Intégration Winner | JSON + extension ; IFC (Revit) ; EGI ; PRW/DRW | **HOLD** | G0 BLOCKED. Fallback : PDF / JSON générique. |
| UI | Bibliothèque de composants ; **Tailwind + composants maison** | Tailwind 3.4 | Pile par défaut ; aucune dépendance UI supplémentaire. |

## Dépendances (versions figées, `save-exact`)

| Paquet | Version | Licence | Rôle | Runtime livré ? |
|---|---|---|---|---|
| next | 16.5.1 | MIT | Build de l'interface, export statique | Bundle client uniquement |
| react / react-dom | 19.3.1 | MIT | Interface | Oui (client) |
| pdf-lib | 1.17.1 | MIT | Génération PDF | Oui (client) |
| tailwindcss / postcss / autoprefixer | 3.4.19 / 8.5.34 / 10.4.27 | MIT | CSS (build) | Non |
| typescript | 5.9.3 | Apache-2.0 | Typage strict | Non |
| vitest | 5.1.2 | MIT | Tests unitaires | Non |
| fast-check | 4.11.0 | MIT | Tests de propriétés | Non |
| @playwright/test | 1.63.0 | Apache-2.0 | E2E (Chromium préinstallé) | Non |
| @types/node, @types/react, @types/react-dom | 22.20.7 / 19.3.3 / 19.3.0 | MIT | Types | Non |

**Scan des licences** : `node scripts/license-scan.mjs`, sortie dans `evidence/runs/licenses.json`. Paquets en copyleft faible présents dans l'arbre :
- `@img/sharp-*` (LGPL-3.0-or-later) : optionnel de Next, pour l'optimisation d'images ;
- `lightningcss` (MPL-2.0) : utilisé au build.

Ils ne sont **pas** livrés dans l'export statique : `images.unoptimized: true`, sortie de 1,3 Mo. `caniuse-lite` est sous CC-BY-4.0 (données, build).

## Sécurité — écart Next 14 → 16 [ANOMALIE_SÉCURITÉ]

- `npm audit` sur `next@14.2.35`, dernière 14.x publiée au moment du choix, remonte des vulnérabilités **critiques** : RCE via l'Image Optimizer, SSRF, DoS RSC, notamment.
- Le correctif n'existe qu'en `16.5.1`.
- **Décision CTO (réversible)** : Next 16.5.1 + React 19.3.1, en export statique.
- Résultat : `npm audit` → **0 vulnérabilité** (`evidence/runs/npm-audit.log`).
- Alternative Wildcard, si Julien impose Next 14 :
  - Next 14 en export statique sans `next/image` ni serveur, pour réduire la surface exposée ;
  - l'audit resterait rouge, et le risque serait à accepter par écrit.

## Conséquences

- Tout tourne hors ligne. `npm ci && npm run verify` est reproductible ; chaque étape journalise dans `evidence/runs/`.
- L'ajout d'un serveur (L2) n'impose pas de réécrire le métier : les paquets sont purs et le contrat de stockage est déjà spécifié et testé.

**Dette assumée**

| Point | État |
|---|---|
| Lint | Absent |
| Pipeline CI | Absent |
| Import PDF en référence | Absent (images seulement) |
| Collision obstacle / autres murs | Non vérifiée |
| Périmètre budgétaire | Non éditable dans l'UI |
| Mesure de performance | Conteneur headless, pas le desktop de référence |

**Anomalie de dépôt** : `kitchenos/` est hébergé dans un dépôt sans rapport (CAO-LEGO, projet Python). Un dépôt dédié est recommandé ; c'est une décision de Julien.
