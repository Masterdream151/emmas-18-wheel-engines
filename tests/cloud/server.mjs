/* serves the site with a test config, plus a stand-in Firestore that applies the same rules */
import http from "node:http"; import fs from "node:fs";
const root=new URL("../../",import.meta.url).pathname, db=new Map(); let down=false, writes=0, denied=0;
const cfg=`export default {apiKey:"k",authDomain:"demo-emma.firebaseapp.com",projectId:"demo-emma",appId:"1:1:web:1",emulators:{auth:"http://127.0.0.1:9099",firestore:["127.0.0.1",8088],every:700}}`;
http.createServer((q,r)=>{let p=q.url.split("?")[0];if(p==="/")p="/index.html";if(p==="/firebase-config.js"&&!process.env.BLANK){r.setHeader("content-type","text/javascript");return r.end(cfg)}
 try{const b=fs.readFileSync(root+p);r.setHeader("content-type",p.endsWith(".js")?"text/javascript":p.endsWith(".html")?"text/html":"application/octet-stream");r.end(b)}catch{r.statusCode=404;r.end()}}).listen(8080);
http.createServer((q,r)=>{let b="";q.on("data",d=>b+=d).on("end",()=>{r.setHeader("access-control-allow-origin","*");r.setHeader("access-control-allow-headers","*");
 if(q.method==="OPTIONS")return r.end(); if(q.url==="/ctl/down"){down=!down;return r.end()} if(q.url==="/ctl"){return r.end(JSON.stringify({writes,denied,docs:[...db].map(([k,v])=>[k,JSON.parse(v).coins,JSON.parse(v).level])}))}
 const no=(c,s)=>{r.statusCode=c;r.end(JSON.stringify({error:{code:c,status:s,message:s}}))}; if(down)return no(503,"UNAVAILABLE");
 let uid=null;try{uid=JSON.parse(Buffer.from((q.headers.authorization||"").split(".")[1],"base64url")).user_id}catch{}
 const j=JSON.parse(b||"{}");r.setHeader("content-type","application/json");
 if(q.url.includes(":batchGet")){const n=j.documents[0],id=n.split("/saves/")[1];if(id!==uid){denied++;return no(403,"PERMISSION_DENIED")}return r.end(JSON.stringify([db.has(id)?{found:{name:n,fields:{data:{stringValue:db.get(id)}},createTime:"2026-01-01T00:00:00Z",updateTime:"2026-01-01T00:00:00Z"},readTime:"2026-01-01T00:00:00Z"}:{missing:n,readTime:"2026-01-01T00:00:00Z"}]))}
 if(q.url.includes(":commit")){const w=j.writes[0];if(w.delete){const d=w.delete.split("/saves/")[1];if(d!==uid){denied++;return no(403,"PERMISSION_DENIED")}db.delete(d);return r.end(JSON.stringify({writeResults:[{}],commitTime:"2026-01-01T00:00:00Z"}))}const id=w.update.name.split("/saves/")[1],f=w.update.fields,t=w.updateTransforms||[];
  if(id!==uid||Object.keys(f).join()!=="data"||typeof f.data.stringValue!=="string"||f.data.stringValue.length>=1e5||!(t[0]?.fieldPath==="updatedAt"&&t[0].setToServerValue==="REQUEST_TIME")){denied++;return no(403,"PERMISSION_DENIED")}
  db.set(id,f.data.stringValue);writes++;return r.end(JSON.stringify({writeResults:[{updateTime:"2026-01-01T00:00:00Z",transformResults:[{timestampValue:"2026-01-01T00:00:00Z"}]}],commitTime:"2026-01-01T00:00:00Z"}))}
 no(404,"NOT_FOUND")})}).listen(8088);
