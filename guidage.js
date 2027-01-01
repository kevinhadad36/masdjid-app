/* Guidage dans l'appli : prochain virage, voix en français, carte qui suit la voiture, recalcul si on quitte la route. */
import*as C from'./carte.js';
import{guidee,metres}from'./itineraires.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const F=(d,x='')=>`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}${x}</svg>`;
const mir=s=>s.replace('<svg ','<svg style="transform:scaleX(-1)" ');
const DR=F('<path d="M12 42V24a8 8 0 0 1 8-8h18M28 6l10 10-10 10"/>'),LD=F('<path d="M18 42V28L34 12M20 10h15v15"/>'),SD=F('<path d="M14 42V10l18 22M34 18v15H19"/>'),TT=F('<path d="M24 42V8M13 19 24 8l11 11"/>'),UD=F('<path d="M34 42V18a10 10 0 0 0-20 0v14M5 24l9 9 9-9"/>'),FIN=F('<path d="M12 43V7h24l-6 9 6 9H12"/>');
const rond=n=>F('<circle cx="24" cy="24" r="13"/><path d="M24 46v-9M37 14l6-6M34 6h10v10"/>',n?`<text x="24" y="30" text-anchor="middle" font-size="17" font-weight="800" fill="currentColor" stroke="none" font-family="Nunito Sans,sans-serif">${n}</text>`:'');
const fleche=m=>!m?TT:[10,11,18,20].includes(m.type)?(m.type===10?DR:m.type===11?SD:LD):[15,14].includes(m.type)?(m.type===15?mir(DR):mir(SD)):[9,23,37].includes(m.type)?LD:[16,19,21,24,38].includes(m.type)?mir(LD):m.type===12?UD:m.type===13?mir(UD):[26,27].includes(m.type)?rond(m.sortie):m.type>=4&&m.type<=6?FIN:TT;
const dist=d=>d<25?'maintenant':d<1000?Math.round(d/(d<200?10:50))*(d<200?10:50)+' m':(d/1000).toFixed(d<10000?1:0).replace('.',',')+' km',ditDist=d=>d<1000?Math.round(d/50)*50+' mètres':d<1500?'un kilomètre':(d/1000).toFixed(1).replace('.',',').replace(',0','')+' kilomètres';
/* ---- voix ---- */
let muet=false;try{muet=localStorage.getItem('masdjid-muet')==='1'}catch{}
export const journalVoix=[]; // ce qui a été dit (sert aussi aux tests)
export function dire(t,vite){if(!t||muet)return;journalVoix.push(t);const s=window.speechSynthesis;if(!s)return;if(vite)s.cancel();const u=new SpeechSynthesisUtterance(t.replace(/\bA (\d)/g,'A$1'));u.lang='fr-FR';const v=s.getVoices().find(v=>/^fr[-_]FR/i.test(v.lang))||s.getVoices().find(v=>/^fr/i.test(v.lang));if(v)u.voice=v;u.rate=1.02;s.speak(u)}
/* à appeler dans le toucher du bouton : les téléphones n'autorisent la voix qu'à ce moment-là */
export const preparerVoix=()=>{try{window.speechSynthesis?.speak(new SpeechSynthesisUtterance(' '))}catch{}};
let G=null;
export const enCours=()=>!!G;
/* arrets : [{lat,lng,nom,type:'passager'|'mosquee'|'lieu',id}] ; surArrivee(arret,suite) affiche les boutons ; surPos(p) partage la position */
export async function demarrer({arrets,depart,surArrivee,surPos,surQuitter,simulable}){
 arreter(true);const z=document.getElementById('guide'),g=G={arrets:[...arrets],i:0,surArrivee,surPos,surQuitter,suit:true,hors:0,dits:{},cap:null,calc:false,t0:0};z.hidden=false;document.getElementById('app').classList.add('guidage');C.cacherPersonnes();C.effacerTrace();C.redimensionner();C.vue3d(true,false);
 z.innerHTML=`<div class="g-haut" aria-live="off"><div class="g-fl">${TT}</div><div class="g-tx"><b id="gd">Recherche de ta position…</b><span id="gt"></span></div><div id="gp" hidden></div></div><button class="g-rond" id="gc" hidden>Recentrer</button><div class="g-vit" id="gv" hidden><b>0</b>km/h</div>
 <div class="g-bas"><button id="gm" class="ferme" aria-label="Couper ou remettre la voix"></button><div><b id="gh">--:--</b><small id="gr"></small></div>${simulable?'<button class="btn sec mini" id="gs">Simuler</button>':''}<button class="btn mini" id="gq" style="background:#B42318">Quitter</button></div><div id="ga" class="g-carte" hidden></div>`;
 const q=s=>z.querySelector(s),son=()=>{q('#gm').innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500Z" fill="currentColor"/>${muet?'<path d="m16 9.500 5 5m0-5-5 5"/>':'<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'}</svg>`;q('#gm').setAttribute('aria-pressed',String(muet))};son();
 q('#gm').onclick=()=>{muet=!muet;try{localStorage.setItem('masdjid-muet',muet?'1':'0')}catch{}if(muet)window.speechSynthesis?.cancel();son()};q('#gq').onclick=()=>{const f=g.surQuitter;arreter();f?.()};
 q('#gc').onclick=()=>{g.suit=true;q('#gc').hidden=true;if(g.der)camera(g)};g.libre=()=>{if(G===g){g.suit=false;q('#gc').hidden=false}};C.carte?.on('dragstart',g.libre);
 g.gestes=e=>e.originalEvent&&g.libre();C.carte?.on('zoomstart',g.gestes);if(simulable)q('#gs').onclick=()=>simuler(g);
 const ecran=()=>navigator.wakeLock?.request('screen').then(w=>g.eveil=w).catch(()=>{});ecran();g.revenir=()=>{if(!document.hidden)ecran()};document.addEventListener('visibilitychange',g.revenir);
 if(navigator.geolocation)g.suivi=navigator.geolocation.watchPosition(p=>!g.sim&&recu(g,{lat:p.coords.latitude,lng:p.coords.longitude,prec:p.coords.accuracy,v:p.coords.speed,cap:p.coords.heading}),e=>{if(!g.der)q('#gd').textContent=e.code===1?'Position refusée':'GPS introuvable',q('#gt').textContent=e.code===1?'Autorise la position pour être guidé.':'Va dans un endroit dégagé.'},{enableHighAccuracy:true,maximumAge:1000,timeout:20000});
 g.q=q;if(depart?.lat!=null)recu(g,{lat:depart.lat,lng:depart.lng,prec:20,v:0,cap:null}); // position déjà connue : on n'attend pas le prochain signal
 return g;
}
export function arreter(garder){const g=G;if(!g)return;G=null;if(g.suivi!=null)navigator.geolocation.clearWatch(g.suivi);clearInterval(g.sim);g.eveil?.release?.();document.removeEventListener('visibilitychange',g.revenir);C.carte?.off('dragstart',g.libre);C.carte?.off('zoomstart',g.gestes);window.speechSynthesis?.cancel();C.retirerVoiture();C.effacerTrace();
 if(garder)return;document.getElementById('guide').hidden=true;document.getElementById('app').classList.remove('guidage');C.redimensionner();C.vue3d(C.etat.voulu3d||false,false);C.finCameraNav()}
/* un passager annule : on l'enlève de la tournée */
export function retirer(id){const g=G;if(!g)return;const k=g.arrets.findIndex((a,i)=>i>=g.i&&a.id===id);if(k<0)return;g.arrets.splice(k,1);dire('Un rendez-vous est annulé. Je recalcule.',true);if(k===g.i){g.pause=false;g.q('#ga').hidden=true;g.r=null;if(g.der)calculer(g)}}
async function calculer(g,recalc){
 if(g.calc)return;g.calc=true;g.t0=Date.now();const a=g.arrets[g.i];
 try{const r=await guidee(g.der,a,g.der.v>2?g.cap:null);if(G!==g||g.arrets[g.i]!==a)return;g.r=r;g.k=0;g.hors=0;g.dits={};C.traceNav(r.pts);if(!recalc)dire((a.type==='passager'?'On va chercher '+a.nom.split(' ')[0]:'En route vers '+a.nom)+', '+ditDist(r.long)+'.')
  const m=r.man[0];if(m&&!recalc)dire(m.voix);if(!recalc)C.marquerArrets(g.arrets.slice(g.i));recu(g,{...g.der})}
 catch(e){if(G===g){g.q('#gd').textContent='Pas d’itinéraire';g.q('#gt').textContent=e.message||'Vérifie ton réseau. Nouvel essai dans un instant.'}}finally{g.calc=false}
}
/* place la voiture sur la route : distance parcourue et écart */
function projeter(r,p,k){const c=Math.cos(p.lat*Math.PI/180),M=111320;let b={d:1e9};const essai=(i0,i1)=>{for(let i=Math.max(0,i0);i<Math.min(r.pts.length-1,i1);i++){const[a1,a2]=r.pts[i],[b1,b2]=r.pts[i+1],x=(b2-a2)*c*M,y=(b1-a1)*M,u=(p.lng-a2)*c*M,v=(p.lat-a1)*M,n=x*x+y*y,t=n?Math.max(0,Math.min(1,(u*x+v*y)/n)):0,d=Math.hypot(u-t*x,v-t*y);if(d<b.d-.01)b={d,k:i,fait:r.cum[i]+t*(r.cum[i+1]-r.cum[i]),lat:a1+t*(b1-a1),lng:a2+t*(b2-a2),cap:(Math.atan2(x,y)*180/Math.PI+360)%360}}};essai(k-3,k+90);if(b.d>45)essai(0,r.pts.length);return b}
function recu(g,p){
 if(G!==g||(p.prec>150&&g.der))return;p.v=p.v??(g.der?Math.min(45,metres(g.der,p)/Math.max(1,(Date.now()-g.der.le)/1000)):0);p.le=Date.now();if(p.cap!=null&&p.v>1.5&&!isNaN(p.cap))g.cap=p.cap;g.der=p;g.surPos?.(p);
 const vt=g.q('#gv');vt.hidden=p.v<1;vt.querySelector('b').textContent=Math.round(p.v*3.6);
 if(!g.r){calculer(g);return}if(g.pause)return;
 const a=g.arrets[g.i],s=projeter(g.r,p,g.k),seuil=Math.max(40,Math.min(90,(p.prec||10)*1.5));
 if(s.d>seuil){g.hors++;g.lieu={...p,cap:g.cap??0};if(g.hors>=3&&!g.calc&&Date.now()-g.t0>7000){g.q('#gd').textContent='Nouvel itinéraire…';dire('Je recalcule.',true);calculer(g,true)}}
 else{g.hors=0;g.k=s.k;g.fait=s.fait;const loin=projeter(g.r,p,s.k);g.cap=loin.cap;g.lieu={lat:s.lat,lng:s.lng,cap:loin.cap}}
 C.voiture(g.lieu,g.lieu.cap);camera(g);afficher(g);
 if(metres(p,a)<30||(g.hors===0&&g.r.long-g.fait<22))arrive(g);
}
const camera=g=>{if(g.suit&&g.lieu)C.cameraNav(g.lieu,g.lieu.cap,g.der.v>20?16:g.der.v>10?16.8:17.5)};
function afficher(g){
 const r=g.r,f=g.fait||0,n=r.man.findIndex(m=>m.type>3&&r.cum[m.i]>f+4),m=r.man[n],d=m?r.cum[m.i]-f:r.long-f,v=Math.max(g.der.v||0,4),a=g.arrets[g.i];
 g.q('.g-fl').innerHTML=fleche(m);g.q('#gd').textContent=dist(d);g.q('#gt').textContent=m?(m.type>=4&&m.type<=6?a.nom:m.rue||m.texte):'Suis le tracé bleu';
 const s=r.man[n+1],pt=g.q('#gp');pt.hidden=!(s&&m&&r.cum[s.i]-r.cum[m.i]<160&&![27].includes(s.type));if(!pt.hidden)pt.innerHTML='puis '+fleche(s);
 let sec=r.sec*(1-f/r.long);if(m&&n>0){sec=0;for(let i=n;i<r.man.length;i++)sec+=r.man[i].sec;const deb=r.cum[r.man[n-1].i],l=r.cum[m.i]-deb;sec+=r.man[n-1].sec*(l?d/l:0)}
 g.q('#gh').textContent=new Date(Date.now()+sec*1000).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});g.q('#gr').textContent=`${Math.max(1,Math.round(sec/60))} min, ${dist(Math.max(25,r.long-f))}`;
 if(!m||m.type===27)return;const t=g.dits[n]??={},pres=Math.max(45,v*7),loin=Math.max(280,v*24);
 if(d<=pres&&!t.b){t.b=t.a=true;dire(m.voix,true)}else if(d<=loin&&d>pres*1.8&&!t.a){t.a=true;dire(`Dans ${ditDist(d)}, ${m.alerte.charAt(0).toLowerCase()+m.alerte.slice(1)}`)}
}
function arrive(g){
 g.pause=true;const a=g.arrets[g.i],z=g.q('#ga');dire(a.type==='passager'?`Tu es au point de rendez-vous. ${a.nom.split(' ')[0]} doit te donner son code.`:'Tu es arrivé. '+a.nom+'.',true);g.q('#gd').textContent='Arrivé';g.q('#gt').textContent=a.nom;g.q('.g-fl').innerHTML=FIN;g.q('#gp').hidden=true;clearInterval(g.sim);g.sim=null;if(a.type==='mosquee'&&a.id)C.montrerMosquee(a.id);
 z.hidden=false;g.surArrivee(a,z,()=>{z.hidden=true;z.innerHTML='';g.i++;if(g.i>=g.arrets.length)return arreter();g.pause=false;g.r=null;g.fait=0;calculer(g)});
}
/* démo : fait avancer la voiture sur la route, en accéléré */
function simuler(g){if(g.sim||!g.r||g.pause)return;let f=g.fait||0;const r=g.r,pas=Math.max(14,Math.min(110,r.long/32));g.sim=setInterval(()=>{if(G!==g||g.pause||g.r!==r){clearInterval(g.sim);g.sim=null;return}f=Math.min(r.long,f+pas);let i=r.cum.findIndex(c=>c>=f);i=Math.max(1,i);const t=(f-r.cum[i-1])/(r.cum[i]-r.cum[i-1]||1),a=r.pts[i-1],b=r.pts[i];recu(g,{lat:a[0]+(b[0]-a[0])*t,lng:a[1]+(b[1]-a[1])*t,prec:5,v:13,cap:null})},550)}
