import{traiter,menage}from'../coeur.js';
const SECURITE={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store'};
const rep=(statut,corps,h={})=>new Response(JSON.stringify(corps),{status:statut,headers:{'Content-Type':'application/json; charset=utf-8',...SECURITE,...h}});
export default{
 async fetch(req,env){
  const u=new URL(req.url);
  if(!u.pathname.startsWith('/api/'))return env.ASSETS.fetch(req);
  let corps={};
  if(req.method!=='GET'){
   if(req.headers.get('Origin')!==u.origin)return rep(403,{erreur:'Origine refusée.'}); // protège contre les requêtes envoyées par un autre site
   const brut=await req.text();if(brut.length>8000)return rep(413,{erreur:'Requête trop longue.'});
   if(brut){try{corps=JSON.parse(brut)}catch{return rep(400,{erreur:'Requête illisible.'})}if(!corps||typeof corps!=='object'||Array.isArray(corps))return rep(400,{erreur:'Requête illisible.'})}
  }
  const jeton=/(?:^|;\s*)masdjid=([a-f0-9]{64})/.exec(req.headers.get('Cookie')||'')?.[1];
  try{
   const r=await traiter({methode:req.method,chemin:u.pathname.slice(4),params:Object.fromEntries(u.searchParams),corps,jeton,ip:req.headers.get('CF-Connecting-IP')||'',cle:req.headers.get('X-Cle-Gestion')||''},env.DB,{CLE_GESTION:env.CLE_GESTION});
   return rep(r.statut,r.corps,r.jeton===undefined?{}:{'Set-Cookie':`masdjid=${r.jeton}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${r.jeton?2592000:0}`});
  }catch(e){console.error(e);return rep(500,{erreur:'Erreur du serveur. Réessaie dans un instant.'})}
 },
 async scheduled(_e,env){await menage(env.DB)}
};
