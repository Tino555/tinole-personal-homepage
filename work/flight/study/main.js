const $=s=>document.querySelector(s),root=document.documentElement;
const chapters=[['PERSONAL LOG','把想象<br>送入轨道','纯色线稿','CONTOUR'],['SELECTED WORK','星落湖畔','像素冒险',''],['WORLD GALLERY','世界货舱','星落湖畔','01 / 03'],['ABOUT ME','你好，<br>我是 Tinole','联系我','']];
const nav=[...document.querySelectorAll('nav button')],worlds=[...document.querySelectorAll('#bay button')],arrows=[...document.querySelectorAll('.arrows button')];
const play=$('#play'),contact=$('#contact'),loading=$('#loading'),meter=$('#loading progress');
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
async function start(){
 const [T,{studio},{build}]=await Promise.all([import(modules.three),import(modules.studio),import(modules.orbiter)]);
 orbitLaunch.runtimeReady();
 const view=studio($('canvas')), {scene,camera,renderer}=view;
 const [model,spiral,moon,storm,basalt,utils]=await Promise.all([
  build(view,orbitLaunch),
  new T.TextureLoader().loadAsync(spiralImage),new T.TextureLoader().loadAsync(moonImage),new T.TextureLoader().loadAsync(stormImage),new T.TextureLoader().loadAsync(basaltImage),import(modules.utils)
 ]);
 meter.value=92;
 renderer.shadowMap.enabled=false;
 const target=(w,h)=>new T.WebGLRenderTarget(w,h,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)});
 const normalTex=target(1,1),frame=new T.WebGLRenderTarget(1,1,{depthBuffer:true});
 prepareSurfaces(T,model.subject);
 const gallery=mountWorlds(T,model,utils.mergeGeometries);
 const cargo=cargoEffects(T,gallery,renderer,camera,normalTex.depthTexture),signal=cargoSequence();
 const nozzles=[new T.Vector2(),new T.Vector2()],jets=nozzles.map(()=>new T.Vector2()),point=new T.Vector3();
 const U={basalt:{value:basalt},skyTime:{value:0},storm:{value:storm},spiral:{value:spiral},exhaust:{value:nozzles},jetAxis:{value:jets},geom:{value:normalTex.texture},zbuf:{value:normalTex.depthTexture},px:{value:new T.Vector2()},viewport:{value:new T.Vector2()},t:{value:0},gridSize:{value:4},pointer:{value:new T.Vector2()},moon:{value:moon}};
 const tilt=orbitChart.shareTilt(wake),glass=squareLens(),portal=lakePortal(T,renderer,()=>{L.age.value=3;L.lens.value=0;draw()},wake);
 U.writeCoverage={value:false};
 const L={geom:{value:normalTex.texture},viewport:U.viewport,frame:{value:frame.texture},focus:{value:new T.Vector2(.5,.5)},lens:{value:0},waveAt:{value:new T.Vector2()},age:{value:3},impact:{value:0}};
 const renderScreen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
 function pass(uniforms,fragmentShader){return new T.ShaderMaterial({uniforms,fragmentShader,vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,blending:T.NoBlending,depthTest:false,depthWrite:false,toneMapped:false})}
 const mat=pass(U,shader),lensMat=pass(L,lensShader);
 const type=flightType(T,U);mat.defines={FLIGHT_TYPE:1};
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);renderScreen.add(quad);
 const belt=asteroidBelt(T,renderScreen,U);
 const clip=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
 const ray=new T.Raycaster(),mouse=new T.Vector2(),hits=[];
 let progress=0,to=0,active=-1,raf=0,stamp=0,tx=0,ty=0,mx=0,my=0;
 let pointing=false,inspect=false,selected=location.hash==='#pixel'?0:1,hover=-1,over=null,previousWave=-100;
 let focused=gallery.items[selected].group.position.x,slide=1,velocity=0,clock=0,driftTimer=0;
 const transfers=[];
 let panRate=0,targetRate=0;
 const latch=new T.Vector2(-10,-10);
 let canvasMove=false;
 const levels=gallery.items.map((_,i)=>+(i===selected));
 // Only the nearest visible surface can be picked. Ignore hidden deck meshes.
 const hull=[],exhibits=[];
 model.subject.traverseVisible(o=>{if(o.isMesh)(o.userData.slot===undefined?hull:exhibits).push(o)});
 function announce(){
  const i=selected;
  worlds.forEach((btn,k)=>btn.setAttribute('aria-pressed',k===selected));
  play.hidden=!(active===1||active===2&&i===0);
  contact.hidden=active!==3;
  $('#sources').hidden=active!==1;
  $('.tag em').hidden=!play.hidden||!contact.hidden;
  if(active===2){$('.tag b').textContent=worlds[i].textContent+(gallery.items[i].unfinished?' · 建造中':'');$('.tag em').textContent=`0${i+1} / 0${worlds.length}`}
 }
 function select(i){
  if(portal.active||i===selected||!worlds[i])return;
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
  active=i;const [meta,title,cn,en]=chapters[i];
  $('.meta').textContent=meta+'  /  0'+(i+1);
  $('main').dataset.side=i%2?'right':'left';
  glass.clear();
  const lines=title.split('<br>');
  $('h1').innerHTML=lines.map((text,k)=>{
   const ink=text.replace(/[\u4e00-\u9fff，]|Tinole/g,ch=>`<b><i></i>${ch}</b>`);
   return `<strong class="line">${ink}${k===lines.length-1?'<span><i></i>。</span>':''}</strong>`;
  }).join('<br>');
  type.refresh();
  $('.meter span').textContent='0'+(i+1);$('.tag b').textContent=cn;$('.tag em').textContent=en;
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
  $('nav').style.color=$('#game').style.color=ink(.81,.92);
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
  type.refresh();glass.clear();glass.resize();inspect=pointing;wake();
 }
 function pick(x,y){
  hits.length=0;
  ray.setFromCamera(mouse.set(x,-y),camera);
  ray.intersectObjects(hull,false,hits);
  if(gallery.deck.visible)ray.intersectObjects(exhibits,false,hits);
  return hits[0]?.object;
 }
 function probe(){
  const moved=inspect;inspect=false;
  const hit=pointing?pick(tx,ty):null;
  const slot=hit?.userData.slot;
  const surface=!hit?null:slot===undefined?model.subject:hit;
  const next=Math.abs(progress-2)<.075?slot??-1:-1;
  // One target for the entire ship. A plinth and its floating exhibit are
  // separate surfaces even though both select the same world. Only genuine
  // pointer input can start a pulse or a pan, never camera reprojection.
  if(moved&&canvasMove){
   glass.surface(surface);
   if(to===2&&!touch&&next>=0&&next!==selected&&slide===1&&latch.x===-10){
    select(next);latch.set(tx,ty);
   }
  }
  canvasMove=false;
  if(hover!==next){hover=next;renderer.domElement.style.cursor=hover<0||hover===selected&&selected!==0?'':'pointer'}
  if(moved&&surface&&!reduce.matches&&(surface!==over||performance.now()-previousWave>230)){
   L.waveAt.value.set(.5+.5*tx,.5-.5*ty);L.impact.value=1;L.age.value=0;previousWave=performance.now();
  }
  over=surface;
 }
 let lastProjection=null;
 function draw(reproject=false){
  const i=Math.round(progress);
  if(active!==i)chapter(i);
  type.place(progress,i,mx,my);
  updateCamera();
  const portrait=innerWidth/innerHeight<.96;
  const fragments=belt(progress,mx,-my,portrait);
  gallery.pose(progress,levels,portrait,reduce.matches?0:clock);
  const station=gallery.items[selected];
  const isolate=readyForSignal()&&signal.mode!==0;
  if(isolate)station.exhibit.visible=false;
  U.t.value=progress;U.pointer.value.set(mx,-my);
  // With the camera at rest outside the bay, only the background changes.
  // Reuse ship normals/depth until projection or target dimensions change.
  const projection=[progress,mx,my,innerWidth,innerHeight,normalTex.width,normalTex.height];
  if(isolate||Math.abs(progress-2)<.65||!lastProjection||projection.some((x,i)=>x!==lastProjection[i])){
   renderer.setRenderTarget(normalTex);renderer.render(scene,camera);lastProjection=projection;
  }
  if(isolate)station.exhibit.visible=true;
  if(inspect||(pointing&&reproject))probe();
  const fx=!reduce.matches&&L.age.value<1.6;
  // During a glitch the exhibit is absent from normalTex. Composite it and
  // its echoes into the ripple input, using this frame's alpha as coverage.
  U.writeCoverage.value=fx&&isolate;
  quad.material=mat;renderer.setRenderTarget(fx?frame:null);renderer.render(renderScreen,ortho);
  if(isolate)cargo.draw(selected,station,signal,clock,portrait);
  if(fx){
   L.geom.value=isolate?frame.texture:normalTex.texture;
   fragments.visible=false;quad.material=lensMat;renderer.setRenderTarget(null);renderer.render(renderScreen,ortho);
  }
  $('#bay').hidden=Math.abs(progress-2)>.21;
  $('.meter b').style.transform=`translateX(${progress*100}%)`;
  placeInk();glass.place(L.focus.value,L.lens.value);root.dataset.frame=progress.toFixed(5);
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
  const before=progress,oldX=mx,oldY=my;
  fly(delta,dt);
  if(!still){
   U.skyTime.value+=dt;
   if(Math.abs(progress-2)<.65)clock+=dt;
  }else U.skyTime.value=0;
  const sensing=tilt.ready&&(!pointing||touch);
  const aimX=still?0:sensing?tilt.x:tx,aimY=still?0:sensing?tilt.y:ty;
  mx=approach(mx,aimX);my=approach(my,aimY);
  const lens=pointing&&!still&&loading.hidden?1:0;
  L.lens.value=approach(L.lens.value,lens);
  // Let the square trail the pointer independently of camera parallax.
  const dest=mouse.set(.5+tx*.5,.5-ty*.5);
  const trailing=pointing&&!still&&L.focus.value.distanceToSquared(dest)>1e-8;
  if(trailing)L.focus.value.lerp(dest,1-Math.exp(-dt*10));
  else if(pointing)L.focus.value.copy(dest);
  L.age.value+=dt;
  const panning=slide<1;pan(dt);
  if(readyForSignal())signal.advance(dt);
  else signal.reset();
  draw(panning||before!==progress||oldX!==mx||oldY!==my);
  const tracking=!still&&(trailing||mx!==aimX||my!==aimY||L.lens.value!==lens||L.age.value<1.6);
  if(progress!==to||tracking||slide<1||readyForSignal()&&signal.mode)wake();
  else if(!still)driftTimer=setTimeout(wake,33);
  else stamp=0;
 }
 function go(n){if(portal.active)return;glass.clear();$('#sources').open=false;latch.set(-10,-10);to=clip(n,0,3);arrows[0].disabled=to===0;arrows[1].disabled=to===3;hover=-1;over=null;inspect=false;renderer.domElement.style.cursor='';announce();wake()}
 nav.forEach((n,i)=>n.onclick=()=>go(i));arrows.forEach((b,i)=>b.onclick=()=>go(to+(i?1:-1)));$('#brand').onclick=()=>go(0);
 worlds.forEach((btn,i)=>{
  btn.onclick=()=>select(i);
  btn.onpointerenter=e=>{if(e.pointerType==='mouse'&&to===2)select(i)};
 });
 renderer.domElement.addEventListener('click',e=>{
  if(to!==2||Math.abs(progress-2)>.075||slide<1)return;
  const hit=pick(e.clientX*2/innerWidth-1,e.clientY*2/innerHeight-1);
  const slot=hit?.userData.slot;
  if(slot===0&&selected===0)enter(e,play);
  else if(slot!==undefined)select(slot);
 });
 let accum=0,lastWheel=0,lastMove=-Infinity,sign=0;
 addEventListener('wheel',e=>{if(!loading.hidden||e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;e.preventDefault();const time=performance.now(),s=Math.sign(e.deltaY);if(s!==sign||time-lastWheel>175)accum=0;lastWheel=time;
  if(s===sign&&time-lastMove<750)return;sign=s;accum+=e.deltaY*(e.deltaMode?20:1);if(Math.abs(accum)>36){go(to+s);lastMove=time;accum=0}},{passive:false});
 addEventListener('keydown',e=>{if(!loading.hidden||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;const map={ArrowDown:1,ArrowUp:-1,ArrowLeft:-1,ArrowRight:1,PageDown:1,PageUp:-1,Home:-3,End:3};if(e.key in map){e.preventDefault();go(to+map[e.key])}});
 // The touch point drives optics and picking, but only a completed swipe
 // changes worlds. Avoid mouse hover selection during a drag.
 let touch=null;
 // During fracture accept only parallax. Keep chapter, lens and hit-test
 // actions locked until the shards have cleared the interface.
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
  const target=finger?document.elementFromPoint(e.clientX,e.clientY):e.target;
  canvasMove=target===renderer.domElement;
  if(!canvasMove)glass.surface(null);
  glass.hit(target,e.clientY);
  tx=2*e.clientX/innerWidth-1;ty=2*e.clientY/innerHeight-1;
  if(Math.hypot((tx-latch.x)*innerWidth,(ty-latch.y)*innerHeight)>.27*Math.min(innerWidth,innerHeight))latch.set(-10,-10);
  if(!pointing)L.focus.value.set(.5+.5*tx,.5-.5*ty);
  pointing=inspect=true;wake();
 }
 function clearPointer(){
  glass.clear();touch=null;latch.set(-10,-10);pointing=canvasMove=false;inspect=true;tx=ty=0;wake();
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
  if(Math.abs(dx)>Math.abs(dy)){
   if(Math.abs(dx)>30&&to===2&&Math.abs(progress-2)<.1)select(selected+Math.sign(dx));
  }else if(Math.abs(dy)>35)go(to+Math.sign(dy));
 },capture);
 addEventListener('pointercancel',clearPointer,capture);
 document.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')clearPointer()});
 addEventListener('blur',clearPointer);

 addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{if(document.hidden){clearPointer();clearTimeout(driftTimer);cancelAnimationFrame(raf);driftTimer=raf=stamp=0}else wake()});reduce.addEventListener('change',wake);
 // Keep shared links and the old site's chapter anchors usable. Back from
 // the game should restore the lake without passing through the other shots.
 function openChapter(){
  const key=location.hash;
  if(key==='#pixel'&&selected!==0){select(0);pan(3)}
  progress=({'#dither':1,'#worlds':1,'#lab':2,'#pixel':2,'#about':3,'#pencil':3})[key]||0;
  velocity=0;go(progress);
 }
 function rememberChapter(){
  if(!/^https?:$/.test(location.protocol))return;
  const key=active===2&&selected===0?'#pixel':['#top','#dither','#lab','#pencil'][active];
  history.replaceState({fromOrbit:true},'',key);
 }
 function enter(e,link=e.currentTarget){
  const direct=e.currentTarget===renderer.domElement;
  if(portal.active){e.preventDefault();return}
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0||link.target==='_blank'){
   if(direct&&!e.altKey)window.open(link.href,'_blank','noopener');
   return;
  }
  rememberChapter();
  if(reduce.matches){if(direct)location.assign(link.href);return}
  e.preventDefault();
  const rect=link.getBoundingClientRect();
  clearPointer();
  portal.launch(e.detail?e.clientX:rect.x+rect.width/2,e.detail?e.clientY:rect.y+rect.height/2,link.href);
 }
 play.addEventListener('click',enter);
 $('#game').addEventListener('click',enter);
 addEventListener('pageshow',e=>{if(e.persisted){portal.reset();clearPointer();openChapter();wake()}});
 addEventListener('pointerdown',e=>{if(!e.target.closest('#sources'))$('#sources').open=false});
 addEventListener('keydown',e=>{if(e.key==='Escape')$('#sources').open=false});
 addEventListener('hashchange',openChapter);
 resize();openChapter();draw();
 await startOrbit(T,renderer,draw,wake,beginLook);
 // QA_HOOK
}
start().catch(err=>{console.warn(err);unavailable()});
