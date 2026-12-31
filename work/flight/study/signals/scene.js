const root=document.documentElement,$=s=>document.querySelector(s);
const lost=document.body.hasAttribute('data-lost'),reduce=matchMedia('(prefers-reduced-motion:reduce)');
async function start(){
 const mark=$('#mark');
 const planet=lost?await fracturePlate():null;
 const chart=entryChart(planet);
 const T=await import(three);
 const [geometry]=await Promise.all([voyagerMesh(T),mark.decode()]);
 const surface=signalSurface(T,geometry,mark,lost);
 const sequence=cargoSequence(),pose={sway:0,bob:0,roll:0};

 let target=location.hash==='#voyager'?1:0,pin=0;
 let paused=reduce.matches,time=reduce.matches?1.85:.04,last,raf=0;
 let probe,logo,depth,origin;
 function layout(){
  const w=innerWidth,h=innerHeight;
  depth=entryDepth(Math.min(w,h));
  const small=w/h<.9;
  let x,y,size;
  if(lost){
   const world=lostOrbit(w,h);
   size=world.size;x=world.probeX;y=world.probeY;
  }else{
   const r=mark.getBoundingClientRect();
   logo={x:w/2,y:h/2,w:r.width*1.6,h:r.width*.9};
   size=small?Math.min(w*.66,h*.277):Math.min(w*.286,h*.461);
   x=small?w*.42:w*.222;y=small?h*.29:h*.634;
  }
  origin={x,y};
  probe={x,y,w:size/.69,h:size*.87/.69};
  surface.resize(probe,logo);draw();
 }
 function draw(){
  const look=chart.look;
  const t=reduce.matches?0:time;
  pose.sway=.9*Math.sin(t*.68);pose.bob=.86*Math.sin(t*1.04);pose.roll=1.6*Math.sin(t*.79+.65);
  probe.x=origin.x+depth*(.63*look.x+pose.sway*.12);
  probe.y=origin.y+depth*(.62*look.y+pose.bob*.19);
  planet?.animate(t);
  const phase=sequence.elapsed,mode=sequence.mode;
  const logoLive=!lost&&!target&&mode!==0;
  surface.render(probe,time,logoLive?0:mode,phase,false,look,pose);
  if(!lost){
   if(logoLive)surface.render(logo,time,mode,phase,true,look,pose);
   mark.style.visibility=logoLive?'hidden':'visible';
  }
 }
 function lockMode(){
  sequence.mode=pin;sequence.duration=pin===1?.95:1.08;
 }
 function tick(now){
  raf=0;
  if(document.hidden||paused)return;
  const dt=last===undefined?0:Math.min(.1,(now-last)/1000);
  // Limit idle GL work, keep the individual signal steps crisp.
  if(!last||now-last>=15){
   last=now;time+=dt;
   sequence.advance(dt);
   if(pin&&sequence.mode)lockMode();
   draw();
  }
  raf=requestAnimationFrame(tick);
 }
 function resume(){
  cancelAnimationFrame(raf);last=undefined;
  chart.freeze(paused);
  if(!document.hidden&&!paused)raf=requestAnimationFrame(tick);
  if(!lost){
   $('#pause').toggleAttribute('data-paused',paused);
   $('#pause').setAttribute('aria-label',paused?'播放':'暂停');
  }
 }
 if(!lost){
  function controls(id,index,choose){
   const buttons=[...$(id).querySelectorAll('button')];
   const set=k=>buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===k));
   buttons.forEach((button,i)=>button.onclick=()=>{choose(i);set(i);draw()});
   set(index);
  }
  function focusSignal(){
   if(!sequence.mode)sequence.advance(sequence.duration-sequence.elapsed);
   if(pin)lockMode();
   sequence.elapsed=paused?.51:.055;
  }
  controls('#targets',target,i=>{target=i;if(!paused||!sequence.mode)focusSignal()});
  controls('#modes',pin,i=>{pin=i;focusSignal()});
  $('#pause').onclick=()=>{paused=!paused;resume()};
 }
 reduce.addEventListener('change',()=>{paused=reduce.matches;sequence.reset();time=paused?1.85:0;draw();resume()});
 document.addEventListener('visibilitychange',resume);
 addEventListener('resize',layout);
 layout();resume();
 // SIGNAL_CAPTURE
}
start().catch(error=>{
 console.error(error);
 if(!lost){
  $('#mark').style.visibility='visible';
  $('#modes').textContent='请在支持 WebGL 的浏览器中预览';
  $('#pause').hidden=true;$('#targets').hidden=true;
 }
});
