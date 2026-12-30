-- Masdjid : base du covoiturage (SQLite / Cloudflare D1)
CREATE TABLE comptes(
 id TEXT PRIMARY KEY, prenom TEXT NOT NULL, nom TEXT NOT NULL, tel TEXT UNIQUE, email TEXT UNIQUE, naissance TEXT, genre TEXT NOT NULL CHECK(genre IN('h','f')),
 mdp_sel TEXT, mdp_hash TEXT, voiture_modele TEXT, voiture_couleur TEXT, voiture_plaque TEXT,
 verifie INTEGER NOT NULL DEFAULT 0, suspendu INTEGER NOT NULL DEFAULT 0, supprime INTEGER NOT NULL DEFAULT 0, cree_le TEXT NOT NULL);
CREATE TABLE sessions(jeton_hash TEXT PRIMARY KEY, compte_id TEXT NOT NULL, expire_le TEXT NOT NULL);
CREATE TABLE essais(cle TEXT NOT NULL, le TEXT NOT NULL);
CREATE INDEX essais_cle ON essais(cle,le);
-- type 'offre' = a une voiture ; 'demande' = cherche une place
CREATE TABLE trajets(
 id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK(type IN('offre','demande')), compte_id TEXT NOT NULL, genre TEXT NOT NULL,
 mosquee_id TEXT NOT NULL, mosquee_nom TEXT NOT NULL, mosquee_lat REAL NOT NULL, mosquee_lng REAL NOT NULL,
 occasion TEXT NOT NULL CHECK(occasion IN('jumua','aid','priere','cours','conference')), evenement_id TEXT,
 date TEXT NOT NULL, heure TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, lieu TEXT NOT NULL, zone TEXT NOT NULL,
 places INTEGER NOT NULL, prises INTEGER NOT NULL DEFAULT 0 CHECK(prises<=places), retour INTEGER NOT NULL DEFAULT 0,
 statut TEXT NOT NULL DEFAULT 'ouvert' CHECK(statut IN('ouvert','pourvu','en_route','termine','annule')),
 pos_lat REAL, pos_lng REAL, pos_le TEXT, cree_le TEXT NOT NULL);
CREATE INDEX trajets_date ON trajets(date,genre,statut);
CREATE INDEX trajets_compte ON trajets(compte_id,date);
CREATE TABLE rdv(
 id TEXT PRIMARY KEY, offre_id TEXT NOT NULL, demande_id TEXT, conducteur_id TEXT NOT NULL, passager_id TEXT NOT NULL,
 propose_par TEXT NOT NULL CHECK(propose_par IN('conducteur','passager')), places INTEGER NOT NULL,
 lat REAL NOT NULL, lng REAL NOT NULL, lieu TEXT NOT NULL, zone TEXT NOT NULL, heure TEXT NOT NULL, code TEXT NOT NULL,
 statut TEXT NOT NULL DEFAULT 'propose' CHECK(statut IN('propose','accepte','refuse','annule','a_bord','arrive','absent')),
 km_evites REAL NOT NULL DEFAULT 0, retour_etat INTEGER NOT NULL DEFAULT 0, cree_le TEXT NOT NULL);
CREATE INDEX rdv_offre ON rdv(offre_id); CREATE INDEX rdv_passager ON rdv(passager_id); CREATE INDEX rdv_conducteur ON rdv(conducteur_id);
CREATE UNIQUE INDEX rdv_unique ON rdv(offre_id,passager_id) WHERE statut IN('propose','accepte','a_bord');
CREATE TABLE evenements(
 id TEXT PRIMARY KEY, mosquee_id TEXT NOT NULL, type TEXT NOT NULL CHECK(type IN('cours','conference','aid','jumua')), titre TEXT NOT NULL,
 date TEXT NOT NULL, heure TEXT NOT NULL, hebdo INTEGER NOT NULL DEFAULT 0, infos TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '', demo INTEGER NOT NULL DEFAULT 0, cree_le TEXT NOT NULL);
CREATE TABLE signalements(
 id TEXT PRIMARY KEY, rdv_id TEXT NOT NULL, auteur_id TEXT NOT NULL, vise_id TEXT NOT NULL, motif TEXT NOT NULL, traite INTEGER NOT NULL DEFAULT 0, cree_le TEXT NOT NULL);
-- Registre : on ajoute, on ne modifie jamais, on n'efface pas avant 12 mois (durée proposée, à confirmer).
CREATE TABLE registre(
 n INTEGER PRIMARY KEY AUTOINCREMENT, le TEXT NOT NULL, action TEXT NOT NULL, compte_id TEXT, trajet_id TEXT, rdv_id TEXT, lat REAL, lng REAL, detail TEXT NOT NULL DEFAULT '{}');
CREATE INDEX registre_rdv ON registre(rdv_id); CREATE INDEX registre_le ON registre(le);
CREATE TRIGGER registre_fige BEFORE UPDATE ON registre BEGIN SELECT RAISE(ABORT,'registre non modifiable'); END;
CREATE TRIGGER registre_garde BEFORE DELETE ON registre WHEN OLD.le > strftime('%Y-%m-%dT%H:%M:%fZ','now','-365 days') BEGIN SELECT RAISE(ABORT,'registre conserve 12 mois'); END;
