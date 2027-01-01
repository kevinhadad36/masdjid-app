/* Itinéraires, adresses et position. Services publics ou libres, sans clé. */
import{distKm}from'./coeur.js';
export const metres=(a,b)=>distKm(a.lat,a.lng,b.lat,b.lng)*1000;
/* points : [{lat,lng}] -> {coords:[[lat,lng]], min, km, reel}. IGN d'abord, OSRM en secours, ligne droite sinon. */
const memo=new Map();
export async function itineraire(pts){
 const cle=pts.map(p=>p.lat.toFixed(5)+','+p.lng.toFixed(5)).join('|');if(memo.has(cle))return memo.get(cle);
 const c=pts.map(p=>p.lng.toFixed(6)+','+p.lat.toFixed(6));let r;
 try{const q=new URLSearchParams({resource:'bdtopo-osrm',start:c[0],end:c.at(-1),profile:'car',optimization:'fastest',geometryFormat:'geojson',getSteps:'false',timeUnit:'second',distanceUnit:'meter'});if(c.length>2)q.set('intermediates',c.slice(1,-1).join('|'));
  const x=await fetch('https://data.geopf.fr/navigation/itineraire?'+q,{signal:AbortSignal.timeout(8000)});if(!x.ok)throw 0;const j=await x.json();r={coords:j.geometry.coordinates.map(a=>[a[1],a[0]]),min:j.duration/60,km:j.distance/1000,reel:true}}
 catch{try{const x=await fetch('https://router.project-osrm.org/route/v1/driving/'+c.join(';')+'?overview=full&geometries=geojson',{signal:AbortSignal.timeout(8000)});const j=(await x.json()).routes[0];r={coords:j.geometry.coordinates.map(a=>[a[1],a[0]]),min:j.duration/60,km:j.distance/1000,reel:true}}
  catch{let km=0;for(let i=1;i<pts.length;i++)km+=metres(pts[i-1],pts[i])/1000*1.3;return{coords:pts.map(p=>[p.lat,p.lng]),min:km*2,km,reel:false}}}
 memo.set(cle,r);return r;
}
// l'appli tutoie : les phrases du service vouvoient
const TU={Tournez:'Tourne',Serrez:'Serre',Prenez:'Prends',Entrez:'Entre',Continuez:'Continue',Conduisez:'Roule',Gardez:'Garde',Quittez:'Quitte',Faites:'Fais',Restez:'Reste',Rejoignez:'Rejoins',Montez:'Monte',Descendez:'Descends',Votre:'Ta',Vous:'Tu'};
const tu=s=>s&&s.replace(/\p{L}+/gu,(m,i)=>{const k=m[0].toUpperCase()+m.slice(1),v=TU[k];if(!v)return m;return m[0]===k[0]&&!/Ensuite, $/.test(s.slice(0,i))?v:v.toLowerCase()}).replace(/Tu êtes arrivé/g,'Tu es arrivé').replace(/tu êtes/gi,'tu es');
function decoder(s){const o=[];let i=0,a=0,b=0;const n=()=>{let r=0,d=0,c;do{c=s.charCodeAt(i++)-63;r|=(c&31)<<d;d+=5}while(c>=32);return r&1?~(r>>1):r>>1};while(i<s.length){a+=n();b+=n();o.push([a/1e6,b/1e6])}return o}
/* Itinéraire avec instructions en français (Valhalla, serveur libre FOSSGIS). Secours : le tracé seul, sans instructions. */
export async function guidee(de,vers,cap){
 let pts,man=[],sec;
 try{const d={lat:de.lat,lon:de.lng};if(cap!=null){d.heading=Math.round(cap)%360;d.heading_tolerance=60}
  const x=await fetch('https://valhalla1.openstreetmap.de/route?json='+encodeURIComponent(JSON.stringify({locations:[d,{lat:vers.lat,lon:vers.lng}],costing:'auto',directions_options:{language:'fr-FR',units:'kilometers'}})),{signal:AbortSignal.timeout(9000)});if(!x.ok)throw 0;
  const l=(await x.json()).trip.legs[0];pts=decoder(l.shape);sec=l.summary.time;man=l.maneuvers.map(m=>({i:m.begin_shape_index,type:m.type,sec:m.time,texte:tu(m.instruction),alerte:tu(m.verbal_transition_alert_instruction||m.instruction),voix:tu(m.verbal_pre_transition_instruction||m.instruction),rue:(m.street_names||m.begin_street_names||[]).slice(0,2).join(' / '),sortie:m.roundabout_exit_count||0}))
  // « continue tout droit » n'est pas une consigne utile : on la fond dans la précédente
  .reduce((o,m)=>{if((m.type===7||m.type===8)&&o.length)o.at(-1).sec+=m.sec;else o.push(m);return o},[])}
 catch{const r=await itineraire([de,vers]);if(!r.reel)throw Error('Itinéraire impossible sans réseau.');pts=r.coords;sec=r.min*60}
 const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+metres({lat:pts[i-1][0],lng:pts[i-1][1]},{lat:pts[i][0],lng:pts[i][1]}));
 return{pts,cum,man,sec,long:cum.at(-1)};
}
/* adresses : géocodeur public de l'IGN */
const resu=f=>({lat:f.geometry.coordinates[1],lng:f.geometry.coordinates[0],lieu:f.properties.label.slice(0,160),zone:((f.properties.postcode||'')+' '+(f.properties.city||'')).trim().slice(0,80)||'Quartier non précisé'});
export async function chercherAdresse(q,p){const u=new URLSearchParams({q,limit:5,autocomplete:1});if(p){u.set('lat',p.lat);u.set('lon',p.lng)}const r=await fetch('https://data.geopf.fr/geocodage/search?'+u,{signal:AbortSignal.timeout(7000)});if(!r.ok)throw 0;return(await r.json()).features.map(resu)}
export async function adresseDe(p){try{const r=await fetch(`https://data.geopf.fr/geocodage/reverse?lat=${p.lat}&lon=${p.lng}&limit=1`,{signal:AbortSignal.timeout(7000)});const f=(await r.json()).features[0];if(f)return{...resu(f),lat:p.lat,lng:p.lng}}catch{}return{...p,lieu:'Point choisi sur la carte',zone:'Quartier non précisé'}}
export const maPosition=()=>new Promise((o,n)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>o({lat:p.coords.latitude,lng:p.coords.longitude}),e=>n(Error(e.code===1?'Position refusée. Autorise-la dans ton navigateur, ou tape une adresse.':'Position introuvable. Tape une adresse.')),{enableHighAccuracy:true,timeout:12000,maximumAge:30000}):n(Error('Ce téléphone ne donne pas sa position.')));
