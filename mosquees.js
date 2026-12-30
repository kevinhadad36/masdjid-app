/* Mosquées : liste, régions, horaires, heure de la Jumu'a, dates de l'Aïd. Rien n'est inventé : la source est toujours indiquée. */
import{PT}from'./prayertimes.js';
import{distKm}from'./coeur.js';
export let MOSQUEES=[];
export const parId=id=>MOSQUEES.find(m=>m.id===id);
const cals={};
const FUSEAUX={'Mayotte':'Indian/Mayotte','La Réunion':'Indian/Reunion','Guyane':'America/Cayenne','Martinique':'America/Martinique','Guadeloupe':'America/Guadeloupe','Nouvelle-Calédonie':'Pacific/Noumea'};
export const fuseau=m=>FUSEAUX[m?.reg]||'Europe/Paris';
export async function charger(demo){
 MOSQUEES=(await(await fetch('donnees/mosquees.json')).json()).mosquees;
 if(demo)MOSQUEES.unshift({id:'demo',nom:'Mosquée démo (fictive)',lat:43.5905,lng:1.4085,adr:'Exemple pour les cours et conférences',ville:'Toulouse',cp:'31300',dep:'Haute-Garonne',reg:'Occitanie',src:'demo',jumua:['13:00']});
 return MOSQUEES;
}
export const isoJour=(d=new Date(),tz='Europe/Paris')=>new Intl.DateTimeFormat('sv-SE',{timeZone:tz}).format(d);
export const versDate=s=>new Date(s+'T12:00:00');
export const plus=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const jourSem=s=>new Date(s+'T12:00:00Z').getUTCDay();
export const minutes=h=>+h.slice(0,2)*60+ +h.slice(3);
export const enHeure=n=>{n=Math.max(0,Math.round(n));return String(Math.floor(n/60)%24).padStart(2,'0')+':'+String(n%60).padStart(2,'0')};
export const maintenant=(tz='Europe/Paris')=>new Intl.DateTimeFormat('fr-FR',{timeZone:tz,hour:'2-digit',minute:'2-digit'}).format(new Date());
const ete=(m,s)=>{const o=t=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:fuseau(m),hourCycle:'h23',hour:'numeric',day:'numeric'}).formatToParts(t).map(x=>[x.type,+x.value]));return p.hour};return fuseau(m)==='Europe/Paris'&&o(new Date(s+'T12:00:00Z'))===14};
/* {fajr,chourouk,dhuhr,asr,maghrib,isha,officiel} */
export async function horaires(m,s){
 if(m.src==='mawaqit'){
  try{cals[m.id]??=await(await fetch('donnees/horaires/'+m.id+'.json')).json();const l=cals[m.id][+s.slice(5,7)][+s.slice(8)];
   if(l)return{fajr:l[0],chourouk:l[1],dhuhr:l[2],asr:l[3],maghrib:l[4],isha:l[5],officiel:true}}catch{}
 }
 const t=PT.times(versDate(s),m.lat,m.lng,{...PT.METHODS[m.src==='mirail'?'mirail':'france12'],tz:fuseau(m)});
 return{fajr:t.fajr,chourouk:t.sunrise,dhuhr:t.dhuhr,asr:t.asr,maghrib:t.maghrib,isha:t.isha,officiel:false};
}
/* heures de la Jumu'a : {heures:[...], sur:true/false, note} */
export async function jumua(m,s){
 const e=ete(m,s);
 if(m.src==='mirail'){const d=(await horaires(m,s)).dhuhr,b=e?m.jumuaEte[0]:m.jumua[0];return{heures:[d>b?d:b],sur:true,note:'Règle publiée par la mosquée'}}
 if(m.jumua?.length)return e&&m.src==='mawaqit'?{heures:m.jumua,sur:false,note:'Relevé en novembre : à vérifier pour l’heure d’été'}:{heures:m.jumua,sur:true,note:m.src==='demo'?'Exemple fictif':'Publié par la mosquée sur Mawaqit'};
 return{heures:[],sur:false,dhuhr:(await horaires(m,s)).dhuhr,note:'Heure de Jumu’a non communiquée'};
}
export async function prochainVendredi(m){
 const tz=fuseau(m),a=isoJour(new Date(),tz);let s=plus(a,(5-jourSem(a)+7)%7);
 if(s===a){const j=await jumua(m,s),h=j.heures.at(-1)||j.dhuhr;if(maintenant(tz)>h)s=plus(s,7)}
 return s;
}
/* Prochaines fêtes selon le calendrier Umm al-Qura : date prévue, à confirmer (nuit du doute). */
export function aids(){
 const f=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{day:'numeric',month:'numeric',timeZone:'UTC'}),o=[];let s=isoJour();
 for(let i=0;i<400&&o.length<2;i++,s=plus(s,1)){const p=Object.fromEntries(f.formatToParts(new Date(s+'T12:00:00Z')).map(x=>[x.type,x.value]));if(p.month==='10'&&p.day==='1')o.push({nom:'Aïd al-Fitr',date:s});if(p.month==='12'&&p.day==='10')o.push({nom:'Aïd al-Adha',date:s})}
 return o;
}
export const kmEntre=(a,b)=>distKm(a.lat,a.lng,b.lat,b.lng);
export const proches=p=>MOSQUEES.filter(m=>m.src!=='demo').map(m=>({m,km:kmEntre(p,m)})).sort((a,b)=>a.km-b.km);
export const joli=(s,o={weekday:'long',day:'numeric',month:'long'})=>new Date(s+'T12:00:00Z').toLocaleDateString('fr-FR',{...o,timeZone:'UTC'});
