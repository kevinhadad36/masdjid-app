import{api,initApi,DEMO}from'./api.js';
import{MESSAGES,MOTIFS,CO2_KG_KM}from'./coeur.js';
import*as C from'./carte.js';
import*as M from'./mosquees.js';
import*as G from'./guidage.js';
import{photosDe,afficherPhoto}from'./photos.js';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const maj=s=>s.charAt(0).toUpperCase()+s.slice(1),D=C.DESSIN;
const I={croix:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',bas:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',carte:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m3 6 6-2.500 6 2.500 6-2.500V18l-6 2.500L9 18l-6 2.500V6ZM9 3.500V18M15 6v14.500"/></svg>',moi:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c.6-4 3.600-6 7.500-6s6.900 2 7.500 6"/></svg>',cible:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="5.500"/><path d="M12 2.500v4M12 17.500v4M2.500 12h4M17.500 12h4"/></svg>'};
const OCC={jumua:"Jumu'a",aid:'Aïd',cours:'Cours',conference:'Conférence',priere:'Prière'},PRI={fajr:'Fajr',dhuhr:'Dhuhr',asr:'Asr',maghrib:'Maghrib',isha:'Isha'};
const S={moi:null,mosquee:null,occ:'jumua',date:null,heure:null,priere:'isha',ev:null,trajets:[],mes:{rdv:[],trajets:[]},evts:[],onglet:'carte',ouvert:null,pos:null};
let demo,apresConnexion;
const garde=(k,v)=>{try{localStorage.setItem('masdjid-'+k,v)}catch{}},garder=k=>{try{return localStorage.getItem('masdjid-'+k)}catch{return null}};
let tt;const toast=m=>{const e=$('#toast');e.textContent=m;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),3000)};
const pl=(n,m)=>n+' '+m+(n>1?'s':'');

/* ---------- feuille ---------- */
let retourFocus,fermeture;
function feuille(titre,html,{demi=false,surFermer}={}){
 const f=$('#feuille'),neuve=f.hidden;if(neuve)retourFocus=document.activeElement;fermeture=surFermer;S.ouvert=null;
 f.className=demi?'demi':'';f.innerHTML=`<div class="tete"><h2 id="ft">${titre}</h2><button class="ferme" aria-label="Fermer">${I.croix}</button></div>${html}`;f.setAttribute('aria-labelledby','ft');
 f.hidden=false;f.scrollTop=0;$('#voile').hidden=false;$('#voile').className=demi?'clair':'';$('#app').classList.toggle('enfeuille',demi);$('#haut').hidden=$('#bas').hidden=$('#cote').hidden=demi;if(neuve){f.style.animation='none';f.offsetWidth;f.style.animation=''}
 $('.ferme',f).onclick=()=>fermer();f.focus({preventScroll:true});return f;
}
function fermer(){const f=$('#feuille');if(f.hidden)return;f.hidden=true;$('#voile').hidden=true;$('#app').classList.remove('enfeuille');$('#haut').hidden=$('#bas').hidden=$('#cote').hidden=false;S.ouvert=S.vise=null;C.arreterTour();C.aplatir();if(S.survol){S.survol=false;C.vue3d(C.etat.voulu3d||false)}C.effacerTrace();dessiner();const x=fermeture;fermeture=null;x?.();if(S.onglet==='carte')personnes();retourFocus?.focus?.({preventScroll:true})}
$('#voile').onclick=()=>fermer();
addEventListener('keydown',e=>{if(e.key==='Escape')fermer();if(e.key==='Tab'&&!$('#feuille').hidden){const l=$$('button,input,select,a[href],summary',$('#feuille')).filter(x=>!x.disabled&&x.offsetParent);if(!l.length)return;const a=document.activeElement;if(e.shiftKey&&(a===l[0]||a===$('#feuille'))){e.preventDefault();l.at(-1).focus()}else if(!e.shiftKey&&a===l.at(-1)){e.preventDefault();l[0].focus()}}});
async function agir(b,f,err){const e=err||$('.erreur',$('#feuille'));if(e)e.textContent='';if(b)b.disabled=true;try{return await f()}catch(x){if(x.statut===401&&S.moi){S.moi=null}if(e?.isConnected){e.textContent=x.message;e.scrollIntoView({block:'nearest'})}else toast(x.message)}finally{if(b)b.disabled=false}}

/* ---------- carte ---------- */
async function regler(){ // date et heure selon l'occasion choisie
 const m=S.mosquee;
 if(S.occ==='jumua'){S.date=await M.prochainVendredi(m);S.j=await M.jumua(m,S.date);S.heure=S.j.heures[0]||S.j.dhuhr}
 else if(S.occ==='aid'){const l=M.aids();if(!l.some(a=>a.date===S.date)&&!S.dateLibre)S.date=l[0]?.date;S.aid=l.reduce((a,b)=>Math.abs(M.versDate(b.date)-M.versDate(S.date))<Math.abs(M.versDate(a.date)-M.versDate(S.date))?b:a);S.heure=S.evts.find(e=>e.type==='aid'&&e.mosquee_id===m.id&&e.date===S.date)?.heure||null}
 else if(S.occ==='priere'){const a=M.isoJour(new Date(),M.fuseau(m));if(!S.date||!S.dateLibre)S.date=a;const h=await M.horaires(m,S.date);if(S.date===a&&!S.dateLibre&&h[S.priere]<M.maintenant(M.fuseau(m))){const n=Object.keys(PRI).find(k=>h[k]>M.maintenant(M.fuseau(m)));if(n)S.priere=n;else{S.date=M.plus(a,1);S.priere='fajr'}}S.heure=(await M.horaires(m,S.date))[S.priere]}
 else if(S.ev){S.date=S.ev.prochain;S.heure=S.ev.heure}
}
function sousTitre(){
 const j=maj(M.joli(S.date));
 if(S.occ==='jumua')return S.j.heures.length?`${j}, Jumu'a à <b style="display:inline">${S.j.heures.join(' ou ')}</b>${S.j.sur?'':' (à vérifier)'}`:`${j}, heure de Jumu'a à confirmer`;
 if(S.occ==='aid')return`${S.aid.nom}, vers le ${M.joli(S.date,{day:'numeric',month:'long',year:'numeric'})}${S.heure?' à '+S.heure:''}`;
 if(S.occ==='priere')return`${PRI[S.priere]} à <b style="display:inline">${S.heure}</b>, ${M.joli(S.date)}`;
 return`${esc(S.ev.titre)}, ${M.joli(S.date)} à ${S.heure}`;
}
async function haut(){
 await regler();const evt=['cours','conference'].includes(S.occ);
 $('#haut').innerHTML=`<div class="but"><button class="choix" id="cm">${D.mosquee}<span><b>${esc(S.mosquee.nom)}</b><small>${sousTitre()}</small></span>${I.bas}</button>
 <div class="occ" role="group" aria-label="Occasion">${[['jumua',"Jumu'a"],['aid','Aïd'],['evt','Cours'],['priere','Prière']].map(([k,t])=>`<button data-o="${k}" aria-pressed="${k===S.occ||(k==='evt'&&evt)}">${t}</button>`).join('')}</div></div>
 <div class="legende"><span class="puce"><i>${D.voiture}</i><span id="nv">Voitures</span></span><span class="puce"><i class="p">${D.personne}</i><span id="np">Cherchent</span></span>${DEMO?'<button class="puce demo" id="qd">Démo</button>':''}</div>`;
 $('#cm').onclick=choisirMosquee;if(DEMO)$('#qd').onclick=quoiDemo;
 $$('.occ button').forEach(b=>b.onclick=()=>{const o=b.dataset.o;if(o==='evt')return choisirEvenement();if(o==='aid')return choisirAid();if(o==='priere')return choisirPriere();S.occ=o;S.ev=null;S.dateLibre=false;haut()});
 $('#bas').innerHTML=`<button class="gros" id="jv">${D.voiture}J’ai une voiture</button><button class="gros p" id="jc">${D.personne}Je cherche une place</button>`;
 $('#jv').onclick=()=>formulaire('offre');$('#jc').onclick=()=>formulaire('demande');
 dessiner();await personnes();
}
const dessiner=()=>S.survol&&S.batOk?0:S.vise?C.dessinerMosquees([S.vise],S.vise,()=>{}):C.dessinerMosquees(M.MOSQUEES,S.mosquee,m=>m.id===S.mosquee.id?ficheMosquee(m):changer(m,false));
async function personnes(){
 if(G.enCours())return;
 if(!S.moi){C.cacherPersonnes();compter();return}
 const cle=S.mosquee.id+S.date;try{const r=await api('GET',`/trajets?mosquee=${encodeURIComponent(S.mosquee.id)}&date=${S.date}`);if(cle!==S.mosquee.id+S.date||G.enCours())return;if(r.public){S.moi=null;S.mes={rdv:[],trajets:[]};S.trajets=[];C.cacherPersonnes();onglets();return compter()}/* session expirée */S.trajets=r.trajets.filter(t=>S.occ==='aid'||S.occ==='jumua'||!S.heure||Math.abs(M.minutes(t.heure)-M.minutes(S.heure))<=90)}catch(e){toast(e.message);S.trajets=[]}
 compter();if(G.enCours())return;if($('#feuille').hidden||!$('#feuille').classList.contains('demi'))C.dessinerPersonnes(S.trajets,t=>detail(t));
}
function compter(){const v=S.trajets.filter(t=>t.type==='offre').length,p=S.trajets.length-v;if($('#nv')&&S.moi){$('#nv').textContent=pl(v,'voiture');$('#np').textContent=p+(p>1?' cherchent':' cherche')}}
async function changer(m,centrer=true){S.mosquee=m;garde('mosquee',m.id);if(['cours','conference'].includes(S.occ)&&S.ev?.mosquee_id!==m.id){S.occ='jumua';S.ev=null}onglet('carte');if(centrer)C.aller(m,12);await haut()}

/* ---------- boutons de la carte : fond, 3D, position ---------- */
const FONDS={plan:['Plan','Rues et noms'],satellite:['Satellite','Photo vue du ciel'],relief:['Relief','Collines et vallées']};
function cote(){
 $('#cote').innerHTML=`<button id="kf" aria-label="Changer de carte" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.500 9 5-9 5-9-5 9-5ZM3 13l9 5 9-5"/></svg></button><button id="k3" aria-pressed="false" aria-label="Vue en 3D">3D</button><button id="kp" aria-label="Ma position">${I.cible}</button><div id="fonds" hidden role="group" aria-label="Type de carte">${Object.entries(FONDS).map(([k,[t]])=>`<button data-f="${k}" aria-pressed="${k===C.etat.fond}"><img src="icones/fond-${k}.jpg" alt="" width="76" height="56">${t}</button>`).join('')}</div>`;
 const p=$('#fonds'),ouv=v=>{p.hidden=!v;$('#kf').setAttribute('aria-expanded',v)};$('#kf').onclick=()=>ouv(p.hidden);$$('[data-f]',p).forEach(b=>b.onclick=()=>{fond(b.dataset.f);ouv(false)});
 $('#k3').onclick=()=>trois(!C.etat.trois);$('#kp').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{S.pos=await C.maPosition();C.aller(S.pos,15);C.voiture(S.pos,0)}catch(x){toast(x.message)}b.disabled=false};
}
function fond(k){C.fondCarte(k);garde('fond',k);$$('#fonds [data-f],#feuille [data-f]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===k))}
function trois(v){C.etat.voulu3d=v;garde('3d',v?'1':'0');if(v)C.batiment('x').catch(()=>{});C.vue3d(v);$('#k3').setAttribute('aria-pressed',v)}

/* ---------- reconnaître la mosquée : 3D, vue du ciel, photos de la rue ---------- */
async function reconnaitre(m,retour){
 onglet('carte');C.cacherPersonnes();const f=feuille(esc(m.nom),`<div class="seg3" role="group" aria-label="Type de carte">${Object.entries(FONDS).slice(0,2).map(([k,[t]])=>`<button class="btn sec mini" data-f="${k}" aria-pressed="${k===C.etat.fond}">${t}</button>`).join('')}</div><p id="bt" class="pt" style="margin:10px 0"></p><h3>Vue depuis la rue</h3><div id="ph"><p class="pt">Recherche de photos…</p></div><button class="btn" id="gu">M’y guider</button><a class="btn sec" target="_blank" rel="noopener" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${m.lat},${m.lng}">Voir dans Google Street View</a>`,{demi:true,surFermer:retour});
 S.vise=m;S.batOk=false;S.survol=true;dessiner();$$('[data-f]',f).forEach(b=>b.onclick=()=>fond(b.dataset.f));$('#gu',f).onclick=()=>guiderVers(m);
 let b=null;try{b=await C.batiment(m.id)}catch{}if(!f.contains($('#bt')))return;
 $('#bt').innerHTML=!b?'Bâtiment pas encore repéré : le point noir montre l’adresse. Fie-toi aux photos et demande sur place.':b.s==='probable'?'<b>En vert clair : le bâtiment situé à cette adresse.</b> À confirmer par la mosquée, il peut s’agir de celui d’à côté.':'<b>En vert : le bâtiment de la mosquée.</b> Tourne la carte avec deux doigts pour en faire le tour.';
 S.batOk=!!b;if(b)C.dessinerMosquees([],null,()=>{});C.survoler(m,b,$('#feuille').offsetHeight-58);
 let l=[];try{l=await photosDe(m,b)}catch{l=null}const z=$('#ph');if(!z||!f.contains(z))return;
 if(!l?.length){z.innerHTML=`<p class="pt">${l?'Pas de photo libre où l’on voit bien la mosquée. Essaie Google Street View ci-dessous.':'Photos indisponibles pour l’instant.'}</p>`;return}
 z.innerHTML=`<div id="px"></div><div class="duo" ${l.length<2?'hidden':''}><button class="btn sec mini" id="pa">Autre point de vue</button><span class="pt" id="pi" style="align-self:center;text-align:end"></span></div><p class="pt" id="pc" style="margin-top:6px"></p>`;let i=0;
 const va=()=>{const x=l[i],an=afficherPhoto($('#px',f),x,m.nom);$('#pi',f).textContent=`${i+1} sur ${l.length}`;$('#pc',f).textContent=`À ${Math.round(x.k)} m, ${an}. Photo Panoramax${x.par?', '+x.par.replace(/_/g,' '):''}${x.lic?', licence '+x.lic:''}.`};va();$('#pa',f).onclick=()=>{i=(i+1)%l.length;va()};
}

/* ---------- guidage ---------- */
let envoi=0;
const partager=id=>p=>{derniere={lat:p.lat,lng:p.lng,le:Date.now()};if(id&&Date.now()-envoi>(DEMO?2500:7000)){envoi=Date.now();api('POST',`/trajets/${id}/position`,{lat:p.lat,lng:p.lng}).catch(()=>{})}};
async function lancerGuide(o){fermeture=null;fermer();onglet('carte');$('#haut').hidden=$('#bas').hidden=$('#cote').hidden=true;C.dessinerMosquees([],null,()=>{});const fin=o.surQuitter;C.batiment('x').catch(()=>{});
 await G.demarrer({...o,simulable:DEMO,surQuitter:()=>{finGuide();fin?.()}})}
function finGuide(){S.guide=null;C.arreterTour();$('#haut').hidden=$('#bas').hidden=$('#cote').hidden=false;C.aller(S.mosquee,12);haut()}
const guiderVers=async m=>{G.preparerVoix();const depart=await posOuRien();await lancerGuide({depart,arrets:[{lat:m.lat,lng:m.lng,nom:m.nom,type:'mosquee',id:m.id}],surArrivee:(a,z,suite)=>{z.innerHTML=`<b>Tu es arrivé</b><p class="pt">${esc(m.nom)}</p><button class="btn">Terminer</button>`;$('.btn',z).onclick=()=>{suite();finGuide();reconnaitre(m)}}})};
async function guider(id){ // tournée : le passager le plus proche d'abord, puis la mosquée
 const t=S.mes.trajets.find(x=>x.id===id),reste=S.mes.rdv.filter(r=>r.offre_id===id&&r.statut==='accepte');if(!t)return;const p0=await posOuRien();let ici=p0.lat!=null&&M.kmEntre(p0,t)<60?p0:t;const l=[];
 while(reste.length){reste.sort((a,b)=>M.kmEntre(ici,a.rdv)-M.kmEntre(ici,b.rdv));const r=reste.shift();l.push({lat:r.rdv.lat,lng:r.rdv.lng,nom:r.passager.nom,type:'passager',id:r.id});ici=r.rdv}
 l.push({lat:t.mosquee_lat,lng:t.mosquee_lng,nom:t.mosquee_nom,type:'mosquee',id:t.mosquee_id});if(suivi!=null)stop();S.guide=id;
 await lancerGuide({depart:p0.lat!=null?p0:DEMO?t:null,arrets:l,surPos:partager(id),surQuitter:()=>{suivre(id);onglet('trajets')},surArrivee:(a,z,suite)=>{
  if(a.type==='mosquee'){z.innerHTML=`<b>Vous êtes arrivés</b><p class="pt">${esc(a.nom)}</p><p class="erreur" role="alert"></p><button class="btn">Terminer le trajet</button>`;$('.btn',z).onclick=e=>agir(e.target,async()=>{await arriver(id,true);suite();finGuide()},$('.erreur',z));return}
  const pr=esc(a.nom.split(' ')[0]);z.innerHTML=`<b>${esc(a.nom)}</b><p class="pt">Arrête-toi, puis demande son code à ${pr}.${DEMO?` Démo : ${demo.codeDe(a.id)}.`:''}</p><div class="duo" style="margin-top:10px"><input id="gk" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="Code donné par ${pr}" placeholder="Code"><button class="btn" id="gb" style="margin:0">À bord</button></div><p class="erreur" role="alert"></p><div class="rapides"><button data-k="arrive">${esc(MESSAGES.arrive)}</button><button data-k="vois_pas">${esc(MESSAGES.vois_pas)}</button></div><button class="btn sec" id="gx">Continuer sans ${pr}</button>`;const er=$('.erreur',z);
  api('POST',`/rdv/${a.id}/message`,{cle:'arrive'}).catch(()=>{});
  $('#gb',z).onclick=e=>agir(e.target,async()=>{await api('POST',`/rdv/${a.id}/embarquer`,{code:$('#gk',z).value.trim(),...await posOuRien()});await actualiser();suite()},er);$('#gx',z).onclick=()=>suite();
  $$('[data-k]',z).forEach(b=>b.onclick=()=>agir(b,async()=>{await api('POST',`/rdv/${a.id}/message`,{cle:b.dataset.k});toast('Message envoyé')},er));
 }});
}
const ramener=async r=>lancerGuide({depart:await posOuRien(),arrets:[{lat:r.rdv.lat,lng:r.rdv.lng,nom:r.passager.nom,type:'lieu'}],surArrivee:(a,z,suite)=>{z.innerHTML=`<b>Vous êtes au point de dépose</b><p class="pt">${esc(r.rdv.lieu)}</p><p class="erreur" role="alert"></p><button class="btn">${esc(a.nom.split(' ')[0])} est bien à destination</button>`;$('.btn',z).onclick=e=>agir(e.target,async()=>{await api('POST',`/rdv/${r.id}/retour`,{etape:'rentre',...await posOuRien()});await actualiser();suite();finGuide()},$('.erreur',z))}});

/* ---------- choix ---------- */
const ligneMosquee=(m,km)=>`<button class="li" data-m="${esc(m.id)}"><span class="pic m">${D.mosquee}</span><span><b>${esc(m.nom)}</b><small>${esc([m.ville,m.dep].filter((x,i,l)=>x&&l.indexOf(x)===i).join(', '))}</small></span><em>${m.jumua?.length?m.jumua[0]:''}${km!=null?`<small>${km<10?km.toFixed(1).replace('.',','):Math.round(km)} km</small>`:''}</em></button>`;
function listeMosquees(r,surChoix){ // recherche + région, utilisée dans la feuille et dans l'onglet Mosquées
 const regs=[...new Set(M.MOSQUEES.map(m=>m.reg))].sort((a,b)=>a.localeCompare(b,'fr')),ref=S.pos||S.mosquee,memo=S.region??'';
 r.innerHTML=`<label for="rq">Nom ou ville</label><input id="rq" type="search" placeholder="Mirail, Lyon, Mamoudzou…" autocomplete="off"><label for="rr">Région</label><select id="rr"><option value="">Autour de moi</option>${regs.map(x=>`<option ${x===memo?'selected':''}>${esc(x)}</option>`).join('')}</select><button class="btn sec mini" id="rp" style="margin-top:12px">${I.cible}Utiliser ma position</button><div id="rl" style="margin-top:8px"></div>`;
 const net=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const maj=()=>{const q=net($('#rq',r).value),g=$('#rr',r).value,p=S.pos||ref;S.region=g;
  let l=M.MOSQUEES.filter(m=>(!g||m.reg===g)&&(!q||q.split(' ').every(w=>net(m.nom+' '+(m.ville||'')+' '+(m.cp||'')+' '+m.dep).includes(w)))).map(m=>({m,km:M.kmEntre(p,m)})).sort((a,b)=>a.km-b.km);
  $('#rl',r).innerHTML=l.length?l.slice(0,40).map(x=>ligneMosquee(x.m,S.pos?x.km:null)).join('')+(l.length>40?`<p class="pt" style="padding:12px 0">${l.length-40} autres : précise la ville.</p>`:''):'<p class="vide">Aucune mosquée trouvée. Essaie avec le nom de la ville.</p>';
  $$('[data-m]',r).forEach(b=>b.onclick=()=>surChoix(M.parId(b.dataset.m)))};
 $('#rq',r).oninput=maj;$('#rr',r).onchange=maj;$('#rp',r).onclick=async e=>{e.currentTarget.disabled=true;try{S.pos=await C.maPosition();$('#rr',r).value='';maj()}catch(x){toast(x.message)}$('#rp',r)&&($('#rp',r).disabled=false)};maj();
}
function choisirMosquee(){const f=feuille('Quelle mosquée ?','<div id="lm"></div>');listeMosquees($('#lm',f),m=>{fermer();changer(m)})}
function prochaine(e){if(!e.hebdo)return e.date;let s=e.date;const a=M.isoJour();while(s<a||(s===a&&e.heure<M.maintenant()))s=M.plus(s,7);return s}
const evts=mid=>S.evts.filter(e=>['cours','conference'].includes(e.type)&&(!mid||e.mosquee_id===mid)&&M.parId(e.mosquee_id)).map(e=>({...e,prochain:prochaine(e)})).filter(e=>e.prochain>M.isoJour()||(e.prochain===M.isoJour()&&e.heure>M.maintenant())).sort((a,b)=>(a.prochain+a.heure).localeCompare(b.prochain+b.heure));
const ligneEvt=e=>`<button class="li" data-e="${esc(e.id)}"><span><b>${esc(e.titre)}</b><small>${OCC[e.type]}, ${esc(M.parId(e.mosquee_id).nom)}<br>${maj(M.joli(e.prochain))} à ${e.heure}${e.hebdo?', chaque semaine':''}${e.infos?'<br>'+esc(e.infos):''}</small></span><em>${e.demo?'<span class="etat">Exemple</span>':'›'}</em></button>`;
const brancherEvts=r=>$$('[data-e]',r).forEach(b=>b.onclick=()=>{const e=evts().find(x=>x.id===b.dataset.e);S.ev=e;S.occ=e.type;S.mosquee=M.parId(e.mosquee_id);fermer();changer(S.mosquee)});
const VIDE_EVT='<p class="vide">Aucun cours ni conférence annoncé pour l’instant.<br>Les mosquées pourront publier les leurs ici.</p>';
function choisirEvenement(){const l=evts(),f=feuille('Cours et conférences',`<p class="pt">Choisis où tu veux aller : tu verras qui peut t’emmener.</p>${l.length?l.map(ligneEvt).join(''):VIDE_EVT}`);brancherEvts(f)}
function choisirAid(){const l=M.aids(),f=feuille('Prière de l’Aïd',`<p class="pt">Dates prévues par le calendrier. La date exacte et l’heure sont annoncées par la mosquée quelques jours avant.</p>${l.map(a=>`<button class="li" data-a="${a.date}"><span><b>${a.nom}</b><small>vers le ${M.joli(a.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</small></span><em>›</em></button>`).join('')}<label for="ad">Autre date annoncée par ta mosquée</label><input type="date" id="ad" min="${M.isoJour()}">`);
 const va=(d,libre)=>{S.occ='aid';S.ev=null;S.date=d;S.dateLibre=libre;fermer();haut()};$$('[data-a]',f).forEach(b=>b.onclick=()=>va(b.dataset.a,false));$('#ad',f).onchange=e=>e.target.value>=M.isoJour()&&va(e.target.value,true)}
function choisirPriere(){const a=M.isoJour(new Date(),M.fuseau(S.mosquee)),f=feuille('Quelle prière ?',`<label for="pd">Jour</label><input type="date" id="pd" min="${a}" value="${S.occ==='priere'?S.date:a}"><div id="pl"></div>`);
 const voir=async()=>{const d=$('#pd',f).value||a,h=await M.horaires(S.mosquee,d);$('#pl',f).innerHTML=Object.entries(PRI).map(([k,n])=>`<button class="li" data-p="${k}" ${d===a&&h[k]<M.maintenant(M.fuseau(S.mosquee))?'disabled style="opacity:.5"':''}><span><b>${n}</b></span><em>${h[k]}</em></button>`).join('')+`<p class="pt" style="margin-top:8px">${h.officiel?'Horaires publiés par la mosquée sur Mawaqit.':'Horaires calculés, à confirmer avec la mosquée.'}</p>`;$$('[data-p]',f).forEach(b=>b.onclick=()=>{S.occ='priere';S.ev=null;S.priere=b.dataset.p;S.date=d;S.dateLibre=true;fermer();haut()})};$('#pd',f).onchange=voir;voir()}
const quoiDemo=()=>{const f=feuille('Version de démonstration',`<p>Tout fonctionne comme dans la vraie application, mais sur ton téléphone seulement : <b>les autres personnes sont fictives</b> et répondent toutes seules.</p><p style="margin-top:10px">N’entre pas de vraies informations ici. Les vrais trajets entre deux téléphones marcheront dès que le serveur sera ouvert.</p><button class="btn sec" id="rz">Effacer et recommencer la démo</button>`);$('#rz',f).onclick=()=>demo.recommencer()};

/* ---------- compte ---------- */
function besoinCompte(suite){if(S.moi)return suite();apresConnexion=suite;inscription()}
function entre(r){S.moi=r.moi;fermeture=null;toast('Bienvenue '+S.moi.prenom+' !');const x=apresConnexion;apresConnexion=null;fermer();actualiser();x?.()}
function inscription(){
 const f=feuille('Crée ton compte',`<p class="pt">On doit savoir qui voyage avec qui. C’est ce qui protège tout le monde.</p>
 ${DEMO?`<div class="info"><b>Démo :</b> essaie tout de suite avec un profil inventé.<div class="duo" style="margin-top:10px"><button type="button" class="btn mini" data-g="h">Profil frère</button><button type="button" class="btn mini" data-g="f">Profil sœur</button></div></div>`:''}
 <form novalidate><div class="duo"><div><label for="pn">Prénom</label><input id="pn" autocomplete="given-name" maxlength="40" required></div><div><label for="no">Nom</label><input id="no" autocomplete="family-name" maxlength="60" required></div></div>
 <label for="te">Téléphone</label><input id="te" type="tel" autocomplete="tel" inputmode="tel" required><label for="em">E-mail (facultatif)</label><input id="em" type="email" autocomplete="email">
 <label for="na">Date de naissance</label><input id="na" type="date" autocomplete="bday" required>
 <div class="lab" id="lg">Tu es</div><div class="seg" role="radiogroup" aria-labelledby="lg"><label><input type="radio" name="ge" value="h"><span>Un frère</span></label><label><input type="radio" name="ge" value="f"><span>Une sœur</span></label></div><p class="pt" style="margin-top:6px">Les frères voyagent avec des frères, les sœurs avec des sœurs. Ce choix est définitif.</p>
 <label for="mp">Mot de passe (8 caractères au minimum)</label><input id="mp" type="password" autocomplete="new-password" required>
 <label class="coche"><input type="checkbox" id="ac"><span>J’ai 18 ans ou plus, mes informations sont exactes, et j’accepte la <button type="button" id="ch" style="text-decoration:underline;font-weight:700">charte et le registre des trajets</button>.</span></label>
 <p class="erreur" role="alert"></p><button class="btn">Créer mon compte</button></form><button class="btn sec" id="dj">J’ai déjà un compte</button>`,{surFermer:()=>apresConnexion=null});
 const envoi=(b,c)=>agir(b,async()=>entre(await api('POST','/inscription',c)));
 $('form',f).onsubmit=e=>{e.preventDefault();envoi($('.btn',e.target),{prenom:$('#pn').value,nom:$('#no').value,tel:$('#te').value,email:$('#em').value,naissance:$('#na').value,genre:$('[name=ge]:checked',f)?.value,mdp:$('#mp').value,accord:$('#ac').checked})};
 $$('[data-g]',f).forEach(b=>b.onclick=()=>agir(b,async()=>{const r=await api('POST','/inscription',{prenom:b.dataset.g==='h'?'Salim':'Salma',nom:'Démo',tel:'06'+String(Date.now()).slice(-8),naissance:'1992-03-14',genre:b.dataset.g,mdp:'demonstration',accord:true});r.moi=(await api('PATCH','/moi',{voiture:{modele:'Renault Clio',couleur:'grise',plaque:'DM-000-ZZ'}})).moi;entre(r)}));
 $('#dj',f).onclick=()=>{const s=apresConnexion;fermeture=null;connexion(s)};$('#ch',f).onclick=()=>$('#ch',f).closest('form').insertAdjacentHTML('beforeend',$('#cht',f)?'':`<div id="cht" class="bloc" style="margin-top:14px">${CHARTE}</div>`)||$('#cht',f)?.scrollIntoView({behavior:'smooth'});
}
function connexion(suite){apresConnexion=suite||null;const f=feuille('Connexion',`<form novalidate><label for="ci">Téléphone ou e-mail</label><input id="ci" autocomplete="username" required><label for="cp">Mot de passe</label><input id="cp" type="password" autocomplete="current-password" required><p class="erreur" role="alert"></p><button class="btn">Me connecter</button></form><button class="btn sec" id="nv2">Créer un compte</button>`,{surFermer:()=>apresConnexion=null});
 $('form',f).onsubmit=e=>{e.preventDefault();agir($('.btn',e.target),async()=>entre(await api('POST','/connexion',{identifiant:$('#ci').value,mdp:$('#cp').value})))};$('#nv2',f).onclick=()=>{fermeture=null;inscription()}}
const CHARTE=`<h3>La charte</h3><p class="pt" style="margin:6px 0">Le covoiturage sert uniquement à aller à la mosquée et à en revenir. Il est gratuit. Sois à l’heure, conduis prudemment, respecte chacun. Pas de discussion libre : seulement les messages proposés. Un mineur voyage toujours avec son parent.</p>
<h3 style="margin-top:12px">Le registre des trajets</h3><p class="pt" style="margin:6px 0">Pour chaque trajet accepté, l’application enregistre : qui conduit, qui est pris (nom, téléphone, e-mail, date de naissance), la voiture, le lieu et l’heure du rendez-vous, l’heure et la position du départ, de la prise en charge et de l’arrivée, les messages et les signalements.</p><p class="pt" style="margin:6px 0">Personne ne le voit dans l’application. Seul le responsable peut le consulter en cas de problème, et chaque consultation est notée. Il est effacé après 12 mois.</p><p class="pt">Les autres ne voient ni ton adresse exacte, ni ton téléphone : seulement ton prénom et ton quartier.</p>`;
function maVoiture(suite){const v=S.moi.voiture||{},f=feuille('Ta voiture',`<p class="pt">Ton passager la reconnaîtra grâce à ces informations.</p><form novalidate><label for="vm">Modèle</label><input id="vm" maxlength="40" value="${esc(v.modele)}" placeholder="Peugeot 308"><label for="vc">Couleur</label><input id="vc" maxlength="20" value="${esc(v.couleur)}" placeholder="Grise"><label for="vp">Plaque</label><input id="vp" maxlength="12" value="${esc(v.plaque)}" placeholder="AB-123-CD" autocapitalize="characters"><p class="erreur" role="alert"></p><button class="btn">Enregistrer</button></form>`);
 $('form',f).onsubmit=e=>{e.preventDefault();agir($('.btn',e.target),async()=>{S.moi=(await api('PATCH','/moi',{voiture:{modele:$('#vm').value,couleur:$('#vc').value,plaque:$('#vp').value}})).moi;if(suite)suite();else{fermer();vueCompte()}})}}

/* ---------- choisir un point ---------- */
function champPoint(r,{titre,surChoix,point}){
 r.innerHTML=`<label for="ad1">${titre}</label><input id="ad1" type="search" autocomplete="off" placeholder="Adresse, arrêt, place…" value="${esc(point?.lieu)}"><div class="sugg" hidden></div><div class="duo" style="margin-top:10px"><button type="button" class="btn sec mini" data-k="pos">${I.cible}Ma position</button><button type="button" class="btn sec mini" data-k="carte">${I.carte}Sur la carte</button></div>`;
 const i=$('input',r),s=$('.sugg',r);let t,n=0;const pris=p=>{i.value=p.lieu;s.hidden=true;n++;surChoix(p)};
 i.oninput=()=>{clearTimeout(t);const q=i.value.trim(),k=++n;surChoix(null);if(q.length<4){s.hidden=true;return}t=setTimeout(async()=>{let l=[],ko='';try{l=await C.chercherAdresse(q,S.mosquee)}catch{ko='Recherche impossible pour l’instant. Choisis le point sur la carte.'}if(k!==n)return;s.hidden=false;s.innerHTML=l.map((x,j)=>`<button type="button" data-j="${j}">${esc(x.lieu)}</button>`).join('')||`<p class="pt" style="padding:12px 14px">${ko||'Aucune adresse trouvée.'}</p>`;$$('button',s).forEach(b=>b.onclick=()=>pris(l[+b.dataset.j]))},300)};
 $('[data-k=pos]',r).onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{S.pos=await C.maPosition();pris(await C.adresseDe(S.pos))}catch(x){toast(x.message)}b.disabled=false};
 $('[data-k=carte]',r).onclick=()=>viser(pris);
}
function viser(ok){ // la feuille se cache le temps de placer le point
 const v=$('#viseur'),f=$('#feuille'),vue=S.onglet;$$('.vue').forEach(x=>x.hidden=x.id!=='v-carte');C.redimensionner();f.hidden=true;$('#voile').hidden=true;$('#haut').hidden=$('#bas').hidden=$('#cote').hidden=true;v.hidden=false;
 v.innerHTML=`<i class="rep r-demande">${D.personne}</i><div class="bar"><b>Déplace la carte pour placer le point</b><button class="btn" id="vo">Valider ce point</button><button class="btn sec" id="va">Annuler</button></div>`;C.effacerTrace();C.aplatir();C.aller(S.mosquee,14.5);
 const fin=()=>{v.hidden=true;f.hidden=false;$('#voile').hidden=false;const d=f.classList.contains('demi');$('#haut').hidden=$('#bas').hidden=$('#cote').hidden=d;$$('.vue').forEach(x=>x.hidden=x.id!=='v-'+vue)};
 $('#va').onclick=fin;$('#vo').onclick=async e=>{e.currentTarget.disabled=true;const c=C.centre(),p=await C.adresseDe({lat:+c.lat.toFixed(6),lng:+c.lng.toFixed(6)});fin();ok(p)};
}

/* ---------- proposer / chercher ---------- */
function formulaire(type,pre={}){besoinCompte(()=>{
 if(type==='offre'&&!S.moi.voiture)return maVoiture(()=>formulaire(type,pre));
 const o=type==='offre',m=S.mosquee,h=pre.heure||(S.heure?M.enHeure(M.minutes(S.heure)-15):''),dep=garder('depart');let p=pre.point||(dep?JSON.parse(dep):null),n=pre.places||(o?3:1);
 const f=feuille(o?'J’ai une voiture':'Je cherche une place',`<div class="li" style="padding-top:0"><span class="pic m">${D.mosquee}</span><span><b>${esc(m.nom)}</b><small>${sousTitre()}</small></span></div>
 <form novalidate><div id="cpt"></div><div class="duo"><div><label for="fh">Arriver pour</label><input id="fh" type="time" value="${h}" required></div><div><div class="lab" id="lp">${o?'Places libres':'Vous êtes'}</div><div class="seg" role="radiogroup" aria-labelledby="lp">${(o?[1,2,3,4]:[1,2,3]).map(k=>`<label><input type="radio" name="pl" value="${k}" ${k===n?'checked':''}><span>${k}</span></label>`).join('')}</div></div></div>
 ${S.occ==='aid'&&!S.heure?'<p class="pt" style="margin-top:6px">L’heure de la prière de l’Aïd est annoncée par la mosquée : indique l’heure à laquelle tu veux être sur place.</p>':''}
 <label class="coche"><input type="checkbox" id="fr" ${pre.retour===false?'':'checked'}><span>Je fais aussi le retour après la prière</span></label><div id="est"></div><p class="erreur" role="alert"></p><button class="btn ${o?'':'p'}">${o?'Proposer mon trajet':'Chercher une voiture'}</button></form>`);
 const est=async()=>{const e=$('#est',f);if(!p){e.innerHTML='';return}const r=await C.itineraire([p,m]),hh=$('#fh',f)?.value;if(e.isConnected&&p)e.innerHTML=`<p class="info">${Math.round(r.km*10)/10} km, environ ${Math.max(1,Math.round(r.min))} min${hh&&o?`. Pars vers <b>${M.enHeure(M.minutes(hh)-r.min-5)}</b>, un peu avant si tu prends quelqu’un`:''}.</p>`};
 champPoint($('#cpt',f),{titre:o?'Tu pars d’où ?':'On te prend où ?',point:p,surChoix:x=>{p=x;est()}});est();$('#fh',f).onchange=est;
 $('form',f).onsubmit=e=>{e.preventDefault();agir($('form>.btn',f),async()=>{
  if(!p)throw Error('Choisis une adresse dans la liste, ta position ou un point sur la carte.');const hh=$('#fh',f).value;if(!hh)throw Error('Indique l’heure d’arrivée.');n=+$('[name=pl]:checked',f).value;
  const r=await api('POST','/trajets',{type,mosquee_id:m.id,mosquee_nom:m.nom,mosquee_lat:m.lat,mosquee_lng:m.lng,occasion:S.occ,evenement_id:S.ev?.id||null,date:S.date,heure:hh,lat:p.lat,lng:p.lng,lieu:p.lieu,zone:p.zone,places:n,retour:$('#fr',f).checked,horsMetropole:M.fuseau(m)!=='Europe/Paris'});
  garde('depart',JSON.stringify(p));await actualiser();if(pre.ensuite)return pre.ensuite(r.id);correspondances(type,p)})};
})}
function correspondances(type,p){
 const o=type==='offre',l=S.trajets.filter(t=>t.type===(o?'demande':'offre')).map(t=>({t,plus:o?M.kmEntre(p,t)+M.kmEntre(t,S.mosquee)-M.kmEntre(p,S.mosquee):M.kmEntre(t,p)+M.kmEntre(p,S.mosquee)-M.kmEntre(t,S.mosquee)})).sort((a,b)=>a.plus-b.plus);
 const f=feuille('C’est publié',`<p class="pt">${o?'Les personnes qui cherchent une place voient maintenant ta voiture, à ton quartier près.':'Les conducteurs voient maintenant ta demande, à ton quartier près.'}</p>${l.length?`<h2>${o?'Ils cherchent une place':'Voitures disponibles, la plus proche d’abord'}</h2>${l.slice(0,8).map(x=>`<button class="li" data-t="${x.t.id}"><span class="pic ${x.t.type==='offre'?'':'p'}">${x.t.type==='offre'?D.voiture:D.personne}</span><span><b>${esc(x.t.qui)}</b><small>${esc(x.t.zone)}, ${x.t.type==='offre'?pl(x.t.libres,'place'):pl(x.t.libres,'personne')}</small></span><em>+${Math.max(0,x.plus*1.3).toFixed(1).replace('.',',')} km<small>de détour</small></em></button>`).join('')}`:'<p class="vide">Personne pour l’instant. Tu verras une pastille sur « Trajets » dès que quelqu’un te répond.</p>'}<button class="btn sec" id="ok">Terminé</button>`);
 $$('[data-t]',f).forEach(b=>b.onclick=()=>detail(l.find(x=>x.t.id===b.dataset.t).t));$('#ok',f).onclick=()=>fermer();
}
const maOffre=t=>S.mes.trajets.find(x=>x.type==='offre'&&x.statut==='ouvert'&&x.mosquee_id===t.mosquee_id&&x.date===t.date),maDemande=t=>S.mes.trajets.find(x=>x.type==='demande'&&x.statut==='ouvert'&&x.mosquee_id===t.mosquee_id&&x.date===t.date);
const marges=()=>({haut:50,bas:$('#feuille').offsetHeight+20});
async function detail(t){
 onglet('carte');C.cacherPersonnes();const m={id:t.mosquee_id,lat:t.mosquee_lat,lng:t.mosquee_lng,nom:t.mosquee_nom},o=t.type==='offre';S.vise=m;dessiner();
 const f=feuille(o?esc(t.qui)+' a une voiture':esc(t.qui)+' cherche une place',`<div class="li" style="padding-top:0"><span class="pic ${o?'':'p'}">${o?D.voiture:D.personne}</span><span><b>${o?pl(t.libres,'place libre').replace('place libres','places libres'):pl(t.libres,'personne')}${t.retour?', aller-retour':', aller simple'}</b><small>Part de : ${esc(t.zone)}${t.voiture?'<br>'+esc(t.voiture.modele+', '+t.voiture.couleur):''}<br>${t.verifie?'Identité vérifiée':'Identité déclarée, pas encore vérifiée'}</small></span></div><div id="par"><p class="pt">Calcul du parcours…</p></div><div id="act"></div><p class="erreur" role="alert"></p>`,{demi:true});
 S.ouvert={t:'detail'};
 if(o){let p=maDemande(t),n=p?.places||1;const dep=garder('depart');p=p||(dep?JSON.parse(dep):null);
  const act=$('#act',f);act.innerHTML=`<div id="cp2"></div><div class="lab" id="l2">Vous êtes</div><div class="seg" role="radiogroup" aria-labelledby="l2">${[1,2,3].filter(k=>k<=t.libres).map(k=>`<label><input type="radio" name="p2" value="${k}" ${k===Math.min(n,t.libres)?'checked':''}><span>${k}</span></label>`).join('')}</div><button class="btn p" id="dp">Demander une place</button>`;
  let heure;const voir=async()=>{const r=await C.tracer({depart:t,arrets:p?[p]:[],mosquee:m,marges:marges()});if(!f.contains(act))return;if(p){const e=await C.itineraire([p,m]);heure=M.enHeure(M.minutes(t.heure)-e.min-5);$('#par',f).innerHTML=parcours({r,heure,arr:t.heure,qui:t.qui.split(' ')[0],moi:true,nom:m.nom})}else $('#par',f).innerHTML=`<p class="pt">Arrivée prévue à ${t.heure}. Indique où te prendre pour voir le détour.</p>`};
  champPoint($('#cp2',f),{titre:'On te prend où ?',point:p,surChoix:x=>{p=x;if(x)voir()}});await voir();
  if($('#dp',f))$('#dp',f).onclick=e=>besoinCompte(()=>agir(e.target,async()=>{if(!p)throw Error('Indique où te prendre.');garde('depart',JSON.stringify({lat:p.lat,lng:p.lng,lieu:p.lieu,zone:p.zone}));const r=await api('POST','/rdv',{offre_id:t.id,places:+$('[name=p2]:checked',f).value,lat:p.lat,lng:p.lng,lieu:p.lieu,zone:p.zone,heure});await actualiser();toast('Demande envoyée à '+t.qui);ouvrirRdv(r.id)}));
 }else{
  const mien=maOffre(t);if(!mien){await C.tracer({depart:t,mosquee:m,marges:marges()});C.effacerTrace();C.dessinerPersonnes([t],()=>{});$('#par',f).innerHTML=`<p class="pt">Veut arriver à ${t.heure}. Publie d’abord ton trajet : tu verras ton parcours et le détour.</p>`;$('#act',f).innerHTML='<button class="btn">Proposer ma voiture</button>';$('#act .btn',f).onclick=()=>formulaire('offre',{heure:t.heure,ensuite:()=>detail(t)});return}
  const r=await C.tracer({depart:mien,arrets:[t],mosquee:m,marges:marges()}),d=await C.itineraire([mien,m]),e=await C.itineraire([t,m]),heure=M.enHeure(M.minutes(mien.heure)-e.min-5);if(!$('#par',f))return;
  $('#par',f).innerHTML=parcours({r,heure,arr:mien.heure,qui:t.qui.split(' ')[0],nom:m.nom,detour:r.min-d.min});$('#act',f).innerHTML='<button class="btn">Proposer de l’emmener</button>';$('#act .btn',f).onclick=x=>agir(x.target,async()=>{const k=await api('POST','/rdv',{demande_id:t.id,offre_id:mien.id,heure});await actualiser();toast('Proposition envoyée à '+t.qui);ouvrirRdv(k.id)});
 }
}
const parcours=({r,heure,arr,qui,moi,nom,detour})=>`<ul class="etapes"><li><b>${heure}</b><span>${moi?esc(qui)+' passe te prendre':'Tu prends '+esc(qui)}</span></li><li><b>${arr}</b><span>Arrivée à ${esc(nom)}</span></li></ul><p class="pt">${r.reel?'':'Tracé approximatif. '}${r.km.toFixed(1).replace('.',',')} km en tout${detour!=null?`, dont environ ${Math.max(0,Math.round(detour))} min de détour`:''}. En orange : il va te chercher. En vert : vous roulez ensemble.</p>`.replace('il va te chercher',moi?'la voiture va te chercher':'tu vas chercher '+esc(qui));

/* ---------- mes trajets ---------- */
const ETAT={propose:['En attente','att'],accepte:['Confirmé','ok'],a_bord:['En route ensemble','ok'],arrive:['Terminé',''],refuse:['Refusé',''],annule:['Annulé',''],absent:['Pas venu','']};
const etat=r=>{const[a,b]=r.a_repondre?['À toi de répondre','att']:r.statut==='accepte'&&r.en_route?['La voiture est partie','ok']:ETAT[r.statut];return`<span class="etat ${b}">${a}</span>`};
const autre=r=>r.role==='conducteur'?r.passager:r.conducteur;
const vif=r=>['propose','accepte','a_bord'].includes(r.statut)&&(r.date>=M.isoJour()||r.en_route);
async function vueTrajets(){
 const v=$('#v-trajets');if(!S.moi){v.innerHTML=`<h1>Trajets disponibles</h1><p class="pt">Regarde librement. Un compte sert seulement à réserver ou à proposer ta voiture.</p><div id="dispo"></div><button class="btn" id="tc">Créer mon compte</button><button class="btn sec" id="tj">J’ai déjà un compte</button>`;$('#tc').onclick=()=>inscription();$('#tj').onclick=()=>connexion();return dispos()}
 const ouv=S.mes.trajets.filter(t=>!t.passe&&['ouvert','pourvu','en_route'].includes(t.statut)&&!(t.statut==='pourvu')),rd=S.mes.rdv.filter(vif),seuls=rd.filter(r=>r.role==='passager'||!ouv.some(t=>t.id===r.offre_id)),finis=S.mes.rdv.filter(r=>!vif(r));
 const li=r=>`<button class="li" data-r="${r.id}"><span class="pic ${r.role==='conducteur'?'p':''}">${r.role==='conducteur'?D.personne:D.voiture}</span><span><b>${esc(autre(r).nom)}</b><small>${maj(M.joli(r.date,{weekday:'short',day:'numeric',month:'short'}))} à ${r.heure}, ${esc(r.rdv.lieu)}</small>${etat(r)}</span></button>`;
 v.innerHTML=`<h1>Trajets</h1>${ouv.length||rd.length?'<h2 style="margin-top:0">Mes trajets</h2>':''}${ouv.map(t=>{const p=rd.filter(r=>r.offre_id===t.id),ok=p.filter(r=>['accepte','a_bord'].includes(r.statut)),o=t.type==='offre';return`<div class="bloc"><div class="li" style="padding-top:0"><span class="pic ${o?'':'p'}">${o?D.voiture:D.personne}</span><span><b>${o?'Ma voiture':'Je cherche une place'}</b><small>${esc(t.mosquee_nom)}<br>${OCC[t.occasion]}, ${M.joli(t.date)}, arrivée ${t.heure}</small></span><em>${o?t.prises+'/'+t.places:''}<small>${o?'places':''}</small></em></div>${p.map(li).join('')}${!p.length?`<p class="pt" style="padding:4px 0 8px">${o?'Personne n’a encore demandé de place.':'Aucune voiture trouvée pour l’instant.'}</p>`:''}
  ${o&&t.statut==='ouvert'&&ok.length?`<button class="btn" data-dep="${t.id}">Je pars chercher ${ok.length>1?'mes passagers':esc(ok[0].passager.nom.split(' ')[0])}</button>`:''}${t.statut==='en_route'?`<button class="btn" data-arr="${t.id}">Nous sommes arrivés à la mosquée</button>`:`<button class="btn err" data-ann="${t.id}" style="margin-top:4px">Annuler ce trajet</button>`}</div>`}).join('')}
 ${seuls.length?`<div class="bloc">${seuls.map(li).join('')}</div>`:''}<h2 ${ouv.length||rd.length?'':'style="margin-top:0"'}>Trajets disponibles</h2><div id="dispo"></div>
 ${finis.length?`<h2>Passés</h2><div class="bloc">${finis.slice(0,20).map(li).join('')}</div>`:''}<p class="erreur" role="alert"></p>`;
 const er=$('.erreur',v);$$('[data-r]',v).forEach(b=>b.onclick=()=>ouvrirRdv(b.dataset.r));dispos();
 $$('[data-ann]',v).forEach(b=>b.onclick=()=>confirmer('Annuler ce trajet ?','Les personnes concernées verront l’annulation.','Oui, annuler',async()=>{await api('DELETE','/trajets/'+b.dataset.ann);await actualiser()}));
 $$('[data-dep]',v).forEach(b=>b.onclick=()=>agir(b,()=>partir(b.dataset.dep),er));$$('[data-arr]',v).forEach(b=>b.onclick=()=>agir(b,()=>arriver(b.dataset.arr),er));
}
/* ---------- tous les trajets disponibles, avec ou sans compte ---------- */
const vu={type:'',pres:true,nb:25},ENTRE={h:'entre frères',f:'entre sœurs'};
const aVenir=t=>{const z=M.fuseau(M.parId(t.mosquee_id)),j=M.isoJour(new Date(),z);return t.libres>0&&(t.date>j||t.date===j&&t.heure>M.maintenant(z))};
async function dispos(){
 const z=$('#dispo');if(!z)return;const m=S.mosquee,cle=vu.pres?m.id:'tout',bt=(k,v,t,on)=>`<button class="btn sec mini" data-${k}="${v}" aria-pressed="${on}">${t}</button>`;
 z.innerHTML=`<div class="seg3" role="group" aria-label="Type de trajet">${bt('ty','','Tous',!vu.type)}${bt('ty','offre','Voitures',vu.type==='offre')}${bt('ty','demande','Cherchent',vu.type==='demande')}</div><div class="seg3" role="group" aria-label="Lieu" style="margin-top:8px">${bt('pr','1','À 30 km',vu.pres)}${bt('pr','','Toute la France',!vu.pres)}</div><p class="pt" style="margin:10px 0">${vu.pres?'Autour de : '+esc(m.nom):'Toutes les mosquées'}</p><div id="dl" aria-live="polite"></div>`;
 $$('[data-ty]',z).forEach(b=>b.onclick=()=>{vu.type=b.dataset.ty;vu.nb=25;dispos()});$$('[data-pr]',z).forEach(b=>b.onclick=()=>{vu.pres=!!b.dataset.pr;vu.nb=25;dispos()});
 const poser=()=>{const d=$('#dl',z);if(!d)return;const l=S.dispo.l.filter(t=>aVenir(t)&&(!vu.type||t.type===vu.type)).sort((a,b)=>(a.date+a.heure).localeCompare(b.date+b.heure)||b.type.localeCompare(a.type)||a.mosquee_nom.localeCompare(b.mosquee_nom)),p=l.slice(0,vu.nb),jours=[...new Set(p.map(t=>t.date))];
  d.innerHTML=!l.length?`<div class="vide">${D.voiture}<p>Aucun trajet ${vu.type==='offre'?'en voiture ':''}pour l’instant${vu.pres?' dans ce secteur':''}. Propose le premier depuis la carte.</p></div>`:jours.map(j=>`<h3 style="margin:14px 0 8px">${maj(M.joli(j))}</h3><div class="bloc">${p.filter(t=>t.date===j).map(t=>{const o=t.type==='offre';return`<button class="li" data-tr="${esc(t.id)}"><span class="pic ${o?'':'p'}">${o?D.voiture:D.personne}</span><span><b>${t.qui?esc(t.qui)+', ':o?'Départ ':'Cherche une place, '}${esc(t.zone)}</b><small>${esc(t.mosquee_nom)}<br>${OCC[t.occasion]}, arrivée ${t.heure}<br>${maj(ENTRE[t.genre])}, ${t.retour?'aller-retour':'aller simple'}</small></span><em>${t.libres}<small>${o?(t.libres>1?'places':'place'):(t.libres>1?'personnes':'personne')}</small></em></button>`}).join('')}</div>`).join('')+(l.length>p.length?`<button class="btn sec" id="dplus">Voir plus (${l.length-p.length})</button>`:'');
  $$('[data-tr]',d).forEach(b=>b.onclick=()=>ouvrirTrajet(S.dispo.l.find(t=>t.id===b.dataset.tr)));if($('#dplus',d))$('#dplus',d).onclick=()=>{vu.nb+=25;poser()}};
 const q=cle+(S.moi?.id||'');if(S.dispo?.q===q)poser();else $('#dl',z).innerHTML='<p class="pt">Chargement…</p>';
 try{const r=await api('GET','/trajets'+(vu.pres?`?pres=${m.lat.toFixed(3)},${m.lng.toFixed(3)}`:''));if(!z.isConnected||cle!==(vu.pres?S.mosquee.id:'tout'))return;S.dispo={q,l:r.trajets};poser()}catch(e){if(z.isConnected&&S.dispo?.q!==q)$('#dl',z).innerHTML=`<p class="erreur">${esc(e.message)}</p>`}
}
async function ouvrirTrajet(t){
 if(S.moi&&t.qui){
  if(t.type==='demande'&&!maOffre(t)){ // le formulaire « proposer ma voiture » doit partir de la bonne mosquée et du bon jour
   S.mosquee=M.parId(t.mosquee_id)||S.mosquee;S.ev=null;S.occ=t.occasion;S.date=t.date;S.dateLibre=true;
   if(['cours','conference'].includes(S.occ)){S.ev=evts(t.mosquee_id).find(e=>e.type===t.occasion&&e.prochain===t.date)||null;if(!S.ev)S.occ='priere'}
   if(S.occ==='priere'){const h=await M.horaires(S.mosquee,t.date);S.priere=Object.keys(PRI).find(k=>h[k]>=t.heure)||'isha'}
   await haut();S.date=t.date}
  const p=detail(t);fermeture=()=>onglet('trajets');return p}
 const o=t.type==='offre',f=feuille(o?'Une voiture part de '+esc(t.zone):'Quelqu’un cherche une place',`<div class="li" style="padding-top:0"><span class="pic ${o?'':'p'}">${o?D.voiture:D.personne}</span><span><b>${o?`${t.libres} ${t.libres>1?'places libres':'place libre'}`:pl(t.libres,'personne')}, ${t.retour?'aller-retour':'aller simple'}</b><small>Trajet ${ENTRE[t.genre]}</small></span></div><ul class="etapes"><li><b>Départ</b><span>${esc(t.zone)}</span></li><li><b>${t.heure}</b><span>${esc(t.mosquee_nom)}<br><small class="pt">${OCC[t.occasion]}, ${M.joli(t.date)}</small></span></li></ul><p class="pt">Le prénom, la voiture et le parcours s’affichent une fois inscrit. C’est ce qui protège chacun.</p><button class="btn ${o?'p':''}" id="tr1">${o?'Demander une place':'Proposer de l’emmener'}</button><button class="btn sec" id="tr2">Voir la mosquée</button>`);
 $('#tr1',f).onclick=()=>besoinCompte(async()=>{if(S.moi.genre!==t.genre){onglet('trajets');return toast('Ce trajet est '+ENTRE[t.genre]+'. Voici ceux qui te correspondent.')}
  try{await actualiser();const r=(await api('GET',`/trajets?mosquee=${encodeURIComponent(t.mosquee_id)}&date=${t.date}`)).trajets.find(x=>x.id===t.id);if(r)return await ouvrirTrajet(r);onglet('trajets');toast('Ce trajet n’est plus disponible.')}catch(e){toast(e.message)}});
 $('#tr2',f).onclick=()=>{const m=M.parId(t.mosquee_id);if(m)ficheMosquee(m)};
}
function confirmer(t,m,ok,f){const x=feuille(t,`<p>${m}</p><p class="erreur" role="alert"></p><button class="btn" style="background:#B42318">${ok}</button><button class="btn sec">Non, garder</button>`);const[a,b]=$$('.btn',x);a.onclick=()=>agir(a,async()=>{await f();fermer()});b.onclick=()=>fermer()}
let suivi,eveil,dernier=0;
let derniere=null; // dernière position du trajet en cours
const posOuRien=()=>derniere&&Date.now()-derniere.le<60000?Promise.resolve({lat:derniere.lat,lng:derniere.lng}):Promise.race([C.maPosition().catch(()=>({})),new Promise(o=>setTimeout(()=>o({}),4000))]);
async function partir(id){G.preparerVoix();await api('POST',`/trajets/${id}/depart`,await posOuRien());await actualiser();await guider(id)}
function suivre(id){ // position partagée uniquement entre le départ et l'arrivée
 if(suivi!=null||!navigator.geolocation)return;navigator.wakeLock?.request('screen').then(w=>eveil=w).catch(()=>{});
 suivi=navigator.geolocation.watchPosition(p=>{derniere={lat:p.coords.latitude,lng:p.coords.longitude,le:Date.now()};if(Date.now()-dernier<8000)return;dernier=Date.now();api('POST',`/trajets/${id}/position`,{lat:p.coords.latitude,lng:p.coords.longitude}).catch(e=>{if(e.statut===409)stop()})},()=>toast('Position coupée : ton passager ne voit plus la voiture avancer.'),{enableHighAccuracy:true,maximumAge:5000});
}
const stop=()=>{if(suivi!=null)navigator.geolocation.clearWatch(suivi);suivi=derniere=null;eveil?.release?.();eveil=null};
async function arriver(id,sur){const pas=S.mes.rdv.filter(r=>r.offre_id===id&&r.statut==='accepte').map(r=>r.passager.nom);if(pas.length&&!sur)return confirmer('Terminer sans '+esc(pas.join(' et '))+' ?','Le registre notera que cette personne n’est pas montée dans la voiture.','Oui, terminer',()=>arriver(id,true));const km=S.mes.rdv.filter(r=>r.offre_id===id&&r.statut==='a_bord').reduce((a,r)=>a+r.km_evites,0);await api('POST',`/trajets/${id}/arrivee`,await posOuRien());stop();fermer();await actualiser();toast(km?`Bien arrivés ! Environ ${(km*CO2_KG_KM).toFixed(1).replace('.',',')} kg de CO₂ évités.`:'Bien arrivés, qu’Allah accepte.')}

/* ---------- rendez-vous ---------- */
const signature=r=>JSON.stringify([r.statut,r.en_route,r.retour_etat,r.messages.length,r.heure,!!r.position]);
async function ouvrirRdv(id){let r;try{r=(await api('GET','/rdv/'+id)).rdv}catch(e){return toast(e.message)}onglet('carte');montrerRdv(r)}
async function montrerRdv(r,garderScroll){
 const y=$('#feuille').scrollTop,c=r.role==='conducteur',a=autre(r),pre=esc(a.nom.split(' ')[0]),ok=['accepte','a_bord'].includes(r.statut),deplies=$$('details',$('#feuille')).some(d=>d.open);C.cacherPersonnes();S.vise=r.mosquee;dessiner();const meme=S.ouvert?.sig&&JSON.parse(S.ouvert.sig)[0]===r.statut;
 const bot=DEMO&&r.statut==='accepte';
 const f=feuille(`${c?'Tu emmènes':'Tu pars avec'} ${esc(a.nom)}`,`${etat(r)}
 <ul class="etapes"><li><b>${r.heure}</b><span>${esc(r.rdv.lieu)}${r.rdv.exact?'':'<br><small class="pt">Adresse exacte visible après accord</small>'}</span></li><li><b>${r.h_arrivee}</b><span>${esc(r.mosquee.nom)}<br><small class="pt">${OCC[r.occasion]}, ${M.joli(r.date)}${r.retour?', retour compris':''}</small></span></li></ul>
 ${!c?`<div class="bloc"><b>${esc(r.conducteur.voiture.modele)}, ${esc(r.conducteur.voiture.couleur)}</b><br>${r.conducteur.voiture.plaque?`<span class="plaque" style="margin-top:6px">${esc(r.conducteur.voiture.plaque)}</span>`:'<span class="pt">Plaque visible après accord</span>'}</div>`:''}
 ${r.a_repondre?`<button class="btn" id="oui">Accepter</button><button class="btn sec" id="nonn">Refuser</button>`:r.statut==='propose'?`<p class="info a">${pre} n’a pas encore répondu.</p>`:''}
 ${r.code?`<div class="bloc"><b>Ton code</b><div class="code" aria-label="Code ${r.code}">${[...r.code].map(x=>`<i>${x}</i>`).join('')}</div><p class="pt">Vérifie la plaque, puis donne ce code au conducteur en montant.</p></div>`:''}
 ${c&&r.statut==='accepte'&&!r.en_route?`<button class="btn" id="dep">Je pars chercher ${pre}</button>`:''}
 ${c&&r.statut==='accepte'&&r.en_route?`<div class="bloc"><label for="cod" style="margin-top:0">Code donné par ${pre}</label><div class="duo"><input id="cod" inputmode="numeric" maxlength="4" autocomplete="off"><button class="btn" id="emb" style="margin:0">À bord</button></div></div>`:''}
 ${c&&r.en_route&&ok?`<button class="btn ${r.statut==='a_bord'?'sec':''}" id="nav">Reprendre le guidage</button>${r.statut==='a_bord'?'<button class="btn" id="arr">Nous sommes arrivés à la mosquée</button>':''}`:''}
 ${r.statut==='arrive'?`<p class="info"><b>Une voiture de moins</b> devant la mosquée${r.km_evites?`, environ ${(r.km_evites*CO2_KG_KM).toFixed(1).replace('.',',')} kg de CO₂ évités`:''}.</p>`:''}
 ${r.statut==='arrive'&&r.retour?(r.retour_etat===2?'<p class="info">Retour terminé, bien rentrés.</p>':r.retour_etat===1?`<button class="btn" id="ren">${c?pre+' est bien à destination':'Je suis bien à destination'}</button>`:c?'<button class="btn" id="ret">Retour : nous repartons de la mosquée</button>':'<p class="info a">Pour le retour, retrouve la voiture après la prière.</p>'):''}
 ${bot?`<div class="info a"><b>Démo</b>${c?` : le code de ${pre} est ${demo.codeDe(r.id)}. Pendant le guidage, « Simuler » fait avancer la voiture.`:' : fais rouler la voiture en accéléré pour voir le trajet en direct.<br><button class="btn mini sec" id="sim" style="margin-top:10px">Lancer la voiture</button>'}</div>`:''}
 <p class="erreur" role="alert"></p>
 ${r.messages.length?`<div class="msgs">${r.messages.map(g=>`<p class="${g.moi?'moi':''}">${esc(MESSAGES[g.cle])}</p>`).join('')}</div>`:''}
 ${ok?`<div class="rapides" role="group" aria-label="Messages">${Object.entries(MESSAGES).filter(([k])=>c?k!=='pret':!['pars','arrive'].includes(k)).map(([k,t])=>`<button data-ms="${k}">${esc(t)}</button>`).join('')}</div>`:''}
 ${r.statut!=='propose'||!r.a_repondre?`<details><summary>Un problème ?</summary>${['propose','accepte'].includes(r.statut)&&!(c&&r.en_route)?'<button class="btn err" id="ann">Annuler ce rendez-vous</button>':''}${['accepte','a_bord','arrive','absent'].includes(r.statut)?`<p class="pt">En cas de danger, appelle le <a href="tel:17">17</a> ou le <a href="tel:112">112</a>. Un signalement est transmis au responsable avec le registre du trajet.</p>${Object.entries(MOTIFS).map(([k,t])=>`<button class="li" data-sg="${k}"><span>${esc(t)}</span></button>`).join('')}`:''}</details>`:''}`,{demi:true});
 S.ouvert={t:'rdv',id:r.id,sig:signature(r)};if(garderScroll&&meme)f.scrollTop=y;if(deplies&&$('details',f))$('details',f).open=true;
 const va=(sel,g)=>{const b=$(sel,f);if(b)b.onclick=()=>agir(b,g)},post=(s,b)=>api('POST',`/rdv/${r.id}/${s}`,b),re=async()=>{await actualiser();await ouvrirRdv(r.id)};
 va('#oui',async()=>{let h;if(c){const e=await C.itineraire([r.rdv,r.mosquee]),n=S.mes.rdv.filter(x=>x.offre_id===r.offre_id&&x.statut==='accepte').length;h=M.enHeure(M.minutes(r.h_arrivee)-e.min-5-4*n)}await post('accepter',{heure:h});await re()});va('#nonn',async()=>{await post('refuser');fermer();await actualiser()});
 va('#dep',()=>partir(r.offre_id));va('#nav',()=>{G.preparerVoix();return guider(r.offre_id)});va('#emb',async()=>{await post('embarquer',{code:$('#cod',f).value.trim(),...await posOuRien()});await re()});va('#arr',()=>arriver(r.offre_id));va('#sim',async()=>{$('#sim',f).textContent='En route…';await demo.simuler(r.id)});
 va('#ret',async()=>{G.preparerVoix();await post('retour',{etape:'depart',...await posOuRien()});await actualiser();await ramener(r)});va('#ren',async()=>{await post('retour',{etape:'rentre',...await posOuRien()});await re()});
 va('#ann',async()=>{await post('annuler');fermer();await actualiser();toast('Rendez-vous annulé.')});$$('[data-ms]',f).forEach(b=>b.onclick=()=>agir(b,async()=>{await post('message',{cle:b.dataset.ms});await re()}));$$('[data-sg]',f).forEach(b=>b.onclick=()=>agir(b,async()=>{await post('signaler',{motif:b.dataset.sg,...await posOuRien()});fermer();toast('Signalement envoyé. Vous ne vous verrez plus dans l’application.')}));
 await tracerRdv(r);
}
// le conducteur voit toute sa tournée ; un passager ne voit que son propre point
const arretsDe=r=>{if(r.role==='passager'||r.statut!=='accepte'&&r.statut!=='a_bord')return[r.rdv];const o={lat:r.depart.lat,lng:r.depart.lng};return S.mes.rdv.filter(x=>x.offre_id===r.offre_id&&x.statut==='accepte').map(x=>x.rdv).sort((a,b)=>M.kmEntre(o,a)-M.kmEntre(o,b))};
const tracerRdv=r=>['refuse','annule'].includes(r.statut)?C.effacerTrace():C.tracer({depart:r.position||r.depart,arrets:r.statut==='a_bord'&&r.role==='passager'?[]:arretsDe(r),mosquee:r.mosquee,position:r.position,marges:marges()});

/* ---------- mosquées ---------- */
function vueMosquees(){const v=$('#v-mosquees'),l=evts();v.innerHTML=`<h1>Mosquées</h1><div id="lm2"></div><h2>Cours et conférences</h2><div class="bloc">${l.length?l.slice(0,15).map(ligneEvt).join(''):VIDE_EVT}</div>`;listeMosquees($('#lm2',v),ficheMosquee);brancherEvts(v)}
async function ficheMosquee(m){
 const s=M.isoJour(new Date(),M.fuseau(m)),v=await M.prochainVendredi(m),[h,j]=[await M.horaires(m,s),await M.jumua(m,v)],l=evts(m.id),im=(S.impact?.mosquees||[]).find(x=>x.id===m.id);
 const f=feuille(esc(m.nom),`<p class="pt">${esc([m.adr,[m.cp,m.ville].filter(Boolean).join(' '),m.reg].filter(Boolean).join(', '))}</p>
 <div class="bloc" style="margin-top:12px"><h3>Jumu'a, ${M.joli(v)}</h3><p style="font-size:24px;font-weight:800;line-height:1.3">${j.heures.length?j.heures.join(' et '):'À confirmer'}</p><p class="pt">${j.note}${j.heures.length?'':`. Dhuhr calculé à ${j.dhuhr}`}${m.releve&&j.heures.length?', relevé le '+M.joli(m.releve,{day:'numeric',month:'long',year:'numeric'}):''}.</p></div>
 <div class="bloc"><h3>Aujourd’hui</h3><div class="heures">${Object.entries(PRI).map(([k,n])=>`<div><small>${n}</small><b>${h[k]}</b></div>`).join('')}</div><p class="pt">${h.officiel?'Horaires publiés par la mosquée sur Mawaqit.':m.src==='mirail'?'Calculés avec la méthode publiée par la mosquée.'+(h.isha<'20:00'?' En hiver, l’Isha y est priée à 20:00.':''):'Horaires calculés, à confirmer avec la mosquée.'}</p></div>
 ${l.length?`<h2>Cours et conférences</h2>${l.map(ligneEvt).join('')}`:''}${m.femmes===true?'<p class="pt" style="margin-top:10px">Espace pour les sœurs : oui</p>':m.femmes===false?'<p class="pt" style="margin-top:10px">Espace pour les sœurs : non, selon la fiche Mawaqit</p>':''}
 ${im?`<p class="info"><b>${pl(im.voitures,'voiture')} en moins</b> autour de cette mosquée grâce au covoiturage.</p>`:''}
 <button class="btn" id="fv">Covoiturer vers cette mosquée</button><button class="btn sec" id="f3">Reconnaître le bâtiment (3D et photos)</button><div class="duo"><button class="btn sec" id="fg">M’y guider</button>${/^https?:\/\//.test(m.site||m.fiche||'')?`<a class="btn sec" target="_blank" rel="noopener" href="${esc(m.site||m.fiche)}">Site internet</a>`:''}</div>${m.src==='osm'?'<p class="pt" style="margin-top:12px">Lieu issu d’OpenStreetMap, à faire confirmer par la mosquée.</p>':''}`);
 $('#fv',f).onclick=()=>{fermer();changer(m)};$('#f3',f).onclick=()=>reconnaitre(m);$('#fg',f).onclick=()=>guiderVers(m);brancherEvts(f);
}

/* ---------- compte et impact ---------- */
const chiffres=i=>`<div class="chiffres"><div><b>${i.voitures}</b><small>voiture${i.voitures>1?'s':''} en moins</small></div><div><b>${i.km}</b><small>km évités</small></div><div><b>${String(i.co2).replace('.',',')}</b><small>kg de CO₂ évités</small></div></div>`;
async function vueCompte(){
 const v=$('#v-compte');try{S.impact=await api('GET','/impact')}catch{}const i=S.impact,m=S.moi;if(S.onglet!=='compte')return;
 v.innerHTML=`<h1>${m?esc(m.prenom+' '+m.nom):'Mon compte'}</h1>${m?`<div class="bloc"><p>${esc(m.tel)}${m.email?'<br>'+esc(m.email):''}</p><p class="pt">${m.genre==='h'?'Frère':'Sœur'}, ${m.verifie?'identité vérifiée':'identité déclarée, pas encore vérifiée'}</p><div class="li" style="margin-top:8px"><span class="pic">${D.voiture}</span><span><b>${m.voiture?esc(m.voiture.modele+', '+m.voiture.couleur):'Pas de voiture'}</b><small>${m.voiture?esc(m.voiture.plaque):'Ajoute-la pour proposer des places'}</small></span><button class="btn sec mini" id="mv">${m.voiture?'Modifier':'Ajouter'}</button></div></div>`:`<div class="bloc"><p>Un compte suffit pour proposer ta voiture ou chercher une place.</p><button class="btn" id="ci1">Créer mon compte</button><button class="btn sec" id="co1">J’ai déjà un compte</button></div>`}
 ${i?`<h2>Moins de voitures, plus de places</h2><div class="bloc">${i.moi?`<h3 style="margin-bottom:8px">Avec toi</h3>${chiffres(i.moi)}<h3 style="margin:18px 0 8px">Tous ensemble</h3>`:''}${chiffres(i.tous)}<p class="pt" style="margin-top:12px">Estimation : chaque personne prise en voiture évite un trajet en voiture seule. Base : 0,214 kg de CO₂ par km (ADEME, impactco2.fr), détour du conducteur déduit.</p></div>`:''}
 <h2>Sécurité</h2><div class="bloc">${CHARTE}</div>${m?`<button class="btn sec" id="dx">Me déconnecter</button><button class="btn err" id="sup">Supprimer mon compte</button>`:''}<p class="pt" style="text-align:center;margin-top:18px">Mosquées : OpenStreetMap, Mawaqit et sites des mosquées.</p>`;
 if(m){$('#mv').onclick=()=>maVoiture();$('#dx').onclick=async()=>{try{await api('POST','/deconnexion')}catch(e){return toast(e.message)}S.moi=null;S.mes={rdv:[],trajets:[]};S.trajets=[];stop();onglets();vueCompte()};$('#sup').onclick=()=>confirmer('Supprimer ton compte ?','Ton profil est effacé tout de suite. Le registre des trajets déjà faits reste conservé 12 mois, par sécurité.','Supprimer mon compte',async()=>{await api('DELETE','/moi');S.moi=null;S.mes={rdv:[],trajets:[]};S.trajets=[];onglets();vueCompte()})}
 else{$('#ci1').onclick=()=>inscription();$('#co1').onclick=()=>connexion()}
}

/* ---------- navigation et actualisation ---------- */
const VUES={trajets:vueTrajets,mosquees:vueMosquees,compte:vueCompte};
function onglets(){const n=S.mes.rdv.filter(r=>vif(r)&&r.a_repondre).length;$('#onglets').innerHTML=[['carte','Carte',I.carte],['trajets','Trajets',D.voiture],['mosquees','Mosquées',D.mosquee],['compte','Compte',I.moi]].map(([k,t,i])=>`<button data-v="${k}" ${k===S.onglet?'aria-current="page"':''}>${i}${t}${k==='trajets'&&n?`<em aria-label="${n} à traiter">${n}</em>`:''}</button>`).join('');$$('#onglets button').forEach(b=>b.onclick=()=>{fermer();onglet(b.dataset.v)})}
function onglet(k){const ch=S.onglet!==k;S.onglet=k;$$('.vue').forEach(v=>v.hidden=v.id!=='v-'+k);onglets();if(k==='carte'){C.redimensionner();if(ch&&$('#feuille').hidden)dessiner()}else VUES[k]()}
let occupe=false;
function pendantGuide(anc){for(const r of S.mes.rdv.filter(r=>r.offre_id===S.guide)){const a=anc.rdv.find(x=>x.id===r.id);if(!a)continue;const n=r.messages.slice(a.messages.length).filter(g=>!g.moi).at(-1);if(n){const t=r.passager.nom.split(' ')[0]+' : '+MESSAGES[n.cle];toast(t);G.dire(t)}if(a.statut==='accepte'&&r.statut==='annule')G.retirer(r.id)}}
async function actualiser(){
 if(!S.moi)return;const anc=S.mes,avant=JSON.stringify(anc);S.mes=await api('GET','/mes');if(S.guide)pendantGuide(anc);const cours=S.mes.trajets.find(t=>t.type==='offre'&&t.statut==='en_route');if(cours&&suivi==null&&!DEMO&&!G.enCours())suivre(cours.id);
 if(JSON.stringify(S.mes)!==avant){onglets();if(S.onglet==='trajets'&&$('#feuille').hidden)vueTrajets()}
 if(S.ouvert?.t==='rdv'){const r=S.mes.rdv.find(x=>x.id===S.ouvert.id);if(r){if(signature(r)!==S.ouvert.sig&&!$('#cod')?.value)await montrerRdv(r,true);else if(r.position)await tracerRdv(r)}}
 else if(S.onglet==='carte'&&$('#feuille').hidden&&!G.enCours())await personnes();
}
const tour=async()=>{if(occupe||document.hidden||!S.moi)return;occupe=true;try{await actualiser()}catch{}occupe=false};
(function boucle(){setTimeout(async()=>{await tour();boucle()},S.mes.rdv.some(r=>r.en_route&&['accepte','a_bord'].includes(r.statut))?5000:15000)})();
addEventListener('demo-change',tour);addEventListener('visibilitychange',tour);

(async()=>{
 try{
  await M.charger(DEMO);const h=/mosquee=([\w-]+)/.exec(location.hash)?.[1];S.mosquee=M.parId(h)||M.parId(garder('mosquee'))||M.parId('mirail');
  await C.initCarte('carte',S.mosquee,garder('fond')||'plan').catch(e=>{console.error(e);$('#carte').innerHTML='<p class="vide" style="padding-top:45%">La carte ne peut pas s’afficher sur cet appareil. Le reste de l’application fonctionne.</p>'});C.surDeplacement(()=>{if(S.onglet==='carte'&&!G.enCours())dessiner()});cote();if(garder('3d')==='1')trois(true);onglets();demo=await initApi(M.MOSQUEES);
  const[a,b]=await Promise.allSettled([api('GET','/moi'),api('GET','/evenements')]);S.moi=a.value?.moi||null;S.evts=b.value?.evenements||[];if(a.reason)toast(a.reason.message);
  await haut();await actualiser();if(h)ficheMosquee(S.mosquee);
  navigator.permissions?.query({name:'geolocation'}).then(async p=>{if(p.state==='granted'&&!h){S.pos=await C.maPosition();if(!garder('mosquee')){const x=M.proches(S.pos)[0];if(x.km<100)changer(x.m)}}}).catch(()=>{});
 }catch(e){console.error(e);$('#haut').innerHTML=`<div class="but" style="padding:16px"><b>L’application n’a pas pu s’ouvrir.</b><p class="pt">${esc(e.message)}</p><button class="btn" onclick="location.reload()">Réessayer</button></div>`}
 if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
