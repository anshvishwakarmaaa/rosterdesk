// Optional shared workspace. Run behind your organization's authentication proxy.
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const folder=process.env.DATA_DIR||path.join(__dirname,'data');
fs.mkdirSync(folder,{recursive:true});
const file=path.join(folder,'workspace.json');
let state=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{version:0,db:null};
const assets={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/app.js':'app.js','/engine.js':'engine.js'};
http.createServer(async(req,res)=>{
  const reply=(code,type,data)=>{res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store'});res.end(data)};
  try{
    if(req.url==='/api/workspace'){
      if(req.method==='GET')return reply(200,'application/json',JSON.stringify(state));
      if(req.method!=='PUT')return reply(405,'text/plain','Unsupported method');
      if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return reply(403,'text/plain','Origin mismatch');
      if(!req.headers['content-type']?.startsWith('application/json'))return reply(415,'text/plain','Expected JSON');
      let text='';
      for await(const chunk of req){text+=chunk;if(Buffer.byteLength(text)>8000000)return reply(413,'text/plain','Workspace too large')}
      const incoming=JSON.parse(text);
      if(incoming.version!==state.version)return reply(409,'text/plain','Workspace has changed');
      if(!Array.isArray(incoming.db?.rules)||!Array.isArray(incoming.db?.staff))return reply(400,'text/plain','Invalid workspace');
      const next={db:incoming.db,version:state.version+1};
      fs.writeFileSync(file+'.tmp',JSON.stringify(next));fs.renameSync(file+'.tmp',file);state=next;
      return reply(200,'application/json',JSON.stringify({version:state.version}));
    }
    if(!Object.hasOwn(assets,req.url)||req.method!=='GET')return reply(404,'text/plain','Missing');
    const asset=assets[req.url],type=asset.endsWith('.js')?'text/javascript':asset.endsWith('.css')?'text/css':'text/html';
    reply(200,type+'; charset=utf-8',fs.readFileSync(path.join(__dirname,'dist',asset)));
  }catch(err){reply(err instanceof SyntaxError?400:500,'text/plain','Unable to process request')}
}).listen(process.env.PORT||8080,()=>console.log('RosterDesk listening on port '+(process.env.PORT||8080)));
