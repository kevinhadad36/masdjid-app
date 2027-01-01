// Copie dans .public/ uniquement les fichiers que le serveur doit montrer (liste explicite : rien d'autre ne peut fuiter).
import fs from'node:fs';
const F=['index.html','gestion.html','style.css','app.js','api.js','carte.js','itineraires.js','guidage.js','photos.js','coeur.js','lib','prayertimes.js','mosquees.js','sw.js','manifest.webmanifest','icones','donnees'];
fs.mkdirSync('.public',{recursive:true});for(const x of fs.readdirSync('.public'))if(!F.includes(x))fs.rmSync('.public/'+x,{recursive:true,force:true});
for(const f of F)if(fs.existsSync(f))fs.cpSync(f,'.public/'+f,{recursive:true});else console.warn('absent :',f);
