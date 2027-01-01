/* Photos prises depuis la rue : Panoramax (images libres, visages et plaques floutés). Sert à reconnaître l'entrée. */
import{metres,vueDegagee}from'./carte.js';
const cap=(a,b)=>{const r=Math.PI/180,y=Math.sin((b.lng-a.lng)*r)*Math.cos(b.lat*r),x=Math.cos(a.lat*r)*Math.sin(b.lat*r)-Math.sin(a.lat*r)*Math.cos(b.lat*r)*Math.cos((b.lng-a.lng)*r);return(Math.atan2(y,x)/r+360)%360};
const centre=(m,b)=>{const g=b?.g[0];return g?{lng:g.reduce((s,p)=>s+p[0],0)/g.length,lat:g.reduce((s,p)=>s+p[1],0)/g.length}:m};
export async function photosDe(m,b){
 const c=centre(m,b),r=await fetch(`https://api.panoramax.xyz/api/search?place_position=${c.lng.toFixed(6)},${c.lat.toFixed(6)}&place_distance=2-70&limit=40`,{signal:AbortSignal.timeout(9000)});if(!r.ok)throw 0;
 let l=(await r.json()).features.filter(f=>f.assets?.sd).map(f=>{const p={lng:f.geometry.coordinates[0],lat:f.geometry.coordinates[1]},fov=f.properties['pers:interior_orientation']?.field_of_view||60;return{p,fov,az:f.properties['view:azimuth']??0,vers:cap(p,c),k:metres(p,c),url:f.assets.sd.href,le:f.properties.datetime,par:f.providers?.at(-1)?.name||'',lic:f.properties.license||''}});
 l=l.filter(x=>x.fov>=300||Math.abs((x.vers-x.az+540)%360-180)<x.fov/2+5).sort((a,b)=>Math.abs(a.k-24)-Math.abs(b.k-24)||b.le.localeCompare(a.le));
 const o=[];for(const x of l)if(o.length<5&&o.every(y=>metres(x.p,y.p)>9)&&await vueDegagee(x.p,b))o.push(x);return o; // des points de vue différents
}
export function afficherPhoto(r,x,nom){
 const an=new Date(x.le).toLocaleDateString('fr-FR',{month:'long',year:'numeric'}),dit=`Vue de la rue vers ${nom}, ${an}`;
 r.innerHTML=`<div class="pano" role="img" aria-label="${dit}"><span>Chargement de la photo…</span></div>`;const d=r.firstChild,im=new Image();
 im.onload=()=>{if(!d.isConnected)return;d.innerHTML='';d.style.backgroundImage=`url("${x.url}")`;if(x.fov<300){d.style.backgroundSize='cover';d.style.backgroundPosition='center';return}
  const H=d.clientHeight*2.15,W=H*2;let gx=d.clientWidth/2-(.5+((x.vers-x.az+540)%360-180)/360)*W,gy=(d.clientHeight-H)/2+H*.045;const pose=()=>{gy=Math.min(0,Math.max(d.clientHeight-H,gy));d.style.backgroundPosition=gx+'px '+gy+'px'};d.style.backgroundSize=W+'px '+H+'px';d.style.backgroundRepeat='repeat-x';pose();
  d.insertAdjacentHTML('beforeend','<i>Glisse pour regarder autour</i>');let a;d.style.touchAction='pan-y';d.onpointerdown=e=>{a=[e.clientX,e.clientY,gx,gy];d.setPointerCapture(e.pointerId);$i()};d.onpointermove=e=>{if(!a)return;gx=a[2]+e.clientX-a[0];gy=a[3]+e.clientY-a[1];pose()};d.onpointerup=d.onpointercancel=()=>a=null};
 const $i=()=>d.querySelector('i')?.remove();im.onerror=()=>{if(d.isConnected)d.innerHTML='<span>Photo indisponible.</span>'};im.src=x.url;return an;
}
