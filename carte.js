/* Carte, repères et itinéraires. L = Leaflet (lib/leaflet.js). */
const L=window.L;
const S=(d,x='')=>`<svg viewBox="0 0 24 24" aria-hidden="true" ${x}>${d}</svg>`;
export const DESSIN={
 voiture:S('<path d="M5.2 10.2 6.9 5.9A2.4 2.4 0 0 1 9.1 4.4h5.8a2.4 2.4 0 0 1 2.2 1.5l1.7 4.3a2.7 2.7 0 0 1 1.7 2.5v4.6a.8.8 0 0 1-.8.8h-.5v.9a1.2 1.2 0 0 1-1.2 1.2h-.6a1.2 1.2 0 0 1-1.2-1.2v-.9H7.8v.9A1.2 1.2 0 0 1 6.6 20.200H6a1.2 1.2 0 0 1-1.200-1.200v-.9h-.5a.8.8 0 0 1-.8-.8v-4.600a2.700 2.700 0 0 1 1.700-2.500ZM7.400 10h9.200l-1.300-3.300a.7.7 0 0 0-.7-.4H9.400a.7.7 0 0 0-.7.4L7.400 10Zm-.4 5.400a1.200 1.200 0 1 0 0-2.400 1.200 1.200 0 0 0 0 2.400Zm10 0a1.200 1.200 0 1 0 0-2.400 1.200 1.200 0 0 0 0 2.400Z" fill="currentColor" fill-rule="evenodd"/>'),
 personne:S('<circle cx="10" cy="6.300" r="3.400" fill="currentColor"/><path d="M3.500 21.200v-2.700c0-3.700 2.900-6.700 6.500-6.700s6.500 3 6.500 6.700v2.700Z" fill="currentColor"/><path d="m14.800 15.300 5-11.300" stroke="currentColor" stroke-width="3.100" stroke-linecap="round"/>'),
 mosquee:S('<path d="M12 2.200v1.900M4.500 20.500v-9M19.500 20.500v-9" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/><path d="M6.800 20.500V13c0-3.400 3-4.300 5.200-7.400 2.200 3.100 5.200 4 5.200 7.400v7.500h-3.100v-3.300a2.100 2.100 0 0 0-4.200 0v3.300H6.800Z" fill="currentColor"/>')};
export let carte;let couMosq,couPers,couTrace;
export function initCarte(el,centre){
 carte=L.map(el,{zoomControl:false,attributionControl:true,tap:false}).setView([centre.lat,centre.lng],12);
 carte.attributionControl.setPrefix(false);
 L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · itinéraires IGN'}).addTo(carte);
 couMosq=L.layerGroup().addTo(carte);couTrace=L.layerGroup().addTo(carte);couPers=L.layerGroup().addTo(carte);
}
const icone=(cls,html,t)=>L.divIcon({className:'rep '+cls,html,iconSize:[t,t],iconAnchor:[t/2,t/2]});
export function dessinerMosquees(liste,choisie,clic){
 couMosq.clearLayers();const z=carte.getZoom(),b=carte.getBounds().pad(.15);
 const vues=liste.filter(m=>m.id===choisie?.id||b.contains([m.lat,m.lng]));
 for(const m of vues){
  if(m.id===choisie?.id)L.marker([m.lat,m.lng],{icon:icone('r-mosq choisie',DESSIN.mosquee,46),title:m.nom,alt:m.nom,zIndexOffset:500}).on('click',()=>clic(m)).addTo(couMosq);
  else if(z>=11&&vues.length<150)L.marker([m.lat,m.lng],{icon:icone('r-mosq',DESSIN.mosquee,30),title:m.nom,alt:m.nom}).on('click',()=>clic(m)).addTo(couMosq);
  else L.circleMarker([m.lat,m.lng],{radius:4,weight:1.5,color:'#fff',fillColor:'#14181A',fillOpacity:.85}).on('click',()=>{carte.setView([m.lat,m.lng],13);clic(m)}).addTo(couMosq);
 }
}
export function dessinerPersonnes(trajets,clic){
 couPers.clearLayers();
 for(const t of trajets){const o=t.type==='offre',nom=t.qui+(o?' a une voiture, '+t.libres+' place'+(t.libres>1?'s':''):' cherche une place');
  L.marker([t.lat,t.lng],{icon:icone(o?'r-offre':'r-demande',(o?DESSIN.voiture:DESSIN.personne)+`<b>${o?t.libres:t.libres>1?t.libres:''}</b>`,44),title:nom,alt:nom,zIndexOffset:800}).on('click',()=>clic(t)).addTo(couPers)}
}
export const cacherPersonnes=()=>couPers.clearLayers();
export const effacerTrace=()=>couTrace.clearLayers();
/* points : [{lat,lng}] -> {coords:[[lat,lng]], min, km, reel}. IGN d'abord, OSRM en secours, ligne droite sinon. */
const memo=new Map();
export async function itineraire(pts){
 const cle=pts.map(p=>p.lat.toFixed(5)+','+p.lng.toFixed(5)).join('|');if(memo.has(cle))return memo.get(cle);
 const c=pts.map(p=>p.lng.toFixed(6)+','+p.lat.toFixed(6));let r;
 try{const q=new URLSearchParams({resource:'bdtopo-osrm',start:c[0],end:c.at(-1),profile:'car',optimization:'fastest',geometryFormat:'geojson',getSteps:'false',timeUnit:'second',distanceUnit:'meter'});if(c.length>2)q.set('intermediates',c.slice(1,-1).join('|'));
  const x=await fetch('https://data.geopf.fr/navigation/itineraire?'+q,{signal:AbortSignal.timeout(8000)});if(!x.ok)throw 0;const j=await x.json();r={coords:j.geometry.coordinates.map(a=>[a[1],a[0]]),min:j.duration/60,km:j.distance/1000,reel:true}}
 catch{try{const x=await fetch('https://router.project-osrm.org/route/v1/driving/'+c.join(';')+'?overview=full&geometries=geojson',{signal:AbortSignal.timeout(8000)});const j=(await x.json()).routes[0];r={coords:j.geometry.coordinates.map(a=>[a[1],a[0]]),min:j.duration/60,km:j.distance/1000,reel:true}}
  catch{let km=0;for(let i=1;i<pts.length;i++)km+=L.latLng(pts[i-1]).distanceTo(pts[i])/1000*1.3;return{coords:pts.map(p=>[p.lat,p.lng]),min:km*2,km,reel:false}}}
 memo.set(cle,r);return r;
}
const proche=(co,p)=>{let k=0,d=1e18;co.forEach((c,i)=>{const e=(c[0]-p.lat)**2+((c[1]-p.lng)*.72)**2;if(e<d){d=e;k=i}});return k};
/* Trace le parcours : tirets orange = le conducteur va chercher ; trait vert = ils roulent ensemble. */
export async function tracer({depart,arrets=[],mosquee,position,marges}){
 const r=await itineraire([depart,...arrets,mosquee]);couTrace.clearLayers();
 const k=arrets.length?proche(r.coords,arrets[0]):0,va=r.coords.slice(0,k+1),ens=r.coords.slice(k);
 const li=(c,o)=>c.length>1&&L.polyline(c,{lineCap:'round',lineJoin:'round',interactive:false,...o}).addTo(couTrace);
 li(r.coords,{color:'#fff',weight:10,opacity:.9});li(va,{color:'#B45309',weight:5,dashArray:'2 9'});li(ens,{color:'#09705F',weight:6});
 const mk=(p,cls,d,t,titre)=>L.marker([p.lat,p.lng],{icon:icone(cls,d,t),title:titre,alt:titre,zIndexOffset:900}).addTo(couTrace);
 mk(position||depart,'r-offre'+(position?' direct':''),DESSIN.voiture,44,position?'Voiture en direct':'Départ de la voiture');
 for(const a of arrets)mk(a,'r-demande',DESSIN.personne,44,'Point de rendez-vous');
 carte.fitBounds(L.latLngBounds(r.coords).pad(.05),{paddingTopLeft:[30,marges?.haut??90],paddingBottomRight:[30,marges?.bas??60],maxZoom:15,animate:!matchMedia('(prefers-reduced-motion: reduce)').matches});
 return r;
}
/* adresses : géocodeur public de l'IGN */
const resu=f=>({lat:f.geometry.coordinates[1],lng:f.geometry.coordinates[0],lieu:f.properties.label.slice(0,160),zone:((f.properties.postcode||'')+' '+(f.properties.city||'')).trim().slice(0,80)||'Quartier non précisé'});
export async function chercherAdresse(q,p){const u=new URLSearchParams({q,limit:5,autocomplete:1});if(p){u.set('lat',p.lat);u.set('lon',p.lng)}const r=await fetch('https://data.geopf.fr/geocodage/search?'+u,{signal:AbortSignal.timeout(7000)});if(!r.ok)throw 0;return(await r.json()).features.map(resu)}
export async function adresseDe(p){try{const r=await fetch(`https://data.geopf.fr/geocodage/reverse?lat=${p.lat}&lon=${p.lng}&limit=1`,{signal:AbortSignal.timeout(7000)});const f=(await r.json()).features[0];if(f)return{...resu(f),lat:p.lat,lng:p.lng}}catch{}return{...p,lieu:'Point choisi sur la carte',zone:'Quartier non précisé'}}
export const maPosition=()=>new Promise((o,n)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>o({lat:p.coords.latitude,lng:p.coords.longitude}),e=>n(Error(e.code===1?'Position refusée. Autorise-la dans ton navigateur, ou tape une adresse.':'Position introuvable. Tape une adresse.')),{enableHighAccuracy:true,timeout:12000,maximumAge:30000}):n(Error('Ce téléphone ne donne pas sa position.')));
