const assert=require('node:assert/strict');
const {join,basename}=require('node:path');
const {chromium}=require('playwright');
const release=join(__dirname,'../../../../outputs/tinole-orbit');
const home='https://tinole.site/';

async function check(browser){
 const page=await browser.newPage({viewport:{width:1280,height:608},deviceScaleFactor:1.5,reducedMotion:'no-preference'});
 const errors=[];
 page.setDefaultTimeout(120000);
 page.on('pageerror',error=>errors.push(error.message));
 page.on('console',message=>{if(message.type()==='error')errors.push(message.text().slice(0,300))});
 await page.route(home+'**',route=>route.fulfill({path:join(release,basename(new URL(route.request().url()).pathname)||'index.html')}));
 await page.addInitScript(()=>{
  const proto=WebGL2RenderingContext.prototype,lookup=proto.getUniformLocation;
  const parameter=proto.getProgramParameter,info=proto.getProgramInfoLog;
  const programs=new Set(),ready=new WeakSet(),early=new WeakSet();
  const stats=window.flightStats={main:0,ripple:false,lost:false,parallel:false,pending:false,released:false,early:false};
  proto.getProgramParameter=function(program,key){
   const result=parameter.call(this,program,key);
   if(this.canvas.id==='entry-signal'){
    const parallel=this.getExtension('KHR_parallel_shader_compile');
    if(key===parallel?.COMPLETION_STATUS_KHR&&result)ready.add(program);
    if(key===this.LINK_STATUS)stats.signalReady=!parallel||ready.has(program);
   }else if(this.canvas.matches('#scene canvas')&&key===this.getExtension('KHR_parallel_shader_compile')?.COMPLETION_STATUS_KHR){
    stats.pending=true;
    if(!stats.released)return false;
    if(result)ready.add(program);
   }
   return result;
  };
  proto.getProgramInfoLog=function(program){
   if(!ready.has(program))early.add(program);
   return info.call(this,program);
  };
  document.addEventListener('webglcontextlost',event=>{
   if(event.target.matches('#scene canvas'))stats.lost=true;
  },true);
  proto.getUniformLocation=function(program,name){
   const location=lookup.call(this,program,name);
   if(location&&this.canvas.matches('#scene canvas')){
    if(name==='writeCoverage'){
     stats.main=programs.add(program).size;
     stats.parallel=!!this.getExtension('KHR_parallel_shader_compile');
     if(!ready.has(program)||early.has(program))stats.early=true;
    }
    if(name==='waveAt')stats.ripple=true;
   }
   return location;
  };
 });
 await page.goto(home);
 await page.waitForFunction(()=>flightStats.pending||flightStats.main);
 if(await page.evaluate(()=>flightStats.pending)){
  await page.setViewportSize({width:1180,height:780});
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  assert(await page.evaluate(()=>!flightStats.main&&document.querySelector('#entry-art').disabled&&
   document.querySelector('#loading progress').value<100&&!document.querySelector('#loading[data-ready]')));
  await page.setViewportSize({width:1280,height:608});
  await page.evaluate(()=>flightStats.released=true);
 }
 await page.waitForSelector('#loading[data-ready]',{state:'attached'});
 const startup=await page.evaluate(()=>flightStats);
 assert.equal(startup.signalReady,true,'The loading mark must wait for background linking before checking link status');
 if(startup.parallel)assert(!startup.early,'The flight must wait for background linking before querying the program or drawing');
 await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('#loading').hidden);
 await page.waitForFunction(()=>!document.querySelector('#entry-fragments'));
 const before=await page.evaluate(()=>flightStats);
 assert.equal(before.main,1,'The flight must have a single sky program at entry');
 await page.mouse.move(817,277);
 await page.waitForFunction(()=>flightStats.ripple);
 await page.mouse.wheel(0,120);
 await page.waitForFunction(()=>Number(document.documentElement.dataset.frame)===1);
 const after=await page.evaluate(()=>flightStats);
 assert.deepEqual(errors,[]);
 assert.equal(after.lost,false);
 assert.equal(after.main,before.main,'The ripple must reuse the original flight program');
 console.log('Flight scroll passed',after);
}

(async()=>{
 const browser=await chromium.launch({channel:process.argv[2]||'chrome',headless:true,args:['--enable-gpu']});
 try{await check(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
