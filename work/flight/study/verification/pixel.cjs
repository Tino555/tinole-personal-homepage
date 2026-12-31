const assert=require('node:assert/strict'),{join}=require('node:path');
const out=join(__dirname,'../../../../outputs/tinole-orbit'),live=process.argv.includes('live');
const old='https://game.tinole.site',site='https://tinole.site',url=site+'/pixel/';
(async()=>{
 const {b}=await require('../../test.cjs')();
 try{
  for(const mode of ['empty','current','unavailable']){
   const context=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
   const p=await context.newPage(),errors=[];
   let checks=0;
   p.on('pageerror',e=>errors.push(e.message));
   p.on('request',r=>{if(r.url().includes('?pixel-save'))checks++});
   if(!live)await p.route(url+'**',r=>{
    const path=new URL(r.request().url()).pathname;
    return r.fulfill({path:join(out,path==='/pixel/'?'pixel/index.html':path)});
   });
   if(!live||mode==='unavailable')await p.route(old+'/**',r=>mode==='unavailable'?r.abort():r.fulfill({path:join(__dirname,'../pixel-legacy.html')}));
   await p.addInitScript(({old,site,mode})=>{
    if(location.origin===old){
     localStorage.setItem('tinole.journey.v1',JSON.stringify({coins:123,echo:[0,1]}));
     localStorage.setItem('tinole.best','76');
     localStorage.setItem('tinole.tilt','1');
     localStorage.setItem('unrelated','unused');
    }else if(location.origin===site&&mode==='current'&&!localStorage.getItem('tinole.journey.v1')){
     localStorage.setItem('tinole.journey.v1',JSON.stringify({coins:999,echo:[1]}));
     localStorage.setItem('tinole.best','99');
    }
   },{old,site,mode});
   await p.goto(mode==='empty'?old+'/?source=test#lake':url);
   if(mode==='empty')await p.waitForURL(url+'?source=test#lake');
   const ready=()=>p.waitForFunction(()=>document.title.includes('星落物语')&&!document.documentElement.dataset.boot&&typeof trek!=='undefined');
   await ready();
   const data=await p.evaluate(()=>[trek.data.coins,localStorage.getItem('tinole.best'),localStorage.getItem('unrelated')]);
   assert.deepEqual(data,mode==='current'?[999,'99',null]:mode==='empty'?[123,'76',null]:[0,null,null]);
   await p.locator('#play').tap();
   await p.locator('[data-route=echoes]').tap();
   await p.waitForSelector('#echoes:not([hidden])');
   await p.reload();await ready();
   assert.equal(checks,mode==='unavailable'?2:1);
   assert.deepEqual(errors,[]);
   console.log(mode,'save, map, Echo Cat, reload OK');
   await context.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
