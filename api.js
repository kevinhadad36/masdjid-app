/* Parle au serveur, ou à la démo (tout dans le navigateur) quand il n'y a pas de serveur : GitHub Pages, ou ?demo en local. */
export const DEMO=/\.github\.io$/.test(location.hostname)||(['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).has('demo'));
let demo;
export async function initApi(mosquees){if(DEMO){demo=await import('./demo.js');await demo.init(mosquees)}return demo}
export async function api(methode,chemin,corps,cle){
 let r;
 if(DEMO)r=await demo.appel(methode,chemin,corps,cle);
 else{let x;try{x=await fetch('/api'+chemin,{method:methode,headers:{'Content-Type':'application/json',...(cle?{'X-Cle-Gestion':cle}:{})},body:methode==='GET'?undefined:JSON.stringify(corps||{}),signal:AbortSignal.timeout(15000)})}catch{throw Error('Pas de connexion. Vérifie ton réseau et réessaie.')}
  r={statut:x.status,corps:await x.json().catch(()=>({erreur:'Réponse illisible du serveur.'}))}}
 if(r.statut!==200){const e=Error(r.corps.erreur||'Erreur');e.statut=r.statut;throw e}
 return r.corps;
}
