// One magnetic frame for the loading chart, flight controls, exhibits and atlas.
// All targets are measured in CSS pixels. Only the optical crop uses inverted Y.
const magneticZoom=1.08;
function magneticFrame(){
 const focus={x:0,y:0};
 const axis=()=>({value:0,speed:0});
 const x=axis(),y=axis(),rx=axis(),ry=axis(),zoom=axis();
 let lastX=0,lastY=0,anchorX=0,anchorY=0;
 const frame={mix:0,rx:0,ry:0,targetX:0,targetY:0,zoom:magneticZoom};
 let locked=null,changed=0,started=false;
 const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
 const smooth=t=>t*t*(3-2*t);
 // Exact critically damped step in CSS pixels. Redirect the same moving
 // frame on capture, release and reversal, including its aperture and zoom.
 function glide(a,goal,rate,dt){
  const gap=a.value-goal,travel=(a.speed+rate*gap)*dt,decay=Math.exp(-rate*dt);
  a.value=goal+(gap+travel)*decay;
  a.speed=(a.speed-rate*travel)*decay;
  return a.value;
 }
 // On a direct fit, keep only the spring velocity that leads toward the
 // new size without overshooting it on a quick release and recapture.
 function resizeAxis(axis,fit,rate,dt){
  const limit=(fit-axis.value)*rate;
  axis.speed=clamp(axis.speed,Math.min(0,limit),Math.max(0,limit));
  return Math.round(glide(axis,fit,rate,dt));
 }
 // Distance is measured against each unscaled target. Only the outer four
 // pixels have hysteresis, and the pull falls continuously to zero there.
 function field(node,box,px,py){
  if(!box||!box.width||!box.height)return null;
  const dx=Math.abs(px-(box.sensorX??box.x)),dy=Math.abs(py-(box.sensorY??box.y));
  const hw=box.width/2,hh=box.height/2;
  const gap=Math.hypot(Math.max(0,dx-hw),Math.max(0,dy-hh));
  if(!box.direct&&gap>box.reach+(locked===node?4:0))return null;
  const distance=Math.max(dx/hw,dy/hh);
  const t=clamp(gap/(box.reach+4));
  const force=(1-smooth(t))/(1+.055*distance*distance);
  return {node,...box,force,rim:smooth(clamp((t-.6)/.4))};
 }
 function startFrame(px,py,base){
  started=true;
  x.value=lastX=px;y.value=lastY=py;
  rx.value=ry.value=base;zoom.value=frame.mix=0;
  x.speed=y.speed=rx.speed=ry.speed=zoom.speed=0;
 }
 function step(px,py,hit,base,now,dt){
  if(!started)startFrame(px,py,base);
  const w=innerWidth,h=innerHeight,next=hit?.node??null;
  const switching=next!==locked;
  if(switching){locked=next;changed=now}
  const age=now-changed;
  let cx=px,cy=py,width=base,height=base;
  // Ease out of the magnetic field before catching up to a fast swipe.
  const distance=Math.hypot(px-x.value,py-y.value);
  let rate=20+frame.mix*(5*Math.tanh(distance/base)-12*(1-smooth(clamp(age/110))));
  if(hit){
   const top=hit.top??5,bottom=hit.bottom??h-5;
   const maxX=w/2-6,maxY=(bottom-top)/2-1;
   const padding=hit.padding??clamp(Math.min(hit.width,hit.height)*hit.gain*.15,13,24);
   const half=hit.gain*frame.zoom*.5;
   // Leave more room around the dish and title without changing the pull or zoom.
   const room=hit.room??1,min=hit.compact?0:base;
   width=Math.min(maxX,Math.max(hit.width*half+padding,min*.92)*room);
   height=Math.min(maxY,Math.max((hit.inkHeight??hit.height)*half+padding,min*.864)*room);
   rate=23+4*hit.force;
   const dx=px-hit.x,dy=py-hit.y;
   const limit=clamp(hit.reach*.28,hit.compact?2:6,11);
   // Give slightly under the pointer. Only the outside of the magnetic
   // field pulls the whole frame farther toward the departing pointer.
   const lean=.11/Math.hypot(1,.11*dx/limit,.11*dy/limit)+hit.rim*limit/Math.max(1,Math.hypot(dx,dy));
   cx=clamp(hit.x+dx*lean,width+5,w-width-5);
   cy=clamp(hit.y+dy*lean,top+height,bottom-height);
   if(!switching){
    // The probe is drifting under the pointer. Carry the captured frame
    // along with it so that parallax cannot cancel the small hand motion.
    x.value+=clamp(hit.x-anchorX,-limit,limit)*frame.mix;
    // The top of an unfolding row stays attached to its growing frame.
    if(!hit.row)y.value+=clamp(hit.y-anchorY,-limit,limit)*frame.mix;
    const mx=px-lastX,my=py-lastY;
    const impulse=Math.min(7.4,(hit.compact?135:395)/Math.max(1,Math.hypot(mx,my)))*hit.force;
    x.speed+=mx*impulse;y.speed+=my*impulse;
   }
   anchorX=hit.x;anchorY=hit.y;
  }
  lastX=px;lastY=py;
  focus.x=glide(x,cx,rate,dt)/w;focus.y=1-glide(y,cy,rate,dt)/h;
  frame.targetX=width;frame.targetY=height;
  frame.rx=resizeAxis(rx,width,rate,dt);
  frame.ry=resizeAxis(ry,height,rate,dt);
  frame.mix=clamp(glide(zoom,Number(!!hit),rate,dt));
  if(!hit&&frame.mix<.001&&frame.rx===base&&frame.ry===base)frame.mix=0;
  return (hit?frame.mix<.999:frame.mix>0)||
   Math.abs(x.value-cx)+Math.abs(y.value-cy)+Math.abs(rx.value-width)+Math.abs(ry.value-height)>.06||
   Math.abs(x.speed)+Math.abs(y.speed)+Math.abs(rx.speed)+Math.abs(ry.speed)>1;
 }
 function reset(){started=false;locked=null;frame.mix=0}
 return {focus,frame,field,step,reset,get locked(){return locked}};
}

// The Tino strokes span (2, 0) to (160, 52) in both 160 × 62 lockups.
function signatureCenter(ink){
 return {x:ink.left+ink.width*81/160,y:ink.top+ink.height*26/62};
}

// Use the browser's hit testing so clipped rows, inert copies and controls
// behind a dialog never attract the frame. A direct hit always wins a gap.
function magneticControl(magnet,px,py,scope){
 const selector='button,a[href],#star-map i,#atlas-entries article';
 function at(x,y){
  const el=document.elementFromPoint(x,y)?.closest(selector);
  // Treat the body and heading as one target. Links are closer ancestors.
  if(el?.tagName==='ARTICLE')return el.firstElementChild.matches('[aria-expanded=true]')?el.firstElementChild:null;
  return el;
 }
 const direct=at(px,py);
 function measure(node){
  if(!node||!scope.contains(node)||node.matches(':disabled,[aria-disabled=true]')||node.closest('[inert],[hidden]'))return null;
  const list=node.closest('#atlas-entries');
  const row=list&&node.tagName==='BUTTON';
  const r=(row?node.parentElement:node).getBoundingClientRect();
  let top=r.top,bottom=r.bottom;
  if(list){
   const clip=list.getBoundingClientRect();
   top=Math.max(top,clip.top);bottom=Math.min(bottom,clip.bottom);
   if(bottom<=top)return null;
  }
  // The close icon rotates inside a circular hit area.
  const fixed=node.id==='close-atlas',pin=node.matches('#star-map i');
  const width=fixed?node.offsetWidth:r.width,height=fixed?node.offsetHeight:bottom-top;
  const reach=pin?6:list?8:12;
  const nav=node.matches('nav button');
  const padding=pin?4:row?6:innerWidth<680?5:nav?6:9;
  const hit=magnet.field(node,{x:r.left+r.width/2,y:(top+bottom)/2,width,height,
   reach,padding,row,compact:true,gain:1,direct:node===direct},px,py);
  const mark=hit&&node.querySelector('#brand img:not([hidden]),img#mark');
  if(mark){
   // Keep the full button as the sensor. Mirror the distance down to the
   // domain above the signature so the crosshair stays on the lettering.
   const ink=mark.getBoundingClientRect();
   Object.assign(hit,signatureCenter(ink));
   hit.inkHeight=Math.max(height,2*(ink.bottom-hit.y));
   hit.padding+=2;
  }
  // Single-line labels size to their text and in-flow symbols. Ignore
  // minimum tap heights and temporary jumping glyphs only for the optics.
  if(hit&&(nav||node.matches('#bay button,#open-atlas,#atlas-groups button,#atlas-entries a'))){
   hit.inkHeight=Math.min(height,width,parseFloat(getComputedStyle(node).fontSize)*1.5);
  }
  return hit;
 }
 if(direct)return measure(direct);
 let best=null;
 // Only probe the short halo around the pointer, independent of catalog size.
 for(const [dx,dy] of [[0,14],[0,-14],[14,0],[-14,0],[9,9],[-9,9],[9,-9],[-9,-9]]){
  const node=at(px+dx,py+dy);
  if(!node||node===best?.node)continue;
  const hit=measure(node);
  if(hit&&(!best||hit.force>best.force))best=hit;
 }
 return best;
}

// The missing-page and recovery links have no flight renderer. Give them
// the same two corners and magnetic motion without starting a WebGL pass.
function magneticLinks(scope){
 if(scope.querySelector('[data-link-frame]'))return;
 const motion=matchMedia('(prefers-reduced-motion:reduce)'),magnet=magneticFrame();
 const box=document.createElement('div');
 box.dataset.linkFrame='';box.hidden=true;box.setAttribute('aria-hidden','true');
 box.style.cssText='position:fixed;inset:0 auto auto 0;pointer-events:none;z-index:8;'+
  'background:linear-gradient(white,white) top right/50% 1px no-repeat,linear-gradient(white,white) top right/1px 50% no-repeat,'+
  'linear-gradient(white,white) bottom left/50% 1px no-repeat,linear-gradient(white,white) bottom left/1px 50% no-repeat';
 scope.append(box);
 let px=0,py=0,active=false,raf=0,last=0;
 function draw(now){
  raf=0;
  const hit=active?magneticControl(magnet,px,py,scope):null;
  if(!hit&&!magnet.frame.mix)return;
  const dt=last?Math.min(.05,(now-last)/1000):1/60;
  const moving=magnet.step(px,py,hit,38,now,dt);
  const {focus,frame:{rx,ry,mix}}=magnet;
  box.hidden=!mix;box.style.opacity=Math.min(1,mix*1.8);
  box.style.width=rx*2+'px';box.style.height=ry*2+'px';
  box.style.transform='translate('+Math.round(focus.x*innerWidth-rx)+'px,'+Math.round((1-focus.y)*innerHeight-ry)+'px)';
  last=moving?now:0;
  if(moving)raf=requestAnimationFrame(draw);
  if(!mix)magnet.reset();
 }
 function move(e){
  if(!e.isPrimary||motion.matches)return;
  px=e.clientX;py=e.clientY;active=true;
  if(!raf)raf=requestAnimationFrame(draw);
 }
 function leave(){
  active=false;
  if(!raf)raf=requestAnimationFrame(draw);
 }
 function reset(){
  cancelAnimationFrame(raf);raf=last=0;magnet.reset();box.hidden=true;active=false;
 }
 for(const name of ['pointermove','pointerdown'])addEventListener(name,move,{passive:true});
 addEventListener('pointerup',e=>{if(e.pointerType==='touch'&&e.isPrimary)leave()});
 addEventListener('pointercancel',leave);document.addEventListener('pointerleave',leave);
 addEventListener('blur',reset);addEventListener('resize',reset);motion.addEventListener('change',reset);
}
