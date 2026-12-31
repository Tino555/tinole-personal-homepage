// Instrument only the standalone preview. No test handles in the deployed bundle.
const {join}=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const preview=fs.readFileSync(join(__dirname,'../../../../outputs/tinole-render-study.html'),'utf8');
const url='https://tinole.site/',dir=join(__dirname,'selection');
fs.mkdirSync(dir,{recursive:true});
const probe=`
 window.probeQA={hot,ripple,measure(){
  const {width:w,height:h}=canvas;
  const ctx=Object.assign(document.createElement('canvas'),{width:w,height:h}).getContext('2d',{willReadFrequently:true});
  const frame=(age,impact)=>{
   ripple.age.value=age;ripple.impact.value=impact;render();ctx.clearRect(0,0,w,h);ctx.drawImage(canvas,0,0);
   return ctx.getImageData(0,0,w,h).data;
  };
  const orig=ripple.age.value,base=frame(0,0);
  const output=[.06,.24].map(t=>{
   const image=frame(t,1);
   let n=0,sum=0;
   for(let i=0;i<image.length;i+=4){
    if(Math.abs(base[i+3]-image[i+3])+Math.abs(base[i]-image[i])<24)continue;
    const x=(i/4%w)/w-ripple.waveAt.value.x,y=Math.floor(i/4/w)/h+ripple.waveAt.value.y-1;
    n++;sum+=Math.hypot(x,y*.87);
   }
   return {changed:n,radius:sum/n};
  });
  frame(orig,1);return output;
 }};
`;
const main=`
 window.qa={gallery,L,signal,get hover(){return hover},get ready(){return slide===1},
  print(i,time){
   // Check the real frame before the browser lens splits its channels.
   const saved=clock;
   if(time!==undefined)clock=time;
   draw();
   clock=saved;
   const gl=renderer.getContext(),b=bounds(gallery.items[i].exhibit);
   const sx=gl.drawingBufferWidth/innerWidth,sy=gl.drawingBufferHeight/innerHeight;
   const w=Math.floor(b.width*sx*1.1),h=Math.floor(b.height*sy);
   const pixels=new Uint8Array(w*h*4);
   gl.readPixels(Math.round(b.x*sx-w/2),Math.round((innerHeight-b.y)*sy-h/2),w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   let red=0,left=w,right=0,top=h,bottom=0;
   for(let k=0;k<pixels.length;k+=4){
    if(Math.abs(pixels[k]-206)<3&&Math.abs(pixels[k+1]-32)<3&&Math.abs(pixels[k+2]-44)<3){
     const x=k/4%w,y=Math.floor(k/4/w);
     red++;left=Math.min(left,x);right=Math.max(right,x+1);
     top=Math.min(top,y);bottom=Math.max(bottom,y+1);
    }
   }
   return {area:red/(sx*sy),span:(right-left)/(b.width*sx),dx:(left+right-w)/(2*sx),dy:(top+bottom-h)/(2*sy),height:b.height};
  },
  edge(i){
   // A point inside the lens halo but outside both the mesh and its socket.
   const item=gallery.items[i],box=bounds(item.exhibit);
   const rayAt=(x,y)=>pick(2*x/innerWidth-1,2*y/innerHeight-1);
   for(const side of [-1,1])for(const at of [0,-.2,.2,-.35,.35]){
    const x=Math.round(box.x+at*box.width);
    for(let n=-8;n<box.height*.42;n+=3){
     const y=Math.round(box.y+side*(box.height/2-n));
     if(document.elementFromPoint(x,y)!==renderer.domElement)continue;
     const dx=box.x-x,dy=box.y-y,k=16/Math.hypot(dx,dy);
     if(rayAt(x,y)?.userData.slot==null&&rayAt(x+k*dx,y+k*dy)===item.exhibit)return {x,y};
    }
   }
  },
  point(i){
   const item=gallery.items[i],v=item.center.clone().applyMatrix4(gallery.deck.matrixWorld).project(camera);
   for(let d=0;d<130;d+=10)for(let k=0;k<12;k++){
    const x=Math.round((v.x+1)*innerWidth/2+d*Math.cos(k*.524)),y=Math.round((1-v.y)*innerHeight/2+d*Math.sin(k*.524));
    if(document.elementFromPoint(x,y)===renderer.domElement&&pick(2*x/innerWidth-1,2*y/innerHeight-1)===item.exhibit)return {x,y};
   }
  },
  rims(i){
   // Compare identical geometry, camera and signal timing with and without
   // selection ink. Also exercise the quiet gap between the four signals.
   const gl=renderer.getContext(),item=gallery.items[i],pose=gallery.pose;
   const old={...signal},age=L.age.value;
   const sample=lit=>{
    gallery.pose=(...args)=>{pose(...args);if(!lit)item.emphasis=0};
    draw();
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,data=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
    return data;
   };
   try{
    const counts=[];
    L.age.value=3;
    for(let mode=0;mode<=(item.unfinished?4:0);mode++){
     signal.mode=mode;signal.elapsed=.51;
     const off=sample(false),on=sample(true);
     let light=0;
     for(let k=0;k<off.length;k+=4){
      if(on[k+2]>205&&on[k+1]>190&&on[k]>165&&on[k+2]-off[k+2]>40)light++;
     }
     counts.push(light);
    }
    signal.mode=0;L.age.value=.18;draw();
    if(!U.writeCoverage.value||L.geom.value!==frame.texture)throw new Error('missing rim in ripple coverage');
    return counts;
   }finally{
    gallery.pose=pose;Object.assign(signal,old);L.age.value=age;draw();
   }
  },
  check(i){
   const item=gallery.items[i],m=item.exhibit,center=item.center.clone(),pose=m.scale.x;
   const v=new T.Vector3(),a=m.geometry.attributes.position;
   let bounds=[1,1,-1,-1];
   for(let j=0;j<a.count;j++){
    v.fromBufferAttribute(a,j).applyMatrix4(m.matrixWorld).project(camera);
    bounds=[Math.min(v.x,bounds[0]),Math.min(v.y,bounds[1]),Math.max(v.x,bounds[2]),Math.max(v.y,bounds[3])];
   }
   const portrait=innerWidth/innerHeight<.96;
   gallery.pose(2,levels,portrait,clock);
   const drift=item.center.distanceTo(center),ratio=pose/m.scale.x;
   gallery.pose(2,levels,portrait,clock,hoverLevels);
   let splice=0;
   if(item.unfinished){
    const mode=signal.mode;
    signal.mode=4;draw();
    splice=new T.Vector3().setFromMatrixScale(cargo.copies[3-i].matrix).x/new T.Vector3().setFromMatrixScale(cargo.copies[i].matrix).x;
    signal.mode=mode;draw();
   }
   return {unfinished:item.unfinished,ratio,drift,bounds,splice,zooms:gallery.items.map(it=>it.magnification)};
  }
 };
`;
async function test(page,mobile){
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'||/unavailable|GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,300))});
 const html=preview.replace('// QA_HOOK',main)
 .replace('const magnet=magneticFrame(),axes=', 'const magnet=window.lensQA=magneticFrame(),axes=')
 .replace('const {focus,frame,field}=magnet;', 'const {focus,frame,field}=window.entryQA=magnet;')
 .replace('function stop(){\n  cancelAnimationFrame(raf);events.abort();',probe+'function stop(){\n  cancelAnimationFrame(raf);events.abort();')
 .replace('const fraction=Math.random(),entry=probeEntry(Math.random());',mobile?'const fraction=.89,entry=.16;':'const fraction=.23,entry=.72;');
 await page.route(url,r=>r.fulfill({body:html,contentType:'text/html'}));
 const shot=name=>page.screenshot({path:join(dir,(mobile?'phone':'desktop')+'-'+name+'.png'),scale:'css'});
 const cdp=mobile?await page.context().newCDPSession(page):null;
 const touch=(type,pos)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pos?[pos]:[]});
 const hit=({x,y})=>mobile?touch('touchStart',{x,y}):page.mouse.move(x,y);
 const leave=()=>mobile?touch('touchCancel'):page.mouse.move(4,4);
 await page.goto(url+'#pixel');
 await page.waitForSelector('#enter-orbit[data-parked]');
 await shot('idle');
 const pt=()=>page.evaluate(()=>{
  const btn=document.querySelector('#enter-orbit'),r=btn.querySelector('canvas').getBoundingClientRect();
  const x=r.x+r.width*(btn.hasAttribute('data-mirror')?.32:.68),y=r.y+r.height*.37;
  if(document.elementFromPoint(x,y)!==btn)throw new Error('probe hit point');
  return {x,y};
 });
 await hit(await pt());
 await page.waitForFunction(()=>probeQA.hot.value===1);
 assert(await page.evaluate(()=>entryQA.locked===document.querySelector('#enter-orbit')));
 const stats=await page.evaluate(()=>{
  const btn=document.querySelector('#enter-orbit'),r=btn.querySelector('canvas').getBoundingClientRect(),m=document.querySelector('#loading img').getBoundingClientRect();
  return {scale:r.width/btn.getBoundingClientRect().width,inside:r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,
   clear:r.right<m.left+.08*m.width||r.left>m.right-.08*m.width||r.bottom<m.top+.12*m.height||r.top>m.bottom-.12*m.height,
   waves:probeQA.measure()};
 });
 console.log(mobile?'mobile':'desktop','probe',stats);
 assert(stats.inside&&stats.clear&&Math.abs(stats.scale-1.24)<.001);
 assert(stats.waves.every(v=>v.changed>30)&&stats.waves[1].radius>stats.waves[0].radius);
 await page.waitForFunction(()=>probeQA.ripple.age.value>1.6);
 await shot('hover');await leave();await page.waitForFunction(()=>probeQA.hot.value===0);
 const signature=await page.locator('#entry-mark').boundingBox();
 await hit({x:signature.x+signature.width/2,y:signature.y-6});
 await page.waitForFunction(()=>entryQA.locked===document.querySelector('#entry-mark img')&&+document.querySelector('#entry-art').style.scale===1.24);
 await leave();
 await page.waitForFunction(()=>!entryQA.locked&&!document.querySelector('#entry-art').style.scale);
 await page.emulateMedia({reducedMotion:'reduce'});await hit(await pt());await page.waitForTimeout(120);
 assert(await page.evaluate(()=>probeQA.hot.value===0&&probeQA.ripple.age.value>1.6));await leave();
 await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForTimeout(200);
 const pos=await pt();if(mobile)await page.touchscreen.tap(pos.x,pos.y);else await page.mouse.click(pos.x,pos.y);
 await page.waitForSelector('#entry-fragments');await page.waitForFunction(()=>document.querySelector('#loading').hidden);
 for(let i=0;i<3;i++){
  if(i){
   const btn=page.locator('#scene #interface #bay button').nth(i);
   if(mobile)await btn.tap();else await btn.click();
   await page.waitForFunction(i=>qa.ready&&document.querySelectorAll('#bay button')[i].getAttribute('aria-pressed')==='true',i);
  }
  const btn=page.locator('#bay button').nth(i);
  assert.equal(await btn.getAttribute('aria-description'),[null,'未完成','监修中'][i]);
  const ink=await page.evaluate(i=>qa.print(i),i);
  const checkPrint=mark=>{
   if(!i)return assert(mark.area<20,'unexpected stamp on Star Lake');
   assert(Math.abs(mark.span-1)<.02,'stamp must span the model: '+JSON.stringify(mark));
   assert(Math.abs(mark.dx)<1&&Math.abs(mark.dy)<Math.min(mark.height*.015,8)+1,'stamp off centre: '+JSON.stringify(mark));
  };
  checkPrint(ink);
  if(i){
   const cycle=await page.evaluate(i=>[0,1,2,3,4].map(t=>qa.print(i,t)),i);
   cycle.forEach(checkPrint);
   const [start,high,mid,low,end]=cycle.map(m=>m.dy);
   assert([start,mid,end].every(y=>Math.abs(y)<1)&&high>1&&low< -1,'expected a gentle bob: '+[start,high,mid,low,end]);
   console.log('stamp offsets',i,[start,high,mid,low,end]);
  }
  await shot('rest-'+i);
  const edge=await page.evaluate(i=>qa.edge(i),i);assert(edge,'no halo on world '+i);
  await hit(edge);
  await page.waitForFunction(i=>lensQA.locked===qa.gallery.items[i].exhibit,i,{timeout:2500});
  const atEdge=await page.evaluate(i=>({hover:qa.hover,emphasis:qa.gallery.items[i].emphasis}),i);
  console.log('halo',i,edge,atEdge);
  assert.equal(atEdge.hover,i,'lens capture and model highlight must agree at the edge');
  assert(atEdge.emphasis>0,'highlight must begin with lens capture');
  await leave();
  await page.waitForFunction(()=>!lensQA.locked);
  assert(await page.evaluate(()=>qa.hover===-1),'release clears the model target');
  await page.waitForFunction(()=>!lensQA.locked&&qa.gallery.items.every(it=>it.magnification===1));
  const pos=await page.evaluate(i=>qa.point(i),i);assert(pos,'no hit on world '+i);await hit(pos);
  try{await page.waitForFunction(i=>qa.hover===i&&qa.gallery.items[i].magnification===1.20,i,{timeout:12000})}
  catch(e){
   console.log('miss',i,pos,await page.evaluate(i=>({hover:qa.hover,now:qa.point(i),zooms:qa.gallery.items.map(it=>it.magnification)}),i));
   await shot('miss-'+i);throw e;
  }
  const result=await page.evaluate(i=>qa.check(i),i);console.log('world',i,pos,result);
  assert(result.drift<1e-6&&Math.abs(result.ratio-1.2)<1e-6&&result.zooms.every((n,j)=>j===i||n===1));
  assert(result.bounds.every(n=>Math.abs(n)<1),'magnified model outside the viewport');
  assert.equal(result.unfinished,i===1);
  if(result.unfinished)assert(Math.abs(result.splice-1)<1e-6);
  const lock=await page.evaluate(()=>{
   const frame=document.querySelector('#glass').getBoundingClientRect();
   const top=document.querySelector('header').getBoundingClientRect().bottom;
   const bottom=document.querySelector('footer').getBoundingClientRect().top;
   const text=document.querySelector('main').getBoundingClientRect();
   const textGap=innerWidth/innerHeight<.96?text.top-frame.bottom:frame.left-text.right;
   return {width:frame.width,height:frame.height,x:frame.left,y:frame.top,above:frame.top-top,below:bottom-frame.bottom,textGap};
  });
  console.log('Selection frame',i,lock);
  const [x0,y0,x1,y1]=result.bounds,view=page.viewportSize();
  // A sufficiently large but displaced frame can still cut off the skyline.
  const margins=[(1+x0)*view.width/2-lock.x,lock.x+lock.width-(1+x1)*view.width/2,
   (1-y1)*view.height/2-lock.y,lock.y+lock.height-(1-y0)*view.height/2];
  assert(margins.every(gap=>gap>0),'every edge must enclose the projected model');
  assert(Math.abs(margins[2]-margins[3])<25,'unbalanced vertical framing');
  assert(lock.above>=0&&lock.below>=0&&lock.textGap>=0,'world must leave room for navigation and text');
  await shot('world-'+i);
  const enlarged=await page.evaluate(i=>qa.print(i),i);
  checkPrint(enlarged);
  if(i){
   console.log('stamp',i,ink,enlarged);
   assert(enlarged.area>ink.area*1.15,'stamp must follow model zoom');
  }
  const counts=await page.evaluate(i=>qa.rims(i),i);
  console.log('lit rim pixels',i,counts);
  assert(counts.every(n=>n>100));
  if(!mobile){
   // A control must win even if its magnetic halo overlaps the raw mesh.
   await page.evaluate(({x,y})=>{
    const el=document.querySelector('#open-atlas');
    el.style.cssText='position:fixed;left:'+Math.round(x+5)+'px;top:'+Math.round(y-15)+'px';
   },pos);
   await page.waitForFunction(()=>lensQA.locked===document.querySelector('#open-atlas'),null,{timeout:3000});
   assert(await page.evaluate(()=>qa.hover===-1),'control won the lens but not the highlight');
   await page.locator('#open-atlas').evaluate(el=>el.removeAttribute('style'));
  }
  await leave();
  await page.waitForFunction(()=>qa.gallery.items.every(it=>it.magnification===1));
 }
 if(!mobile){
  await page.locator('#open-atlas').click();
  await page.waitForSelector('#atlas[open]:not([data-wave]) #atlas-entries:not([data-reveal])');
  const pin=await page.locator('#star-map i').first().boundingBox();
  await page.mouse.move(pin.x+pin.width/2,pin.y-3);
  await page.waitForFunction(()=>lensQA.locked?.matches?.('#star-map i[data-lit]'),null,{timeout:3000});
  await leave();
  await page.waitForFunction(()=>!document.querySelector('#star-map i[data-lit]'));
  console.log('Star map halo and release OK');
 }
 assert.deepEqual(errors,[]);
}
(async()=>{
 const {b,p}=await require('../../test.cjs')();
 try{
  if(process.argv[2]!=='mobile')await test(p,false);
  if(process.argv[2]!=='desktop')await test(await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2}),true);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
