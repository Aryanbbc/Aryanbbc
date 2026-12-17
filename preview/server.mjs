import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, resolve, normalize } from 'node:path';
const root=resolve(new URL('..',import.meta.url).pathname);
const types={'.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.json':'application/json'};
createServer((req,res)=>{let path=decodeURIComponent((req.url||'/').split('?')[0]);if(path==='/')path='/preview/index.html';const file=normalize(resolve(root,'.'+path));if(!file.startsWith(root)){res.writeHead(403);return res.end('Forbidden')}try{const st=statSync(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Content-Length':st.size});createReadStream(file).pipe(res)}catch{res.writeHead(404);res.end('Not found')}}).listen(4173,'0.0.0.0',()=>console.log('Preview running at http://localhost:4173'));
