// Start with the inline chart, even while the flight bundle is in transit.
function entryOptics({cursor,resize,place,paper,copy,mirror,rest}){
 const panel=$('#loading'),mark=$('#entry-mark img'),button=$('#enter-orbit');
 const pad=$('#launch-pad'),label=$('#launch-state'),title=$('#entry-mark'),art=$('#entry-art');
 // Keep the progress bar and type as DOM so the zoomed text stays sharp.
 const preview=panel.cloneNode(false),spacer=title.cloneNode(false);
 preview.style.background='transparent';
 spacer.style.visibility='hidden';spacer.append(mark.cloneNode(false));
 const track=copy(pad);track.style.transition='none';
 preview.append(spacer,track);paper.append(preview);mirror(pad);
 const events=new AbortController(),opts={signal:events.signal,capture:true,passive:true};
 const target={x:0,y:0},magnet=magneticFrame();
 const {focus,frame,field}=magnet;
 // Match Voyager's 24% hover gain even before the flight bundle is ready.
 const titleGain=1.24;
 let probe,titleHot=0;
 let amount=0,raf=0,last=0,pointing=false,moved=false,lastWave=-Infinity;
 const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
 function pick(px,py){
  if(!pointing)return null;
  const r=title.getBoundingClientRect(),ink=mark.getBoundingClientRect();
  // Aim at the scaled signature, keeping the full lockup as the stable hit area.
  const signature=field(mark,{...signatureCenter(ink),
   sensorX:r.x+r.width/2,sensorY:r.y+r.height/2,width:r.width,height:r.height,
   reach:clamp(r.height*.31,20,42),gain:titleGain,room:1.16},px,py);
  const ship=field(button,probe?.frameAt(px,py),px,py);
  if(ship)ship.room=1.45;
  if(!signature||!ship)return signature||ship;
  const score=hit=>hit.force+(magnet.locked===hit.node ? .04 : 0);
  return score(ship)>score(signature)?ship:signature;
 }
 function highlight(value){
  titleHot=value;
  const scale=1+(titleGain-1)*value;
  art.style.scale=value?String(scale):'';
  markSignal?.setScale(scale);
 }
 function aimLens(now,dt){
  const px=target.x*innerWidth,py=(1-target.y)*innerHeight;
  const previous=magnet.locked;
  magnet.step(px,py,pick(px,py),rest(),now,dt);
  const locked=magnet.locked;
  if(locked!==previous){
   cursor.surface(locked);
   if(locked===mark)lastWave=-Infinity;
  }
  probe?.select(locked===button,px,py,moved);
  const active=Number(locked===mark);
  if(active&&moved&&now-lastWave>230){
   markSignal?.pulse(px,py,title.getBoundingClientRect());lastWave=now;
  }
  if(active!==titleHot)highlight(Math.abs(active-titleHot)<.001?active:titleHot+(active-titleHot)*(1-Math.exp(-dt*11)));
  moved=false;
 }
 function draw(g,x,y,rx,ry){
  if(!preview.hidden&&panel.hasAttribute('data-ready')){
   track.style.opacity=getComputedStyle(pad).opacity;
   if(+track.style.opacity===0)preview.hidden=true;
  }
  const sx=g.canvas.width/(2*rx),sy=g.canvas.height/(2*ry);
  g.save();
  g.setTransform(sx,0,0,sy,(rx-x)*sx,(ry-y)*sy);
  orbitChart.composite(g,button.firstElementChild,x,y,Math.max(rx,ry));
  g.restore();
 }
 function tick(now){
  const dt=last?Math.min(.06,(now-last)*.001):1/60;
  last=now;
  aimLens(now,dt);
  amount+=(Number(pointing)-amount)*(1-Math.exp(-dt*11));
  place(focus,amount,frame);
  if(pointing||amount>.003)raf=requestAnimationFrame(tick);
  else {highlight(0);raf=last=amount=0}
 }
 function move(e){
  if(!e.isPrimary||reduce.matches||document.hidden)return;
  const x=e.clientX,y=e.clientY;
  target.x=x/innerWidth;target.y=1-y/innerHeight;
  if(!raf)magnet.reset();
  pointing=true;
  if(!raf)raf=requestAnimationFrame(tick);
  const el=e.pointerType==='touch'?document.elementFromPoint(x,y):e.target;
  moved=true;
  cursor.hit(el===label?label:null,y);
 }
 function leave(){
  pointing=moved=false;cursor.clear();probe?.select(false);
 }
 function reset(){
  leave();cancelAnimationFrame(raf);last=amount=raf=0;
  magnet.reset();highlight(0);
  place(focus,0,frame);
 }
 addEventListener('pointermove',move,opts);
 addEventListener('pointerdown',move,opts);
 addEventListener('pointerup',e=>{if(e.isPrimary&&e.pointerType==='touch')leave()},opts);
 addEventListener('pointercancel',leave,opts);
 document.addEventListener('pointerleave',leave,{signal:events.signal});
 addEventListener('blur',reset,opts);
 document.addEventListener('visibilitychange',reset,opts);
 reduce.addEventListener('change',reset,opts);
 addEventListener('resize',resize,opts);resize();
 return {draw,followProbe(controller){probe=controller},stop(){events.abort();reset();preview.remove()}};
}
