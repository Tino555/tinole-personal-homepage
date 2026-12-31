const assert=require('node:assert/strict');
const {join}=require('node:path');
const {pathToFileURL}=require('node:url');
const live=process.argv[2]==='live';
const url=live?'https://tinole.site/':pathToFileURL(join(__dirname,'../../../../outputs/tinole-render-study.html')).href;
const {mkdirSync}=require('node:fs');
const output=join(__dirname,'atlas',live?'public':'');
const errors=[];
async function test(page,phone){
 const at=s=>page.locator(s);
 const snap=async name=>page.screenshot({path:join(output,name+'.png')});
 const click=el=>phone?el.tap():el.click();
 page.on('pageerror',e=>errors.push(e.message));
 await page.emulateMedia({reducedMotion:phone?'reduce':'no-preference'});
 await page.goto(url+'#pixel');
 await page.waitForFunction(()=>document.querySelector('#loading[data-ready] #enter-orbit:not([hidden])'));
 await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('#loading').hidden);
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 assert.equal(await at('header a').count(),0);
 assert.equal(await at('#play').getAttribute('href'),live?'/pixel/':'tinole-orbit/pixel/index.html');
 const frame=()=>at('html').getAttribute('data-frame');
 const here=await frame();
 assert.equal(+here,2);
 await snap(phone?'header-phone':'header-desktop');
 const accent='rgb(236, 114, 53)';
 assert.equal(await at('#open-atlas').evaluate(el=>getComputedStyle(el,'::after').color),accent);
 assert.equal(await at('.meter b').evaluate(el=>getComputedStyle(el).backgroundColor),accent);
 assert.equal(await at('#brand img').first().evaluate(el=>atob(el.src.split(',')[1]).includes('#EC7235')),true);
 await click(at('#open-atlas'));
 await at('#atlas[open]').waitFor();
 const settled=()=>page.waitForFunction(()=>!document.querySelector('#atlas[data-wave],#atlas-entries[data-reveal],.atlas-leaving article'));
 if(phone)assert.equal(await at('#atlas[data-wave],#atlas-entries[data-reveal]').count(),0);
 await settled();
 assert.equal(await page.evaluate(()=>document.activeElement.id),'close-atlas');
 assert.equal(await frame(),here);
 await page.keyboard.press('Tab');
 assert(await page.evaluate(()=>document.activeElement.parentElement.id==='atlas-groups'));
 await page.keyboard.press('Shift+Tab');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'close-atlas');
 const entries=at('#atlas-entries article');
 const colors=await at('#atlas-content').evaluate(el=>{
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const rgb=color=>{
   ctx.fillStyle=color;ctx.fillRect(0,0,1,1);
   return Array.from(ctx.getImageData(0,0,1,1).data).slice(0,3);
  };
  const luminance=rgb=>rgb.map(c=>c/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
   .reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],.05);
  const paper=rgb(getComputedStyle(el).backgroundColor);
  const text=['#atlas-groups button','article small','article em','article p','article a'].map(selector=>{
   const style=getComputedStyle(el.querySelector(selector));
   return {selector,size:parseFloat(style.fontSize),contrast:luminance(paper)/luminance(rgb(style.color))};
  });
  return {accent:rgb(getComputedStyle(document.documentElement).getPropertyValue('--accent')),paper,text};
 });
 assert.deepEqual(colors.accent,[236,114,53]);
 assert.deepEqual(colors.paper,colors.accent);
 for(const {selector,size,contrast} of colors.text){
  assert(size>=14,selector+' is too small');assert(contrast>=5.5,selector+' contrast is too low');
 }
 const rim=await at('#star-map canvas').evaluate(el=>{
  const data=el.getContext('2d').getImageData(0,0,1200,1200).data;
  let white=0;
  for(let i=0;i<720;i++){
   const a=i*Math.PI/360;
   if(Math.abs(Math.sin(a+.43))<.6)continue; // Exclude both arcs of the rings.
   const x=Math.floor(600+200.5*Math.cos(a)),y=Math.floor(600+200.5*Math.sin(a));
   const idx=(y*1200+x)*4;
   if(data[idx+2]>175&&data[idx]>180&&data[idx+3]>155)white++;
  }
  return white;
 });
 assert(rim<5,'white outline on globe');
 assert.equal(await at('#atlas-content').evaluate(el=>getComputedStyle(el).color),'rgb(8, 19, 68)');
 const pins=at('#star-map i');
 assert.equal(await pins.count(),await entries.count());
 const ids=await entries.locator('button').evaluateAll(buttons=>buttons.map(b=>b.getAttribute('aria-controls')).sort());
 assert.deepEqual(ids,Array.from({length:30},(_,i)=>'work-'+(i+1)).sort());
 assert.equal(await at('#work-29 a[href="https://tympanus.net/Development/SuperfluidLayout/"]').count(),1);
 assert.equal(await at('#work-29 a').count(),4);
 assert.equal(await at('#work-28 a[href="https://tympanus.net/Development/ShapeOverlays/index.html"]').count(),1);
 assert.equal(await at('#atlas a:not([href^="https://"][rel~="noopener"][target="_blank"])').count(),0);
 await snap(phone?'phone':'desktop');
 const categories=at('#atlas-groups button');
 const verifyCollapsed=async n=>{
  assert.equal(await categories.nth(n).getAttribute('aria-pressed'),'true');
  assert.equal(await at('#atlas-entries button[aria-expanded=true]').count(),0);
  assert.equal(await at('#atlas-entries article>div:not([hidden])').count(),0);
  assert.equal(await at('#star-map i[data-lit]').count(),0);
  assert.equal(await at('#atlas-entries').evaluate(list=>list.scrollTop),0);
 };
 await verifyCollapsed(0);
 const verifyWidth=async()=>{
  const widths=await page.evaluate(()=>['atlas-content','atlas-entries','atlas-groups'].map(id=>{
   const e=document.getElementById(id);return [id,e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight]
  }));
  console.log(page.viewportSize(),JSON.stringify(widths));
  for(const [id,w,full,h] of widths){assert(w>=full-1,id+' horizontal overflow');assert(h>0)}
  const map=await at('#star-map').boundingBox(),catalog=await at('.atlas-catalog').boundingBox();
  assert(map.y+map.height<=catalog.y+1||map.x+map.width<=catalog.x+1,'map obscures catalog');
  const obscured=await pins.evaluateAll(stars=>stars.filter(star=>{
   if(getComputedStyle(star).pointerEvents==='none')return false;
   const r=star.getBoundingClientRect();
   return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)!==star;
  }).map(star=>star.dataset.number));
  assert.deepEqual(obscured,[],'each interactive star should be selectable at its center');
  const close=await at('#close-atlas').boundingBox(),last=await categories.last().boundingBox();
  assert(close.y+close.height<=last.y+1||close.x>=last.x+last.width-1,'close obscures filters');
 };
 await verifyWidth();
 const heading=at('#atlas-title'),kicker=at('.atlas-kicker');
 const highlight='rgb(255, 252, 237)';
 const fill=el=>el.evaluate(e=>getComputedStyle(e).webkitTextFillColor);
 if(!phone){
  for(const [line,other,name] of [[heading,kicker,'title'],[kicker,heading,'kicker']]){
   const before=await line.boundingBox();
   await line.hover();
   const jump=await line.evaluate(el=>({
    // The accent punctuation has a separate layer. Use each glyph's resting x.
    glyphs:Array.from(el.querySelectorAll('[data-glyph]'),g=>({
     x:g.parentElement.getBoundingClientRect().x+parseFloat(g.style.left),char:g.dataset.glyph
    })).sort((a,b)=>a.x-b.x).map(g=>g.char).join(''),
    axes:document.getElementById('crosshair').hasAttribute('data-jitter')
   }));
   assert.equal(jump.glyphs,(await line.textContent()).replaceAll(' ',''));
   assert(jump.axes);
   assert.equal(await other.locator('[data-glyph]').count(),0);
   await snap(name+'-jump');
   await page.waitForTimeout(560);
   assert.equal(await line.getAttribute('data-tint'),'held');
   assert.equal(await fill(line),highlight);
   assert.equal(await other.getAttribute('data-tint'),null);
   assert.deepEqual(await line.boundingBox(),before);
   await snap(name+'-held');
  }
  await page.mouse.move(145,400);
  await page.waitForTimeout(530);
  assert.equal(await at('.atlas-heading :is([data-jumping],[data-tint],[data-jitter])').count(),0);
 }
 const first=at('#atlas-entries article:visible button').first();
 async function checkHighlight(control,name){
  const inks=()=>control.evaluate(el=>{
   const row=el.matches('article button');
   const parts=row?[...el.querySelectorAll('strong,small,em')]:[el];
   const colors=parts.map(part=>getComputedStyle(part).webkitTextFillColor);
   if(row)colors.push(getComputedStyle(el,'::before').color,getComputedStyle(el,'::after').color);
   if(el.matches('a'))colors.push(getComputedStyle(el,'::after').color);
   return colors;
  });
  const original=await inks();
  assert(!original.includes(highlight));
  await control.hover();
  await page.waitForTimeout(540);
  assert.deepEqual(await inks(),original.map(()=>highlight),name+' held');
  await snap(name+'-held');
  await page.mouse.move(145,400);
  await page.waitForTimeout(530);
  assert.deepEqual(await inks(),original,name+' released');
 }
 async function verifyLines(){
  const sample=await first.evaluate(async b=>{
   b.click();
   const detail=b.nextElementSibling,body=detail.querySelector('section'),p=detail.querySelector('p');
   const lines=Array.from(p.querySelectorAll('.atlas-mask > span'),line=>getComputedStyle(line).animationDelay);
   const height=body.getBoundingClientRect().height,copy=p.textContent;
   const slides=detail.getAnimations({subtree:true}).filter(a=>a.animationName==='atlas-line-in');
   const expected=lines.length+detail.querySelectorAll('a').length;
   await Promise.all(slides.map(a=>a.finished));
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const clean=!detail.dataset.flow&&!p.childElementCount&&p.textContent===copy;
   const finalHeight=body.getBoundingClientRect().height;
   b.click();
   const exit=detail.getAnimations({subtree:true}).filter(a=>a.animationName==='atlas-line-out').length;
   return {lines,slides:slides.length,expected,height,finalHeight,clean,exit};
  });
  assert(sample.lines.length>=2);
  assert.deepEqual(sample.lines,sample.lines.map((_,i)=>i*.04+'s'));
  assert.equal(sample.slides,sample.expected);
  assert.equal(sample.exit,sample.expected);
  assert(sample.clean);
  assert.equal(sample.height,sample.finalHeight);
  await at('#atlas-entries [data-folding]').first().waitFor({state:'detached',timeout:1500});
 }
 if(!phone){
  await checkHighlight(categories.first(),'selected-tab');
  await checkHighlight(categories.nth(1),'other-tab');
  await checkHighlight(first,'work');
  await verifyLines();
  const motion=await first.evaluate(async button=>{
   const item=button.parentElement,detail=button.nextElementSibling;
   const measure=()=>item.getBoundingClientRect().height;
   const sleep=t=>new Promise(r=>setTimeout(r,t));
   const resting=measure();
   button.click();
   const instant=measure();
   await sleep(150);
   const midway=measure();
   button.click();
   const reverse=measure(),inert=detail.inert;
   await sleep(90);
   const returning=measure();
   button.click();
   const resume=measure();
   await sleep(480);
   const expanded=measure();
   button.click();
   await sleep(480);
   return {resting,instant,midway,reverse,inert,returning,resume,expanded,end:measure(),hidden:detail.hidden};
  });
  assert.equal(motion.instant,motion.resting);
  assert(motion.midway>motion.resting&&motion.midway<motion.expanded);
  assert.equal(motion.midway,motion.reverse);
  assert(motion.inert&&motion.returning<motion.reverse);
  assert.equal(motion.returning,motion.resume);
  assert.equal(motion.end,motion.resting);
  assert(motion.hidden);
 }
 await click(first);
 if(phone)assert.equal(await at('#atlas-entries [data-folding]').count(),0);
 assert.equal(await first.getAttribute('aria-expanded'),'true');
 if(!phone){
  await at('#work-4:not([data-flow]) a').first().waitFor({state:'visible'});
  await checkHighlight(at('#work-4 a').first(),'source-link');
 }
 await click(categories.first());
 assert.equal(await first.getAttribute('aria-expanded'),'true');
 for(const n of [1,2,3,0,1]){
  await click(categories.nth(n));
  await verifyCollapsed(n);
 }
 if(phone){
  // A real pan must scroll the catalog without also selecting another world.
  const client=await page.context().newCDPSession(page);
  const touch=(type,y,x=161)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x,y}]:[]});
  await page.emulateMedia({reducedMotion:'no-preference'});
  // Let the chart settle after changing the system motion preference.
  await at('#atlas-content').evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished)));
  await verifyLines();
  for(const line of [heading,kicker]){
   assert(await line.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }),'title must be reachable on touch');
   const rect=await line.boundingBox();
   await touch('touchStart',rect.y+rect.height/2,rect.x+rect.width/2);
   assert.equal(await line.getAttribute('data-jitter'),'');
   assert.equal(await at('#crosshair[data-jitter]').count(),1);
   await page.waitForTimeout(360);
   assert.equal(await fill(line),highlight);
   await touch('touchEnd');
   assert.notEqual(await fill(line),highlight);
   assert.equal(await at('.atlas-heading [data-glyph]').count(),0);
  }
  await touch('touchStart',697);
  await at('#atlas #glass').waitFor({state:'visible',timeout:2500});
  for(let y=681;y>=419;y-=22)await touch('touchMove',y);
  await touch('touchEnd');
  await page.waitForFunction(()=>document.getElementById('atlas-entries').scrollTop>50);
  await at('#atlas #glass').waitFor({state:'hidden',timeout:2500});
  assert.equal(await frame(),here);
  assert.equal(await at('#bay [aria-pressed=true]').textContent(),'星落湖畔');
  await page.emulateMedia({reducedMotion:'reduce'});
  await client.detach();
 }else{
  await page.mouse.move(145,400);
  await page.waitForTimeout(580);await snap('code');
  assert(await at('#atlas #glass').isVisible());
  const lastInGroup=await at('#atlas-entries article:visible button').last().getAttribute('data-number');
  await click(at('#star-map i[data-number="'+lastInGroup+'"]'));
  await page.waitForTimeout(450);
  const last=at('#atlas-entries article:visible').last();
  assert.equal(await last.locator('button').getAttribute('aria-expanded'),'true');
  assert(await at('#atlas-entries').evaluate(el=>el.scrollTop>0));
  await last.locator('strong').hover();
  await last.locator('strong[data-tint="held"]').waitFor({timeout:2500});
  await page.waitForTimeout(360);await snap('lens-scroll');
  await click(pins.last());
  assert.equal(await entries.last().locator('button').getAttribute('aria-expanded'),'true');
 }
 await click(categories.nth(2));
 await verifyCollapsed(2);
 await click(at('#work-21').locator('..').locator('button'));
 assert.equal(await at('#work-21').locator('..').locator('small').textContent(),'LittleCube');
 assert.equal(await at('#work-21').locator('..').locator('button').getAttribute('aria-expanded'),'true');
 // The first frame of the reveal intentionally has zero height.
 await at('#work-21:not([data-folding]):not([data-flow])').waitFor({state:'visible',timeout:3000});
 await snap(phone?'phone-game':'games');
 await click(categories.nth(3));
 await verifyCollapsed(3);
 await click(at('#work-15').locator('..').locator('button'));
 await at('#work-15:not([data-folding]):not([data-flow])').waitFor({state:'visible',timeout:3000});
 await snap(phone?'phone-image':'images');
 await verifyWidth();
 await page.keyboard.press('PageDown');
 await page.keyboard.press('ArrowDown');
 if(!phone)await page.mouse.wheel(0,1600);
 await page.waitForTimeout(120);
 assert.equal(await frame(),here);
 if(phone){
  for(const [width,height] of [[320,568],[375,667],[430,932],[844,390],[667,375],[568,320],[768,1024],[800,600],[1024,768]]){
   await page.setViewportSize({width,height});
   await click(categories.nth(1));await verifyWidth();
   await snap('layout-'+width);
  }
  await page.setViewportSize({width:390,height:844});
  await click(at('#close-atlas'));
 }else await page.keyboard.press('Escape');
 await at('#atlas').waitFor({state:'hidden'});
 assert.equal(await frame(),here);
 assert.equal(await page.evaluate(()=>document.activeElement.id),'open-atlas');
 assert.equal(await at('#scene #glass').count(),1);
 await page.emulateMedia({reducedMotion:'no-preference'});
 // Abort a partial reveal. The clip must rewind without changing chapters.
 await click(at('#open-atlas'));
 await page.waitForFunction(()=>document.querySelector('#atlas[data-wave=enter] #atlas-front path')?.getBBox().height>.2);
 assert.equal(await at('#atlas-waves path').count(),3);
 await page.keyboard.press('Escape');
 await at('#atlas').waitFor({state:'hidden'});
 assert.equal(await frame(),here);
 await click(at('#open-atlas'));
 await settled();
 const next=await categories.first().getAttribute('aria-pressed')==='true'?1:0;
 await click(categories.nth(next));
 await at('.atlas-leaving[inert] article').first().waitFor({state:'attached',timeout:1500});
 assert.equal(await at('.atlas-leaving [id]').count(),0);
 assert(await at('#atlas-entries').evaluate(el=>el.getAnimations({subtree:true}).some(a=>a.animationName==='atlas-in')));
 for(const n of [2,1,0,3])await click(categories.nth(n));
 await settled();
 await verifyCollapsed(3);
 await click(at('#close-atlas'));
 await page.waitForFunction(()=>document.querySelector('#atlas[data-wave=exit] #atlas-front path')?.getBBox().height<.86);
 await at('#atlas').waitFor({state:'hidden'});
 assert.equal(await frame(),here);
 assert.equal(await at('#scene #glass').count(),1);
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const i of [0,1,3,2]){
  await click(at('header nav button').nth(i));
  await page.waitForFunction(i=>+document.documentElement.dataset.frame===i,i);
  await click(at('#open-atlas'));await at('#atlas[open]').waitFor();
  await page.keyboard.press('Escape');await at('#atlas').waitFor({state:'hidden'});
  assert.equal(+(await frame()),i);
 }
 console.log(phone?'mobile':'desktop','all four chapters OK');
}
(async()=>{
 mkdirSync(output,{recursive:true});
 const {b,p}=await require('../../test.cjs')();
 try{
  await test(p,false);
  await test(await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),true);
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
