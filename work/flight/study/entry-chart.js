// A touch controls picking and optics. Only the view takes orientation input.
function tiltView(reduce,wake){
 const tilt={x:0,y:0,ready:false};
 const device=window.DeviceOrientationEvent;
 if(!device||!navigator.maxTouchPoints)return tilt;
 // A browser can already have access on a return visit. Listen immediately,
 // but only ask for a missing grant on an actual user gesture.
 let zero,granted=typeof device.requestPermission==='function'?null:true,prompted=false;
 function reset(){const wasReady=tilt.ready;zero=null;tilt.x=tilt.y=0;tilt.ready=false;if(wasReady)wake()}
 function sample({beta,gamma}){
  if(reduce.matches||document.hidden||!Number.isFinite(beta)||!Number.isFinite(gamma))return;
  granted=true;
  // Project gravity into the current screen axes before measuring deviation
  // from the resting grip. Avoid the Euler angle flip near upright phones.
  const rad=Math.PI/180,b=beta*rad,g=gamma*rad;
  const angle=(screen.orientation?.angle??window.orientation??0)*rad;
  const u=Math.sin(g)*Math.cos(b),v=Math.sin(b),z=Math.cos(g)*Math.cos(b);
  const x=u*Math.cos(angle)+v*Math.sin(angle),y=v*Math.cos(angle)-u*Math.sin(angle);
  const pitch=Math.atan2(y,z),roll=Math.atan2(x,Math.hypot(y,z));
  if(!zero||zero.angle!==angle)zero={angle,roll,pitch};
  const axis=a=>{
   const d=Math.atan2(Math.sin(a),Math.cos(a))/rad;
   return Math.sign(d)*Math.tanh(Math.max(0,Math.abs(d)-.55)/12);
  };
  const nextX=axis(roll-zero.roll),nextY=axis(pitch-zero.pitch);
  if(tilt.ready&&Math.abs(nextX-tilt.x)+Math.abs(nextY-tilt.y)<.006)return;
  tilt.ready=true;tilt.x=nextX;tilt.y=nextY;wake();
 }
 function sync(){
  reset();removeEventListener('deviceorientation',sample);
  if(granted!==false&&!reduce.matches&&!document.hidden)addEventListener('deviceorientation',sample);
 }
 async function permission(){
  if(prompted||reduce.matches||granted)return;
  prompted=true;
  try{granted=await device.requestPermission()==='granted';sync()}
  catch{prompted=false} // A cancelled gesture may lack transient activation.
 }
 if(!granted)addEventListener('touchend',permission,{passive:true,capture:true});
 screen.orientation?.addEventListener?.('change',reset);
 addEventListener('orientationchange',reset);
 document.addEventListener('visibilitychange',sync);reduce.addEventListener('change',sync);sync();
 return tilt;
}

// Inline with the loading screen so the orbital chart is visible before the
// Three.js bundle arrives. Reuse the actual pixels as the glass texture.
function orbitMap(w,h){
 const portrait=w<h*.96;
 const a=portrait?w*.78:Math.max(w*.414,h*.6),b=portrait?h*.285:Math.max(h*.323,120);
 const tilt=portrait?-.56:-.29;
 // Work in the main ellipse's frame. Both discs and the crossing orbit
 // share the same coordinates before the canvas applies tilt and parallax.
 const point=(phase,s=1)=>[s*a*Math.cos(phase),s*b*Math.sin(phase)];
 const planet=point(portrait?-1.16:-.66),marker=point(portrait?1.99:2.52);
 // The centres are not quite antipodal. Fit the second ellipse around
 // their midpoint, solving its vertical radius from the shared chord.
 const cx=(planet[0]+marker[0])/2,cy=(planet[1]+marker[1])/2;
 const dx=planet[0]-cx,dy=planet[1]-cy,angle=.55;
 const u=dx*Math.cos(angle)+dy*Math.sin(angle),v=dy*Math.cos(angle)-dx*Math.sin(angle);
 const rx=1.28*Math.max(a,b),ry=Math.abs(v)/Math.sqrt(1-(u/rx)**2);
 return {a,b,tilt,portrait,planet,marker,point,crossing:{cx,cy,rx,ry,angle}};
}
// Shared travel budget for the two chart planes and the foreground probe.
function entryDepth(unit){return Math.min(64,Math.max(12,unit*.05))}
function entryChart(paintOrbits){
 const chart=document.getElementById('entry-chart'),orbits=document.getElementById('entry-orbits'),panel=document.getElementById('loading');
 const reduce=matchMedia('(prefers-reduced-motion:reduce)'),events=new AbortController();
 const look={x:0,y:0},rings={x:0,y:0},stars={x:0,y:0},pointer={x:0,y:0};
 let homeWake,raf=0,stamp=0,depth=0,dpr=1,pointing=false,frozen=false;
 // One orientation calibration from first paint through the glass and home.
 const tilt=tiltView(reduce,()=>events.signal.aborted?homeWake?.():wake());
 function shift(){
  chart.style.transform=`translate3d(${stars.x*depth*.085}px,${stars.y*depth*.07}px,0)`;
  orbits.style.transform=`translate3d(${rings.x*depth*.31}px,${rings.y*depth*.255}px,0)`;
 }
 // Amplify small tilts without exceeding the same travel limits as the mouse.
 // Keep the original calibration for the four chapters behind the glass.
 function tiltGain(v){return v*(1+.45*(1-v*v))}
 function approach(layer,x,y,dt,rate){
  if(reduce.matches||Math.abs(x-layer.x)+Math.abs(y-layer.y)<.0005){
   layer.x=x;layer.y=y;return;
  }
  const k=1-Math.exp(-dt*rate);
  layer.x+=(x-layer.x)*k;layer.y+=(y-layer.y)*k;wake();
 }
 function tick(now){
  raf=0;
  if(document.hidden)return;
  const dt=stamp?Math.min(.05,(now-stamp)/1000):1/60;
  stamp=now;
  const sensing=tilt.ready&&!pointing;
  const x=reduce.matches?0:sensing?tiltGain(tilt.x):pointer.x;
  const y=reduce.matches?0:sensing?tiltGain(tilt.y):pointer.y;
  // Depth changes both excursion and settling time, especially on reversal.
  approach(look,x,y,dt,12);
  approach(rings,x,y,dt,7.2);
  approach(stars,x,y,dt,4.4);
  if(!raf)stamp=0;
  shift();
 }
 function wake(){if(!frozen&&!raf&&!document.hidden)raf=requestAnimationFrame(tick)}
 function follow(e){
  if(!e.isPrimary||reduce.matches)return;
  pointing=e.pointerType!=='touch';
  const axis=t=>Math.min(1,Math.max(-1,2*t-1));
  pointer.x=axis(e.clientX/innerWidth);pointer.y=axis(e.clientY/innerHeight);wake();
 }
 function release(){pointing=false;pointer.x=pointer.y=0;wake()}
 function stop(){events.abort();cancelAnimationFrame(raf)}
 const orange=getComputedStyle(panel).getPropertyValue('--accent').trim();
 function paint(){
  const w=innerWidth,h=innerHeight,unit=Math.min(w,h);
  const {a,b,tilt,portrait,planet,marker,point,crossing}=orbitMap(w,h);
  depth=entryDepth(unit);
  const pad=Math.ceil(depth*.31)+2,W=w+2*pad,H=h+2*pad;
  dpr=Math.min(2,Math.max(1.35,devicePixelRatio),Math.sqrt(2800000/(W*H)));
  // Rasterize only at layout changes. Movement just composites the two planes.
  function plane(canvas,alpha){
   canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
   Object.assign(canvas.style,{inset:-pad+'px',width:W+'px',height:H+'px'});
   const ctx=canvas.getContext('2d',{alpha});
   ctx.scale(canvas.width/W,canvas.height/H);ctx.translate(pad,pad);return ctx;
  }
  let g=plane(chart,false);
  const space=g.createRadialGradient(w*.44,h*.41,0,w*.5,h*.5,Math.hypot(w,h)*.56);
  space.addColorStop(0,'#172f9a');space.addColorStop(.64,'#0c2075');space.addColorStop(1,'#061447');
  g.fillStyle=space;g.fillRect(-pad,-pad,W,H);
  let seed=8831;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const paper='#fffced',tau=Math.PI*2;
  function dot(x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,tau);g.fill()}
  function line(x,y,u,v){g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
  function glint(x,y,r,color){
   const fog=g.createRadialGradient(x,y,0,x,y,r*4);
   fog.addColorStop(0,'#c5e2ff50');fog.addColorStop(1,'#7795fd00');dot(x,y,4*r,fog);
   g.fillStyle=color;g.beginPath();
   for(let k=0;k<8;k++){const a=k*tau/8,s=k%2?r*.18:r;g.lineTo(x+Math.cos(a)*s,y+Math.sin(a)*s)}g.fill();
  }
  for(let i=0;i<Math.min(3200,w*h/535);i++){
   const x=random()*w,y=random()*h,b=random()**4;
   if(Math.abs(x-w/2)<145&&Math.abs(y-h/2)<102)continue;
   g.globalAlpha=.16+b*.73;
   if(b>.97)glint(x,y,1.4+random()*2.3,paper);else dot(x,y,.28+b*.65,paper);
  }
  g=plane(orbits,true);
  if(paintOrbits){paintOrbits(g,w,h);shift();return}
  g.save();g.translate(w/2,h/2);g.rotate(tilt);
  function orbit(scale,shift,ink,ticks=0){
   g.save();g.rotate(shift);g.strokeStyle=ink;g.lineWidth=.8;
   const x=a*scale,y=b*scale;
   g.beginPath();g.ellipse(0,0,x,y,0,0,tau);g.stroke();
   for(let k=0;k<ticks;k++){
    const phase=k*tau/ticks,dx=Math.cos(phase),dy=Math.sin(phase),len=k%12===0?10:k%3===0?5:2.3;
    line(dx*(x+3),dy*(y+3),dx*(x+len+3),dy*(y+len+3));
   }
   g.restore();
  }
  orbit(1.49,.04,'#acccff35',240);orbit(1.03,0,'#acccff30');orbit(1,0,'#bed6ff75',192);
  g.setLineDash([2,5]);orbit(.89,0,'#dae7ff55');g.setLineDash([]);
  g.strokeStyle='#bed6ff42';g.lineWidth=.8;g.beginPath();
  g.ellipse(crossing.cx,crossing.cy,crossing.rx,crossing.ry,crossing.angle,0,tau);g.stroke();
  const [rx,ry]=planet;
  const r=Math.min(unit*.061,55);
  g.save();g.translate(rx,ry);g.rotate(-.38);
  const shade=g.createLinearGradient(-r,0,r,0);shade.addColorStop(0,'#9cb3f8');shade.addColorStop(.65,'#2844a6');shade.addColorStop(1,'#102471');dot(0,0,r,shade);
  g.strokeStyle='#dfeeffbb';g.lineWidth=.8;g.stroke();g.clip();g.strokeStyle='#0b1f73ac';
  for(let i=-r;i<r;i+=2.45)line(-r,i,r,i);
  g.restore();
  const [sx,sy]=marker;
  dot(sx,sy,unit*.009,orange);g.strokeStyle=orange+'a3';g.beginPath();g.arc(sx,sy,unit*.017,0,tau);g.stroke();
  glint(...point(portrait?1.49:.48,.89),6,paper);
  glint(...point(portrait?-1.8:-2.4,1.03),4,paper);
  g.restore();
  shift();
 }
 const opts={passive:true,capture:true,signal:events.signal};
 addEventListener('pointermove',follow,opts);
 addEventListener('pointerup',e=>{if(e.pointerType==='touch')release()},opts);
 addEventListener('pointercancel',release,opts);addEventListener('blur',release,opts);
 document.addEventListener('pointerleave',release,{signal:events.signal});
 document.addEventListener('visibilitychange',release,opts);reduce.addEventListener('change',release,opts);
 paint();addEventListener('resize',paint,opts);
 // Both the little lens and the fracture snapshot use the visible planes,
 // including drift, hover scaling, signature distortion and parallax.
 function composite(g,probe,x=0,y=0,radius=Infinity){
  function draw(layer){
   const r=layer.getBoundingClientRect();
   if(!r.width||!r.height||r.right<x-radius||r.left>x+radius||r.bottom<y-radius||r.top>y+radius)return;
   g.drawImage(layer,r.x,r.y,r.width,r.height);
  }
  draw(chart);draw(orbits);
  const logo=panel.querySelector('img'),signal=panel.querySelector('#entry-signal');
  if(signal&&!signal.hidden)draw(signal);
  else if(logo.naturalWidth)draw(logo);
  if(probe)draw(probe);
 }
 return {
  look,composite,shareTilt(wake){homeWake=wake;return tilt},
  freeze(value){
   frozen=value;
   if(frozen){cancelAnimationFrame(raf);raf=stamp=0}
   else wake();
  },
  print(probe){
   stop();
   // Freeze each transformed plane in screen coordinates before shattering.
   const plate=document.createElement('canvas'),g=plate.getContext('2d',{alpha:false});
   plate.width=Math.round(innerWidth*dpr);plate.height=Math.round(innerHeight*dpr);
   g.scale(plate.width/innerWidth,plate.height/innerHeight);
   composite(g,probe);return plate;
  },
  dispose(){stop();chart.width=chart.height=orbits.width=orbits.height=1}
 };
}
const orbitChart=entryChart();
