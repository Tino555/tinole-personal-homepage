const {join,basename}=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const home='https://tinole.site/',root=join(__dirname,'../../../../outputs/tinole-orbit');
const live=process.argv.includes('live');
async function run(b,mode){
 const mobile=mode==='domain', reduced=mode==='reduced'||mode==='fallback';
 const page=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},
     hasTouch:mobile,isMobile:mobile,reducedMotion:reduced?'reduce':'no-preference'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if((m.type()==='error'||/unavailable|GL_INVALID/.test(m.text()))&&!(mode==='fallback'&&m.text().includes('Probe unavailable')))errors.push(m.text().slice(0,100))});
 let resume;
 const gate=new Promise(r=>resume=r);
 await page.route(home+'**',async r=>{
  const name=basename(new URL(r.request().url()).pathname)||'index.html';
  if(name.startsWith('flight.'))await gate;
  if(live)return r.continue();
  if(mode==='fallback'&&name.startsWith('flight.')){
   const body=fs.readFileSync(join(root,name),'utf8').replace('const geometry=await voyagerMesh(T);','throw Error("no probe");');
   return r.fulfill({body,contentType:'text/javascript'});
  }
  return r.fulfill({path:join(root,name)});
 });
 await page.addInitScript(()=>{
  window.activations=[];
  document.addEventListener('click',event=>{
   const button=event.target.closest('#entry-art,#enter-orbit');
   if(button)activations.push(button.id);
  },true);
  window.entries=0;
  new MutationObserver(events=>{for(const e of events)if(e.target.id==='loading')entries++}).observe(document,{subtree:true,attributes:true,attributeFilter:['data-opening']});
 });
 const response=await page.goto(home,{waitUntil:'commit'});
 assert((await response.body()).equals(fs.readFileSync(join(root,'index.html'))));
 const mark=page.locator('#entry-art');
 await mark.waitFor();
 assert(await mark.isDisabled());
 const tap=async (selector,dx,dy)=>{
  const {x,y}=await page.locator(selector).evaluate((el,[dx,dy])=>{
   const r=el.getBoundingClientRect();
   const x=Math.round(r.left+r.width*dx),y=Math.round(r.top+r.height*dy);
   const hit=document.elementFromPoint(x,y).closest('button');
   if(hit!==el.closest('button'))throw Error('Hit wrong button '+hit?.id+' at '+[x,y]);
   return {x,y};
  },[dx,dy]);
  if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
 };
 const initial=await mark.boundingBox();
 await page.mouse.click(initial.x+initial.width/2,initial.y+initial.height/2);
 assert.deepEqual(await page.evaluate(()=>activations),[]);
 resume();await page.waitForSelector('#loading[data-ready] #entry-art:enabled');
 if(mode==='fallback'){
  assert(await page.locator('#enter-orbit').isHidden());
  await mark.click();
 }else if(mode==='probe'){
  await page.waitForSelector('#enter-orbit[data-parked]');
  const mirror=await page.locator('#enter-orbit').getAttribute('data-mirror');
  await tap('#enter-orbit canvas',mirror===null?.68:.32,.37);
 }else if(mode==='keyboard'||mode==='reduced'){
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'entry-art');
  await page.keyboard.press(mode==='keyboard'?'Space':'Enter');
 }else if(mobile){
  await page.waitForSelector('#enter-orbit[data-parked]');
  await tap('#entry-art',.77,.91);
 }else{
  await page.waitForTimeout(620);
  await tap('#entry-art',.39,.47);
 }
 if(!reduced){
  await page.waitForSelector('#entry-fragments');
  await page.evaluate(()=>document.querySelector('#enter-orbit').click());
  assert.equal(await page.locator('#entry-fragments').count(),1);
 }
 await page.waitForFunction(()=>document.querySelector('#loading').hidden&&!document.querySelector('#scene').inert);
 assert.equal(await page.evaluate(()=>activations[0]),mode==='probe'?'enter-orbit':'entry-art');
 assert.equal(await page.evaluate(()=>entries),reduced?0:1);
 // Outer shards may finish after the controls are already available.
 if(!reduced)await page.waitForSelector('#entry-fragments',{state:'detached',timeout:4000});
 assert.equal(await page.locator('#entry-fragments').count(),0);
 assert.equal(await page.locator('h1').textContent(),'把想象送入轨道。');
 if(mode==='keyboard'||mode==='reduced')assert.equal(await page.evaluate(()=>document.activeElement.id),'brand');
 assert.deepEqual(errors,[]);
 console.log(mode,'OK');await page.close();
}
(async()=>{
 const {b}=await require('../../test.cjs')();
 try{for(const mode of live?['signature','domain','probe']:['signature','domain','probe','keyboard','reduced','fallback'])await run(b,mode)}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
