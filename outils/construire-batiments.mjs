// Repère le bâtiment de chaque mosquée : donnees/batiments.json = {id:{s:source,h:hauteur m,g:[anneaux [lng,lat]]}}
// s : 'osm' = bâtiment dessiné comme mosquée sur OpenStreetMap ; 'ign' = classé « Religieux » par l'IGN (BD TOPO) ; 'probable' = bâtiment situé à cette adresse, non confirmé
// node outils/construire-batiments.mjs   (services publics : Overpass, data.geopf.fr)
import fs from'node:fs';
const F='donnees/mosquees.json',J=JSON.parse(fs.readFileSync(F,'utf8')),L=J.mosquees;
const dist=(a,b)=>111320*Math.hypot(a.lat-b.lat,(a.lng-b.lng)*Math.cos(a.lat*Math.PI/180)),ar=n=>+n.toFixed(6);
const q='[out:json][timeout:90];area["ISO3166-1"="FR"][admin_level=2]->.a;wr["amenity"="place_of_worship"]["religion"="muslim"]["building"](area.a);out geom tags;';
const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'User-Agent':'covoiturage-prototype/0.2','Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(q),signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error('overpass '+r.status);
const osm=(await r.json()).elements.map(e=>{const g=e.type==='way'?[e.geometry]:(e.members||[]).filter(m=>m.role==='outer'&&m.geometry).map(m=>m.geometry),b=e.bounds;return{id:'osm-'+e.type[0]+e.id,t:e.tags,lat:(b.minlat+b.maxlat)/2,lng:(b.minlon+b.maxlon)/2,g:g.filter(a=>a.length>3).map(a=>a.map(p=>[ar(p.lon),ar(p.lat)]))}}).filter(e=>e.g.length);
const parId=new Map(osm.map(e=>[e.id,e])),O={};
const hOsm=t=>parseFloat(t.height)||(parseFloat(t['building:levels'])*3.2)||0;
async function ign(p){for(let k=0;k<3;k++)try{const x=await fetch(`https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:batiment&OUTPUTFORMAT=application/json&COUNT=3&SRSNAME=EPSG:4326&CQL_FILTER=${encodeURIComponent(`INTERSECTS(geometrie,Point(${p.lat} ${p.lng}))`)}`,{signal:AbortSignal.timeout(15000)});if(!x.ok)throw 0;return(await x.json()).features[0]||null}catch{await new Promise(o=>setTimeout(o,600*(k+1)))}return undefined}
let ko=0;const file=[...L],bouge=[];
await Promise.all(Array.from({length:8},async()=>{for(let m;m=file.shift();){
 let e=parId.get(m.id);if(!e&&m.src!=='osm')e=osm.map(e=>({e,k:dist(m,e)})).filter(x=>x.k<100).sort((a,b)=>a.k-b.k)[0]?.e;
 if(e&&dist(m,e)>25&&m.src!=='osm'){bouge.push(m.nom+' '+Math.round(dist(m,e))+' m');m.lat=ar(e.lat);m.lng=ar(e.lng)}
 const b=await ign(e||m);if(b===undefined)ko++;const h=b?.properties?.hauteur||0;
 if(e)O[m.id]={s:'osm',h:Math.round((hOsm(e.t)||h||6)*10)/10,g:e.g};
 else if(b)O[m.id]={s:[b.properties.usage_1,b.properties.usage_2,b.properties.nature].some(x=>/religieu/i.test(x||''))?'ign':'probable',h:h||6,g:b.geometry.coordinates.map(p=>p[0].map(c=>[ar(c[0]),ar(c[1])]))};
}}));
fs.writeFileSync('donnees/batiments.json',JSON.stringify(O));fs.writeFileSync(F,JSON.stringify(J));
const n={};for(const k in O)n[O[k].s]=(n[O[k].s]||0)+1;console.log({...n,sans:L.length-Object.keys(O).length,erreursIGN:ko,ko:Math.round(fs.statSync('donnees/batiments.json').size/1024),bouge});
for(const m of L.slice(0,17))console.log(m.id.slice(0,24),O[m.id]?.s,O[m.id]?.h);
