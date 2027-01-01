/* Masdjid : toutes les règles du covoiturage.
   Le même code tourne sur le serveur (Cloudflare Worker + D1) et dans la démo (SQLite dans le navigateur).
   traiter({methode,chemin,params,corps,jeton,ip,cle,maintenant}, db, env) -> {statut, corps, jeton?} */
export const CO2_KG_KM=0.2141774832; // voiture thermique, impactco2.fr (ADEME), relevé le 30/12/2026
export const MESSAGES={pars:'Je pars maintenant, je viens te chercher pour aller à la mosquée.',arrive:'Je suis au point de rendez-vous.',retard5:"J'ai 5 minutes de retard.",retard10:"J'ai 10 minutes de retard.",pret:'Je t’attends au point de rendez-vous.',vois_pas:'Je ne te vois pas, fais-moi signe.',retour:'Rendez-vous à la voiture après la prière.',merci:'Merci, qu’Allah te récompense.'};
export const MOTIFS={absent:"La personne n'est pas venue",identite:"Ce n'est pas la personne ou la voiture annoncée",conduite:'Conduite dangereuse',comportement:'Comportement déplacé ou menaçant',autre:'Autre problème'};
const OCCASIONS=['jumua','aid','priere','cours','conference'];
class Refus extends Error{constructor(statut,msg){super(msg);this.statut=statut}}
const non=(s,m)=>{throw new Refus(s,m)};
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const alea=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
async function hacher(mdp,sel){
 const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(mdp),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(sel),iterations:100000},k,256));
}
const egal=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0};
export const distKm=(a,b,c,d)=>{const r=Math.PI/180,x=(d-b)*r*Math.cos((a+c)/2*r),y=(c-a)*r;return 6371*Math.hypot(x,y)};
const flou=x=>Math.round(x/0.004)*0.004; // position publique : au quartier près (environ 300 à 400 m)
const texte=(v,nom,max=80,min=1)=>{if(typeof v!=='string')non(400,nom+' manquant');const s=v.replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim();if(s.length<min||s.length>max)non(400,nom+' : entre '+min+' et '+max+' caractères');return s};
const nombre=(v,nom,min,max,entier)=>{if(typeof v!=='number'||!isFinite(v)||v<min||v>max||(entier&&!Number.isInteger(v)))non(400,nom+' incorrect');return v};
const heure=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v||'')?v:non(400,'Heure incorrecte');
const date=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v||'')||isNaN(Date.parse(v+'T00:00:00Z'))||new Date(v+'T00:00:00Z').toISOString().slice(0,10)!==v)non(400,'Date incorrecte');return v};
export function telNormal(v){
 let s=String(v||'').replace(/[\s.\-()]/g,'');if(s.startsWith('00'))s='+'+s.slice(2);
 if(/^0(639|692|693)\d{6}$/.test(s))s='+262'+s.slice(1);else if(/^0[1-9]\d{8}$/.test(s))s='+33'+s.slice(1);
 return /^\+\d{8,15}$/.test(s)?s:null;
}
const court=c=>c.prenom+' '+c.nom.slice(0,1)+'.';
const voiture=c=>c.voiture_modele?{modele:c.voiture_modele,couleur:c.voiture_couleur,plaque:c.voiture_plaque}:null;
const moiPublic=c=>({id:c.id,prenom:c.prenom,nom:c.nom,tel:c.tel,email:c.email,naissance:c.naissance,genre:c.genre,voiture:voiture(c),verifie:!!c.verifie});

export async function traiter(q,db,env){
 try{const r=await route(q,db,env);return{statut:200,...r}}
 catch(e){if(e instanceof Refus)return{statut:e.statut,corps:{erreur:e.message}};throw e}
}
async function route(q,db,env){
 const t=q.maintenant||Date.now(),iso=new Date(t).toISOString(),b=q.corps||{},P=q.params||{};
 const jour=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(t);
 const un=(sql,...a)=>db.prepare(sql).bind(...a).first(),tous=async(sql,...a)=>(await db.prepare(sql).bind(...a).all()).results,faire=async(sql,...a)=>(await db.prepare(sql).bind(...a).run()).meta.changes;
 const LOG='INSERT INTO registre(le,action,compte_id,trajet_id,rdv_id,lat,lng,detail) VALUES(?,?,?,?,?,?,?,?)';
 const noter=(action,o={})=>faire(LOG,iso,action,o.compte??moi?.id??null,o.trajet??null,o.rdv??null,o.lat??null,o.lng??null,JSON.stringify(o.detail||{}));
 let moi=null;
 if(q.jeton){moi=await un('SELECT c.* FROM sessions s JOIN comptes c ON c.id=s.compte_id WHERE s.jeton_hash=? AND s.expire_le>? AND c.supprime=0',await sha(q.jeton),iso)}
 const connecte=()=>{if(!moi)non(401,'Connecte-toi pour continuer.');if(moi.suspendu)non(403,'Ce compte est suspendu. Contacte le responsable de l’application.')};
 const gestion=()=>{if(!env.CLE_GESTION||!egal(q.cle||'',env.CLE_GESTION))non(403,'Clé de gestion incorrecte.')};
 async function frein(cle,max){
  await faire('DELETE FROM essais WHERE le<?',new Date(t-9e5).toISOString());
  const r=await un('SELECT COUNT(*) n FROM essais WHERE cle=?',cle);if(r.n>=max)non(429,'Trop d’essais. Réessaie dans 15 minutes.');
  await faire('INSERT INTO essais(cle,le) VALUES(?,?)',cle,iso);
 }
 async function ouvrir(id){const j=alea(32);await faire('INSERT INTO sessions(jeton_hash,compte_id,expire_le) VALUES(?,?,?)',await sha(j),id,new Date(t+30*864e5).toISOString());return j}
 const position=o=>o.lat==null&&o.lng==null?{}:{lat:nombre(o.lat,'Position',-90,90),lng:nombre(o.lng,'Position',-180,180)};
 const m=q.methode,[a,id,sous]=q.chemin.split('/').filter(Boolean);

 /* ---------- comptes ---------- */
 if(m==='POST'&&a==='inscription'){
  await frein('ins:'+(q.ip||'-'),env.DEMO?1e6:60);
  const prenom=texte(b.prenom,'Prénom',40),nom=texte(b.nom,'Nom',60),tel=telNormal(b.tel)||non(400,'Numéro de téléphone incorrect'),email=b.email?String(b.email).trim().toLowerCase():null;
  if(email&&!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(email))non(400,'Adresse e-mail incorrecte');
  if(!['h','f'].includes(b.genre))non(400,'Choisis frère ou sœur');
  const n=date(b.naissance),lim=String(+jour.slice(0,4)-18)+jour.slice(4);
  if(n<'1900-01-01'||n>jour)non(400,'Date de naissance incorrecte');
  if(n>lim)non(403,'Il faut avoir 18 ans pour créer un compte. Un mineur voyage avec son parent, sur le compte du parent.');
  if(typeof b.mdp!=='string'||b.mdp.length<8||b.mdp.length>200)non(400,'Mot de passe : 8 caractères au minimum');
  if(b.accord!==true)non(400,'Il faut accepter la charte et l’enregistrement des trajets');
  if(await un('SELECT 1 x FROM comptes WHERE tel=? OR (email IS NOT NULL AND email=?)',tel,email))non(409,'Un compte existe déjà avec ce téléphone ou cet e-mail.');
  const cid=alea(12),sel=alea(16);
  await faire('INSERT INTO comptes(id,prenom,nom,tel,email,naissance,genre,mdp_sel,mdp_hash,cree_le) VALUES(?,?,?,?,?,?,?,?,?,?)',cid,prenom,nom,tel,email,n,b.genre,sel,await hacher(b.mdp,sel),iso);
  await noter('compte_cree',{compte:cid,detail:{charte:'v1'}});
  return{corps:{moi:moiPublic(await un('SELECT * FROM comptes WHERE id=?',cid))},jeton:await ouvrir(cid)};
 }
 if(m==='POST'&&a==='connexion'){
  const ident=String(b.identifiant||'').trim().toLowerCase(),tel=telNormal(ident);
  await frein('ip:'+(q.ip||'-'),40);await frein('id:'+(tel||ident).slice(0,120),8);
  const c=await un('SELECT * FROM comptes WHERE (tel=? OR email=?) AND supprime=0',tel||'-',ident||'-');
  const h=await hacher(String(b.mdp||'').slice(0,200),c?.mdp_sel||'inconnu');
  if(!c||!egal(h,c.mdp_hash))non(401,'Téléphone, e-mail ou mot de passe incorrect.');
  if(c.suspendu)non(403,'Ce compte est suspendu.');
  await faire('DELETE FROM essais WHERE cle=?','id:'+(tel||ident).slice(0,120));
  return{corps:{moi:moiPublic(c)},jeton:await ouvrir(c.id)};
 }
 if(m==='POST'&&a==='deconnexion'){if(q.jeton)await faire('DELETE FROM sessions WHERE jeton_hash=?',await sha(q.jeton));return{corps:{ok:true},jeton:''}}
 if(a==='moi'){
  if(m==='GET')return{corps:{moi:moi&&!moi.suspendu?moiPublic(moi):null}};
  connecte();
  if(m==='PATCH'){ // l'identité (nom, prénom, naissance, frère/sœur) reste figée : elle sert au registre
   const v=b.voiture;if(!v)non(400,'Rien à modifier');
   const plaque=texte(v.plaque,'Plaque',12,4).toUpperCase();if(!/^[A-Z0-9 -]+$/.test(plaque))non(400,'Plaque incorrecte');
   await faire('UPDATE comptes SET voiture_modele=?,voiture_couleur=?,voiture_plaque=? WHERE id=?',texte(v.modele,'Modèle de voiture',40,2),texte(v.couleur,'Couleur',20,2),plaque,moi.id);
   await noter('voiture_modifiee',{detail:{plaque}});
   return{corps:{moi:moiPublic(await un('SELECT * FROM comptes WHERE id=?',moi.id))}};
  }
  if(m==='DELETE'){
   if(await un("SELECT 1 x FROM rdv WHERE (conducteur_id=? OR passager_id=?) AND (statut='a_bord' OR (statut='accepte' AND offre_id IN(SELECT id FROM trajets WHERE date>=?)))",moi.id,moi.id,jour))non(409,'Annule d’abord tes rendez-vous à venir.');
   await db.batch([
    db.prepare("UPDATE trajets SET statut='annule' WHERE compte_id=? AND statut IN('ouvert','pourvu')").bind(moi.id),
    db.prepare("UPDATE rdv SET statut='annule' WHERE (conducteur_id=? OR passager_id=?) AND statut='propose'").bind(moi.id,moi.id),
    db.prepare("UPDATE comptes SET prenom='Compte',nom='supprimé',tel=NULL,email=NULL,naissance=NULL,mdp_sel=NULL,mdp_hash=NULL,voiture_modele=NULL,voiture_couleur=NULL,voiture_plaque=NULL,supprime=1 WHERE id=?").bind(moi.id),
    db.prepare('DELETE FROM sessions WHERE compte_id=?').bind(moi.id)]);
   await noter('compte_supprime');return{corps:{ok:true},jeton:''};
  }
 }

 /* ---------- trajets proposés et demandés ---------- */
 const bloques='NOT EXISTS(SELECT 1 FROM signalements s WHERE (s.auteur_id=? AND s.vise_id=t.compte_id) OR (s.auteur_id=t.compte_id AND s.vise_id=?))';
 if(a==='trajets'&&!id&&m==='GET'){
  const d=P.date?date(P.date):null,pr=/^-?\d{1,2}(\.\d+)?,-?\d{1,3}(\.\d+)?$/.test(P.pres||'')?P.pres.split(',').map(Number):null; // pres : mosquées à environ 30 km d'un point
  const filtre=[d,d,P.mosquee||null,P.mosquee||null,pr?1:null,(pr?.[0]??0)-.3,(pr?.[0]??0)+.3,(pr?.[1]??0)-.42,(pr?.[1]??0)+.42],OU='(? IS NULL OR t.date=?) AND (? IS NULL OR t.mosquee_id=?) AND (? IS NULL OR (t.mosquee_lat BETWEEN ? AND ? AND t.mosquee_lng BETWEEN ? AND ?))';
  if(!moi){ // visiteur sans compte : les trajets, jamais les personnes (ni nom, ni voiture, ni position, ni identifiant du compte)
   const l=await tous(`SELECT t.* FROM trajets t JOIN comptes c ON c.id=t.compte_id WHERE t.statut='ouvert' AND t.places>t.prises AND c.suspendu=0 AND t.date>=? AND ${OU} ORDER BY t.date,t.heure LIMIT 300`,jour,...filtre);
   return{corps:{public:true,trajets:l.map(x=>({id:x.id,type:x.type,genre:x.genre,mosquee_id:x.mosquee_id,mosquee_nom:x.mosquee_nom,mosquee_lat:x.mosquee_lat,mosquee_lng:x.mosquee_lng,occasion:x.occasion,date:x.date,heure:x.heure,zone:x.zone,libres:x.places-x.prises,retour:!!x.retour}))}};
  }
  connecte();
  const l=await tous(`SELECT t.*,c.prenom,c.nom,c.verifie,c.voiture_modele,c.voiture_couleur FROM trajets t JOIN comptes c ON c.id=t.compte_id
   WHERE t.statut='ouvert' AND t.genre=? AND t.compte_id<>? AND c.suspendu=0 AND t.date>=? AND ${OU} AND ${bloques} ORDER BY t.date,t.heure LIMIT 300`,moi.genre,moi.id,jour,...filtre,moi.id,moi.id);
  return{corps:{trajets:l.map(x=>({id:x.id,type:x.type,genre:x.genre,qui:court(x),verifie:!!x.verifie,voiture:x.type==='offre'&&x.voiture_modele?{modele:x.voiture_modele,couleur:x.voiture_couleur}:null,mosquee_id:x.mosquee_id,mosquee_nom:x.mosquee_nom,mosquee_lat:x.mosquee_lat,mosquee_lng:x.mosquee_lng,occasion:x.occasion,date:x.date,heure:x.heure,lat:flou(x.lat),lng:flou(x.lng),zone:x.zone,libres:x.places-x.prises,retour:!!x.retour}))}};
 }
 if(a==='trajets'&&!id&&m==='POST'){
  connecte();if(!['offre','demande'].includes(b.type))non(400,'Type incorrect');if(!OCCASIONS.includes(b.occasion))non(400,'Occasion incorrecte');
  if(b.type==='offre'&&!moi.voiture_plaque)non(400,'Renseigne d’abord ta voiture (modèle, couleur, plaque).');
  const d=date(b.date),max=new Date(t+200*864e5).toISOString().slice(0,10);if(d<jour||d>max)non(400,'La date doit être à venir (6 mois au maximum).');
  const h=heure(b.heure);if(d===jour&&h<=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'}).format(t)&&!b.horsMetropole)non(400,'Cette heure est déjà passée.');
  const x={lat:nombre(b.lat,'Départ',-90,90),lng:nombre(b.lng,'Départ',-180,180),mlat:nombre(b.mosquee_lat,'Mosquée',-90,90),mlng:nombre(b.mosquee_lng,'Mosquée',-180,180)};
  if(distKm(x.lat,x.lng,x.mlat,x.mlng)>150)non(400,'Le départ est à plus de 150 km de la mosquée.');
  const places=nombre(b.places,'Nombre de places',1,b.type==='offre'?8:4,true);
  if(await un("SELECT 1 x FROM trajets WHERE compte_id=? AND date=? AND heure=? AND statut IN('ouvert','pourvu','en_route')",moi.id,d,h))non(409,'Tu as déjà un trajet ce jour-là à cette heure.');
  const tid=alea(10);
  await faire('INSERT INTO trajets(id,type,compte_id,genre,mosquee_id,mosquee_nom,mosquee_lat,mosquee_lng,occasion,evenement_id,date,heure,lat,lng,lieu,zone,places,retour,cree_le) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',tid,b.type,moi.id,moi.genre,texte(b.mosquee_id,'Mosquée',60),texte(b.mosquee_nom,'Mosquée',120),x.mlat,x.mlng,b.occasion,b.evenement_id?texte(b.evenement_id,'Événement',40):null,d,h,x.lat,x.lng,texte(b.lieu,'Départ',160),texte(b.zone,'Quartier',80),places,b.retour?1:0,iso);
  await noter('trajet_publie',{trajet:tid,detail:{type:b.type,mosquee:b.mosquee_nom,date:d,heure:h}});
  return{corps:{id:tid}};
 }
 if(a==='trajets'&&id){
  connecte();const tr=await un('SELECT * FROM trajets WHERE id=? AND compte_id=?',id,moi.id)||non(404,'Trajet introuvable.');
  if(m==='DELETE'){
   const r=await faire("UPDATE trajets SET statut='annule' WHERE id=? AND statut IN('ouvert','pourvu')",id);if(!r)non(409,'Ce trajet ne peut plus être annulé.');
   const l=await tous("SELECT * FROM rdv WHERE (offre_id=? OR demande_id=?) AND statut IN('propose','accepte')",id,id);
   for(const x of l)await annuler(x,'trajet annulé');
   await noter('trajet_annule',{trajet:id});return{corps:{ok:true}};
  }
  if(m==='POST'&&tr.type==='offre'){
   if(sous==='depart'){
    if(tr.date!==jour&&!env.DEMO)non(409,'Le départ se lance le jour du trajet.');
    if(!await un("SELECT 1 x FROM rdv WHERE offre_id=? AND statut='accepte'",id))non(409,'Aucun passager confirmé pour ce trajet.');
    if(!await faire("UPDATE trajets SET statut='en_route' WHERE id=? AND statut='ouvert'",id))non(409,'Trajet déjà lancé ou terminé.');
    await faire("UPDATE rdv SET statut='refuse' WHERE offre_id=? AND statut='propose'",id);
    const p=position(b);for(const x of await tous("SELECT id FROM rdv WHERE offre_id=? AND statut='accepte'",id))await noter('depart',{trajet:id,rdv:x.id,...p});
    if(p.lat!=null)await faire('UPDATE trajets SET pos_lat=?,pos_lng=?,pos_le=? WHERE id=?',p.lat,p.lng,iso,id);
    return{corps:{ok:true}};
   }
   if(sous==='position'){const p=position(b);if(p.lat==null)non(400,'Position manquante');if(!await faire("UPDATE trajets SET pos_lat=?,pos_lng=?,pos_le=? WHERE id=? AND statut='en_route'",p.lat,p.lng,iso,id))non(409,'Trajet non démarré.');return{corps:{ok:true}}}
   if(sous==='arrivee'){
    const p=position(b);if(!await faire("UPDATE trajets SET statut='termine',pos_lat=NULL,pos_lng=NULL,pos_le=NULL WHERE id=? AND statut='en_route'",id))non(409,'Trajet non démarré.');
    for(const x of await tous("SELECT id,statut FROM rdv WHERE offre_id=? AND statut IN('accepte','a_bord')",id)){const s=x.statut==='a_bord'?'arrive':'absent';await faire('UPDATE rdv SET statut=? WHERE id=?',s,x.id);await noter(s==='arrive'?'arrivee':'passager_absent',{trajet:id,rdv:x.id,...p})}
    return{corps:{ok:true}};
   }
  }
 }

 /* ---------- rendez-vous ---------- */
 async function annuler(x,raison){
  const avant=await faire("UPDATE rdv SET statut='annule' WHERE id=? AND statut='accepte'",x.id);
  if(avant){await faire('UPDATE trajets SET prises=prises-? WHERE id=?',x.places,x.offre_id);if(x.demande_id)await faire("UPDATE trajets SET statut='ouvert' WHERE id=? AND statut='pourvu'",x.demande_id)}
  else if(!await faire("UPDATE rdv SET statut='annule' WHERE id=? AND statut='propose'",x.id))non(409,'Ce rendez-vous ne peut plus être annulé.');
  await noter('rdv_annule',{rdv:x.id,trajet:x.offre_id,detail:{raison}});
 }
 if(a==='rdv'&&!id&&m==='POST'){
  connecte();let o,x;const cid=alea(10),code=String(crypto.getRandomValues(new Uint32Array(1))[0]%9000+1000);
  if(b.demande_id){ // un conducteur propose de passer prendre quelqu'un
   const d=await un(`SELECT t.* FROM trajets t WHERE t.id=? AND t.type='demande' AND t.statut='ouvert' AND t.genre=? AND ${bloques}`,b.demande_id,moi.genre,moi.id,moi.id)||non(404,'Cette demande n’est plus disponible.');
   o=await un("SELECT * FROM trajets WHERE id=? AND compte_id=? AND type='offre' AND statut='ouvert'",b.offre_id||'',moi.id)||non(409,'Publie d’abord ton trajet en voiture.');
   if(d.mosquee_id!==o.mosquee_id||d.date!==o.date||d.compte_id===moi.id)non(400,'Ce n’est pas la même mosquée ou le même jour.');
   x={cond:moi.id,pass:d.compte_id,par:'conducteur',places:d.places,lat:d.lat,lng:d.lng,lieu:d.lieu,zone:d.zone,dem:d.id};
  }else{ // un passager demande une place
   o=await un(`SELECT t.* FROM trajets t WHERE t.id=? AND t.type='offre' AND t.statut='ouvert' AND t.genre=? AND t.date>=? AND ${bloques}`,b.offre_id||'',moi.genre,jour,moi.id,moi.id)||non(404,'Ce trajet n’est plus disponible.');
   if(o.compte_id===moi.id)non(400,'C’est ton propre trajet.');
   const dem=await un("SELECT id FROM trajets WHERE compte_id=? AND type='demande' AND statut='ouvert' AND mosquee_id=? AND date=?",moi.id,o.mosquee_id,o.date);
   x={cond:o.compte_id,pass:moi.id,par:'passager',places:nombre(b.places,'Nombre de places',1,4,true),lat:nombre(b.lat,'Position',-90,90),lng:nombre(b.lng,'Position',-180,180),lieu:texte(b.lieu,'Lieu de rendez-vous',160),zone:texte(b.zone,'Quartier',80),dem:dem?.id??null};
  }
  if(o.places-o.prises<x.places)non(409,'Il n’y a plus assez de places.');
  const h=heure(b.heure);if(h>o.heure)non(400,'Le rendez-vous doit être avant l’heure d’arrivée.');
  if(await un("SELECT 1 x FROM rdv WHERE offre_id=? AND passager_id=? AND statut IN('propose','accepte','a_bord')",o.id,x.pass))non(409,'Une demande est déjà en cours pour ce trajet.');
  const direct=distKm(x.lat,x.lng,o.mosquee_lat,o.mosquee_lng),detour=distKm(o.lat,o.lng,x.lat,x.lng)+direct-distKm(o.lat,o.lng,o.mosquee_lat,o.mosquee_lng);
  const km=Math.round(Math.max(0,direct-detour)*1.3*(o.retour?2:1)*10)/10; // 1,3 : passage du vol d'oiseau à la route
  await faire('INSERT INTO rdv(id,offre_id,demande_id,conducteur_id,passager_id,propose_par,places,lat,lng,lieu,zone,heure,code,km_evites,cree_le) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',cid,o.id,x.dem,x.cond,x.pass,x.par,x.places,x.lat,x.lng,x.lieu,x.zone,h,code,km,iso);
  await noter('rdv_propose',{rdv:cid,trajet:o.id,detail:{par:x.par,heure:h}});
  return{corps:{id:cid}};
 }
 const SEL=`SELECT r.*,t.mosquee_id,t.mosquee_nom,t.mosquee_lat,t.mosquee_lng,t.occasion,t.date,t.heure h_arrivee,t.lat d_lat,t.lng d_lng,t.zone d_zone,t.retour,t.statut t_statut,t.pos_lat,t.pos_lng,t.pos_le,
  c.prenom c_prenom,c.nom c_nom,c.verifie c_verifie,c.voiture_modele,c.voiture_couleur,c.voiture_plaque,p.prenom p_prenom,p.nom p_nom,p.verifie p_verifie
  FROM rdv r JOIN trajets t ON t.id=r.offre_id JOIN comptes c ON c.id=r.conducteur_id JOIN comptes p ON p.id=r.passager_id`;
 const vue=(x,msgs)=>{ // ce que chacun a le droit de voir, selon son rôle et l'avancement
  const role=x.conducteur_id===moi.id?'conducteur':'passager',ok=['accepte','a_bord','arrive'].includes(x.statut),mien=role==='passager';
  return{id:x.id,offre_id:x.offre_id,role,statut:x.statut,en_route:x.t_statut==='en_route',a_repondre:x.statut==='propose'&&x.propose_par!==role,places:x.places,heure:x.heure,h_arrivee:x.h_arrivee,date:x.date,occasion:x.occasion,retour:!!x.retour,retour_etat:x.retour_etat,km_evites:x.km_evites,
   mosquee:{id:x.mosquee_id,nom:x.mosquee_nom,lat:x.mosquee_lat,lng:x.mosquee_lng},
   rdv:ok||mien?{lat:x.lat,lng:x.lng,lieu:x.lieu,exact:true}:{lat:flou(x.lat),lng:flou(x.lng),lieu:x.zone,exact:false},
   depart:mien?{lat:flou(x.d_lat),lng:flou(x.d_lng),lieu:x.d_zone}:{lat:x.d_lat,lng:x.d_lng,lieu:x.d_zone},
   conducteur:{nom:ok||!mien?x.c_prenom+' '+x.c_nom:court({prenom:x.c_prenom,nom:x.c_nom}),verifie:!!x.c_verifie,voiture:{modele:x.voiture_modele,couleur:x.voiture_couleur,plaque:ok||!mien?x.voiture_plaque:null}},
   passager:{nom:ok||mien?x.p_prenom+' '+x.p_nom:court({prenom:x.p_prenom,nom:x.p_nom}),verifie:!!x.p_verifie},
   code:mien&&x.statut==='accepte'?x.code:null,
   position:ok&&x.t_statut==='en_route'&&x.pos_lat!=null?{lat:x.pos_lat,lng:x.pos_lng,le:x.pos_le}:null,
   messages:msgs.filter(g=>g.rdv_id===x.id).map(g=>({le:g.le,moi:g.compte_id===moi.id,cle:JSON.parse(g.detail).cle}))};
 };
 if(a==='mes'&&m==='GET'){
  connecte();const depuis=new Date(t-60*864e5).toISOString().slice(0,10);
  const l=await tous(SEL+' WHERE (r.conducteur_id=? OR r.passager_id=?) AND t.date>=? ORDER BY t.date DESC,r.cree_le DESC LIMIT 100',moi.id,moi.id,depuis);
  const g=await tous("SELECT g.* FROM registre g JOIN rdv r ON r.id=g.rdv_id WHERE g.action='message' AND (r.conducteur_id=? OR r.passager_id=?) ORDER BY g.n",moi.id,moi.id);
  const tr=await tous("SELECT id,type,mosquee_id,mosquee_nom,mosquee_lat,mosquee_lng,occasion,date,heure,lat,lng,lieu,zone,places,prises,retour,statut FROM trajets WHERE compte_id=? AND date>=? AND statut<>'annule' ORDER BY date,heure",moi.id,depuis);
  return{corps:{rdv:l.map(x=>vue(x,g)),trajets:tr.map(x=>({...x,retour:!!x.retour,passe:x.date<jour}))}};
 }
 if(a==='rdv'&&id){
  connecte();const x=await un(SEL+' WHERE r.id=? AND (r.conducteur_id=? OR r.passager_id=?)',id,moi.id,moi.id)||non(404,'Rendez-vous introuvable.');
  const role=x.conducteur_id===moi.id?'conducteur':'passager',autre=role==='conducteur'?x.passager_id:x.conducteur_id;
  if(m==='GET')return{corps:{rdv:vue(x,await tous("SELECT * FROM registre WHERE rdv_id=? AND action='message' ORDER BY n",id))}};
  if(m!=='POST')non(405,'Action impossible');
  if(sous==='accepter'||sous==='refuser'){
   if(x.propose_par===role)non(403,'C’est à l’autre personne de répondre.');
   if(sous==='refuser'){if(!await faire("UPDATE rdv SET statut='refuse' WHERE id=? AND statut='propose'",id))non(409,'Demande déjà traitée.');await noter('rdv_refuse',{rdv:id,trajet:x.offre_id});return{corps:{ok:true}}}
   const h=b.heure&&role==='conducteur'?heure(b.heure):x.heure;if(h>x.h_arrivee)non(400,'Le rendez-vous doit être avant l’heure d’arrivée.');
   // les deux écritures sont faites ensemble : impossible de donner deux fois la même place
   await db.batch([
    db.prepare("UPDATE trajets SET prises=prises+? WHERE id=? AND statut='ouvert' AND prises+?<=places AND EXISTS(SELECT 1 FROM rdv WHERE id=? AND statut='propose')").bind(x.places,x.offre_id,x.places,id),
    db.prepare("UPDATE rdv SET statut='accepte',heure=? WHERE id=? AND statut='propose' AND changes()=1").bind(h,id)]);
   if((await un('SELECT statut FROM rdv WHERE id=?',id)).statut!=='accepte')non(409,'Plus de place, ou trajet déjà parti ou annulé.');
   if(x.demande_id)await faire("UPDATE trajets SET statut='pourvu' WHERE id=? AND statut='ouvert'",x.demande_id);
   const [c,p]=[await un('SELECT * FROM comptes WHERE id=?',x.conducteur_id),await un('SELECT * FROM comptes WHERE id=?',x.passager_id)],qui=k=>({prenom:k.prenom,nom:k.nom,tel:k.tel,email:k.email,naissance:k.naissance,verifie:!!k.verifie});
   await noter('rdv_accepte',{rdv:id,trajet:x.offre_id,lat:x.lat,lng:x.lng,detail:{conducteur:{...qui(c),voiture:voiture(c)},passager:{...qui(p),personnes:x.places},mosquee:x.mosquee_nom,date:x.date,rendez_vous:h,lieu:x.lieu,arrivee_prevue:x.h_arrivee,retour:!!x.retour}});
   return{corps:{ok:true}};
  }
  if(sous==='annuler'){if(x.t_statut==='en_route'&&role==='conducteur')non(409,'Tu es déjà en route : termine le trajet ou signale un problème.');await annuler(x,'par le '+role);return{corps:{ok:true}}}
  if(sous==='embarquer'){ // le passager montre son code, le conducteur le saisit : preuve que c'est la bonne personne
   if(role!=='conducteur')non(403,'C’est le conducteur qui saisit le code.');if(x.statut!=='accepte'||x.t_statut!=='en_route')non(409,'Lance d’abord le départ.');
   const e=await un("SELECT COUNT(*) n FROM registre WHERE rdv_id=? AND action='code_faux'",id);if(e.n>=5)non(429,'Trop de codes faux. Signale un problème si ce n’est pas la bonne personne.');
   if(!egal(String(b.code||''),x.code)){await noter('code_faux',{rdv:id,trajet:x.offre_id});non(400,'Ce n’est pas le bon code. Vérifie avec ton passager.')}
   if(!await faire("UPDATE rdv SET statut='a_bord' WHERE id=? AND statut='accepte'",id))non(409,'Déjà à bord.');
   await noter('prise_en_charge',{rdv:id,trajet:x.offre_id,...position(b),detail:{lieu_prevu:x.lieu,passager:x.p_prenom+' '+x.p_nom,conducteur:x.c_prenom+' '+x.c_nom,plaque:x.voiture_plaque}});return{corps:{ok:true}};
  }
  if(sous==='retour'){ // retour après la prière : 1 = repartis ensemble, 2 = passager bien rentré
   if(!x.retour||x.statut!=='arrive')non(409,'Pas de retour prévu pour ce trajet.');const e=b.etape==='depart'?1:b.etape==='rentre'?2:non(400,'Étape inconnue');
   if(e===1&&role!=='conducteur')non(403,'C’est le conducteur qui lance le retour.');
   if(!await faire('UPDATE rdv SET retour_etat=? WHERE id=? AND retour_etat=?',e,id,e-1))non(409,e===2?'Le retour n’a pas encore commencé, ou il est déjà terminé.':'Retour déjà lancé.');
   await noter(e===1?'retour_depart':'retour_depose',{rdv:id,trajet:x.offre_id,...position(b)});return{corps:{ok:true}};
  }
  if(sous==='message'){
   if(!Object.hasOwn(MESSAGES,b.cle||''))non(400,'Message inconnu');if(!['accepte','a_bord','arrive'].includes(x.statut))non(409,'Les messages s’ouvrent quand le rendez-vous est accepté.');
   if((await un("SELECT COUNT(*) n FROM registre WHERE rdv_id=? AND compte_id=? AND action='message'",id,moi.id)).n>=30)non(429,'Limite de messages atteinte.');
   await noter('message',{rdv:id,trajet:x.offre_id,detail:{cle:b.cle}});return{corps:{ok:true}};
  }
  if(sous==='signaler'){
   if(!Object.hasOwn(MOTIFS,b.motif||''))non(400,'Motif inconnu');if(x.statut==='propose')non(409,'Refuse simplement la demande.');
   if(await un('SELECT 1 x FROM signalements WHERE rdv_id=? AND auteur_id=?',id,moi.id))non(409,'Tu as déjà signalé ce trajet.');
   await faire('INSERT INTO signalements(id,rdv_id,auteur_id,vise_id,motif,cree_le) VALUES(?,?,?,?,?,?)',alea(8),id,moi.id,autre,b.motif,iso);await noter('signalement',{rdv:id,trajet:x.offre_id,...position(b),detail:{motif:b.motif}});return{corps:{ok:true}};
  }
 }

 /* ---------- cours, conférences, horaires d'Aïd ---------- */
 if(a==='evenements'){
  if(m==='GET')return{corps:{evenements:await tous('SELECT id,mosquee_id,type,titre,date,heure,hebdo,infos,source,demo FROM evenements WHERE hebdo=1 OR date>=? ORDER BY date,heure LIMIT 500',jour)}};
  gestion();
  if(m==='POST'){const eid=alea(8);if(!['cours','conference','aid','jumua'].includes(b.type))non(400,'Type incorrect');
   await faire('INSERT INTO evenements(id,mosquee_id,type,titre,date,heure,hebdo,infos,source,cree_le) VALUES(?,?,?,?,?,?,?,?,?,?)',eid,texte(b.mosquee_id,'Mosquée',60),b.type,texte(b.titre,'Titre',120,3),date(b.date),heure(b.heure),b.hebdo?1:0,b.infos?texte(b.infos,'Infos',300):'',b.source?texte(b.source,'Source',200):'',iso);
   await noter('evenement_ajoute',{detail:{id:eid,titre:b.titre}});return{corps:{id:eid}}}
  if(m==='DELETE'){if(!await faire('DELETE FROM evenements WHERE id=?',id))non(404,'Introuvable');await noter('evenement_retire',{detail:{id}});return{corps:{ok:true}}}
 }

 /* ---------- impact ---------- */
 if(a==='impact'&&m==='GET'){
  const s=w=>`SELECT COUNT(*) voitures,COALESCE(SUM(r.km_evites),0) km FROM rdv r JOIN trajets t ON t.id=r.offre_id WHERE r.statut='arrive' ${w}`;
  const f=x=>({voitures:x.voitures,km:Math.round(x.km),co2:Math.round(x.km*CO2_KG_KM*10)/10});
  return{corps:{tous:f(await un(s(''))),moi:moi?f(await un(s('AND (r.conducteur_id=? OR r.passager_id=?)'),moi.id,moi.id)):null,
   mosquees:(await tous(s('').replace('SELECT','SELECT t.mosquee_id id,t.mosquee_nom nom,')+' GROUP BY t.mosquee_id ORDER BY voitures DESC LIMIT 10')).map(x=>({id:x.id,nom:x.nom,...f(x)}))}};
 }

 /* ---------- gestion : registre et signalements (clé secrète) ---------- */
 if(a==='gestion'){
  await frein('gest:'+(q.ip||'-'),300);if(!egal(q.cle||'',env.CLE_GESTION||' '))await frein('gestko:'+(q.ip||'-'),8);gestion();
  if(id==='signalements'&&m==='GET')return{corps:{signalements:(await tous('SELECT s.*,a.prenom a_prenom,a.nom a_nom,v.prenom v_prenom,v.nom v_nom FROM signalements s JOIN comptes a ON a.id=s.auteur_id JOIN comptes v ON v.id=s.vise_id ORDER BY s.traite,s.cree_le DESC LIMIT 200')).map(s=>({id:s.id,rdv_id:s.rdv_id,motif:MOTIFS[s.motif],le:s.cree_le,traite:!!s.traite,auteur:s.a_prenom+' '+s.a_nom,vise:s.v_prenom+' '+s.v_nom,vise_id:s.vise_id}))}};
  if(id==='registre'&&m==='GET'){
   const r=String(P.q||'').trim().slice(0,60),motif='%'+r.replace(/[\\%_]/g,c=>'\\'+c)+'%';
   const ids=await tous(`SELECT DISTINCT rdv_id FROM registre WHERE action='rdv_accepte' AND (?='' OR rdv_id=? OR detail LIKE ? ESCAPE '\\') ORDER BY n DESC LIMIT 50`,r,r,motif);
   await noter('registre_consulte',{compte:null,detail:{recherche:r,dossiers:ids.length}});
   const dossiers=[];for(const i of ids){const x=await un('SELECT conducteur_id,passager_id,statut FROM rdv WHERE id=?',i.rdv_id);
    dossiers.push({rdv_id:i.rdv_id,...x,lignes:(await tous('SELECT n,le,action,compte_id,lat,lng,detail FROM registre WHERE rdv_id=? ORDER BY n',i.rdv_id)).map(l=>({...l,par:!x||!l.compte_id?null:l.compte_id===x.conducteur_id?'conducteur':'passager',detail:JSON.parse(l.detail)}))})}
   return{corps:{dossiers}};
  }
  if(id==='compte'&&sous&&m==='POST'){
   if(!['suspendu','verifie'].includes(b.champ)||typeof b.valeur!=='boolean')non(400,'Action incorrecte');
   if(!await faire(`UPDATE comptes SET ${b.champ}=? WHERE id=? AND supprime=0`,b.valeur?1:0,sous))non(404,'Compte introuvable');
   if(b.champ==='suspendu'&&b.valeur)await faire('DELETE FROM sessions WHERE compte_id=?',sous);
   await noter('gestion_'+b.champ,{compte:null,detail:{compte:sous,valeur:b.valeur}});return{corps:{ok:true}};
  }
  if(id==='signalement'&&sous&&m==='POST'){await faire('UPDATE signalements SET traite=1 WHERE id=?',sous);await noter('signalement_traite',{compte:null,detail:{id:sous}});return{corps:{ok:true}}}
 }
 non(404,'Page introuvable.');
}
/* Chaque nuit : efface ce qui a plus de 12 mois. */
export async function menage(db,t=Date.now()){
 const lim=new Date(t-366*864e5).toISOString(),j=lim.slice(0,10);
 await db.batch([
  db.prepare('DELETE FROM signalements WHERE cree_le<?').bind(lim),
  db.prepare('DELETE FROM rdv WHERE offre_id IN(SELECT id FROM trajets WHERE date<?)').bind(j),
  db.prepare('DELETE FROM trajets WHERE date<?').bind(j),
  db.prepare('DELETE FROM registre WHERE le<?').bind(lim),
  db.prepare('DELETE FROM sessions WHERE expire_le<?').bind(new Date(t).toISOString()),
  db.prepare('DELETE FROM essais WHERE le<?').bind(new Date(t-864e5).toISOString())]);
}
