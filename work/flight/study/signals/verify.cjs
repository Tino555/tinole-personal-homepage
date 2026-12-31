const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../../outputs/tinole-orbit');
const live=process.argv[2]==='live',host='https://tinole.site/';
const file=name=>fs.readFileSync(path.join(root,path.basename(name)));
const miss='lost-signal/404';
(async()=>{
 const {b,p}=await require('../../test.cjs')(),errors=[];
 try{
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('console',e=>{if(e.type()==='error'&&!e.text().includes('404'))errors.push(e.text().slice(0,160))});
  // Hold both the runtime and the model until the inline mark has rendered.
  let release;
  const gate=new Promise(done=>release=done);
  await p.route(host+'**',async route=>{
   const name=new URL(route.request().url()).pathname.slice(1)||'index.html';
   if(name.endsWith('.bin')||name.startsWith('orbit/flight.'))await gate;
   if(live)return route.continue();
   return route.fulfill({path:path.join(root,name===miss?'404.html':path.basename(name)),status:name===miss?404:200});
  });
  const home=await p.goto(host,{waitUntil:'commit'});
  assert((await home.body()).equals(file('index.html')));
  await p.waitForSelector('#entry-signal:visible',{timeout:7500});
  const early=await p.evaluate(async()=>{
   const canvas=document.getElementById('entry-signal');
   window.firstSignal=canvas;
   const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
   const shot=()=>{
    ctx.clearRect(0,0,300,150);ctx.drawImage(canvas,0,0,300,150);
    return ctx.getImageData(0,0,300,150).data;
   };
   const a=shot();
   await new Promise(resolve=>setTimeout(resolve,240));
   const b=shot();
   return {changed:b.reduce((n,c,i)=>n+(Math.abs(c-a[i])>32),0),
    visible:!!document.querySelector('#launch-pad progress').offsetWidth&&!document.querySelector('#loading[data-ready]')};
  });
  console.log('Before runtime or model:',early);assert(early.visible&&early.changed>100);
  await p.screenshot({path:path.join(__dirname,'checks/loading.png')});
  release();
  await p.waitForSelector('#loading[data-ready]');
  const moving=await p.evaluate(async()=>{
   let error=0,frames=0,active=0;
   const end=performance.now()+1850;
   while(performance.now()<end){
    await new Promise(requestAnimationFrame);
    const c=document.getElementById('entry-signal');
    if(c!==window.firstSignal)throw Error('signal restarted');
    if(c.hidden)continue;
    const a=document.querySelector('#entry-mark img').getBoundingClientRect(),b=c.getBoundingClientRect();
    error=Math.max(error,Math.abs(a.left+a.width/2-b.left-b.width/2),Math.abs(a.top+a.height/2-b.top-b.height/2));
    frames++;if(a.width>document.querySelector('#entry-mark img').offsetWidth*1.01)active++;
   }
   return {error,frames,active};
  });
  console.log('Alignment through centering',moving);
  assert(moving.error<1&&moving.active>0);
  await p.waitForSelector('#entry-signal:visible');
  const frames=await p.evaluate(async()=>{
   const canvas=document.querySelector('#entry-signal'),logo=document.querySelector('#loading img');
   const rect=canvas.getBoundingClientRect(),mark=logo.getBoundingClientRect();
   if(Math.abs(mark.width*1.6-rect.width)>1.5||getComputedStyle(logo).opacity!=='0')throw Error('mark alignment');
   const times=[];
   for(let i=0;i<3;i++){
    const wait=hidden=>new Promise(done=>{
     function frame(){if(canvas.hidden===hidden)done(performance.now());else requestAnimationFrame(frame)}
     frame();
    });
    const begin=await wait(true);times.push(Math.round((await wait(false))-begin));
   }
   return times;
  });
  console.log('Visible gaps ms',frames);
  assert(frames.every(t=>t>=130&&t<=590));
  await p.waitForTimeout(300);
  await p.screenshot({path:path.join(__dirname,'checks/home.png')});
  await p.keyboard.press('Enter');
  await p.waitForSelector('#entry-fragments');
  await p.waitForFunction(()=>document.querySelector('#loading').hidden);
  assert.equal(await p.locator('#entry-signal').count(),0);
  const bundle=file('404.html').toString().match(/src="\/(orbit\/lost\.[a-f0-9]+\.js)"/)[1];
  const code=p.waitForResponse(host+bundle);
  const response=await p.goto(host+miss);
  assert.equal(response.status(),404);assert((await response.body()).equals(file('404.html')));
  assert((await (await code).body()).equals(file(bundle)));
  await p.waitForFunction(()=>document.querySelectorAll('[data-shard]').length===12&&document.querySelector('#radio').width>300);
  const poses=()=>p.locator('[data-shard]').evaluateAll(items=>items.map(c=>c.style.transform));
  const a=await poses();await p.waitForTimeout(510);const d=await poses();
  assert(a.every((s,i)=>s!==d[i]));assert.equal(new Set(d).size,12);
  await p.screenshot({path:path.join(__dirname,'checks/missing.png')});
  assert.deepEqual(errors,[]);
  console.log(live?'Live passed':'Local passed','Logo, glass, 404 response, 12 unique moving shards');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
