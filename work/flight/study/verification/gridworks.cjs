// Serve the actual production files in an isolated browser context or
// validate the public build with "node verification/gridworks.cjs live".
const fs=require('node:fs'),{join}=require('node:path'),assert=require('node:assert/strict');
const live=process.argv.includes('live');
const out=join(__dirname,'../../../../outputs'),dir=join(out,'tinole-orbit');
const url='https://tinole.site/',entry=url+'gridworks/';
const assets=new Set(fs.readFileSync(join(dir,'files.txt'),'utf8').trim().split('\n'));
async function check(page,touch){
 const errors=[],attempts=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(r.url()===entry)attempts.push(r.url())});
 if(!live)await page.route(url+'**',r=>{
  const path=new URL(r.request().url()).pathname;
  const file=path==='/'?'index.html':path==='/gridworks/'?'gridworks/index.html':
   path.startsWith('/orbit/')&&assets.has(path.slice(7))?path.slice(7):null;
  return file?r.fulfill({path:join(dir,file)}):r.abort();
 });
 const shot=name=>page.screenshot({path:join(out,'gridworks-model',(touch?'phone-':'desktop-')+name+'.png'),scale:'css'});
 const play=page.locator('#interface #play');
 const wait=frame=>page.waitForFunction(f=>document.querySelector('#loading')?.hidden&&Number(document.documentElement.dataset.frame)===f,frame);
 const enter=async frame=>{
  await page.waitForSelector('#enter-orbit:not([hidden])');
  await page.keyboard.press('Enter');await wait(frame);
 };
 await page.goto(url+(touch?'#worlds':'#gridworks'));
 await enter(2);
 if(touch){
  await page.locator('#bay button').nth(1).tap();assert(await play.isHidden());
  await page.locator('#bay button').nth(2).tap();
  await page.waitForTimeout(3400);
 }
 assert.equal(await play.getAttribute('href'),'/gridworks/');
 const selected=page.locator('#bay [aria-pressed="true"]');
 assert.equal(await selected.textContent(),'格点工厂');
 assert.equal(attempts.length,0);
 await page.waitForTimeout(550);await shot('bay');
 const frame=await page.evaluate(()=>document.querySelector('footer').scrollWidth<=innerWidth);
 assert(frame,'controls overflow the viewport');
 if(touch)await play.tap();
 else await page.mouse.click(994,492);
 await page.waitForSelector('#portal.mill-arrival',{timeout:5000});
 assert.equal(await page.locator('#portal span').textContent(),'正在进入格点工厂');
 // Sample the insert relative to the G, including the glass reveal and landing.
 const {offsets,gaps,mark}=await page.locator('#portal svg').evaluate(svg=>{
  const [shell,insert]=svg.querySelectorAll('path');
  const box=insert.getBBox();
  // Locate each sloping edge in SVG coordinates, independent of the bounce.
  function edge(path,x,lo,hi){
   const inside=y=>path.isPointInFill(new DOMPoint(x,y));
   const start=inside(lo);
   if(start===inside(hi))throw Error('missing edge at x='+x);
   for(let i=0;i<15;i++){
    const mid=(lo+hi)/2;
    if(inside(mid)===start)lo=mid;else hi=mid;
   }
   return (lo+hi)/2;
  }
  const gaps=[];
  for(const dx of [.5,2,4,6,8,9.5]){
   for(const x of [22-dx,22+dx]){
    gaps.push(edge(insert,x,10,16.5)-edge(shell,x,8,16.5));
   }
   gaps.push(edge(shell,22+dx,16.5,25)-edge(insert,22+dx,16.5,25));
  }
  const [cycle]=insert.getAnimations(),time=cycle.currentTime;
  const {delay,duration}=cycle.effect.getTiming();
  const samples=[0,delay,...[.17,.34,.51,.68,.85,1].map(t=>delay+t*duration)].map(ms=>{
   cycle.currentTime=ms;
   const relative=shell.getScreenCTM().inverse().multiply(insert.getScreenCTM());
   // At x=22 the G's cutout spans y=10 to y=23 in the 44-unit viewBox.
   const top=box.y+relative.f;
   return [relative.e,relative.f,top-10,23-(top+box.height)];
  });
  cycle.currentTime=time;
  return {offsets:samples,gaps,mark:[svg.getAttribute('viewBox'),svg.getAttribute('fill'),
   ...[shell,insert].map(path=>[path.getAttribute('d'),path.getAttribute('fill')])]};
 });
 assert(gaps.every(gap=>Math.abs(gap-1)<.002),'uneven sloping gaps: '+gaps.map(g=>g.toFixed(3)));
 const [initial,start,rising,peak,falling,landed,rest,end]=offsets.map(([,y])=>y);
 for(const i of [0,1,5,6,7]){
  const [,,above,below]=offsets[i];
  assert(above>0&&Math.abs(above-below)<.01,`uneven insert clearance at sample ${i}: ${above} above, ${below} below`);
 }
 assert(offsets.every(([x,y])=>Math.abs(x)<.01&&y<.01),'insert moved sideways or below its seat');
 assert([initial,start,landed,rest,end].every(y=>Math.abs(y)<.01),'insert must start and land in its seat');
 assert(peak<0&&[rising,falling].every(y=>peak<y&&y<peak/2),'expected a bounce with a slow apex: '+offsets);
 if(!touch){await page.waitForTimeout(480);await shot('portal')}
 await page.waitForURL(entry,{timeout:18000});
 await page.locator('.home-copy h1').waitFor();
 assert.equal(await page.locator('.home-copy h1').innerText(),'格点工厂');
 await page.locator('.home-art img').evaluate(img=>img.decode());
 const brand=await page.locator('.home-header .brand img').evaluate(async img=>{
  await img.decode();
  if(img.src!==document.querySelector('link[rel=icon]').href)throw Error('favicon differs from header');
  const svg=new DOMParser().parseFromString(atob(img.src.split(',')[1]),'image/svg+xml').documentElement;
  return [svg.getAttribute('viewBox'),svg.getAttribute('fill'),
   ...Array.from(svg.querySelectorAll('path'),path=>[path.getAttribute('d'),path.getAttribute('fill')])];
 });
 assert.deepEqual(brand,mark,'portal differs from the Gridworks header and favicon');
 await shot('game');
 assert.equal(attempts.length,1);
 await page.goBack({waitUntil:'domcontentloaded'});
 await wait(2);assert.equal(page.url(),url);
 assert.equal(await selected.textContent(),'格点工厂');
 assert.equal(await play.getAttribute('href'),'/gridworks/');
 assert(await page.locator('#portal').count()===0);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.reload();await enter(0);assert.equal(page.url(),url);
 assert.equal(await page.evaluate(()=>!!history.state?.fromOrbit),false);
 await page.locator('#interface nav button').nth(2).click();await wait(2);
 assert.equal(await play.getAttribute('href'),'/pixel/');
 await page.locator('#bay button').nth(2).click();
 await play.click();await page.waitForURL(entry);
 await page.locator('[data-act=campaign]').click();
 await page.waitForFunction(()=>document.body.innerText.includes('第一块铁板'));
 assert.deepEqual(errors,[]);
 console.log(touch?'phone':'desktop','cargo, portal, game, return, refresh, reduced motion, campaign OK');
}
(async()=>{
 const {p,b}=await require('../../test.cjs')();
 fs.mkdirSync(join(out,'gridworks-model'),{recursive:true});
 try{
  if(!process.argv.includes('mobile'))await check(p,false);
  if(!process.argv.includes('desktop'))await check(await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2}),true);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
