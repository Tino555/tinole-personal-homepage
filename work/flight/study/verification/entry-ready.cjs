// Cold load the release build, then activate the signature at the earliest
// possible moment. Test-only instrumentation, no hooks in the flight app.
const assert=require('node:assert/strict');
const fs=require('node:fs'),{join,basename}=require('node:path');
const home='https://tinole.site/',root=join(__dirname,'../../../../outputs/tinole-orbit');
const live=process.argv.includes('live');
async function check(browser,phone,slow=false){
 const page=await browser.newPage(phone?{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1440,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'||/unavailable|GL_INVALID/i.test(m.text()))errors.push(m.text().slice(0,200))});
 if(!live)await page.route(home+'**',r=>r.fulfill({path:join(root,basename(new URL(r.request().url()).pathname)||'index.html')}));
 await page.addInitScript(slow=>{
  const state=window.timing={links:[],progress:[],frames:[]},time=()=>Math.round(performance.now());
  const proto=WebGL2RenderingContext.prototype,link=proto.linkProgram;
  if(slow){
   const wait=proto.clientWaitSync;
   proto.clientWaitSync=function(...args){
    if(this.canvas.parentElement?.id==='scene'&&!state.resume){
     state.blocked=true;
     return this.TIMEOUT_EXPIRED;
    }
    return wait.apply(this,args);
   };
  }
  proto.linkProgram=function(program){
   const canvas=this.canvas;
   state.links.push([time(),canvas.id||canvas.parentElement?.id]);
   return link.call(this,program);
  };
  const inspect=()=>{
   const meter=document.querySelector('#loading progress'),mark=document.querySelector('#entry-art'),panel=document.querySelector('#loading');
   if(!meter)return;
   const value=meter.value;
   if(value!==state.progress.at(-1)?.[1]&&value>=79)state.progress.push([time(),value]);
   if(value===100&&state.full==null){
    state.full=time();
    state.available=panel.hasAttribute('data-ready')&&!mark.disabled;
    state.fonts=document.fonts.check('16px "Tinole Song"','轨道');
    state.chapter=document.documentElement.dataset.frame;
    state.beforeClick=state.links.length;
   }
   if(!mark.disabled&&panel.hasAttribute('data-ready')&&state.click==null){
    state.click=time();
    mark.click();
    state.open=time();
    state.overlay=!!document.querySelector('#entry-fragments');
    requestAnimationFrame(function sample(){
     state.frames.push(time());
     if(!panel.hidden)requestAnimationFrame(sample);
    });
   }
   if(panel.hidden&&state.done==null){
    state.done=time();
    state.shards=!!document.querySelector('#entry-fragments');
   }
  };
  new MutationObserver(inspect).observe(document,{subtree:true,attributes:true,attributeFilter:['value','disabled','data-ready','hidden']});
 },slow);
 const response=await page.goto(home,{waitUntil:'domcontentloaded'});
 assert((await response.body()).equals(fs.readFileSync(join(root,'index.html'))));
 if(slow){
  await page.waitForFunction(()=>timing.blocked);
  await page.setViewportSize({width:1180,height:780});
  await page.waitForTimeout(450);
  assert(await page.evaluate(()=>document.querySelector('#entry-art').disabled&&
    document.querySelector('#loading progress').value<100&&!document.querySelector('#loading[data-ready]')));
  await page.evaluate(()=>timing.resume=true);
 }
 await page.waitForFunction(()=>timing.done!=null&&!document.querySelector('#scene').inert);
 const t=await page.evaluate(()=>timing);
 console.log(slow?'delayed GPU':phone?'phone':'desktop', {progress:t.progress,fullToClick:t.click-t.full,clickToGlass:t.open-t.click,clickToFirstFrame:t.frames[0]-t.click,entry:t.done-t.click,lateLinks:t.links.slice(t.beforeClick),available:t.available});
 if(!phone){
  await page.mouse.wheel(0,120);
  await page.waitForFunction(()=>Number(document.documentElement.dataset.frame)>0);
  assert(await page.locator('#entry-fragments').count(),'the wheel must work before the last shards leave');
 }
 await page.waitForSelector('#entry-fragments',{state:'detached',timeout:4000});
 await page.close();
 assert.deepEqual(errors,[]);
 assert.equal(t.chapter,'0.00000');assert(t.fonts&&t.overlay);
 assert(t.available&&t.shards,'100% must mean enabled and controls must unlock during the reveal');
 assert.deepEqual(t.links.slice(t.beforeClick),[],'no first shader compile during the reveal');
}
(async()=>{
 const {b}=await require('../../test.cjs')();
 try{
  for(const phone of [false,true])await check(b,phone);
  if(!live)await check(b,false,true);
 }
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
