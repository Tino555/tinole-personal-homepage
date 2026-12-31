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
  const checks=[];
  function checkAsset(r){
   if(!r.url().startsWith(url)||!r.ok())return;
   const name=r.url().split('#')[0].split('/').pop()||'index.html';
   if(files.includes(name))checks.push(r.body().then(data=>{assert(data.equals(fs.readFileSync(join(dir,name))),name+' mismatch');return name}));
  }
  page.on('response',checkAsset);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||/warning.*GL|unavailable/i.test(m.text()))errors.push(m.text().slice(0,140))});
  if(source==='local')await page.route('https://tinole.site/**',r=>{
   const path=new URL(r.request().url()).pathname;
   if(path.startsWith('/pixel/'))return r.fulfill({path:join(dir,path==='/pixel/'?'pixel/index.html':path)});
   const name=r.request().url().split('#')[0].split('/').pop()||'index.html';
   return files.includes(name)?r.fulfill({path:join(dir,name)}):r.abort();
  });

  if(source==='local')await page.route('https://game.tinole.site/**',r=>r.fulfill({path:join(__dirname,'../../pixel-legacy.html')}));
  await page.emulateMedia({reducedMotion:touch?'reduce':'no-preference'});
  const enter=async frame=>{
   await page.waitForFunction(()=>document.querySelector('#loading').hasAttribute('data-ready')&&!document.querySelector('#enter-orbit').hidden);
   if(touch){const {x,y,width,height}=await page.locator('#enter-orbit').boundingBox();await page.touchscreen.tap(x+.5*width,y+.53*height)}else await page.keyboard.press('Enter');
   await page.waitForFunction(frame=>document.querySelector('#loading').hidden&&+document.documentElement.dataset.frame===frame,frame);
  };
  // Cover both a shared link and the ordinary home → cargo route.
  await page.goto(touch?url:url+'#pixel');
  await enter(touch?0:2);
  if(touch){
   await page.locator('#interface nav button').nth(2).tap();
   await page.waitForFunction(()=>+document.documentElement.dataset.frame===2);
  }
  page.off('response',checkAsset);
  assert.deepEqual((await Promise.all(checks)).sort(),files.slice().sort());
  const play=page.locator('#scene > #interface #play');
  const contact=page.locator('#contact'),nav=page.locator('#interface nav button');
  const chapter=async index=>{
   if(touch)await nav.nth(index).tap();else await nav.nth(index).click();
   await page.waitForFunction(i=>+document.documentElement.dataset.frame===i,index);
   assert.equal(await page.locator('#interface a[href="/pixel/"]').count(),index===2?1:0);
   assert.equal(await contact.isVisible(),index===3);
  };
  assert.equal(await page.locator('#sources').count(),0);
  assert.equal(await contact.getAttribute('href'),'mailto:tinole@sina.cn');
  assert.equal(await contact.textContent(),'tinole@sina.cn');
  if(touch){
   await chapter(0);await chapter(1);await chapter(3);await chapter(2);
  }
  assert.equal(await play.getAttribute('href'),'/pixel/');
  assert(await play.isVisible(),'the cargo bay should open on a playable world');
  const choose=async n=>{const btn=page.locator('#scene > #interface #bay button').nth(n);if(touch)await btn.tap({timeout:3000});else await btn.click({timeout:3000});await page.waitForFunction(n=>document.querySelectorAll('#bay button')[n].getAttribute('aria-pressed')==='true',n);await page.waitForTimeout(1850)};
  console.log('world controls',await page.locator('#scene > #interface #bay').boundingBox());
  await choose(1);assert(await play.isHidden());await choose(2);assert.equal(await play.getAttribute('href'),'/gridworks/');await choose(0);assert(await play.isVisible());
  if(touch)await page.touchscreen.tap(211,250);
  else{
   await page.mouse.move(1020,394);await page.waitForTimeout(420);
   assert.equal(await page.locator('#scene > canvas').evaluate(c=>c.style.cursor),'pointer');
   await page.mouse.click(1030,396);await page.waitForFunction(()=>document.querySelector('#portal'));
  }
  await page.waitForURL(url+'pixel/',{waitUntil:'domcontentloaded',timeout:12000});
  assert.match(await page.title(),/星落物语/);
  await page.waitForSelector('html:not([data-boot])');
  await page.goBack({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#loading').hidden&&+document.documentElement.dataset.frame===2);
  assert.equal(await page.locator('#scene > #interface #bay [aria-pressed=true]').textContent(),'星落湖畔');
  assert.equal(page.url(),url);
  await page.reload();await enter(0);
  assert.equal(page.url(),url);
  assert.equal(await page.evaluate(()=>!!history.state?.fromOrbit),false);
  if(touch){
   await chapter(1);await chapter(2);
   await play.tap();
   await page.waitForURL(url+'pixel/',{waitUntil:'domcontentloaded'});
   await page.goBack({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('#loading').hidden&&+document.documentElement.dataset.frame===2);
   assert.equal(page.url(),url);
   await page.reload();await enter(0);
   assert.equal(page.url(),url);
  }else{
   // Older releases put the marker in history and the destination in the URL.
   await page.evaluate(()=>history.replaceState({fromOrbit:true},'','#pixel'));
   await page.reload();await enter(0);
   assert.equal(page.url(),url);
  }
  console.log(source,touch?'mobile':'desktop','assets, cargo, game, clean return and home reload OK');
 }
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
