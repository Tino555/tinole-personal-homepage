const $=s=>document.querySelector(s),root=document.documentElement;
const chapters=[
 ['LIFTOFF','把想象<br>送入轨道','欢迎登船，下一站是星环。'],
 ['FLIGHT LOG','穿过星环','远看是一圈光，近看是无数碎石。'],
 ['CARGO BAY','世界货舱',''],
 ['ABOUT ME','你好，<br>我是 Tinole','我随便写了一句，因为我不知道写什么了']
];
const nav=[...document.querySelectorAll('nav button')],worlds=[...document.querySelectorAll('#bay button')],arrows=[...document.querySelectorAll('.arrows button')];
const play=$('#play'),contact=$('#contact'),loading=$('#loading'),meter=$('#loading progress');
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
async function start(){
 const [T,{studio},{build}]=await Promise.all([import(modules.three),import(modules.studio),import(modules.orbiter)]);
 orbitLaunch.runtimeReady();
 const view=studio($('canvas')), {scene,camera,renderer}=view;
 const [model,spiral,moon,storm,basalt,utils]=await Promise.all([
  build(view,orbitLaunch),
  new T.TextureLoader().loadAsync(spiralImage),new T.TextureLoader().loadAsync(moonImage),new T.TextureLoader().loadAsync(stormImage),new T.TextureLoader().loadAsync(basaltImage),import(modules.utils),
  document.fonts.load('16px '+getComputedStyle(root).fontFamily,'轨道 Tinole')
 ]);
 meter.value=92;
 renderer.shadowMap.enabled=false;
 const target=(w,h)=>new T.WebGLRenderTarget(w,h,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)});
 const normalTex=target(1,1),frame=new T.WebGLRenderTarget(1,1,{depthBuffer:true});
 prepareSurfaces(T,model.subject);
 const gallery=mountWorlds(T,model,utils.mergeGeometries,worlds);
 const {bounds,frameBay,project}=cargoFrames(T,camera);
 const drawStamps=cargoStamps(T,gallery.items,worlds,project);
 const cargo=cargoEffects(T,gallery,renderer,camera,normalTex.depthTexture),signal=cargoSequence();
 const nozzles=[new T.Vector2(),new T.Vector2()],jets=nozzles.map(()=>new T.Vector2()),point=new T.Vector3();
 const U={basalt:{value:basalt},skyTime:{value:0},storm:{value:storm},spiral:{value:spiral},exhaust:{value:nozzles},jetAxis:{value:jets},geom:{value:normalTex.texture},zbuf:{value:normalTex.depthTexture},px:{value:new T.Vector2()},viewport:{value:new T.Vector2()},t:{value:0},gridSize:{value:4},pointer:{value:new T.Vector2()},moon:{value:moon}};
 const tilt=orbitChart.shareTilt(wake),glass=orbitGlass,portal=worldPortal(T,renderer,()=>{L.age.value=3;L.lens.value=0;draw()},wake);
 U.writeCoverage={value:false};
 U.worldLight={value:new T.Vector3()};
 const L={geom:{value:normalTex.texture},viewport:U.viewport,frame:{value:frame.texture},focus:{value:new T.Vector2(.5,.5)},lens:{value:0},waveAt:{value:new T.Vector2()},age:{value:3},impact:{value:0}};
 const renderScreen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
 function pass(uniforms,fragmentShader){return new T.ShaderMaterial({uniforms,fragmentShader,vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,blending:T.NoBlending,depthTest:false,depthWrite:false,toneMapped:false})}
 const mat=pass(U,shader),lensMat=pass(L,lensShader);
 const type=flightType(T,U);mat.defines={FLIGHT_TYPE:1};
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);renderScreen.add(quad);
 async function uploadSky(){
  for(const texture of [spiral,moon,storm]){
   await new Promise(requestAnimationFrame);
   renderer.initTexture(texture);
  }
 }
 const initialSpace=renderer.outputColorSpace;
 renderer.outputColorSpace=T.LinearSRGBColorSpace;
 try{await Promise.all([renderer.compileAsync(quad,ortho,renderScreen),uploadSky()])}
 finally{renderer.outputColorSpace=initialSpace}
 const belt=asteroidBelt(T,renderScreen,U);
 const clip=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
 const ray=new T.Raycaster(),mouse=new T.Vector2(),hits=[];
 let progress=0,to=0,active=-1,raf=0,stamp=0,tx=0,ty=0,mx=0,my=0;
 const entryKey=entryChapter();
 let pointing=false,inspect=false,selected=0,hover=-1,over=null,previousWave=-100;
 let focused=gallery.items[selected].group.position.x,slide=1,velocity=0,clock=0,driftTimer=0;
 const atlas=inspirationAtlas(moon.image,glass,()=>{
  clearPointer();L.lens.value=0;
 },()=>{clearPointer();stamp=0;wake()});
 const transfers=[];
 let panRate=0,targetRate=0;
 const latch=new T.Vector2(-10,-10);
 let onCanvas=false,trailing=false,framed=null;
 // Atlas scroll and folding can change the hit under a stationary pointer.
 atlas.addEventListener('scroll',wake,true);
 atlas.addEventListener('animationend',wake);
 let tapTimer=0;
 atlas.addEventListener('click',e=>{
  // Touch ends before the click starts the fold. Keep the lens alive
  // through the reveal, unless another gesture takes over.
  if(e.pointerType==='touch'&&!reduce.matches&&e.target.closest('#atlas-entries button')){
   tx=2*e.clientX/innerWidth-1;ty=2*e.clientY/innerHeight-1;pointing=true;
   tapTimer=setTimeout(clearPointer,900);
  }
  wake();
 });
 const levels=gallery.items.map((_,i)=>+(i===selected));
 const hoverLevels=gallery.items.map(()=>0);
 // Only the nearest visible surface can be picked. Ignore hidden deck meshes.
 const hull=[],exhibits=[];
 model.subject.traverseVisible(o=>{if(o.isMesh)(o.userData.slot===undefined?hull:exhibits).push(o)});
 function announce(){
  const bay=active===2,world=worlds[selected];
  const href=bay&&!gallery.items[selected].unfinished&&world.dataset.href;
  worlds.forEach(btn=>btn.setAttribute('aria-pressed',btn===world));
  play.hidden=!href;
  if(href)play.href=href;else play.removeAttribute('href');
  contact.hidden=active!==3;
  const hint=bay&&!href&&!world.hasAttribute('aria-description');
  $('.tag i').hidden=!href&&!hint;
  $('.tag em').hidden=!hint;
  if(bay)$('.tag b').textContent=world.textContent;
 }
 function select(i){
  if(atlas.open||portal.active||i===selected||!worlds[i])return;
  signal.reset();
  // Superpose changes in target rather than restarting an easing curve. Each
  // transition starts and ends with zero velocity and zero acceleration.
  const stations=Math.abs(gallery.items[i].group.position.x-focused)/210;
  targetRate=1/(1.32+.56*Math.max(0,stations-1));
  if(!transfers.length)panRate=targetRate;
  transfers.push({from:selected,to:i,phase:0});
  selected=i;slide=0;announce();wake();
 }
 function pan(dt){
  if(!transfers.length)return;
  // Share one clock, even on reversal. A two-station pan has a longer
  // cruise, but retargeting never changes position or speed in one frame.
  panRate+=(targetRate-panRate)*(1-Math.exp(-6*dt));
  for(const step of transfers)step.phase=reduce.matches?1:Math.min(1,step.phase+dt*panRate);
  slide=transfers.at(-1).phase;
  while(transfers[0]?.phase===1)transfers.shift();
  levels.fill(0);levels[selected]=1;
  for(const step of transfers){
   const f=step.phase,remaining=1-f*f*f*(10+f*(-15+6*f));
   levels[step.from]+=remaining;levels[step.to]-=remaining;
  }
  focused=levels.reduce((x,weight,i)=>x+gallery.items[i].group.position.x*weight,0);
 }
 function updateCamera(){
  camera.userData.focusX=focused;
  camera.userData.bayTime=reduce.matches?0:clock;
  camera.userData.lift=2*(1-levels.reduce((sum,x)=>sum+x*x,0));
  model.pose(progress,innerWidth,innerHeight,mx,-my);
  // Project an aft point on each engine axis in screen pixels, so the
  // trails turn with the airframe even on wide or rotated displays.
  if(progress>2.60)nozzles.forEach((uv,i)=>{
   const y=i?55:-55;
   point.set(-554,y,-58).project(camera);
   uv.set(.5+.5*point.x,.5+.5*point.y);
   point.set(-654,y,-58).project(camera);
   jets[i].set(.5+.5*point.x,.5+.5*point.y).sub(uv).multiply(U.viewport.value).normalize();
  });
 }
 function chapter(i){
  active=i;const [meta,title,caption]=chapters[i];
  $('.meta').textContent=meta+'  /  0'+(i+1);
  $('main').dataset.side=i%2?'right':'left';
  glass.clear();
  const lines=title.split('<br>');
  $('h1').innerHTML=lines.map((text,k)=>{
   const ink=text.replace(/[\u4e00-\u9fff，]|Tinole/g,ch=>`<b><i></i>${ch}</b>`);
   return `<strong class="line">${ink}${k===lines.length-1?'<span><i></i>。</span>':''}</strong>`;
  }).join('<br>');
  type.refresh();
  $('.meter span').textContent='0'+(i+1);$('.tag b').textContent=caption;
  nav.forEach((n,j)=>j===i?n.setAttribute('aria-current','location'):n.removeAttribute('aria-current'));
  root.style.setProperty('--bg',['#172caa','#fff','#080711','#e0ccad'][i]);
  root.style.setProperty('--ink-edge',i%2?'#361b0b99':'transparent');
  announce();
 }
 function placeInk(){
  const ink=(x,y=.5)=>{
   const i=Math.round(progress-.30*(x-.5)-.085*(y-.5));
   return i===1?'#131316':i===3?'#2f241f':'#fffced';
  };
  const darkLogo=ink(.10,.92)!=='#fffced';
  $('#brand img:first-child').hidden=darkLogo;
  $('#brand img:last-child').hidden=!darkLogo;
  root.style.setProperty('--fg',ink(active%2?.78:.22));
  $('nav').style.color=$('#open-atlas').style.color=ink(.81,.92);
  $('.meter').style.color=ink(.5,.09);$('.arrows').style.color=ink(.92,.09);
 }
 function resize(){
  const w=innerWidth,h=innerHeight;
  const scale=Math.min(2,Math.sqrt(2800000/(w*h)),Math.max(1.45,devicePixelRatio));
  renderer.setDrawingBufferSize(w,h,scale);
  const {width,height}=renderer.domElement;
  lastProjection=null;normalTex.setSize(width,height);frame.setSize(width,height);
  U.px.value.set(1/width,1/height);U.viewport.value.set(w,h);
  // Derive the dot pitch from the short edge, then snap to physical pixels.
  U.gridSize.value=Math.max(2,Math.round(clip(Math.min(w,h)/425,1.30,2.70)*width/w));
  type.refresh();glass.clear();glass.resize();inspect=pointing;
  // A resize clears the flight canvas even while the entry is waiting for a click.
  if(active!==-1&&!loading.hidden&&!loading.hasAttribute('data-opening'))draw();
  else wake();
 }
 function pick(x,y){
  hits.length=0;
  ray.setFromCamera(mouse.set(x,-y),camera);
  ray.intersectObjects(hull,false,hits);
  if(gallery.deck.visible)ray.intersectObjects(exhibits,false,hits);
  return hits[0]?.object;
 }
 function nearExhibit(){
  const px=(tx+1)*innerWidth/2,py=(ty+1)*innerHeight/2;
  for(const item of gallery.items){
   const box=bounds(item.exhibit);
   if(!box)continue;
   const dx=box.x-px,dy=box.y-py,reach=framed===item.exhibit?22:16;
   if(Math.abs(dx)>box.width/2+reach||Math.abs(dy)>box.height/2+reach)continue;
   // A second ray checks real coverage behind the padded bounds. Avoid
   // picking a hidden world through the hull or an empty corner of its box.
   const k=Math.min(1,reach/Math.max(1,Math.hypot(dx,dy)));
   if(pick(tx+2*dx*k/innerWidth,ty+2*dy*k/innerHeight)===item.exhibit)return item.exhibit;
  }
  return null;
 }
 function probe(){
  const moved=inspect;inspect=false;
  const hit=pointing&&onCanvas?pick(tx,ty):null;
  const slot=hit?.userData.slot;
  // The cradle is also a hit target through the gaps in its model.
  // Focus, rim and lens must always follow the same floating exhibit.
  const surface=!hit?null:slot===undefined?model.subject:gallery.items[slot].exhibit;
  const bay=to===2&&Math.abs(progress-2)<.075;
  const next=bay?slot??-1:-1;
  const candidate=bay&&pointing&&onCanvas&&!reduce.matches?(next>=0?surface:nearExhibit()):null;
  // Only pointer input can start a pulse or pan, never camera reprojection.
  if(moved&&onCanvas){
   glass.surface(surface);
   if(to===2&&!touch&&next>=0&&next!==selected&&slide===1&&latch.x===-10){
    select(next);latch.set(tx,ty);
   }
  }
  renderer.domElement.style.cursor=next<0||next===selected&&play.hidden?'':'pointer';
  if(moved&&surface&&!reduce.matches&&(surface!==over||performance.now()-previousWave>230)){
   L.waveAt.value.set(.5+.5*tx,.5-.5*ty);L.impact.value=1;L.age.value=0;previousWave=performance.now();
  }
  over=surface;
  return candidate;
 }
 function aimLens(reproject=false){
  const enabled=pointing&&loading.hidden&&!reduce.matches;
  if(enabled)L.focus.value.set(.5+.5*tx,.5-.5*ty);
  // Pick the displayed pose before changing its scale. Recheck drifting
  // exhibits even under a stationary pointer, including the release halo.
  const bay=to===2&&Math.abs(progress-2)<.075;
  const candidate=!atlas.open&&(inspect||pointing&&(bay||reproject))?probe():null;
  const world=enabled&&candidate?bounds(candidate):null;
  trailing=glass.follow(L.focus.value.x*innerWidth,(1-L.focus.value.y)*innerHeight,
   L.lens.value,enabled,world,stamp);
  // A nearby control can win over a model. Only the actual lock drives
  // magnification and the rim, including a lock acquired through a socket.
  framed=glass.locked?.isMesh?glass.locked:null;
  hover=framed?.userData.slot??-1;
 }
 let lastProjection=null;
 function draw(){
  const i=Math.round(progress);
  if(active!==i)chapter(i);
  type.place(progress,i,mx,my);
  updateCamera();
  const portrait=innerWidth/innerHeight<.96;
  const fragments=belt(progress,mx,-my,portrait);
  const bayTime=reduce.matches?0:clock;
  gallery.pose(progress,levels,portrait,bayTime,hoverLevels);
  if(Math.abs(progress-2)<.2)frameBay(gallery.items,levels,progress,portrait);
  const station=gallery.items[selected];
  const isolate=readyForSignal()&&signal.mode!==0;
  gallery.items.forEach((item,index)=>U.worldLight.value.setComponent(index,isolate&&index===selected?0:item.emphasis));
  if(isolate)station.exhibit.visible=false;
  U.t.value=progress;U.pointer.value.set(mx,-my);
  // With the camera at rest outside the bay, only the background changes.
  // Reuse ship normals/depth until projection or target dimensions change.
  const projection=[progress,mx,my,innerWidth,innerHeight,normalTex.width,normalTex.height];
  if(isolate||Math.abs(progress-2)<.65||!lastProjection||projection.some((x,i)=>x!==lastProjection[i])){
   renderer.setRenderTarget(normalTex);renderer.render(scene,camera);lastProjection=projection;
  }
  if(isolate)station.exhibit.visible=true;
  const fx=!reduce.matches&&L.age.value<1.6;
  // Echoes and the selection rim extend beyond the geometry buffer.
  // Warp them together with the model using the combined frame's alpha.
  U.writeCoverage.value=fx&&(isolate||U.worldLight.value.lengthSq()>0);
  quad.material=mat;
  renderer.setRenderTarget(fx?frame:null);
  const displaySpace=renderer.outputColorSpace;
  if(!fx)renderer.outputColorSpace=T.LinearSRGBColorSpace;
  try{renderer.render(renderScreen,ortho)}
  finally{if(!fx)renderer.outputColorSpace=displaySpace}
  if(isolate)cargo.draw(selected,station,signal,clock,portrait);
  if(fx){
   L.geom.value=U.writeCoverage.value?frame.texture:normalTex.texture;
   fragments.visible=false;quad.material=lensMat;renderer.setRenderTarget(null);renderer.render(renderScreen,ortho);
  }
  // Keep the print legible above signal noise, inside the lens and glass capture.
  if(gallery.deck.visible)drawStamps(renderer,ortho,bayTime);
  $('#bay').hidden=Math.abs(progress-2)>.21;
  $('.meter b').style.transform=`translateX(${progress*100}%)`;
  placeInk();glass.paint(L.lens.value);root.dataset.frame=progress.toFixed(5);
 }
 function wake(){
  clearTimeout(driftTimer);driftTimer=0;
  if((loading.hidden||loading.hasAttribute('data-opening'))&&!raf&&!document.hidden)raf=requestAnimationFrame(update);
 }
 function fly(delta,dt){
  if(reduce.matches||Math.abs(delta)<.0001){velocity=0;progress=to;return}
  const near=T.MathUtils.smoothstep(progress,1.15,2.42);
  const cruise=.466-.046*near-.095*T.MathUtils.smoothstep(progress,2,2.3),accel=1.42;
  const desired=Math.sign(delta)*Math.min(cruise,Math.sqrt(2*accel*Math.abs(delta)));
  const next=velocity+clip(desired-velocity,-accel*dt,accel*dt);
  const move=(next+velocity)*dt/2;
  if(Math.abs(move)>=Math.abs(delta)&&move*delta>=0){velocity=0;progress=to;return}
  progress=clip(progress+move,0,3);velocity=next;
 }
 function readyForSignal(){
  return !reduce.matches&&progress===2&&to===2&&slide===1&&gallery.items[selected].unfinished;
 }
 function update(now){
  raf=0;if(portal.active){stamp=0;return}
  const dt=stamp?clip((now-stamp)/1000,0,.05):1/60;stamp=now;
  const still=reduce.matches,k=1-Math.exp(-dt*11),delta=to-progress;
  const approach=(a,b,gain=k)=>still||Math.abs(b-a)<.0007?b:a+(b-a)*gain;
  // The star chart uses the same cursor, but freezes the camera and
  // the simulation so reading or scrolling can never advance a chapter.
  const lens=pointing&&!still&&loading.hidden?1:0;
  L.lens.value=approach(L.lens.value,lens);
  if(atlas.open){
   aimLens();
   // Resizing the drawing buffer clears it. Restore one still for the exit fade.
   if(!lastProjection)draw();
   else glass.paint(L.lens.value);
   if(trailing||L.lens.value!==lens||(lens&&atlas.querySelector('#atlas-entries [data-folding]')))wake();
   return;
  }
  const before=progress,oldX=mx,oldY=my;
  fly(delta,dt);
  if(!still){
   U.skyTime.value+=dt;
   if(Math.abs(progress-2)<.65)clock+=dt;
  }else U.skyTime.value=0;
  const sensing=tilt.ready&&(!pointing||touch);
  const aimX=still?0:sensing?tilt.x:tx,aimY=still?0:sensing?tilt.y:ty;
  mx=approach(mx,aimX);my=approach(my,aimY);
  L.age.value+=dt;
  const panning=slide<1;pan(dt);
  aimLens(panning||before!==progress||oldX!==mx||oldY!==my);
  let scaling=false;
  for(let i=0;i<hoverLevels.length;i++){
   const target=+(hover===i);
   const next=approach(hoverLevels[i],target);
   if(next!==hoverLevels[i])scaling=true;
   hoverLevels[i]=next;
  }
  if(readyForSignal())signal.advance(dt);
  else signal.reset();
  draw();
  const tracking=!still&&(scaling||trailing||mx!==aimX||my!==aimY||L.lens.value!==lens||L.age.value<1.6);
  if(progress!==to||tracking||slide<1||readyForSignal()&&signal.mode)wake();
  else if(!still)driftTimer=setTimeout(wake,33);
  else stamp=0;
 }
 function go(n){if(atlas.open||portal.active)return;glass.clear();latch.set(-10,-10);to=clip(n,0,3);arrows[0].disabled=to===0;arrows[1].disabled=to===3;hover=-1;over=framed=null;inspect=false;renderer.domElement.style.cursor='';announce();wake()}
 nav.forEach((n,i)=>n.onclick=()=>go(i));arrows.forEach((b,i)=>b.onclick=()=>go(to+(i?1:-1)));$('#brand').onclick=()=>go(0);
 worlds.forEach((btn,i)=>{
  btn.onclick=()=>select(i);
  btn.onpointerenter=e=>{if(e.pointerType==='mouse'&&to===2)select(i)};
 });
 renderer.domElement.addEventListener('click',e=>{
  if(atlas.open||to!==2||Math.abs(progress-2)>.075||slide<1)return;
  const hit=pick(e.clientX*2/innerWidth-1,e.clientY*2/innerHeight-1);
  const slot=hit?.userData.slot;
  if(slot===selected&&!play.hidden)enter(e,play);
  else if(slot!==undefined)select(slot);
 });
 let accum=0,lastWheel=0,lastMove=-Infinity,sign=0;
 addEventListener('wheel',e=>{if(atlas.open||!loading.hidden||e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;e.preventDefault();const time=performance.now(),s=Math.sign(e.deltaY);if(s!==sign||time-lastWheel>175)accum=0;lastWheel=time;
  if(s===sign&&time-lastMove<750)return;sign=s;accum+=e.deltaY*(e.deltaMode?20:1);if(Math.abs(accum)>36){go(to+s);lastMove=time;accum=0}},{passive:false});
 addEventListener('keydown',e=>{if(atlas.open||!loading.hidden||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;const map={ArrowDown:1,ArrowUp:-1,ArrowLeft:-1,ArrowRight:1,PageDown:1,PageUp:-1,Home:-3,End:3};if(e.key in map){e.preventDefault();go(to+map[e.key])}});
 // The touch point drives optics and picking, but only a completed swipe
 // changes worlds. Avoid mouse hover selection during a drag.
 let touch=null;
 // Only parallax runs until the central shards have cleared.
 function beginLook(e){
  mx=orbitChart.look.x;my=orbitChart.look.y;
  if(e.detail&&e.pointerType!=='touch'){
   tx=2*e.clientX/innerWidth-1;ty=2*e.clientY/innerHeight-1;
  }
  wake();
 }
 function trackPointer(e){
  if(!loading.hidden){
   if(loading.hasAttribute('data-opening')&&e.isPrimary){
    tx=2*e.clientX/innerWidth-1;ty=2*e.clientY/innerHeight-1;
    wake();
   }
   return;
  }
  const finger=e.pointerType==='touch';
  if(portal.active||!e.isPrimary||finger&&touch?.id!==e.pointerId)return;
  if(tapTimer){clearTimeout(tapTimer);tapTimer=0}
  const target=finger?document.elementFromPoint(e.clientX,e.clientY):e.target;
  onCanvas=!atlas.open&&target===renderer.domElement;
  if(!onCanvas)glass.surface(null);
  glass.hit(target,e.clientY);
  tx=2*e.clientX/innerWidth-1;ty=2*e.clientY/innerHeight-1;
  if(Math.hypot((tx-latch.x)*innerWidth,(ty-latch.y)*innerHeight)>.27*Math.min(innerWidth,innerHeight))latch.set(-10,-10);
  pointing=inspect=true;wake();
 }
 function clearPointer(){
  clearTimeout(tapTimer);tapTimer=0;
  glass.clear();touch=framed=null;latch.set(-10,-10);pointing=onCanvas=false;inspect=true;tx=ty=0;wake();
 }
 const capture={capture:true,passive:true};
 addEventListener('pointerdown',e=>{
  if(!loading.hidden||portal.active||e.pointerType!=='touch'||!e.isPrimary)return;
  touch={id:e.pointerId,x:e.clientX,y:e.clientY};trackPointer(e);
 },capture);
 addEventListener('pointermove',trackPointer,capture);
 addEventListener('pointerup',e=>{
  if(!loading.hidden&&e.pointerType==='touch'){clearPointer();return}
  if(touch?.id!==e.pointerId)return;
  const dx=touch.x-e.clientX,dy=touch.y-e.clientY;
  clearPointer();
  if(atlas.open)return;
  if(Math.abs(dx)>Math.abs(dy)){
   if(Math.abs(dx)>30&&to===2&&Math.abs(progress-2)<.1)select(selected+Math.sign(dx));
  }else if(Math.abs(dy)>35)go(to+Math.sign(dy));
 },capture);
 addEventListener('pointercancel',clearPointer,capture);
 document.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')clearPointer()});
 addEventListener('blur',clearPointer);

 addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{if(document.hidden){clearPointer();clearTimeout(driftTimer);cancelAnimationFrame(raf);driftTimer=raf=stamp=0}else wake()});reduce.addEventListener('change',wake);
 // A game return belongs to this history entry. Keep shared chapter links
 // usable without turning a visit to the lake into the next startup screen.
 function rememberChapter(key){
  if(!/^https?:$/.test(location.protocol))return;
  history.replaceState({...history.state,fromOrbit:true,orbitChapter:key},'',location.pathname+location.search);
 }
 function entryChapter(){
  const type=performance.getEntriesByType('navigation')[0]?.type;
  const {fromOrbit,orbitChapter,...rest}=history.state??{};
  if(fromOrbit&&type==='back_forward'){
   const key=orbitChapter||location.hash;
   if(location.hash)rememberChapter(key); // Migrate old return URLs.
   return key;
  }
  if(fromOrbit||(type==='reload'&&worlds.some(w=>w.dataset.chapter===location.hash))){
   if(/^https?:$/.test(location.protocol))history.replaceState(rest,'',location.pathname+location.search);
   return '';
  }
  return location.hash;
 }
 function openChapter(key){
  if(atlas.open)return;
  const slot=worlds.findIndex(w=>w.dataset.chapter===key);
  if(slot>=0&&slot!==selected){select(slot);pan(3)}
  progress=slot>=0?2:({'#dither':1,'#flight':1,'#worlds':2,'#lab':2,'#about':3,'#pencil':3})[key]||0;
  velocity=0;go(progress);
 }
 function enter(e,link=e.currentTarget){
  const direct=e.currentTarget===renderer.domElement;
  if(portal.active||active!==2||to!==2||play.hidden){e.preventDefault();return}
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0||link.target==='_blank'){
   if(direct&&!e.altKey)window.open(link.href,'_blank','noopener');
   return;
  }
  rememberChapter(worlds[selected].dataset.chapter||'#worlds');
  if(reduce.matches){if(direct)location.assign(link.href);return}
  e.preventDefault();
  const rect=link.getBoundingClientRect();
  clearPointer();
  portal.launch(e.detail?e.clientX:rect.x+rect.width/2,e.detail?e.clientY:rect.y+rect.height/2,link.href,undefined,worlds[selected].dataset.chapter);
 }
 play.addEventListener('click',enter);
 // A cached page already holds the exact camera and selection.
 addEventListener('pageshow',e=>{if(e.persisted){portal.reset();clearPointer();wake()}});
 addEventListener('hashchange',()=>openChapter(location.hash));
 resize();openChapter(entryKey);draw();
 await startOrbit(T,renderer,draw,wake,beginLook);
 // QA_HOOK
}
start().catch(err=>{console.warn(err);unavailable()});
