# Masdjid : le covoiturage vers la mosquée

Une appli simple : **j'ai une voiture** ou **je cherche une place**, pour la Jumu'a, l'Aïd, les cours, les conférences et les autres prières. But : moins de voitures autour des mosquées.

La version précédente (rappels vidéo, famille, stories, série de prières) est gardée dans la branche `archive/version-complete-2026-11`.

## Ce que fait l'appli
- **Carte** : carré vert = a une voiture (avec ses places), rond ambre = cherche une place, repère noir = mosquée. Parcours : tirets orange = la voiture va chercher, trait vert = ils roulent ensemble. Voiture en direct entre le départ et l'arrivée.
- **Trois cartes** : Plan, Satellite, Relief, chacune à plat ou en 3D.
- **Reconnaître la mosquée** : son bâtiment en vert et en 3D, plus des photos de la rue quand il en existe (850 bâtiments identifiés, 138 probables et signalés comme tels, sur 1 083 lieux).
- **Guidage dans l'appli** : flèches, voix, heure d'arrivée, recalcul en cas d'erreur, passagers dans l'ordre puis mosquée, code saisi à l'arrivée. Pas de trafic en direct ni de radars ; l'appli doit rester ouverte à l'écran.
- **Rendez-vous** : demande, accord, heure et lieu, messages prédéfinis (aucun texte libre), code à 4 chiffres à la montée, retour.
- **Trajets disponibles** : visibles par tous dans l'onglet Trajets, même sans compte (mosquée, jour, heure, quartier, places). Nom, voiture et position ne sont envoyés qu'aux personnes connectées ; le compte est demandé au moment de réserver.
- **Identité** : nom, prénom, téléphone, date de naissance (18 ans minimum), voiture et plaque. Frères avec frères, sœurs avec sœurs (contrôlé par le serveur).
- **Vie privée** : avant l'accord, on ne voit que le prénom, l'initiale et le quartier. L'adresse exacte du conducteur et les téléphones ne sont jamais montrés.
- **Registre** : qui, avec qui, quelle voiture, où, à quelle heure. On ne peut ni le modifier ni l'effacer avant 12 mois. Consultable dans `gestion.html` avec la clé de gestion ; chaque consultation est notée.
- **Impact** : voitures en moins, km et CO₂ évités (0,214 kg/km, ADEME, impactco2.fr). Estimation.

## Deux modes, le même code (`coeur.js`)
| | Démo (GitHub Pages) | Serveur (Cloudflare Workers + D1) |
|---|---|---|
| Données | dans le navigateur, personnes fictives | vraie base partagée |
| Entre deux téléphones | non | oui |
| État | en ligne | **testé en local, pas encore déployé** |

## Fichiers
`app.js` écrans · `carte.js` carte, 3D, bâtiments · `itineraires.js` calcul des routes et adresses · `guidage.js` navigation vocale · `photos.js` photos de rue · `mosquees.js` horaires et dates · `prayertimes.js` calcul des prières · `api.js` choix serveur ou démo · `demo.js` personnes fictives · `coeur.js` règles · `serveur/` serveur et base · `gestion.html` registre · `donnees/` 1 083 mosquées · `outils/` scripts · `tests/`

## Tester
```
python -m http.server 8123              # puis http://127.0.0.1:8123/?demo
node tests/scenario.mjs                 # toutes les règles, en mémoire
wrangler d1 migrations apply masdjid --local && wrangler dev --local --port 8795   # CLE_GESTION=test dans .dev.vars
node tests/scenario.mjs http://localhost:8795
```

## Services gratuits utilisés (sans clé)
MapLibre (inclus dans `lib/`), OpenFreeMap et OpenStreetMap (plan), IGN (photos aériennes, bâtiments, adresses, itinéraires), Valhalla de FOSSGIS (guidage), Panoramax (photos de rue), Terrain Tiles (relief). Valhalla FOSSGIS est un service associatif à usage modéré : **avant une ouverture à grande échelle, prévoir un autre hébergement du calcul de guidage**. `node outils/construire-batiments.mjs` refait `donnees/batiments.json` (environ 3 min).

## Mettre le serveur en ligne (demande l'accord de Kevin)
1. `wrangler login` 2. `wrangler d1 create masdjid`, puis mettre l'identifiant dans `wrangler.jsonc` 3. `wrangler d1 migrations apply masdjid --remote` 4. `wrangler secret put CLE_GESTION` (longue et secrète) 5. `wrangler deploy`

## À régler avant d'ouvrir au public
1. **Identité déclarée** : ni le téléphone ni l'identité ne sont vérifiés automatiquement (un SMS de vérification est payant). Le responsable peut marquer un compte « vérifié » à la main.
2. **RGPD** : la fréquentation d'une mosquée révèle la religion, donnée sensible. Il faut un responsable désigné, une page d'information, un consentement clair, et l'avis d'un spécialiste. Durée de 12 mois : proposition à confirmer.
3. **Mot de passe oublié** : pas encore possible (il faut un envoi d'e-mail).
4. **Notifications** : la pastille apparaît quand l'appli est ouverte ; pas encore de notification appli fermée. La position en direct demande de garder l'écran allumé.
5. **Horaires** : 12 mosquées de Haute-Garonne (relevé Mawaqit du 11/11/2026) et le Mirail (règle de son site, 30/12/2026). Les autres sont calculés et marqués « à confirmer ». Dates de l'Aïd : prévision Umm al-Qura.
6. **Services gratuits partagés** : carte OpenStreetMap, itinéraires et adresses IGN, OSRM en secours. À revoir si beaucoup d'utilisateurs.
