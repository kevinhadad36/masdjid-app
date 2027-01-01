/* Démo : le vrai code du serveur (coeur.js) sur une base SQLite dans le navigateur. Les autres personnes sont fictives et répondent toutes seules. */
import{traiter}from'./coeur.js';
import{itineraire}from'./itineraires.js';
import{parId,jumua,enHeure,minutes,kmEntre,proches,prochainVendredi}from'./mosquees.js';
const CLE='masdjid-demo-v1',CLE_J='masdjid-demo-jeton';let sql,db;
const prep=(q,a=[])=>({bind:(...x)=>prep(q,x),
 all:async()=>{const s=sql.prepare(q),o=[];try{s.bind(a);while(s.step())o.push(s.getAsObject())}finally{s.free()}return{results:o}},
 async first(){return(await this.all()).results[0]??null},
 run:async()=>{const s=sql.prepare(q);try{s.run(a)}finally{s.free()}garder();return{meta:{changes:sql.getRowsModified()}}}});
let minuteur;const ecrire=()=>{try{const b=sql.export();let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));localStorage.setItem(CLE,btoa(s))}catch(e){console.warn('démo non enregistrée',e)}};
const garder=()=>{clearTimeout(minuteur);minuteur=setTimeout(ecrire,400)};
export async function init(){
 await new Promise((o,n)=>{const s=document.createElement('script');s.src='lib/sql-wasm.js';s.onload=o;s.onerror=()=>n(Error('Chargement impossible. Vérifie ton réseau.'));document.head.append(s)});
 const SQL=await window.initSqlJs({locateFile:()=>'lib/sql-wasm-browser.wasm'}),v=localStorage.getItem(CLE);
 try{if(v)sql=new SQL.Database(Uint8Array.from(atob(v),c=>c.charCodeAt(0)));sql?.exec('SELECT 1 FROM registre LIMIT 1')}catch{sql=null}
 if(!sql){sql=new SQL.Database();sql.run(await(await fetch('serveur/migrations/0001_init.sql')).text());semer()}
 db={prepare:q=>prep(q),batch:async l=>{sql.run('BEGIN');try{const o=[];for(const x of l)o.push(await x.run());sql.run('COMMIT');return o}catch(e){sql.run('ROLLBACK');throw e}}};
 addEventListener('pagehide',ecrire);
}
export const recommencer=()=>{clearTimeout(minuteur);sql=null;removeEventListener('pagehide',ecrire);localStorage.removeItem(CLE);localStorage.removeItem(CLE_J);location.reload()};
// une requête à la fois, comme le ferait la vraie base
let file=Promise.resolve();
const lancer=(methode,chemin,corps,jeton,cle,interne)=>{const p=file.then(async()=>{const[c,q]=chemin.split('?');return traiter({methode,chemin:c,params:Object.fromEntries(new URLSearchParams(q)),corps,jeton,ip:'demo',cle},db,{CLE_GESTION:'demo',DEMO:true})});file=p.catch(()=>{});return p};
export async function appel(m,c,b,cle){
 const g=/^\/trajets\?/.test(c)&&m==='GET'?new URLSearchParams(c.split('?')[1]):null;if(g?.get('mosquee')&&g.get('date'))await peupler(g.get('mosquee'),g.get('date'));
 else if(m==='GET'&&/^\/trajets(\?|$)/.test(c)){const p=g?.get('pres')?.split(',').map(Number),l=p?proches({lat:p[0],lng:p[1]}).filter(y=>y.km<30).slice(0,3):[[48.8566,2.3522],[45.7578,4.832],[43.2965,5.3698],[-12.7806,45.2278]].map(([lat,lng])=>proches({lat,lng})[0]);for(const y of l)await peupler(y.m.id,await prochainVendredi(y.m))}
 const r=await lancer(m,c,b,localStorage.getItem(CLE_J)||undefined,cle);
 if(r.jeton!==undefined)r.jeton?localStorage.setItem(CLE_J,r.jeton):localStorage.removeItem(CLE_J);
 if(r.statut===200&&m==='POST'){if(c==='/rdv')setTimeout(()=>repondre(r.corps.id),2500);if(c==='/trajets')setTimeout(()=>proposer(r.corps.id,b),3000)}
 return r;
}
/* ---- personnes fictives ---- */
const H=['Yacine Bensaïd','Ibrahim Diallo','Karim Haddadi','Moussa Traoré','Anis Belkacem','Omar Saïd'],F=['Khadija Mansour','Aïcha Soilihi','Mariam Camara','Safia Benali','Nour Cherif','Halima Abdou'];
const AUTOS=[['Peugeot 208','blanche','DM-101-AA'],['Renault Scénic','grise','DM-202-BB'],['Dacia Sandero','bleue','DM-303-CC'],['Citroën C3','rouge','DM-404-DD'],['Toyota Yaris','noire','DM-505-EE'],['Ford Focus','verte','DM-606-FF']];
const LIEUX=[['Capitole',43.6045,1.4440],['Minimes',43.6205,1.4350],['Rangueil',43.5735,1.4625],['Saint-Cyprien',43.5978,1.4312],['Purpan',43.6090,1.4010],['Tournefeuille',43.5850,1.3440],['Colomiers',43.6110,1.3340],['Empalot',43.5800,1.4420],['Balma',43.6110,1.4990],['Portet-sur-Garonne',43.5230,1.4060],['Croix-Daurade',43.6370,1.4620],['Lardenne',43.5920,1.3850]];
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,'0')).join(''),ici=()=>new Date().toISOString();
const x=(q,...a)=>{sql.run(q,a);garder()};
function semer(){
 [...H,...F].forEach((n,i)=>{const[p,...r]=n.split(' '),v=AUTOS[i%6];x('INSERT INTO comptes(id,prenom,nom,tel,naissance,genre,voiture_modele,voiture_couleur,voiture_plaque,verifie,cree_le) VALUES(?,?,?,?,?,?,?,?,?,?,?)','bot'+i,p,r.join(' '),'+3360000000'+i,'1990-01-01',i<6?'h':'f',...v,i%2,ici())});
 const j=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10),e=(t,ti,d,h,w,inf)=>x('INSERT INTO evenements(id,mosquee_id,type,titre,date,heure,hebdo,infos,demo,cree_le) VALUES(?,?,?,?,?,?,?,?,1,?)',id(),'demo',t,ti,d,h,w,inf,ici());
 e('conference','Le bon comportement avec ses voisins',j(6),'20:30',0,'Entrée libre, frères et sœurs');e('cours','Cours d’arabe, niveau débutant',j(3),'10:00',1,'');e('cours','Lecture du Coran (tajwid)',j(5),'18:30',1,'');
}
function alea(m){ // un départ fictif entre 2 et 9 km de la mosquée
 const l=LIEUX.filter(l=>{const k=kmEntre(m,{lat:l[1],lng:l[2]});return k>1.5&&k<14});
 if(l.length>4){const c=l[Math.floor(Math.random()*l.length)],d=()=>(Math.random()-.5)*.008;return{lat:c[1]+d(),lng:c[2]+d(),zone:c[0]}}
 const a=Math.random()*6.28,k=2+Math.random()*6;return{lat:m.lat+Math.sin(a)*k/111,lng:m.lng+Math.cos(a)*k/(111*Math.cos(m.lat*Math.PI/180)),zone:'Exemple à '+Math.round(k)+' km'};
}
const publier=(bot,type,m,date,heure,occ,places,p=alea(m))=>{const t=id();x('INSERT INTO trajets(id,type,compte_id,genre,mosquee_id,mosquee_nom,mosquee_lat,mosquee_lng,occasion,date,heure,lat,lng,lieu,zone,places,retour,cree_le) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',t,type,'bot'+bot,bot<6?'h':'f',m.id,m.nom,m.lat,m.lng,occ,date,heure,p.lat,p.lng,'Départ fictif, '+p.zone,p.zone,places,1,ici());return t};
let semis=Promise.resolve();const peupler=(mid,date)=>semis=semis.then(()=>peuplerUn(mid,date)).catch(e=>console.warn(e)); // un à la fois, sinon doublons
async function peuplerUn(mid,date){
 const m=parId(mid);if(!m||sql.exec("SELECT 1 FROM trajets WHERE mosquee_id=? AND date=? AND compte_id LIKE 'bot%' LIMIT 1",[mid,date]).length)return;
 const j=await jumua(m,date),h=enHeure(minutes(j.heures[0]||j.dhuhr)-15);
 for(const g of[0,6]){publier(g,'offre',m,date,h,'jumua',3);publier(g+1,'offre',m,date,h,'jumua',2);publier(g+2,'offre',m,date,h,'jumua',4);publier(g+3,'demande',m,date,h,'jumua',1);publier(g+4,'demande',m,date,h,'jumua',2)}
}
async function comme(compte,m,c,b){ // une personne fictive agit avec les mêmes règles que tout le monde
 const jeton=id()+id()+id()+id(),h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(jeton))),y=>y.toString(16).padStart(2,'0')).join('');
 x('INSERT INTO sessions(jeton_hash,compte_id,expire_le) VALUES(?,?,?)',h,compte,new Date(Date.now()+6e4).toISOString());const r=await lancer(m,c,b,jeton);x('DELETE FROM sessions WHERE jeton_hash=?',h);return r;
}
const lire=(q,...a)=>{const s=sql.prepare(q);try{s.bind(a);return s.step()?s.getAsObject():null}finally{s.free()}};
const change=()=>dispatchEvent(new Event('demo-change'));
async function repondre(rid){const r=lire('SELECT * FROM rdv WHERE id=?',rid);if(r?.statut!=='propose')return;const b=r.propose_par==='passager'?r.conducteur_id:r.passager_id;if(!b.startsWith('bot'))return;await comme(b,'POST','/rdv/'+rid+'/accepter',{});if(r.propose_par!=='passager')await comme(b,'POST','/rdv/'+rid+'/message',{cle:'pret'});change()}
async function proposer(tid,b){
 const t=lire("SELECT * FROM trajets WHERE id=? AND statut='ouvert'",tid);if(!t)return;const m=parId(t.mosquee_id)||{id:t.mosquee_id,nom:t.mosquee_nom,lat:t.mosquee_lat,lng:t.mosquee_lng},bot=(t.genre==='h'?0:6)+5,k=.45+Math.random()*.2;
 if(t.type==='offre'){const p={lat:t.lat+(m.lat-t.lat)*k+.004,lng:t.lng+(m.lng-t.lng)*k};await comme('bot'+bot,'POST','/rdv',{offre_id:tid,places:1,...p,lieu:'Arrêt de bus (exemple), sur ton chemin',zone:'Sur ton chemin (exemple)',heure:enHeure(minutes(t.heure)-18)})}
 else{const o=publier(bot,'offre',m,t.date,t.heure,t.occasion,3,{lat:t.lat+(t.lat-m.lat)*.35+.003,lng:t.lng+(t.lng-m.lng)*.35,zone:'Près de chez toi (exemple)'});await comme('bot'+bot,'POST','/rdv',{demande_id:tid,offre_id:o,heure:enHeure(minutes(t.heure)-18)})}
 change();
}
export const codeDe=rid=>lire('SELECT code FROM rdv WHERE id=?',rid)?.code;
/* Rejoue un trajet en accéléré : la voiture avance, prend le passager avec son code, arrive à la mosquée. */
export async function simuler(rid){
 const r=lire('SELECT r.*,t.lat dl,t.lng dg,t.mosquee_lat ml,t.mosquee_lng mg,t.statut ts FROM rdv r JOIN trajets t ON t.id=r.offre_id WHERE r.id=?',rid);if(!r||r.statut!=='accepte')return;const bot=r.conducteur_id.startsWith('bot');
 const va=await itineraire([{lat:r.dl,lng:r.dg},r]),ens=await itineraire([r,{lat:r.ml,lng:r.mg}]),pause=n=>new Promise(o=>setTimeout(o,n)),agir=(c,b)=>bot?comme(r.conducteur_id,'POST',c,b):appel('POST',c,b);
 if(r.ts!=='en_route'){const d=await agir('/trajets/'+r.offre_id+'/depart',{lat:r.dl,lng:r.dg});if(d.statut!==200)throw Error(d.corps.erreur)}
 if(bot)await comme(r.conducteur_id,'POST','/rdv/'+rid+'/message',{cle:'pars'});change();
 const rouler=async(c,n)=>{for(let i=1;i<=n;i++){const p=c[Math.min(c.length-1,Math.round(i/n*(c.length-1)))];await agir('/trajets/'+r.offre_id+'/position',{lat:p[0],lng:p[1]});change();await pause(700)}};
 await rouler(va.coords,10);if(!bot)return;
 await comme(r.conducteur_id,'POST','/rdv/'+rid+'/message',{cle:'arrive'});change();await pause(2500);
 await comme(r.conducteur_id,'POST','/rdv/'+rid+'/embarquer',{code:r.code,lat:r.lat,lng:r.lng});change();await pause(1500);
 await rouler(ens.coords,10);await comme(r.conducteur_id,'POST','/trajets/'+r.offre_id+'/arrivee',{lat:r.ml,lng:r.mg});change();
}
