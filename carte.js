/* Carte (MapLibre) : trois fonds comme sur Google Maps (plan, satellite, relief), vue 3D, repères et tracés. */
import*as ML from'./lib/maplibre-gl.mjs';
import{itineraire,metres}from'./itineraires.js';
export*from'./itineraires.js';
const S=(d,x='')=>`<svg viewBox="0 0 24 24" aria-hidden="true" ${x}>${d}</svg>`;
export const DESSIN={
 voiture:S('<path d="M5.2 10.2 6.9 5.9A2.4 2.4 0 0 1 9.1 4.4h5.8a2.4 2.4 0 0 1 2.2 1.5l1.7 4.3a2.7 2.7 0 0 1 1.7 2.5v4.6a.8.8 0 0 1-.8.8h-.5v.9a1.2 1.2 0 0 1-1.2 1.2h-.6a1.2 1.2 0 0 1-1.2-1.2v-.9H7.8v.9A1.2 1.2 0 0 1 6.6 20.200H6a1.2 1.2 0 0 1-1.200-1.200v-.9h-.5a.8.8 0 0 1-.8-.8v-4.600a2.700 2.700 0 0 1 1.700-2.500ZM7.400 10h9.200l-1.300-3.300a.7.7 0 0 0-.7-.4H9.400a.7.7 0 0 0-.7.4L7.400 10Zm-.4 5.400a1.200 1.200 0 1 0 0-2.400 1.200 1.200 0 0 0 0 2.400Zm10 0a1.200 1.200 0 1 0 0-2.400 1.200 1.200 0 0 0 0 2.400Z" fill="currentColor" fill-rule="evenodd"/>'),
 personne:S('<circle cx="10" cy="6.300" r="3.400" fill="currentColor"/><path d="M3.500 21.200v-2.700c0-3.700 2.900-6.700 6.500-6.700s6.500 3 6.500 6.700v2.700Z" fill="currentColor"/><path d="m14.800 15.300 5-11.300" stroke="currentColor" stroke-width="3.100" stroke-linecap="round"/>'),
 mosquee:S('<path d="M12 2.200v1.900M4.500 20.500v-9M19.500 20.500v-9" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/><path d="M6.800 20.500V13c0-3.400 3-4.300 5.200-7.400 2.200 3.100 5.200 4 5.200 7.400v7.500h-3.100v-3.300a2.100 2.100 0 0 0-4.200 0v3.300H6.800Z" fill="currentColor"/>')};
export let carte=null;let el,pers=[],traces=[],mosq=new Map(),relief3d=false;
export const etat={fond:'plan',trois:false};
const VERT='#0B8A73',VIDE={type:'FeatureCollection',features:[]},calme=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const ORTHO='https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/jpeg&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';
/* Carte de nuit : sol foncé, rues plus claires que le sol, noms clairs. */
const sombre=()=>matchMedia('(prefers-color-scheme:dark)').matches;
function deNuit(L){const x=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),lire=c=>{x.clearRect(0,0,1,1);x.fillStyle='#010203';x.fillStyle=c;x.fillRect(0,0,1,1);const[r,g,b,a]=x.getImageData(0,0,1,1).data;return[r/255,g/255,b/255,a/255]};
 const tsl=([r,g,b])=>{const M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m,l=(M+m)/2,s=d?d/(1-Math.abs(2*l-1)):0,h=!d?0:M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4;return[h*60,s,l]};
 const coul=/^(#[0-9a-f]{3,8}|(rgb|hsl)a?\(.*\)|white|black)$/i;
 for(const l of L){if(/shield/.test(l.id)||!l.paint)continue;const route=l['source-layer']==='transportation',bord=/casing|hatching/.test(l.id),eau=/water/.test(l.id),grand=/motorway|trunk/.test(l.id);
  const f=(c,cle)=>{const v=lire(c),[h,s,li]=tsl(v);let H=h,S=s*.45,N;if(l.type==='symbol'){if(/halo/.test(cle)){H=210;S=.15;N=.09}else N=.8}else if(route){H=grand?36:212;S=grand?.4:.13;N=bord?.1:grand?.47:.4}else if(eau){H=212;S=.5;N=.25}else{N=l.type==='background'?.125:.13+(1-li)*.18;if(s<.35||h<70&&h>10){H=212;S=.12}}
   return`hsla(${H.toFixed(0)},${(S*100).toFixed(0)}%,${(N*100).toFixed(0)}%,${v[3].toFixed(2)})`};
  const va=(o,cle)=>typeof o==='string'?coul.test(o)?f(o,cle):o:Array.isArray(o)?o.map(y=>va(y,cle)):o&&typeof o==='object'?Object.fromEntries(Object.entries(o).map(([k,y])=>[k,va(y,cle)])):o;
  for(const k in l.paint)if(/color/.test(k))l.paint[k]=va(l.paint[k],k);if(l.type==='symbol'&&l.paint['text-color']==null&&l.layout?.['text-field'])l.paint['text-color']='hsl(210,12%,80%)'}}
export async function initCarte(id,centre,fond='plan'){
 el=document.getElementById(id);const st=JSON.parse((await(await fetch('donnees/style-plan.json')).text()).replace(/"name_en"|"name:en"/g,'"name:fr"')),L=st.layers,nuit=sombre();if(nuit)deNuit(L);
 st.sources={...st.sources,ortho:{type:'raster',tiles:[ORTHO],tileSize:256,maxzoom:19,attribution:'Photos aériennes © IGN'},
  mnt:{type:'raster-dem',tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],encoding:'terrarium',tileSize:256,maxzoom:14,attribution:'Relief : Terrain Tiles'},
  batiments:{type:'geojson',data:VIDE},parts:{type:'geojson',data:VIDE},trace:{type:'geojson',data:VIDE},points:{type:'geojson',data:VIDE}};
 const bat=L.splice(L.findIndex(l=>l.id==='building-3d'),1)[0];bat.minzoom=14;bat.layout={visibility:'none'};
 bat.paint={'fill-extrusion-color':['interpolate',['linear'],['coalesce',['get','render_height'],5],0,nuit?'#4A525C':'#E9E5DC',40,nuit?'#626B76':'#CFCBC2'],'fill-extrusion-height':['coalesce',['get','render_height'],5],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':.88};
 L.splice(L.findIndex(l=>l['source-layer']==='transportation'),0,{id:'relief',type:'hillshade',source:'mnt',layout:{visibility:'none'},paint:{'hillshade-exaggeration':1,'hillshade-shadow-color':nuit?'#05080B':'#4A4032','hillshade-highlight-color':nuit?'#6B7885':'#FFF8E8'}});
 const coul=['match',['get','s'],'probable','#5FA897',VERT],trait=(id,f,p,o={})=>({id,type:'line',source:'trace',filter:f,layout:{'line-cap':'round','line-join':'round',...o},paint:p});
 L.splice(L.findIndex(l=>l.id==='waterway_line_label'),0,{id:'ortho',type:'raster',source:'ortho',layout:{visibility:'none'},paint:{'raster-brightness-min':['interpolate',['linear'],['zoom'],11,.16,15,0],'raster-saturation':.08}},
  {id:'mosq-2d',type:'fill',source:'batiments',minzoom:14,paint:{'fill-color':coul,'fill-opacity':.55,'fill-outline-color':'#07594C'}},bat,
  {id:'mosq-3d',type:'fill-extrusion',source:'batiments',minzoom:14,layout:{visibility:'none'},paint:{'fill-extrusion-color':coul,'fill-extrusion-height':['+',['get','h'],.8],'fill-extrusion-opacity':.96}},
  {id:'parts-3d',type:'fill-extrusion',source:'parts',minzoom:14,paint:{'fill-extrusion-color':['interpolate',['linear'],['get','h'],3,'#0A7A65',18,'#2BB295'],'fill-extrusion-height':['get','h'],'fill-extrusion-base':['get','z'],'fill-extrusion-opacity':.97}},
  trait('tr-bord',['!=',['get','t'],'x'],{'line-color':nuit?'#0E1418':'#fff','line-width':nuit?13:11,'line-opacity':.95}),trait('tr-va',['==',['get','t'],'va'],{'line-color':nuit?'#F2A33A':'#B45309','line-width':6,'line-dasharray':[.1,1.7]}),trait('tr-ens',['==',['get','t'],'ens'],{'line-color':nuit?'#2BB295':'#09705F','line-width':7}),trait('tr-nav',['==',['get','t'],'nav'],{'line-color':nuit?'#4C9BFF':'#1769E0','line-width':10}),
  {id:'mosq-pts',type:'circle',source:'points',maxzoom:10.3,paint:{'circle-radius':['interpolate',['linear'],['zoom'],5,2.5,11,5.5],'circle-color':'#14181A','circle-stroke-color':'#fff','circle-stroke-width':1.4}});
 carte=new ML.Map({container:el,style:st,center:[centre.lng,centre.lat],zoom:11.3,maxZoom:19.5,maxPitch:70,attributionControl:false,canvasContextAttributes:{antialias:true}});
 carte.addControl(new ML.AttributionControl({compact:true,customAttribution:'itinéraires IGN, Valhalla'}),'bottom-right');
 carte.on('styleimagemissing',e=>{if(!carte.hasImage(e.id))carte.addImage(e.id,{width:1,height:1,data:new Uint8Array(4)})});
 carte.on('sourcedata',e=>{if(e.sourceId==='openmaptiles'&&e.isSourceLoaded&&vise)colorer()});
 setTimeout(()=>el.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')||el.querySelector('.maplibregl-ctrl-attrib')?.removeAttribute('open'),7000);
 carte.on('error',e=>{if(!/tile|fetch|status|AJAX/i.test(e.error?.message||''))console.warn(e.error?.message)});
 await new Promise(o=>{if(carte.isStyleLoaded())o();else{carte.once('style.load',o);setTimeout(o,9000)}});
 fondCarte(fond);
}
const src=(n,d)=>carte?.getSource(n)?.setData(d),voir=(id,v)=>carte.getLayer(id)&&carte.setLayoutProperty(id,'visibility',v?'visible':'none');
export function fondCarte(f){etat.fond=f;if(!carte)return;voir('ortho',f==='satellite');voir('relief',f==='relief');el.dataset.fond=f;
 // sur les photos aériennes, les noms passent en blanc
 for(const l of carte.getStyle().layers)if(l.type==='symbol'&&l.layout?.['text-field']&&l.id!=='highway-shield-non-us'){l0[l.id]??={c:l.paint?.['text-color']??'#000',h:l.paint?.['text-halo-color']??'rgba(255,255,255,0)',w:l.paint?.['text-halo-width']??0};const o=l0[l.id],s=f==='satellite';carte.setPaintProperty(l.id,'text-color',s?'#fff':o.c);carte.setPaintProperty(l.id,'text-halo-color',s?'rgba(0,0,0,.8)':o.h);carte.setPaintProperty(l.id,'text-halo-width',s?1.4:o.w)}
 terrain()}
const l0={};
function terrain(){const v=etat.trois&&etat.fond==='relief';if(v===relief3d)return;relief3d=v;carte.setTerrain(v?{source:'mnt',exaggeration:1.4}:null)}
export function vue3d(v,bouger=true){etat.trois=v;if(!carte)return;voir('building-3d',v);voir('mosq-3d',v);voir('mosq-2d',!v);terrain();if(bouger)carte.easeTo({pitch:v?58:0,bearing:v?carte.getBearing():0,zoom:v?Math.max(carte.getZoom(),15.5):carte.getZoom(),duration:calme()?0:900})}
export const aller=(p,z)=>carte?.jumpTo({center:[p.lng,p.lat],zoom:z-.7,bearing:0,pitch:etat.trois?58:0});
export const redimensionner=()=>carte?.resize();
export const centre=()=>{const c=carte.getCenter();return{lat:c.lat,lng:c.lng}};
export const surDeplacement=f=>carte?.on('moveend',f);
/* ---- repères ---- */
function repere(p,cls,html,t,nom,clic,z=1){const b=document.createElement(clic?'button':'div');b.className='rep '+cls;b.innerHTML=html;b.style.cssText=`width:${t}px;height:${t}px;z-index:${z}`;b.setAttribute('aria-label',nom);b.title=nom;if(!clic)b.setAttribute('role','img');else b.onclick=e=>{e.stopPropagation();clic()};return new ML.Marker({element:b}).setLngLat([p.lng,p.lat]).addTo(carte)}
let listePts,clicPts;
export function dessinerMosquees(liste,choisie,clic){
 if(!carte)return;clicPts=clic;
 if(listePts!==liste){if(!listePts)carte.on('click','mosq-pts',e=>{const m=listePts.find(x=>x.id===e.features[0].properties.id);if(m)carte.easeTo({center:[m.lng,m.lat],zoom:13});if(m)clicPts(m)});
  listePts=liste;src('points',{type:'FeatureCollection',features:liste.map(m=>({type:'Feature',properties:{id:m.id},geometry:{type:'Point',coordinates:[m.lng,m.lat]}}))})}
 const b=carte.getBounds(),dx=(b.getEast()-b.getWest())*.1,dy=(b.getNorth()-b.getSouth())*.1,dans=m=>m.lng>b.getWest()-dx&&m.lng<b.getEast()+dx&&m.lat>b.getSouth()-dy&&m.lat<b.getNorth()+dy;
 const vues=new Map((carte.getZoom()>=10.3?liste.filter(dans).slice(0,150):[]).map(m=>[m.id,m]));if(choisie)vues.set(choisie.id,choisie);
 for(const[k,x]of mosq)if(!vues.has(k)||x.ch!==(k===choisie?.id)){x.mk.remove();mosq.delete(k)}
 for(const[k,m]of vues)if(!mosq.has(k)){const ch=k===choisie?.id;mosq.set(k,{ch,mk:repere(m,'r-mosq'+(ch?' choisie':''),DESSIN.mosquee,ch?46:30,m.nom,()=>clicPts(m),ch?3:1)})}
}
export function dessinerPersonnes(trajets,clic){
 cacherPersonnes();if(!carte)return;
 for(const t of trajets){const o=t.type==='offre';pers.push(repere(t,o?'r-offre':'r-demande',(o?DESSIN.voiture:DESSIN.personne)+`<b>${o?t.libres:t.libres>1?t.libres:''}</b>`,44,t.qui+(o?' a une voiture, '+t.libres+' place'+(t.libres>1?'s':''):' cherche une place'),()=>clic(t),5))}
}
export const cacherPersonnes=()=>{pers.forEach(m=>m.remove());pers=[]};
export const effacerTrace=()=>{traces.forEach(m=>m.remove());traces=[];src('trace',VIDE)};
const ligne=(t,c)=>c.length>1?[{type:'Feature',properties:{t},geometry:{type:'LineString',coordinates:c.map(p=>[p[1],p[0]])}}]:[];
export const traceNav=c=>{src('trace',{type:'FeatureCollection',features:ligne('nav',c)});precharger(c).catch(()=>{})};
/* Charge d'avance les rues du trajet : la carte reste lisible dans les zones sans réseau. */
async function precharger(c){const u=carte?.getSource('openmaptiles')?.tiles?.[0];if(!u||navigator.connection?.saveData)return;const n=2**14,t=new Set();
 for(const[la,ln]of c){const r=la*Math.PI/180;t.add(Math.floor((ln+180)/360*n)+'/'+Math.floor((1-Math.asinh(Math.tan(r))/Math.PI)/2*n))}
 const l=[...t].slice(0,60);await Promise.all([0,1,2].map(async()=>{while(l.length){const x=l.shift();await fetch(u.replace('{z}/{x}/{y}','14/'+x)).then(r=>r.arrayBuffer()).catch(()=>{})}}))}
const proche=(co,p)=>{let k=0,d=1e18;co.forEach((c,i)=>{const e=(c[0]-p.lat)**2+((c[1]-p.lng)*.72)**2;if(e<d){d=e;k=i}});return k};
/* Trace le parcours : tirets orange = le conducteur va chercher ; trait vert = ils roulent ensemble. */
export async function tracer({depart,arrets=[],mosquee,position,marges}){
 const r=await itineraire([depart,...arrets,mosquee]);if(!carte)return r;effacerTrace();
 const k=arrets.length?proche(r.coords,arrets[0]):0;src('trace',{type:'FeatureCollection',features:[...ligne('va',r.coords.slice(0,k+1)),...ligne('ens',r.coords.slice(k))]});
 traces.push(repere(position||depart,'r-offre'+(position?' direct':''),DESSIN.voiture,44,position?'Voiture en direct':'Départ de la voiture',null,7));for(const a of arrets)traces.push(repere(a,'r-demande',DESSIN.personne,44,'Point de rendez-vous',null,6));
 const b=new ML.LngLatBounds();for(const c of r.coords)b.extend([c[1],c[0]]);const H=el.clientHeight,haut=marges?.haut??90,bas=Math.min(marges?.bas??60,H-haut-90);
 carte.fitBounds(b,{padding:{left:42,right:42,top:haut,bottom:Math.max(20,bas)},maxZoom:15,pitch:etat.trois?45:0,duration:calme()?0:700});return r;
}
/* ---- reconnaître la mosquée ---- */
let bats;
export async function batiment(id){if(!bats){bats=await(await fetch('donnees/batiments.json')).json();
  src('batiments',{type:'FeatureCollection',features:Object.entries(bats).map(([i,b])=>({type:'Feature',properties:{id:i,h:b.h,s:b.s},geometry:{type:'MultiPolygon',coordinates:b.g.map(a=>[gros(a)])}}))})}
 return bats[id]}
/* Colore en vert les morceaux du bâtiment (salle, coupole, minaret) tels qu'ils sont dessinés dans le fond de carte. */
let vise=null,nbParts=0;
const dans=(p,a)=>{let r=false;for(let i=0,j=a.length-1;i<a.length;j=i++){const[x,y]=a[i],[u,v]=a[j];if(y>p[1]!==v>p[1]&&p[0]<(u-x)*(p[1]-y)/(v-y)+x)r=!r}return r};
const moy=a=>[a.reduce((s,c)=>s+c[0],0)/a.length,a.reduce((s,c)=>s+c[1],0)/a.length];
// le fond de carte regroupe parfois plusieurs immeubles dans un seul objet : on les sépare
const immeubles=()=>carte.querySourceFeatures('openmaptiles',{sourceLayer:'building'}).flatMap(f=>(f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.type==='MultiPolygon'?f.geometry.coordinates:[]).map(p=>({a:p[0],h:f.properties.render_height??5,z:f.properties.render_min_height??0})));
const aMosquee=(a,b)=>{const c=moy(a);return b.g.some(g=>dans(c,g))};
const gros=(a,m=.7)=>{const[x,y]=moy(a),k=Math.cos(y*Math.PI/180),r=Math.max(...a.map(c=>Math.hypot((c[0]-x)*k,c[1]-y)*111320)),f=1+m/Math.max(r,3);return a.map(c=>[x+(c[0]-x)*f,y+(c[1]-y)*f])};
function colorer(){const vus=new Set(),l=[];for(const i of immeubles()){if(!aMosquee(i.a,vise.b))continue;const c=moy(i.a).map(n=>n.toFixed(5))+'/'+i.h;if(vus.has(c))continue;vus.add(c);l.push({type:'Feature',properties:{h:i.h+.4,z:i.z},geometry:{type:'Polygon',coordinates:[gros(i.a,.5)]}})}
 if(l.length===nbParts)return;nbParts=l.length;src('parts',{type:'FeatureCollection',features:l});carte.setFilter('mosq-3d',l.length?['!=',['get','id'],vise.id]:null)}
function viser(id,b){for(const l of['poi_r20','poi_r7','poi_r1'])voir(l,!id);nbParts=0;src('parts',VIDE);carte.setFilter('mosq-3d',null);vise=b?{id,b}:null;if(vise)colorer()}
/* Une photo ne sert que si aucun autre bâtiment ne se trouve entre elle et la mosquée. */
export async function vueDegagee(p,b){if(!carte||!b)return true;if(!carte.areTilesLoaded())await Promise.race([new Promise(o=>carte.once('idle',o)),new Promise(o=>setTimeout(o,4000))]);
 const A=[p.lng,p.lat],g=b.g[0],C=moy(g),x=(p,q,r,s)=>{const d=(q[0]-p[0])*(s[1]-r[1])-(q[1]-p[1])*(s[0]-r[0]);if(!d)return null;const t=((r[0]-p[0])*(s[1]-r[1])-(r[1]-p[1])*(s[0]-r[0]))/d,u=((r[0]-p[0])*(q[1]-p[1])-(r[1]-p[1])*(q[0]-p[0]))/d;return t>=0&&t<=1&&u>=0&&u<=1?t:null},prem=a=>{let m=null;for(let i=1;i<a.length;i++){const t=x(A,C,a[i-1],a[i]);if(t!=null&&(m==null||t<m))m=t}return m},but=prem(g)??1;
 return!immeubles().some(i=>{if(aMosquee(i.a,b))return false;const t=prem(i.a);return t!=null&&t<but-.03})}
let tourne=0;
export function survoler(m,b,bas){ // vue rapprochée en 3D, qui tourne doucement jusqu'à ce qu'on touche la carte
 if(!carte)return;arreterTour();vue3d(true,false);viser(m.id,b);const c=b?moy(b.g[0]):[m.lng,m.lat];
 const mien=++tourne;carte.flyTo({center:c,zoom:17.6,pitch:58,bearing:-25,padding:{top:60,bottom:Math.min(bas,el.clientHeight-180),left:0,right:0},duration:calme()?0:1800});
 if(calme())return;const stop=()=>{if(tourne===mien)tourne++};for(const e of['mousedown','touchstart','wheel'])carte.once(e,stop);
 carte.once('moveend',()=>{let t;const pas=n=>{if(tourne!==mien)return;if(t)carte.setBearing(carte.getBearing()+(n-t)*.006);t=n;requestAnimationFrame(pas)};requestAnimationFrame(pas)});
}
export const arreterTour=()=>{tourne++;if(vise&&carte)viser()};
export const aplatir=()=>{if(carte){carte.setPadding({top:0,bottom:0,left:0,right:0})}};
/* ---- guidage ---- */
export const marquerArrets=l=>{traces.forEach(m=>m.remove());traces=carte?l.map(a=>repere(a,a.type==='mosquee'?'r-mosq choisie':'r-demande',a.type==='mosquee'?DESSIN.mosquee:DESSIN.personne,44,a.nom,null,6)):[]};
export const montrerMosquee=async id=>{marquerArrets([]);const b=await batiment(id).catch(()=>null);if(b&&carte)viser(id,b)};
let moiMk;
export function voiture(p,cap,anime=950){if(!carte)return;if(!moiMk){const b=document.createElement('div');b.className='moi-nav';b.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 40 42 24 34 8 42Z" fill="#1769E0" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>';moiMk=new ML.Marker({element:b,rotationAlignment:'map',pitchAlignment:'map'}).setLngLat([p.lng,p.lat]).addTo(carte);moiMk.p=p}
 const de=moiMk.p,t0=performance.now(),moi=moiMk;moi.setRotation(cap);moi.p=p;const id=moi.id=(moi.id||0)+1;if(metres(de,p)>400||calme()){moi.setLngLat([p.lng,p.lat]);return}
 const pas=t=>{if(moi.id!==id)return;const k=Math.min(1,(t-t0)/anime);moi.setLngLat([de.lng+(p.lng-de.lng)*k,de.lat+(p.lat-de.lat)*k]);if(k<1)requestAnimationFrame(pas)};requestAnimationFrame(pas)}
export const retirerVoiture=()=>{moiMk?.remove();moiMk=null};
export const cameraNav=(p,cap,zoom)=>carte?.easeTo({center:[p.lng,p.lat],bearing:cap,pitch:60,zoom,padding:{top:Math.round(el.clientHeight*.42),bottom:90,left:0,right:0},duration:calme()?0:950,easing:t=>t,essential:true});
export const vueEnsemble=c=>{const b=new ML.LngLatBounds();for(const x of c)b.extend([x[1],x[0]]);carte?.fitBounds(b,{padding:{top:170,bottom:130,left:40,right:40},pitch:0,bearing:0,duration:calme()?0:700})};
export const finCameraNav=()=>{aplatir();carte?.easeTo({pitch:etat.trois?58:0,bearing:0,zoom:13,duration:calme()?0:600})};
