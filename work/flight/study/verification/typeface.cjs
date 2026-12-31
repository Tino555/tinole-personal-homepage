// Check the rendered glyphs, not just the CSS font-family declaration.
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const root=path.resolve(__dirname,'../../../../outputs/tinole-orbit');
const live=process.argv.includes('live'),url='https://tinole.site/';
const out=path.join(__dirname,'source-han-serif',live?'live':'local');
fs.mkdirSync(out,{recursive:true});

async function check(b,phone){
 const width=phone?390:1440,height=phone?844:900;
 const page=await b.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const shot=name=>page.screenshot({path:path.join(out,width+'-'+name+'.png')});
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('DOM.enable');await cdp.send('CSS.enable');
 let total=0;
 async function inspect(selector){
  const invalid=await page.locator(selector).evaluateAll(nodes=>nodes.filter(el=>{
   const css=getComputedStyle(el);
   return css.fontWeight!=='400'||css.fontSynthesis!=='none';
  }).map(el=>el.outerHTML.slice(0,120)));
  assert.deepEqual(invalid,[],selector);
  const {root}=await cdp.send('DOM.getDocument');
  const {nodeIds}=await cdp.send('DOM.querySelectorAll',{nodeId:root.nodeId,selector});
  let glyphs=0;
  for(const nodeId of nodeIds){
   const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
   for(const f of fonts){
    assert(f.isCustomFont&&f.familyName==='Tinole Song'&&f.postScriptName==='TinoleSong-Regular',JSON.stringify({selector,f}));
    glyphs+=f.glyphCount;
   }
  }
  assert(glyphs>0,selector);total+=glyphs;
 }
 let resume;
 const gate=new Promise(r=>resume=r);
 await page.route(url+'**',async route=>{
  const name=new URL(route.request().url()).pathname;
  if(name.startsWith('/orbit/flight.'))await gate;
  if(live)return route.continue();
  const file=name==='/'?'index.html':path.basename(name);
  await route.fulfill({path:path.join(root,file)});
 });
 const doc=await page.goto(url,{waitUntil:'commit'});
 assert((await doc.body()).equals(fs.readFileSync(path.join(root,'index.html'))));
 await page.waitForSelector('#launch-state');await page.evaluate(()=>document.fonts.ready);
 await inspect('#launch-state');resume();
 await page.waitForSelector('#loading[data-ready] #enter-orbit:not([hidden])');
 await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.getElementById('loading').hidden);
 for(let index=0;index<4;index++){
  await page.locator('nav button').nth(index).click();
  await page.waitForFunction(n=>+document.documentElement.dataset.frame===n,index);
  if(index===0){
   const glyphs=await page.locator('h1 b').allTextContents();
   assert.equal(glyphs.join(''),'把想象送入轨道');
   for(const [i,n] of [3,4].entries()){
    for(let j=1;j<=n;j++)await inspect('h1 .line:nth-of-type('+(i+1)+') b:nth-of-type('+j+')');
   }
   console.log(glyphs.join(''),await page.locator('h1').evaluate(e=>getComputedStyle(e).font));
  }
  await inspect('h1 b,h1 .line>span');
  await inspect('.meta,.tag b,.tag a,header button,footer button,footer small,.meter,.meter span');
  const overflow=await page.evaluate(()=>[...document.querySelectorAll('h1,.tag,header button,footer button')].filter(e=>{
   const r=e.getBoundingClientRect();
   return r.width&&(r.x<0||r.right>innerWidth||r.y<0||r.bottom>innerHeight);
  }).map(e=>e.textContent));
  assert.deepEqual(overflow,[]);
  await shot(index);
 }
 await page.locator('#open-atlas').click();
 await page.locator('button[aria-controls="work-30"]').click();
 await page.locator('#work-30').scrollIntoViewIfNeeded();
 const entry=await page.locator('#work-30').innerText();
 assert.match(entry,/思源宋体 CN Regular（400）/);
 assert.match(entry,/2\.003/);
 assert.match(entry,/SIL Open Font License 1\.1/);
 const author='button[aria-controls="work-26"] small';
 assert.equal(await page.locator(author).textContent(),'Maya Nedeljković Batić');
 await inspect(author);
 await inspect('#atlas-title,.atlas-kicker,#atlas-groups button,#work-30 p,#work-30 a');
 await shot('source');
 for(const tab of await page.locator('#atlas-groups button').all()){
  await tab.click();
  await inspect('#atlas-entries article:not([hidden]) :is(strong,small,em)');
 }
 assert.deepEqual(errors,[]);
 console.log(width, total, 'rendered glyphs, embedded font only');
 await page.close();
}
(async()=>{
 const {b}=await require('../../test.cjs')();
 try{await check(b,false);await check(b,true)}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
