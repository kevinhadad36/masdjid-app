// Construit donnees/mosquees.json et donnees/horaires/<id>.json
// node outils/construire-mosquees.mjs <export-overpass.json> <mosquees-haute-garonne.json>
// Sources : OpenStreetMap (ODbL), fiches Mawaqit relevées le 11/11/2026, site de la mosquée du Mirail relevé le 30/12/2026,
// ville / région : géocodeur public de l'IGN (data.geopf.fr).
import fs from 'node:fs';
const [,,fOsm,fMaw]=process.argv;
const osm=JSON.parse(fs.readFileSync(fOsm,'utf8')).elements,maw=JSON.parse(fs.readFileSync(fMaw,'utf8')).mosquees;
const dist=(a,b)=>{const r=Math.PI/180,x=(b.lng-a.lng)*r*Math.cos((a.lat+b.lat)/2*r),y=(b.lat-a.lat)*r;return 6371000*Math.hypot(x,y)};
const NOMS={'abu-bakr-toulouse':['Mosquée Abu Bakr Al-Siddiq','La Reynerie'],'acmg-grenade':['Mosquée de Grenade (A.C.M.G)'],'alihsane-colomiers':['Mosquée Al-Ihsane'],'almisbah-psg':['Association Al Misbah'],'assalam-toulouse':['Mosquée As-Salam','Lafourguette'],'el-houda-aucamville':['Centre Culturel Cultuel Nord (El Houda)'],'m-muret':['Mosquée de Muret (Al Mouminine)'],'m-ramonville':['Espoir-SET'],'mosquee-al-fath-toulouse-31200-france':['Mosquée Al Fath','Les Izards'],'mosquee-de-blagnac-blagnac-31700-france':['Mosquée de Blagnac'],'mosquee-de-revel':['Mosquée de Revel'],'mosquee-el-firdaous-cugnaux-31270-france':['Mosquée El Firdaous']};
const verifiees=[
 {id:'mirail',nom:'Mosquée du Mirail',lat:43.5670928,lng:1.3943876,adr:'Place Édouard Bouillière, Basso Cambo',site:'https://www.mosquee-mirail-toulouse.fr/',src:'mirail',jumua:['13:00'],jumuaEte:['14:00'],iqama:10,releve:'2026-12-30'},
 {id:'empalot',nom:"Grande Mosquée d'Empalot",lat:43.574603,lng:1.4386653,adr:'Rue Jean Lebas, Empalot',src:'calc'},
 {id:'at-tawhid',nom:'Mosquée At-Tawhid',lat:43.6098576,lng:1.4403588,adr:'21 rue Gramat, Saint-Sernin',src:'calc'},
 {id:'rahma',nom:'Mosquée Rahma (La Faourette)',lat:43.580204,lng:1.416117,adr:'59 rue de la Faourette',src:'calc'}];
for(const m of maw){
 const slug=m.id.replace(/^M-/,''),[nom,quartier]=NOMS[slug]||[m.nom];
 const cal=m.calendrier_annuel?.data;
 if(!cal||Object.keys(cal).length!==12)throw Error('calendrier incomplet '+slug);
 fs.writeFileSync(`donnees/horaires/${slug}.json`,JSON.stringify(cal));
 verifiees.push({id:slug,nom,lat:m.lat,lng:m.lon,adr:quartier||'',site:m.site||'',src:'mawaqit',fiche:m.source,jumua:m.vendredi_jumua,femmes:m.espace_femmes??undefined,releve:'2026-11-11'});
}
const liste=[...verifiees];let doublons=0;
for(const e of osm){
 const t=e.tags,lat=e.lat??e.center?.lat,lng=e.lon??e.center?.lon;
 if(lat==null||t.disused==='yes'||t.abandoned==='yes'||t.ruins==='yes')continue;
 const p={lat:+lat.toFixed(6),lng:+lng.toFixed(6)};
 if(verifiees.some(v=>dist(v,p)<220)||liste.some(v=>v.src==='osm'&&dist(v,p)<(v.nom&&t.name&&v.nom!==t.name?25:70))){doublons++;continue}
 liste.push({id:'osm-'+e.type[0]+e.id,nom:t['name:fr']||t.name||'',...p,adr:[t['addr:housenumber'],t['addr:street']].filter(Boolean).join(' '),ville:t['addr:city'],site:/^https?:/.test(t.website||t['contact:website']||'')?(t.website||t['contact:website']):'',src:'osm'});
}
const csv='latitude,longitude\n'+liste.map(m=>m.lat+','+m.lng).join('\n');
const fd=new FormData();fd.append('data',new Blob([csv],{type:'text/csv'}),'m.csv');
const r=await fetch('https://data.geopf.fr/geocodage/reverse/csv',{method:'POST',body:fd,signal:AbortSignal.timeout(60000)});
if(!r.ok)throw Error('géocodeur '+r.status+' '+await r.text());
const lignes=(await r.text()).trim().split(/\r?\n/);
const decoupe=l=>{const o=[];let c='',q=false;for(const ch of l){if(ch==='"')q=!q;else if(ch===','&&!q){o.push(c);c=''}else c+=ch}o.push(c);return o};
const tete=decoupe(lignes[0]),iv=tete.indexOf('result_city'),ic=tete.indexOf('result_context'),ip=tete.indexOf('result_postcode');
if(iv<0||ic<0||lignes.length-1!==liste.length)throw Error('réponse inattendue '+tete+' '+lignes.length);
liste.forEach((m,i)=>{const c=decoupe(lignes[i+1]),x=c[ic].split(',').map(s=>s.trim());if(c[iv]){m.ville=c[iv];m.cp=c[ip];m.dep=x[1];m.reg=x[2]||x[1]}});
const sans=liste.filter(m=>!m.reg);
for(const m of sans){const v=liste.filter(x=>x.cp).sort((a,b)=>dist(a,m)-dist(b,m))[0];m.dep=v.dep;m.reg=v.reg;m.ville=m.ville||v.ville}
for(const m of liste){if(!m.nom)m.nom='Lieu de prière, '+m.ville;for(const k in m)if(m[k]===''||m[k]===undefined)delete m[k]}
fs.writeFileSync('donnees/mosquees.json',JSON.stringify({maj:'2026-12-30',sources:'OpenStreetMap (ODbL), Mawaqit, mosquee-mirail-toulouse.fr',mosquees:liste}));
const n={};liste.forEach(m=>n[m.reg]=(n[m.reg]||0)+1);
console.log({total:liste.length,doublons,regionDeduite:sans.length,ko:Math.round(fs.statSync('donnees/mosquees.json').size/1024)},n);
