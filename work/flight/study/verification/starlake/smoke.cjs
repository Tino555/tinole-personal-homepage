const fs=require('node:fs'),{join}=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const dir=join(__dirname,'../../../../../outputs/tinole-orbit');
const source=process.argv[2]==='live'?'live':'local';
const files=['index.html',...fs.readFileSync(join(dir,'files.txt'),'utf8').trim().split('\n')];
const url='https://tinole.site/';
(async()=>{
 const {b,p}=await require('../../../test.cjs')();const errors=[];
 try{
 for(const touch of [false,true]){
  const page=touch?await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}):p;
  const checks=[];page.on('response',r=>{if(!r.url().startsWith(url))return;
   const name=r.url().split('#')[0].split('/').pop()||'index.html';
   if(files.includes(name))checks.push(r.body().then(data=>{assert(data.equals(fs.readFileSync(join(dir,name))),name+' mismatch');return name}));
  });
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||/warning.*GL|unavailable/i.test(m.text()))errors.push(m.text().slice(0,140))});
  if(source==='local')await page.route('https://tinole.site/**',r=>{
   const name=r.request().url().split('#')[0].split('/').pop()||'index.html';
   return files.includes(name)?r.fulfill({path:join(dir,name)}):r.abort();
  });
  if(source==='local')await page.route('https://game.tinole.site/**',r=>r.fulfill({contentType:'text/html',body:'<title>game</title>ok'}));
  await page.emulateMedia({reducedMotion:touch?'reduce':'no-preference'});
  await page.goto(url+'#pixel');await page.waitForFunction(()=>document.querySelector('#loading').hasAttribute('data-ready')&&!document.querySelector('#enter-orbit').hidden);
  if(touch){const {x,y,width,height}=await page.locator('#enter-orbit').boundingBox();await page.touchscreen.tap(x+.5*width,y+.53*height)}else await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('#loading').hidden&&+document.documentElement.dataset.frame===2);
  assert.deepEqual((await Promise.all(checks)).sort(),files.slice().sort());
  const play=page.locator('#scene > #interface #play');assert(await play.isVisible());assert.equal(await play.getAttribute('href'),'https://game.tinole.site/');
  const choose=async n=>{const btn=page.locator('#scene > #interface #bay button').nth(n);if(touch)await btn.tap({timeout:3000});else await btn.click({timeout:3000});await page.waitForFunction(n=>document.querySelectorAll('#bay button')[n].getAttribute('aria-pressed')==='true',n);await page.waitForTimeout(1850)};
  console.log('world controls',await page.locator('#scene > #interface #bay').boundingBox());
  await choose(1);assert(await play.isHidden());await choose(2);assert(await play.isHidden());await choose(0);assert(await play.isVisible());
  if(touch)await page.touchscreen.tap(211,250);
  else{
   await page.mouse.move(1020,394);await page.waitForTimeout(420);
   assert.equal(await page.locator('#scene > canvas').evaluate(c=>c.style.cursor),'pointer');
   await page.mouse.click(1030,396);await page.waitForFunction(()=>document.querySelector('#portal'));
  }
  await page.waitForURL('https://game.tinole.site/',{waitUntil:'domcontentloaded',timeout:12000});
  if(source==='live')assert.match(await page.title(),/星落物语/);
  await page.goBack({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#loading').hidden&&+document.documentElement.dataset.frame===2);
  assert.equal(await page.locator('#scene > #interface #bay [aria-pressed=true]').textContent(),'星落湖畔');
  console.log(source,touch?'mobile':'desktop','assets, select three worlds, open via cat, return OK');
 }
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
