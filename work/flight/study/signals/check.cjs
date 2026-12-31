// Local file previews only. Instrument the in-memory response for fixed phases.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {resolve}=require('node:path'),{pathToFileURL}=require('node:url');
const out=resolve(__dirname,'../../../../outputs');
const save=resolve(__dirname,'checks');
fs.mkdirSync(save,{recursive:true});
const snap=(p,name)=>p.screenshot({path:resolve(save,name+'.png')});
const hook=`
 paused=true;resume();
 window.qa={surface,sequence,frame(mode,t=.51,side=0){
  target=side;time=t;pin=mode;
  sequence.mode=t>=(mode===1?.95:1.08)?0:mode;sequence.elapsed=t;
  draw();
  return {probe,logo};
 }};
`;

// Compare the same phase and pose. A should have no effect on the instrument,
// B should leave the DOM mark visible. A missing shader must fail the test.
async function measure(p,lost){
 const report=await p.evaluate(lost=>{
  const {surface:s,frame}=window.qa;
  const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d',{willReadFrequently:true});
  sheet.width=innerWidth;sheet.height=innerHeight;
  function image(mode,side){
   const {probe,logo}=frame(mode,.51,side);
   ctx.clearRect(0,0,innerWidth,innerHeight);
   if(!lost&&(getComputedStyle(document.querySelector('#mark')).visibility==='hidden')!==(side===0&&mode!==0))throw new Error('wrong active layer');
   for(const el of document.querySelectorAll('#radio')){
    if(getComputedStyle(el).visibility==='hidden')continue;
    const b=el.getBoundingClientRect();
    ctx.drawImage(el,b.left,b.top,b.width,b.height);
   }
   return [probe,logo].filter(Boolean).map(({x,y,w,h})=>ctx.getImageData(x-.23*w,y-.23*h,.46*w,.46*h).data);
  }
  const base=image(0,0);
  const count=(data,index)=>data.reduce((n,v,i)=>n+(i%4===3&&Math.abs(v-base[index][i])>30),0);
  const diffs=[];
  for(const side of lost?[1]:[0,1]){
   for(const mode of [1,2,3,4])diffs.push({side,mode,changed:image(mode,side).map(count)});
  }
  return {diffs,targets:[s.live.width,s.live.height],canvas:[s.renderer.domElement.width,s.renderer.domElement.height]};
 },lost);
 console.log(lost?'404':'preview',report.targets,report.canvas,report.diffs.map(m=>m.changed));
 for(const {side,mode,changed} of report.diffs){
  assert(changed[1-side]>80,JSON.stringify({side,mode,changed}));
  if(!lost)assert(changed[side]<changed[1-side]*.04,JSON.stringify({side,mode,changed}));
 }
}

// Optional side-by-side screen recording for the conversation.
async function record(p){
 const sharp=require(require.resolve('sharp',{paths:[__dirname,process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node']}));
 const frames=[],delays=[];
 await p.setViewportSize({width:1440,height:728});
 await p.waitForTimeout(150);
 for(const mode of [1,2,3,4]){
  for(let step=0;step<=22;step++){
   const url=await p.evaluate(([mode,step])=>{
    const film=Object.assign(document.createElement('canvas'),{width:896,height:300});
    const g=film.getContext('2d');
    for(const side of [0,1]){
     const {probe,logo}=qa.frame(mode,step*.05,side);
     const {x,y}=side?probe:logo;
     g.save();g.translate(448*side,0);
     g.beginPath();g.rect(0,0,448,300);g.clip();
     for(const el of document.querySelectorAll('#entry-chart,#entry-orbits,#mark,#radio')){
      if(getComputedStyle(el).visibility==='hidden')continue;
      const r=el.getBoundingClientRect();
      g.drawImage(el,r.left+(side?196:215)-x,r.top+(side?174:167)-y,r.width,r.height);
     }
     g.fillStyle='#fffced';g.font='14px system-ui';
     g.fillText(side?'B   旅行者号':'A   组合标志',25,30);
     g.fillStyle='#ec7235';g.fillRect(25,40,16,2);g.restore();
    }
    g.fillStyle='#aecaff55';g.fillRect(447,0,1,300);
    return film.toDataURL();
   },[mode,step]);
   const data=Buffer.from(url.split(',')[1],'base64');
   if(step===10)fs.writeFileSync(resolve(save,'paired'+mode+'.png'),data);
   frames.push(await sharp(data).removeAlpha().raw().toBuffer());
   delays.push(step===22?[100,320,210,280][mode-1]:50);
  }
 }
 await sharp(Buffer.concat(frames),{raw:{width:896,height:300*frames.length,pageHeight:300,channels:3}})
  .gif({loop:0,delay:delays,dither:.3,effort:4}).toFile(resolve(out,'tinole-signal-pair.gif'));
}
async function main(){
 const {b,p}=await require('../../test.cjs')();
 const errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,300))});
 try{
  for(const lost of [false,true]){
   const path=resolve(out,lost?'404.html':'tinole-signal-preview.html');
   const url=pathToFileURL(path).href;
   await p.route(url,route=>route.fulfill({contentType:'text/html',body:fs.readFileSync(path,'utf8').replace('// SIGNAL_CAPTURE',hook)}));
   await p.goto(url);await p.waitForFunction(()=>!!window.qa,null,{timeout:8000});
   for(const [width,height] of [[1440,900],[390,844],[320,568],[768,1024],[844,390]]){
    await p.setViewportSize({width,height});await p.waitForTimeout(110);
    if(width===1440||width===390)await measure(p,lost);
    if(lost){
     const motion=await p.evaluate(()=>{
      const frames=[.05,1.15,2.4,4.2].map(t=>{
       qa.frame(0,t);
       return [...document.querySelectorAll('[data-shard]')].map(c=>c.style.transform);
      });
      return frames[0].map((_,i)=>new Set(frames.map(f=>f[i])).size);
     });
     assert.equal(motion.length,12);assert(motion.every(n=>n===4));
     const rect=await p.locator('.return').boundingBox();
     assert(rect.y+rect.height<=height&&rect.x>0);
     assert.equal(await p.locator('.return').getAttribute('href'),'https://tinole.site/');
    }
    for(const i of (lost?[0,1,2,3,4]:[0,1])){
     if(width!==1440&&width!==390&&i!==1)continue;
     const mode=lost?i:1;
     await p.evaluate(([mode,i])=>window.qa.frame(mode,mode?.51:1.1,i),[mode,i]);
     await snap(p,(lost?'lost':'signal')+width+'-'+i);
    }
   }
   await p.emulateMedia({reducedMotion:'reduce'});await p.waitForTimeout(100);
   assert((await p.screenshot()).equals(await p.screenshot()),'reduced motion did not settle');
   await p.emulateMedia({reducedMotion:'no-preference'});
   if(!lost){
    await p.locator('#pause').click();
    await p.locator('#targets button').last().click();
    assert.equal(await p.locator('#targets button').last().getAttribute('aria-pressed'),'true');
    await p.locator('#modes button').nth(2).click();
    assert.equal(await p.locator('#modes button').nth(2).getAttribute('aria-pressed'),'true');
    if(process.argv.includes('--record'))await record(p);
   }
  }
  // Also open the actual local files without a test hook or intercepted response.
  await p.unrouteAll();
  await p.setViewportSize({width:1280,height:800});
  await p.goto(pathToFileURL(resolve(out,'tinole-signal-preview.html')).href);
  await p.waitForFunction(()=>document.querySelector('#mark').style.visibility==='hidden');
  await p.waitForFunction(()=>document.querySelector('#mark').style.visibility==='visible');
  await p.locator('#targets button').last().click();
  await p.locator('#modes button').nth(3).click();
  await p.locator('#pause').click();
  await p.waitForTimeout(850);
  const frozen=await p.screenshot();
  await p.waitForTimeout(150);
  assert(frozen.equals(await p.screenshot()),'pause');
  await p.locator('#pause').click();
  await p.waitForTimeout(350);assert(!frozen.equals(await p.screenshot()),'resume');
  await p.locator('a[href="404.html"]').click();
  await p.waitForFunction(()=>document.getElementById('radio')?.width>300);
  await p.waitForTimeout(500);
  const before=await p.screenshot();
  await p.waitForTimeout(450);
  assert(!before.equals(await p.screenshot()),'lost signal frozen');
  assert.deepEqual(errors,[]);
  console.log('Local previews: animation, switch, pause, resume, 404 link passed.');
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
