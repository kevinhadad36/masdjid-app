// node tests/scenario.mjs            -> règles seules, base SQLite en mémoire
// node tests/scenario.mjs http://...  -> même scénario contre un vrai serveur (wrangler dev), clé de gestion « test »
import assert from'node:assert/strict';import fs from'node:fs';
const base=process.argv[2];let appel,db;
if(base){
 appel=async(u,m,c,b,cle)=>{const[ch,qs]=c.split('?');const r=await fetch(base+'/api'+ch+(qs?'?'+qs:''),{method:m,headers:{'Content-Type':'application/json',Origin:base,...(u.jeton?{Cookie:'masdjid='+u.jeton}:{}),...(cle?{'X-Cle-Gestion':cle}:{})},body:m==='GET'?undefined:JSON.stringify(b||{})});
  const s=r.headers.get('set-cookie');if(s){const j=/masdjid=([^;]*)/.exec(s)[1];u.jeton=j;assert.match(s,/HttpOnly; Secure; SameSite=Strict/)}return{statut:r.status,...await r.json()}};
}else{
 const{DatabaseSync}=await import('node:sqlite'),{traiter,menage}=await import('../coeur.js');const s=new DatabaseSync(':memory:');s.exec(fs.readFileSync(new URL('../serveur/migrations/0001_init.sql',import.meta.url),'utf8'));
 const prep=(q,a=[])=>({bind:(...x)=>prep(q,x),first:async()=>s.prepare(q).get(...a)??null,all:async()=>({results:s.prepare(q).all(...a)}),run:async()=>({meta:{changes:Number(s.prepare(q).run(...a).changes)}})});
 db={prepare:q=>prep(q),batch:async l=>{s.exec('BEGIN');try{const o=[];for(const x of l)o.push(await x.run());s.exec('COMMIT');return o}catch(e){s.exec('ROLLBACK');throw e}},brut:s,menage};
 appel=async(u,m,c,b,cle)=>{const[ch,qs]=c.split('?');const r=await traiter({methode:m,chemin:ch,params:Object.fromEntries(new URLSearchParams(qs)),corps:b,jeton:u.jeton,ip:'1',cle},db,{CLE_GESTION:'test'});if(r.jeton!==undefined)u.jeton=r.jeton;return{statut:r.statut,...r.corps}};
}
const ok=async(...a)=>{const r=await appel(...a);assert.equal(r.statut,200,a[1]+' '+a[2]+' -> '+JSON.stringify(r));return r},ko=async(s,...a)=>{const r=await appel(...a);assert.equal(r.statut,s,a[1]+' '+a[2]+' -> '+JSON.stringify(r));return r};
const n=String(Date.now()).slice(-6),jour=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(Date.now());
const pers=(prenom,i,genre='h',x={})=>({prenom,nom:'Testeur'+n,tel:'06'+n+String(i).padStart(2,'0'),naissance:'1990-05-02',genre,mdp:'motdepasse'+i,accord:true,...x});
const A={},B={},C={},D={},E={},X={};
// comptes
await ko(403,X,'POST','/inscription',pers('Mineur',9,'h',{naissance:'2015-01-01'}));await ko(400,X,'POST','/inscription',pers('Sans',9,'h',{accord:false}));await ko(400,X,'POST','/inscription',pers('Tel',9,'h',{tel:'12'}));
await ok(A,'POST','/inscription',pers('Ali',1,'h',{email:'ali'+n+'@exemple.fr'}));await ok(B,'POST','/inscription',pers('Bilal',2));await ok(C,'POST','/inscription',pers('Cheikh',3));await ok(D,'POST','/inscription',pers('Dounia',4,'f'));await ok(E,'POST','/inscription',pers('Elias',5));
await ko(409,X,'POST','/inscription',pers('Double',1));await ko(401,X,'POST','/connexion',{identifiant:'06'+n+'01',mdp:'faux'});const A2={};await ok(A2,'POST','/connexion',{identifiant:'ALI'+n+'@exemple.fr',mdp:'motdepasse1'});await ok({},'GET','/trajets');await ko(401,{},'POST','/trajets',{});
// trajets (aujourd'hui, 23:59, pour pouvoir lancer le départ)
const T=(type,x={})=>({type,occasion:'jumua',date:jour,heure:'23:59',mosquee_id:'mirail',mosquee_nom:'Mosquée du Mirail',mosquee_lat:43.5670928,mosquee_lng:1.3943876,lat:43.6045,lng:1.4442,lieu:'12 rue exacte secrète, Toulouse',zone:'Capitole, Toulouse',places:2,horsMetropole:true,...x});
await ko(400,A,'POST','/trajets',T('offre'));await ok(A,'PATCH','/moi',{voiture:{modele:'Peugeot 308',couleur:'grise',plaque:'ab-123-cd'}});
const off=(await ok(A,'POST','/trajets',T('offre',{retour:true}))).id;await ko(409,A,'POST','/trajets',T('offre'));await ko(400,B,'POST','/trajets',T('demande',{date:'2020-01-01'}));
const voit=async u=>(await ok(u,'GET','/trajets?mosquee=mirail&date='+jour)).trajets;
{const l=await voit({}),x=l.find(y=>y.id===off);assert.ok(x,'un visiteur voit le trajet');assert.deepEqual(Object.keys(x).sort(),['date','genre','heure','id','libres','mosquee_id','mosquee_lat','mosquee_lng','mosquee_nom','occasion','retour','type','zone'],'rien de personnel pour un visiteur');
 const pres=async p=>(await ok({},'GET','/trajets?pres='+p)).trajets.some(y=>y.id===off);assert.ok(await pres('43.567,1.394'));assert.ok(!(await pres('48.85,2.35')),'filtre par secteur');}
let t=(await voit(B)).find(x=>x.id===off);assert.ok(t&&t.qui==='Ali T.'&&t.libres===2);assert.ok(!JSON.stringify(t).includes('secrète')&&!JSON.stringify(t).includes('AB-123'),'adresse et plaque cachées');assert.notEqual(t.lat,43.6045);
assert.ok(!(await voit(D)).some(x=>x.id===off),'une sœur ne voit pas un frère');await ko(404,D,'POST','/rdv',{offre_id:off,places:1,lat:43.58,lng:1.41,lieu:'ici',zone:'z',heure:'12:00'});
// demande de place, acceptation, dernière place
const place=(p,x={})=>({offre_id:off,places:p,lat:43.5921,lng:1.4183,lieu:'Métro Mermoz sortie nord',zone:'Mermoz, Toulouse',heure:'23:30',...x});
await ko(409,B,'POST','/rdv',place(3));const r1=(await ok(B,'POST','/rdv',place(1))).id;await ko(409,B,'POST','/rdv',place(1));const r2=(await ok(C,'POST','/rdv',place(1))).id,r3=(await ok(E,'POST','/rdv',place(1))).id;
let v=(await ok(A,'GET','/rdv/'+r1)).rdv;assert.equal(v.passager.nom,'Bilal T.');assert.equal(v.rdv.exact,false);assert.equal(v.code,null);assert.ok(v.a_repondre);
await ko(403,B,'POST','/rdv/'+r1+'/accepter');await ko(404,C,'GET','/rdv/'+r1);await ko(409,B,'POST','/rdv/'+r1+'/message',{cle:'pret'});
const course=await Promise.all([r1,r2,r3].map(r=>appel(A,'POST','/rdv/'+r+'/accepter',{heure:'23:25'})));assert.equal(course.filter(x=>x.statut===200).length,2,'2 places = 2 passagers, même en simultané');
const etat=[];for(const[r,u]of[[r1,B],[r2,C],[r3,E]])etat.push([(await ok(u,'GET','/rdv/'+r)).rdv,u,r]);
const[p1,p2]=etat.filter(e=>e[0].statut==='accepte'),reste=etat.find(e=>e[0].statut==='propose');assert.equal(p1[0].conducteur.voiture.plaque,'AB-123-CD');assert.match(p1[0].code,/^\d{4}$/);assert.equal(p1[0].heure,'23:25');assert.ok(!JSON.stringify(p1[0]).includes('secrète'),'adresse exacte du conducteur jamais montrée');
assert.equal((await ok(A,'GET','/rdv/'+p1[2])).rdv.code,null,'le conducteur ne voit pas le code');
// annulation : la place se libère
await ok(p2[1],'POST','/rdv/'+p2[2]+'/annuler');await ok(A,'POST','/rdv/'+reste[2]+'/accepter',{});
// départ, position en direct, code, arrivée
await ko(409,A,'POST','/rdv/'+p1[2]+'/embarquer',{code:p1[0].code});await ok(A,'POST','/trajets/'+off+'/depart',{lat:43.6,lng:1.44});await ok(A,'POST','/trajets/'+off+'/position',{lat:43.595,lng:1.42});
assert.equal((await ok(p1[1],'GET','/rdv/'+p1[2])).rdv.position.lat,43.595);await ko(404,D,'POST','/trajets/'+off+'/position',{lat:1,lng:1});
await ok(A,'POST','/rdv/'+p1[2]+'/message',{cle:'arrive'});await ko(400,A,'POST','/rdv/'+p1[2]+'/message',{cle:'bonjour libre'});assert.equal((await ok(p1[1],'GET','/rdv/'+p1[2])).rdv.messages.length,1);
await ko(400,A,'POST','/rdv/'+p1[2]+'/embarquer',{code:p1[0].code==='1111'?'2222':'1111'});await ok(A,'POST','/rdv/'+p1[2]+'/embarquer',{code:p1[0].code,lat:43.5921,lng:1.4183});await ok(A,'POST','/trajets/'+off+'/arrivee',{lat:43.567,lng:1.394});
assert.equal((await ok(p1[1],'GET','/rdv/'+p1[2])).rdv.statut,'arrive');assert.equal((await ok(reste[1],'GET','/rdv/'+reste[2])).rdv.statut,'absent');assert.equal((await ok(p1[1],'GET','/rdv/'+p1[2])).rdv.position,null);
await ko(409,p1[1],'POST','/rdv/'+p1[2]+'/retour',{etape:'rentre'});await ko(403,p1[1],'POST','/rdv/'+p1[2]+'/retour',{etape:'depart'});await ok(A,'POST','/rdv/'+p1[2]+'/retour',{etape:'depart',lat:43.567,lng:1.394});await ok(p1[1],'POST','/rdv/'+p1[2]+'/retour',{etape:'rentre'});await ko(409,A,'POST','/rdv/'+reste[2]+'/retour',{etape:'depart'});
const im=(await ok(A,'GET','/impact')).moi;assert.equal(im.voitures,1);assert.ok(im.km>5&&im.km<20&&im.co2>1,JSON.stringify(im));
// un conducteur propose à quelqu'un qui cherche, entre sœurs
const F={};await ok(F,'POST','/inscription',pers('Fatou',6,'f'));await ok(F,'PATCH','/moi',{voiture:{modele:'Clio',couleur:'bleue',plaque:'EF-456-GH'}});
const dem=(await ok(D,'POST','/trajets',T('demande',{places:1}))).id,of2=(await ok(F,'POST','/trajets',T('offre'))).id,r4=(await ok(F,'POST','/rdv',{demande_id:dem,offre_id:of2,heure:'23:20'})).id;await ko(403,F,'POST','/rdv/'+r4+'/accepter');await ok(D,'POST','/rdv/'+r4+'/accepter');
assert.equal((await ok(D,'GET','/mes')).trajets.find(x=>x.id===dem).statut,'pourvu');await ko(409,D,'DELETE','/moi');await ok(F,'DELETE','/trajets/'+of2);assert.equal((await ok(D,'GET','/mes')).trajets.find(x=>x.id===dem).statut,'ouvert','la demande redevient visible');
// signalement, blocage mutuel, registre
await ok(p1[1],'POST','/rdv/'+p1[2]+'/signaler',{motif:'conduite'});await ko(403,A,'GET','/gestion/registre?q=');await ko(403,A,'GET','/gestion/registre?q=','', 'faux');
const reg=(await ok({},'GET','/gestion/registre?q='+encodeURIComponent('Testeur'+n),null,'test')).dossiers.find(d=>d.rdv_id===p1[2]),act=reg.lignes.map(l=>l.action);
for(const k of['rdv_propose','rdv_accepte','depart','message','code_faux','prise_en_charge','arrivee','retour_depart','retour_depose','signalement'])assert.ok(act.includes(k),'registre : '+k);
const acc=reg.lignes.find(l=>l.action==='rdv_accepte').detail;assert.equal(acc.conducteur.nom,'Testeur'+n);assert.equal(acc.conducteur.voiture.plaque,'AB-123-CD');assert.ok(acc.passager.tel.startsWith('+336'));assert.equal(acc.lieu,'Métro Mermoz sortie nord');
const sg=(await ok({},'GET','/gestion/signalements',null,'test')).signalements.find(s=>s.rdv_id===p1[2]);const autreOff=(await ok(A,'POST','/trajets',T('offre',{heure:'23:58'}))).id;assert.ok(!(await voit(p1[1])).some(x=>x.id===autreOff),'après un signalement, les deux ne se voient plus');
// événements, suspension, suppression du compte
const ev=(await ok({},'POST','/evenements',{mosquee_id:'mirail',type:'conference',titre:'Conférence test',date:jour,heure:'20:00'},'test')).id;assert.ok((await ok({},'GET','/evenements')).evenements.some(e=>e.id===ev));await ko(403,A,'DELETE','/evenements/'+ev);await ok({},'DELETE','/evenements/'+ev,null,'test');
await ok({},'POST','/gestion/compte/'+sg.vise_id,{champ:'suspendu',valeur:true},'test');await ko(401,A,'GET','/mes');await ko(403,{},'POST','/connexion',{identifiant:'06'+n+'01',mdp:'motdepasse1'});
await ok(D,'DELETE','/moi');await ko(401,{},'POST','/connexion',{identifiant:'06'+n+'04',mdp:'motdepasse4'});
for(let i=0;i<8;i++)await appel({},'POST','/connexion',{identifiant:'06'+n+'02',mdp:'x'});await ko(429,{},'POST','/connexion',{identifiant:'06'+n+'02',mdp:'motdepasse2'});
if(db){assert.throws(()=>db.brut.exec("UPDATE registre SET action='x'"),/non modifiable/);assert.throws(()=>db.brut.exec('DELETE FROM registre'),/12 mois/);const nb=()=>db.brut.prepare('SELECT COUNT(*) n FROM registre').get().n,a=nb();await db.menage(db);assert.equal(nb(),a);db.brut.exec("INSERT INTO registre(le,action) VALUES('2020-01-01T00:00:00.000Z','vieux')");await db.menage(db);assert.equal(nb(),a)}
console.log('TOUT EST BON',base||'(mémoire)');
