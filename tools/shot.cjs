// 헤드리스 크롬으로 화면을 찍는 개발 도구 (PROJ_I에서 가져옴): node tools/shot.cjs <root> <outdir> <url> <steps.json>
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
const ROOT=process.argv[2],OUT=process.argv[3],URLP=process.argv[4],steps=JSON.parse(fs.readFileSync(process.argv[5]));
const T={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.woff2':'font/woff2'};
const b=path.join(os.homedir(),'.cache/ms-playwright');let chrome;(function w(p){for(const e of fs.readdirSync(p,{withFileTypes:true})){const q=path.join(p,e.name);if(e.isDirectory())w(q);else if(/headless.shell$/.test(e.name))chrome=q}})(path.join(b,fs.readdirSync(b).find(d=>d.startsWith('chromium_headless'))));
const srv=http.createServer((q,r)=>{const p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(r)});
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port,dbg=9300+Math.floor(Math.random()*500),pr=spawn(chrome,['--no-sandbox','--headless',`--remote-debugging-port=${dbg}`,'--window-size='+(process.env.WSIZE||'1280,760'),'--hide-scrollbars','about:blank'],{stdio:'ignore'});
let t;for(let i=0;i<40&&!t;i++){await new Promise(r=>setTimeout(r,250));try{t=(await (await fetch(`http://127.0.0.1:${dbg}/json`)).json()).find(x=>x.type==='page')}catch(e){}}
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const P=new Map();ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id)P.get(d.id)?.(d.result);else if(d.method==='Runtime.exceptionThrown')console.log('EXC',(d.params.exceptionDetails.exception?.description||'').slice(0,300))};
const S=(method,params={})=>new Promise(r=>{P.set(++id,r);ws.send(JSON.stringify({id,method,params}))});
await S('Runtime.enable');await S('Page.enable');await S('Page.navigate',{url:`http://127.0.0.1:${port}/${URLP}`});
for(const s of steps){if(s.wait)await new Promise(r=>setTimeout(r,s.wait));if(s.js){const r=await S('Runtime.evaluate',{expression:s.js,returnByValue:true,awaitPromise:true});console.log(JSON.stringify(r.result?.value??r.exceptionDetails?.text??null)?.slice(0,600))}if(s.shot){const r=await S('Page.captureScreenshot');fs.writeFileSync(`${OUT}/${s.shot}.png`,Buffer.from(r.data,'base64'))}}
pr.kill();srv.close();process.exit(0)});
