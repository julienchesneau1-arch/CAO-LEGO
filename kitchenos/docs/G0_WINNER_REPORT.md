# Rapport G0 — Intégration Winner

**Statut : BLOCKED.** Fallback actif : dossier Passport PDF + JSON générique (livré en L1). Intégration : **HOLD**.

> **Décision de Julien, 2026-12-08 : HOLD prolongé.**
> - La demande à l'éditeur (§5) n'est pas lancée.
> - Les démonstrations G2 se font avec le dossier PDF / JSON générique.
> - Le protocole du §4 reste prêt et ne sera exécuté qu'avec un accès autorisé.

- Date : 2026-12-08.
- Auteur : CTO (Claude).
- Décideur : Julien.

## 1. Motif du blocage

| # | Condition G0 (PRD §4) | État | Preuve |
|---|---|---|---|
| 1 | Compte Winner autorisé + extension d'import JSON | **Absent** | Aucun accès fourni. |
| 2 | Schéma officiel, exemples autorisés, versions | **Absent** | Aucun schéma ni fichier d'exemple n'est lié sur la page officielle (§2, source S1). |
| 3 | Droit d'intégration commerciale, prix de l'extension, restrictions | **UNKNOWN** | Non publié. À obtenir auprès de l'éditeur. |
| 4 | Environnement de test | **Absent** | — |

Règles PRD appliquées :
- « aucun test d'import sans accès autorisé » ;
- « Ne pas rétroconcevoir formats privés » ;
- « Aucun export nommé Winner compatible avant qualification » ;
- « Ne pas contacter tiers ».

Conséquences :
- aucun fichier .json, .ifc, .prw, .drw ou .egi « pour Winner » n'a été produit ;
- l'éditeur n'a pas été contacté.

## 2. Sources officielles vérifiées

Toutes les pages ont été lues le **2026-12-08 entre 15:20:11Z et 15:20:27Z** via `curl`, depuis le domaine de support officiel cité par le PRD.

Limites de ces preuves :
- les empreintes SHA-256 portent sur le HTML reçu ; elles **ne sont pas reproductibles**, car la page est dynamique (jetons, horodatages) ;
- elles prouvent seulement ce qui a été lu à cette date ;
- le HTML brut n'est pas versionné, car c'est un contenu tiers ;
- les citations ci-dessous sont des extraits verbatim courts.

### S1 — Import de définitions de pièce depuis un fichier .json

**Source**
- URL : https://winnerdesign.support.compusoftgroup.com/hc/en-gb/articles/22149025518865-How-to-import-room-definitions-from-a-json-file
- Mise à jour affichée : 2026-03-12T11:51:00Z.
- SHA-256 du HTML : `853dd8c275ec7b12c6c0356ef4e548056a42d22790ebf589b4565c9c61f86931`.

**Citations**
- « Before you start you will need an extension adding to your Winner account. You will also need to export your room measurements as a .json file, for example using iMapper. »
- « Importing a .json file will create only one design in Winner. »
- Procédure :
  - « Select Project > Import > Room definition(s) » ;
  - « Select the design model, worktop model and confirm the drawing settings » ;
  - « A new design will be created for this design and automatically open in Room definition mode ».
- « Note! Imported windows and doors will be set to the default parameters set in Winner. »

**Constat**
- Aucun schéma, aucune version de format et aucun fichier d'exemple ne sont publiés sur la page.
- Les portes et fenêtres importées prennent les **paramètres par défaut** de Winner. Le sens, l'allège et la hauteur saisis côté KitchenOS risquent donc d'être perdus. C'est le risque couvert par T16.

### S2 — Import de définitions de pièce depuis un fichier .ifc

**Source**
- URL : https://winnerdesign.support.compusoftgroup.com/hc/en-gb/articles/6617404846097-How-to-import-room-definitions-from-an-ifc-file
- Mise à jour affichée : 2026-03-12T11:55:44Z.
- SHA-256 du HTML : `4f2b6e0b06a758e8bbed3c836c7d33f57570104558e09f67a7247d6245ae0276`.

**Citations**
- « In order to activate the import of an .ifc file you need to contact support. If you are on version 12.2a6 or later the option to export .ifc is included with your account. »
- « The .ifc files only will be imported into Winner if it has been exported from the software Autodesk Revit. »
- « When importing a .ifc file, Winner looks for Spaces (rooms) »
- Le complément Revit « Winner Design export » : « The file will be of type .json » ; « The exported file can now be imported by the Winner Design-application. »

**Constat**
- La voie IFC est **exclue** pour KitchenOS : seuls les IFC exportés par Revit sont acceptés.
- Le complément Revit produit lui aussi un .json. Un format JSON d'échange existe donc, mais il n'est pas documenté publiquement.
- Non lu : le PDF « Revit tips » lié sur la page, et l'article « How to export an .IFC file ».

### S3 — Import d'un projet ou d'un design depuis un fichier (.prw / .drw)

**Source**
- URL : https://winnerdesign.support.compusoftgroup.com/hc/en-gb/articles/360010057238-Importing-a-Project-or-Design-from-File
- Mise à jour affichée : 2026-03-12T13:09:30Z.
- SHA-256 du HTML : `36978bea7c167cc972f4c330c806159cdf56a88309c5ae5e189b4640281c8ded`.

**Citations**
- « This function is used to transfer an existing project or designs between Winner Design installations. In order to use this function you must first have exported the project or design. »

**Constat**
- .prw et .drw sont des formats d'échange entre installations Winner.
- **Ne pas fabriquer** ces fichiers (règle PRD).

### S4 — Import d'un fichier .egi (relevé laser)

**Source**
- URL : https://winnerdesign.support.compusoftgroup.com/hc/en-gb/articles/360010447297-How-to-import-an-egi-file-Room-information-file
- Mise à jour affichée : 2026-03-12T13:47:49Z.
- SHA-256 du HTML : `53c9bacb29901e98f3f9080290e009dc2dbd39c78c3798caa913ae72de0714da`.

**Citations**
- « Important: please contact Compusoft support before you begin, so you can get access to the required Winner extension (this may require an additional fee). »
- « After importing the file, the original room is replaced by the new imported room. »
- « Note: After the import, check if the current plan matches the customer's site or whether you may need to make further adjustments! »

**Constat**
- Format Edigraph, destiné aux prestataires de relevé 3D.
- Il faut une extension, possiblement payante.
- Le format n'est pas public : il n'a pas été étudié.

### S5 — Types de fichiers exportables depuis Winner

**Source**
- URL : https://winnerdesign.support.compusoftgroup.com/hc/en-gb/articles/4420353450257-File-types-that-can-be-exported-from-Winner
- Mise à jour affichée : 2026-03-18T09:38:16Z.
- SHA-256 du HTML : `30e10d7952d24a0aa70e25a8f4598f3c205abd88d56bd1f2ee69d39081f2bc29`.

**Citations**
- « Plan - .PNG, .BMP, .JPEG, .EMF, .DXF and .IFC »
- « Plans, perspectives and elevations can also be exported as .PDF using the print function »

**Constat**
- Une fois l'accès obtenu, l'export **.DXF du plan** depuis Winner permet une comparaison **automatisée** des coordonnées : import KitchenOS → Winner → DXF → diff avec la source.
- C'est la méthode retenue pour le protocole du §4.

## 3. Voies d'intégration — état

| Voie | Accès requis | Faisabilité KitchenOS | Décision |
|---|---|---|---|
| JSON « Room definition(s) » | Extension de compte + schéma | Possible **si** schéma et droit fournis | **HOLD**, voie prioritaire à qualifier |
| IFC | Activation support + IFC issu de Revit | Non (contrainte Revit) | Exclue |
| PRW / DRW | Fichier issu de Winner | Non (ne pas fabriquer) | Exclue |
| EGI (Edigraph) | Extension (frais possibles) + format prestataire | Non documenté publiquement | Exclue sauf accord |
| Dossier PDF / JSON générique | Aucun | **Livré (L1)** | Fallback actif |

## 4. Protocole G0, prêt à exécuter dès accès autorisé

1. **Corpus.** Utiliser les fixtures gelées de `packages/fixtures` (synthétiques) :
   - F01 : rectangle 4000 × 3000 ;
   - F02 : pièce en L ;
   - F04 : angles non droits ;
   - F06 : portes et fenêtres ;
   - F08 : obstacles et hauteurs.
2. **Production.** Générer le fichier selon le **schéma officiel fourni**, sans rétroconception. Créer l'adaptateur dans `packages/adapters/winner` (non créé à ce jour).
3. **Import manuel.** Faire l'import dans Winner, sur l'environnement autorisé. Noter la version de Winner et de l'extension.
4. **Réexport.** Exporter le plan en .DXF. Comparer chaque sommet, chaque ouverture (mur, position, largeur, hauteur, allège, sens) et la hauteur sous plafond.
5. **Seuil.** Tolérance de **sérialisation** de 1 mm (H-12). Ce n'est pas une tolérance de métré ; elle doit être validée par Julien.
6. **Écarts.** Consigner les valeurs par défaut appliquées (S1 : portes et fenêtres), les erreurs et les éléments perdus.
7. **Robustesse.** Tester le doublon, l'import d'une révision, les unités et l'orientation miroir.
8. **Règle de blocage.** Toute perte inconnue bloque l'export. Aucun libellé « compatible Winner » avant un PASS sur tout le corpus.

## 5. Demande à adresser à l'éditeur (non lancée : HOLD prolongé)

Cette démarche revient à Julien : le CTO ne contacte pas de tiers. Éléments à obtenir :
1. le schéma officiel du JSON « Room definition(s) », versionné, avec exemples autorisés ;
2. l'extension requise, son prix, ses versions de Winner compatibles et son mode d'activation ;
3. le droit d'intégration commerciale pour un tiers (KitchenOS), avec ses restrictions, la mention de marque autorisée et la durée ;
4. un environnement de test ou un compte bac à sable ;
5. la liste des attributs conservés ou perdus à l'import : portes, fenêtres, allège, sens, obstacles, hauteurs, niveaux ;
6. la confirmation qu'aucune API ne permet d'écrire des meubles. Le PRD interdit de supposer le contraire.

## 6. Ce qui n'a PAS été fait, volontairement

- Aucun import ni test Winner.
- Aucune rétroconception, aucun fichier « Winner » fabriqué.
- Aucun contact avec l'éditeur.
- Aucune lecture des formats iMapper ou Edigraph.
- Aucun libellé « compatible Winner » dans l'application.
  - Garde-fou testé par `tests/architecture.test.ts`, test [L1-ARCH-05].
  - L'interface affiche « Export vers un logiciel de conception professionnel : non disponible (intégration non qualifiée) », couvert par [M05-14][M03-15][M04-14].
