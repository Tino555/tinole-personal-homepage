// Lock the foreground craft to the same orbital map as the shattered limb.
function lostOrbit(w,h){
 const portrait=w/h<.9;
 const r=portrait?Math.min(.318*w,.173*h):Math.min(.194*w,.295*h);
 const x=w*(portrait?.64:.757),y=h*(portrait?.29:.434);
 const size=portrait?Math.min(.66*w,.335*h):Math.min(w*.366,h*.55);
 return {x,y,r,size,probeX:x-r*(portrait?.88:.96),probeY:y+r*(portrait?.91:1.043)};
}

async function fracturePlate(){
 const moon=new Image();moon.src=moonSrc;await moon.decode();
 const orange=getComputedStyle(root).getPropertyValue('--accent').trim();
 const tau=Math.PI*2;
 // Use the first chapter's lunar plate. Cut it as a single print so the
 // engraving and crater formations continue across the gaps.
 const globe=document.createElement('canvas'),n=globe.width=globe.height=moon.naturalWidth;
 const ctx=globe.getContext('2d');ctx.drawImage(moon,0,0);
 const frame=ctx.getImageData(0,0,n,n),data=frame.data;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(x+y*n)*4;
  const a=data[i],b=data[i+4*n+8]??a;
  const thread=Math.cos(y*.97+x*.45);
  const light=Math.min(1,Math.max(.0,(a+.62*(a-b))/146))**.78;
  const level=Math.min(1,Math.max(0,Math.round((light+.105*thread)*9)/9));
  const hi=Math.max(0,level-.45)/.55;
  data[i]=6+64*level+179*hi;
  data[i+1]=18+121*level+108*hi;
  data[i+2]=71+180*Math.min(1,level*1.7)-9*hi;
 }
 ctx.putImageData(frame,0,0);
 const layers=$('#shards'),orbits=$('#entry-orbits');
 const pieces=[];
 function paint(g,w,h){
  layers.replaceChildren();pieces.length=0;
  const {x,y,r}=lostOrbit(w,h);
  let seed=44711;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const paper='#fffced';
  g.save();g.translate(x,y);g.scale(r,r);
  const path=(points,loop=false)=>{
   g.beginPath();for(const p of points)g.lineTo(...p);if(loop)g.closePath();
  };
  function stroke(color,px=1){g.lineWidth=px/r;g.strokeStyle=color;g.stroke()}
  function fill(color){g.fillStyle=color;g.fill()}
  function dot(x,y,s,color){g.beginPath();g.arc(x,y,s,0,tau);fill(color)}
  function flare(x,y,s,color){
   g.save();g.translate(x,y);
   path([[0,-s],[.13*s,-.14*s],[s,0],[.14*s,.13*s],[0,s],[-.14*s,.13*s],[-s,0],[-.13*s,-.14*s]],true);fill(color);g.restore();
  }
  function track(a,b,tilt,from,to,ink,ticks=false){
   g.save();g.rotate(tilt);
   const point=(angle,step=0)=>[Math.cos(angle)*(a+step/r),Math.sin(angle)*(b+step/r)];
   g.beginPath();g.ellipse(0,0,a,b,0,from,to);stroke(ink,.93);
   if(ticks){
    for(let k=Math.ceil(from*54);k<to*54;k++){
     path([point(k/54,3),point(k/54,k%12===0?14:k%3===0?9:5)]);
    stroke(ink,.8);
    }
   }
   g.restore();
  }
  const aura=g.createRadialGradient(0,0,.73,0,0,1.52);
  aura.addColorStop(0,'#7799ff85');aura.addColorStop(.5,'#4065ff35');aura.addColorStop(1,'#2545f900');
  dot(0,0,1.52,aura);
  track(1.92,1.37,.41,1.42,2.95,'#91baff55',true);
  track(1.92,1.37,.41,3.07,3.37,'#91baff77');
  track(1.96,1.43,.41,1.7,3.7,'#91baff45');
  track(1.29,1.29,0,3.99,5.57,'#acd2ff66',true);
  track(1.29,1.29,0,5.69,5.93,'#acd2ff99');
  track(1.29,1.29,0,.67,1.28,'#bacdff66',true);
  const angle=-.46;
  track(2.34,.48,angle,3.05,3.75,'#b7ceff99',true);
  track(2.34,.48,angle,3.87,5.56,'#b7ceff99');
  track(2.34,.48,angle,5.68,6.29,'#b7ceff99');
  g.setLineDash([.012,.023]);track(2.39,.53,angle,2.84,6.45,'#deeaff80');g.setLineDash([]);
  // A broken route from the last known fix to the missing segment.
  g.save();g.rotate(angle);
  const fix=3.75;
  const fx=Math.cos(fix)*2.34,fy=Math.sin(fix)*.48;
  dot(fx,fy,.023,orange);g.beginPath();g.arc(fx,fy,.045,0,tau);stroke(orange);
  g.restore();
  function chip(cx,cy,s,turn,tint){
   if(x+cx*r>w*.72&&y+cy*r<Math.min(h*.16,112))return;
   g.save();g.translate(cx,cy);g.rotate(turn);g.scale(s,s);
   const a=[-.99,-.38],b=[.15,-.72],c=[1,.32],d=[.2,.76],e=[-.67,.58],f=[.11,-.01];
   path([a,b,c,d,e],true);fill('#0a185a');
   path([a,b,c,f]);fill(tint);
   path([a,f,e]);fill('#3858bf');
   path([f,c,d]);fill('#1a338d');
   g.restore();
  }
  function debris(cx,cy,dir,spread,count,extent){
   for(let i=0;i<count;i++){
    const t=rand(),p=(rand()-.5)*spread*(1.21-t*.8);
    const dx=extent*t*Math.cos(dir)-p*Math.sin(dir),dy=extent*t*Math.sin(dir)+p*Math.cos(dir);
    const s=(.002+rand()**6*.056)*(1.3-t);
    chip(cx+dx,cy+dy,s,rand()*tau,rand()>.83?orange:rand()>.45?'#c4ddff':'#5c85fb');
   }
  }
  debris(.38,-.46,-.62,.53,150,1.27);
  debris(.85,.18,.42,.75,130,1.03);
  debris(-.66,-.1,-2.9,.57,66,.78);
  // Bake the engraving and rock faces once per layout. Each cropped canvas
  // rotates about its own centre. The shared plane follows the chart parallax.
  const scale=Math.min(g.getTransform().a,640);
  function plate(x0,y0,x1,y1,moving){
   const c=document.createElement('canvas');
   const width=x1-x0,height=y1-y0;
   c.width=Math.ceil(width*scale);c.height=Math.ceil(height*scale);
   Object.assign(c.style,{left:x+x0*r+'px',top:y+y0*r+'px',width:width*r+'px',height:height*r+'px'});
   if(moving){
    const i=pieces.length;
    c.dataset.shard=i;
    pieces.push({c,phase:i*2.4+.25,rate:.75+(i*7%11)*.049,
     distance:Math.min(6,r*(i<8?.014:.022)),angle:i<8?.72:3.4});
   }
   layers.append(c);
   const ink=c.getContext('2d');
   ink.scale(c.width/width,c.height/height);ink.translate(-x0,-y0);
   return ink;
  }
  g.restore();
  // The shared jagged boundaries are reused in reverse for each neighbour.
  const nodes={T:[.94,-1.35],U:[.31,-.47],C:[.02,-.05],V:[-.38,.38],B:[-.86,1.35],
   L:[-1.33,-.23],D:[-.64,-.14],R:[1.34,.37],F:[.62,.05],H:[1.28,-.45],
   S:[.65,1.3],M:[.22,.61],N:[-.57,-1.29]};
  const edges={};
  function ridge(a,b,level=0){
   if(level>3)return [a,b];
   const [ax,ay]=a,[bx,by]=b,dx=bx-ax,dy=by-ay;
   const k=.35+rand()*.29,j=(rand()-.5)*.44;
   const p=[ax+k*dx-j*dy,ay+k*dy+j*dx];
   return [...ridge(a,p,level+1).slice(0,-1),...ridge(p,b,level+1)];
  }
  function edge(a,b){
   if(edges[b+a])return [...edges[b+a]].reverse();
   return edges[a+b]??=ridge(nodes[a],nodes[b]);
  }
  function shard(ids,dx,dy,turn,side){
   const contour=[];
   for(let i=0;i<ids.length;i++){
    const a=ids[i],b=ids[(i+1)%ids.length];
    const outside='TBLRHSN';
    if(outside.includes(a)&&outside.includes(b)){
     contour.push(nodes[a],nodes[a].map((v,k)=>v+nodes[b][k]),nodes[b]);
    }else contour.push(...edge(a,b));
   }
   const xs=contour.map(([u,v])=>u*Math.cos(turn)-v*Math.sin(turn));
   const ys=contour.map(([u,v])=>v*Math.cos(turn)+u*Math.sin(turn));
   g=plate(dx+Math.max(-1.01,Math.min(...xs)-.06),dy+Math.max(-1.01,Math.min(...ys)-.06),
           dx+Math.min(1.01,Math.max(...xs)+.06),dy+Math.min(1.01,Math.max(...ys)+.06),true);
   g.save();g.translate(dx,dy);g.rotate(turn);
   g.beginPath();g.arc(0,0,1,0,tau);g.clip();
   // Recessed layers on the exposed rock faces catch the orange light.
   const len=Math.hypot(dx,dy);
   for(let k=13;k>0;k--){
    g.save();g.translate(-dx/len*k*.004,-dy/len*k*.004);
    path(contour,true);fill(k===13?'#060f33':k<2?side:k%4?'#0e1c50':'#283777');g.restore();
   }
   path(contour,true);g.clip();g.drawImage(globe,-1,-1,2,2);
   path(contour,true);stroke(side,1.55);
   g.beginPath();g.arc(0,0,.998,0,tau);stroke('#d8eaffb0',1.35);
   g.restore();
  }
  shard('NTUCD',-.041,-.053,-.015,'#9fc9ff');
  shard('NLD',-.135,-.051,-.052,'#759eff');
  shard('LDCVB',-.073,.016,.018,orange);
  shard('VMSB',-.048,.127,.075,'#6999fb');
  shard('VCFRSM',.075,.055,-.016,orange);
  shard('CUHF',.074,-.049,.01,'#afcaff');
  shard('THU',.217,-.148,.1,orange);
  shard('HFR',.201,-.014,-.055,'#92abff');
  g=plate(-1.46,-1.58,1.7,1.6,false);
  debris(.012,-.01,-.95,.14,88,1.44);
  debris(.23,.38,1.12,.52,98,1.09);
  for(const [u,v,s,angle,tint] of [[.61,-.91,.099,-1.21,'#c0ddff'],[1.17,.29,.11,.44,orange],
    [.6,1.01,.075,.87,'#b8d9ff'],[-1.21,-.26,.06,.84,'#c8e1ff']]){
   g=plate(u-s*1.3,v-s*1.3,u+s*1.3,v+s*1.3,true);
   chip(u,v,s,angle,tint);
  }
  g=plate(-2.45,-1.28,2.45,1.65,false);
  track(2.34,.48,angle,.04,1.05,'#d7edffbf');
  track(2.34,.48,angle,1.09,1.22,orange);
  track(2.34,.48,angle,1.33,1.66,'#edf4ff99');
  track(2.34,.48,angle,2.03,2.51,'#edf4ffb3');
  track(2.34,.48,angle,2.73,2.82,'#edf4ff88');
  g.setLineDash([.05,.021]);track(2.39,.53,angle,.32,1.62,'#bad3ff77');g.setLineDash([]);
  flare(-1.42,-.74,.046,paper);flare(1.23,-.43,.056,orange);flare(.36,1.17,.044,paper);
  flare(.08,-.19,.053,paper);
  // Subdue marks under the receiver so its wires stay legible.
  const map=lostOrbit(w,h),cx=(map.probeX-x)/r+.27,cy=(map.probeY-y)/r;
  const shade=g.createRadialGradient(cx,cy,0,cx,cy,.72);
  shade.addColorStop(0,'#061346b5');shade.addColorStop(1,'#06134600');
  dot(cx,cy,.73,shade);
 }
 paint.animate=time=>{
  layers.style.transform=orbits.style.transform;
  for(const {c,phase,rate,distance,angle} of pieces){
   const t=time*rate;
   const x=distance*Math.sin(t+phase),y=distance*.8*Math.sin(t*.81+phase*1.64);
   const turn=angle*Math.sin(t*.73+phase*1.28);
   c.style.transform=time?`translate3d(${x}px,${y}px,0) rotate(${turn}deg)`:'none';
  }
 };
 return paint;
}
