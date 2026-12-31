/* Enter is on the screen and can be tapped, on any screen (2026-12-31: a guest's phone showed none; Sridhar: "Not just S24... a global fix").
   A browser's bars hide the foot of the closed card, which is drawn for the screen with the bars away. Chromium cannot show bars, so the screen is made shorter and the card held at its bars-away height, as a phone does.
   Every case: Enter whole, at least 8px clear of the edge, tappable, and the invitation's words never run over it or the seal. Also with pictures, film, fonts or the code failing or slow, large lettering, Reduce Motion, and an old browser without lvh/svh.
     node tests/visible.js          the gate's set        node tests/visible.js all     every size, bar height, language and failure (about 10 minutes)
   Chromium only: not proof for iPhone Safari, Samsung Internet or WhatsApp's own browser. */
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), http=require('http');
const ROOT=path.resolve(__dirname,'..');
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.mp4':'video/mp4'};
const SIZES=[[280,653],[320,480],[320,568],[360,640],[360,780],[375,667],[384,832],[390,844],[412,915],[430,932],[600,960],[673,841],[720,720],[768,1024],[884,1104],[1024,1366],[568,320],[667,375],[740,360],[844,390],[932,430],[1024,768],[1280,720],[1366,657],[1920,950],[384,400]];
const G={en:{name:'Venkata Subrahmanyam Lakshminarasimha garu',lang:'en'},te:{name:'V',native:'వెంకట సుబ్రహ్మణ్య లక్ష్మీనరసింహ శాస్త్రి',lang:'te'},hi:{name:'A',native:'अर्जुन वेंकट सुब्रह्मण्यम और प्रियदर्शिनी',lang:'hi'},none:null};
(async()=>{
 const s=http.createServer((q,r)=>{let p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';if(!fs.existsSync(p)){r.writeHead(404);return r.end()}let b=fs.readFileSync(p);const mode=(/mode=(\w+)/.exec(q.headers.cookie||'')||[])[1];if(mode==='old'&&p.endsWith('.css'))b=Buffer.from(b.toString().replace(/(\d)(lvh|svh|dvh)/g,'$1xvh'));const full=(/full=(\d+)/.exec(q.headers.cookie||'')||[])[1];if(mode==='nojs'&&p.endsWith('.css'))b=Buffer.from(b.toString().replace(/(-?[\d.]+)lvh/g,(m,n)=>`calc(${n} * ${full}px / 100)`));r.writeHead(200,{'content-type':T[path.extname(p)]||'x/y','cache-control':'no-store'});r.end(b)});
 await new Promise(k=>s.listen(0,k));const U=`http://localhost:${s.address().port}/`;
 const b=await chromium.launch();const jobs=[];
 const hides=(W,H)=>[0,56,130,220].filter(h=>H-h>=260);
 const MODES=['nopics','nojs','nofilm','reduce','bigtext','old','nofonts','slowjs'];
 if(process.argv[2]==='all'){
  for(const mode of MODES)for(const [W,H] of [[320,568],[384,832],[844,390],[768,1024],[1366,657]])for(const hide of [0,130])for(const g of ['en','te','hi'])jobs.push({W,H,hide,g,mode});
  for(const [W,H] of SIZES)for(const hide of hides(W,H))for(const g of ['en','te','hi','none'])jobs.push({W,H,hide,g,mode:''});
 } else {
  /* the gate's set: each size once with a heavy bar, the languages taking turns, and each failure once or twice */
  const L=['none','te','en','hi'];
  SIZES.forEach(([W,H],i)=>{const h=hides(W,H);jobs.push({W,H,hide:h[Math.min(2,h.length-1)],g:L[i%4],mode:''});if(W===384||W===320)for(const g of L)jobs.push({W,H,hide:h[h.length-1],g,mode:''})});
  for(const mode of MODES){jobs.push({W:384,H:832,hide:130,g:'te',mode});jobs.push({W:844,H:390,hide:56,g:'en',mode})}
 }
 const out=[];
 async function run(j){
  const H=j.H-j.hide,m=j.W<900;
  const c=await b.newContext({viewport:{width:j.W,height:H},isMobile:m,hasTouch:m,reducedMotion:j.mode==='reduce'?'reduce':'no-preference'});
  await c.addCookies([{name:'mode',value:j.mode||'x',url:U},{name:'full',value:String(j.H),url:U}]);
  await c.route(/script\.google/,r=>r.abort());
  if(j.mode==='nopics')await c.route(/\.(webp|avif|svg|jpg|png|mp4)/,r=>r.abort());
  if(j.mode==='nofilm')await c.route(/\.mp4/,r=>r.abort());
  if(j.mode==='nofonts')await c.route(/\.woff2/,r=>r.abort());
  if(j.mode==='nojs')await c.route(/site\.min\.js/,r=>r.abort());
  if(j.mode==='slowjs')await c.route(/site\.min\.js/,()=>{});
  const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
  const g=G[j.g];if(g)await p.addInitScript(v=>localStorage.setItem('guest:gate',v),JSON.stringify({events:['wedding'],max:2,family:true,...g}));
  /* the card at its bars-away height, as a phone does it */
  if(j.mode!=='old'&&j.mode!=='nojs')await p.addInitScript(h=>addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=`.cover,.land{height:${h}px !important}`;document.head.appendChild(s)}),j.H);
  await p.goto(U+(g?'?g=gate':''),{waitUntil:j.mode==='slowjs'?'commit':'load'});
  await p.waitForSelector('.cover__open',{state:'attached'});await p.waitForTimeout(j.mode==='slowjs'?4500:/nopics|nojs/.test(j.mode)?3600:1500);
  if(j.mode==='bigtext'){await p.addStyleTag({content:'.cover .cover__tap,.cover .cover__tap *{font-size:34px !important}.land__words-lb{font-size:18px !important}'});await p.evaluate(()=>dispatchEvent(new Event('resize')));await p.waitForTimeout(400)}
  const r=await p.evaluate(()=>{const el=document.querySelector('.cover__open'),e=el.getBoundingClientRect();let o=1;for(let n=el;n&&n.nodeType===1;n=n.parentElement){const s=getComputedStyle(n);if(s.display==='none'||s.visibility==='hidden')o=0;o*=+s.opacity}
   const hit=[[.5,.5],[.5,.12],[.5,.88],[.15,.5],[.85,.5]].filter(([x,y])=>{const h=document.elementFromPoint(e.left+e.width*x,e.top+e.height*y);return h&&h.closest('.cover__open')}).length;
   const w=document.querySelector('.land__words');const wr=w&&+getComputedStyle(w).opacity>0&&w.getBoundingClientRect(),seal=document.querySelector('.land__hang').getBoundingClientRect().top;const t=document.querySelector('.cover__tap').getBoundingClientRect();
   return{o,hit,under:innerHeight-e.bottom,top:e.top,w:e.width,h:e.height,l:e.left,rt:innerWidth-e.right,gap:wr&&wr.height?e.top-wr.bottom:null,above:wr&&wr.height?wr.top-seal:null,word:t.width>0}});
  const bad=[];if(r.under<8)bad.push('under '+r.under.toFixed(0));if(r.top<0)bad.push('top '+r.top.toFixed(0));if(r.o<.9)bad.push('faded '+r.o.toFixed(2));if(r.hit<5)bad.push('hit '+r.hit+'/5');if(r.h<43||r.w<44||r.l<0||r.rt<0)bad.push('size '+r.w.toFixed(0)+'x'+r.h.toFixed(0));if(!r.word&&!/nojs/.test(j.mode))bad.push('no word');
  const soft=[];if(r.gap!==null&&r.gap<0)soft.push('words over Enter '+r.gap.toFixed(0));if(r.above!==null&&r.above<0)soft.push('words over seal '+r.above.toFixed(0));
  if(!bad.length){const before=await p.evaluate(()=>!!window.enterTapped);await p.mouse.click(r.l+r.w/2,r.top+r.h/2);await p.waitForTimeout(150);const went=await p.evaluate(()=>window.enterTapped&&(!!document.querySelector('.cover.is-going, body.is-open')||document.body.classList.contains('is-closed')));if(!went)bad.push('tap ignored')}
  if(errs.length)bad.push('error '+errs[0]);
  if(bad.length||soft.length)out.push({j,bad,soft});
  await c.close();
 }
 let n=0;const todo=jobs.slice();await Promise.all([0,1,2,3,4,5].map(async()=>{while(todo.length){const j=todo.shift();await run(j).catch(e=>out.push({j,bad:['crash '+e.message.split('\n')[0]],soft:[]}));n++}}));
 
 const sum='ENTER ON SCREEN: '+n+' screens, '+(out.length?out.length+' FAILED':'ALL PASSED');const key={};for(const o of out){const k=`${o.j.mode||''} ${o.j.W}x${o.j.H} hide${o.j.hide}`;(key[k]=key[k]||[]).push(o.j.g+': '+[...o.bad,...o.soft].join(', '))}
 for(const k in key)console.log(k,'|',key[k].join(' ; '));
 console.log(sum);await b.close();s.close();process.exit(out.length?1:0);
})();
