// Voyager Probe (B) by NASA/Michael D. Carbajal. Positions are in metres in Blender's Z-up frame.
// Indexed geometry only: both the engraved dish and the foil are shaded here.
async function voyagerMesh(T){
 const bytes=Uint8Array.from(atob(voyagerData),c=>c.charCodeAt(0));
 const zip=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 const buffer=await new Response(zip).arrayBuffer(),count=new DataView(buffer).getUint32(0,true);
 const packed=new Int16Array(buffer,4,count*4),xyz=new Float32Array(count*3),part=new Uint8Array(count);
 for(let i=0;i<count;i++){
  for(let k=0;k<3;k++)xyz[i*3+k]=packed[4*i+k]/2048;
  part[i]=packed[4*i+3];
 }
 const mesh=new T.BufferGeometry();
 mesh.setAttribute('position',new T.BufferAttribute(xyz,3));
 mesh.setAttribute('hardware',new T.BufferAttribute(part,1));
 mesh.setIndex(new T.BufferAttribute(new Uint16Array(buffer,4+8*count),1));
 return mesh;
}

// Free drift uses the same arrival time as the approach.
const probeDelay=.32,probeDuration=5.3,probeMagnification=.24;
function probeDistance(elapsed){
 const t=Math.min(1,Math.max(0,(elapsed-probeDelay)/probeDuration));
 return 1-(1-t)**2.4;
}

// Segment vs. expanded logo rectangle. Test both screen axes and the line's
// normal, so even a short crossing near a corner rejects the entire route.
function clearsMark(ax,ay,bx,by,cx,cy,rx,ry){
 if(Math.max(ax,bx)<cx-rx||Math.min(ax,bx)>cx+rx||
    Math.max(ay,by)<cy-ry||Math.min(ay,by)>cy+ry)return true;
 const dx=bx-ax,dy=by-ay;
 return Math.abs(dx*(cy-ay)-dy*(cx-ax))>Math.abs(dx)*ry+Math.abs(dy)*rx;
}

// Shuffle four entrance quadrants per tab. The two adjoining half-edges
// of each quadrant are equally likely. Resizes reuse the resulting seed.
function probeEntry(seed){
 const key='tinole.probe.quadrants';
 let seen='';
 try{seen=sessionStorage.getItem(key)||''}catch{} // Storage may be disabled.
 const fresh=seen.length>=4,avoid=fresh?seen.slice(-1):seen;
 const choices=[0,1,2,3].filter(q=>!avoid.includes(q));
 const draw=seed*choices.length,q=choices[Math.floor(draw)];
 try{sessionStorage.setItem(key,(fresh?'':seen)+q)}catch{}
 const right=q%2===1,bottom=q>=2,vertical=draw%1<.5;
 const edge=vertical?(bottom?2:0):(right?1:3);
 const inset=.02+.96*(draw%.5);
 return (edge+((vertical?right:bottom)?1-inset:inset))/4;
}

// Two concentric rectangles, measured relative to the viewport on each axis.
// Reuse the random seed on resize so a stable position stays at the same UV.
function probeTrack(w,h,logoWidth,logoHeight,fraction,entry,lift,markEnd){
 const unit=Math.min(w,h);
 // Protect the signature's full swept bounds until its CSS motion ends,
 // allowing an extra 100 ms for the first paint on slower devices.
 const sweep=probeDistance(markEnd+.1);
 const travel=entryDepth(unit),margin=travel+1;
 const preferred=1.29*Math.min(358,w*.53,h*.55,Math.max(195,unit*.395));
 function inBand(x,y,pad){
  const dx=Math.abs(x-w/2),dy=Math.abs(y-h/2);
  return dx<=w*3/8-pad && dy<=h*3/8-pad && (dx>=w/6+pad || dy>=h/6+pad);
 }
 // Only the moving signature and viewport constrain the foreground probe.
 // Solve in the left half's coordinate frame, then reflect both endpoints.
 const u=fraction,v=(fraction*65537)%1;
 const along=4*entry%1,far=along>=.5,aim=Math.min(along,1-along);
 const diagonal=Math.hypot(w,h),minimum=diagonal/3;
 let longest=0,fallback=null;
 // On very short windows a whole edge may be blocked by the moving mark.
 // Keep the seeded edge whenever possible, trying other edges only as a fallback.
 for(let attempt=0;attempt<4;attempt++){
  const edge=(Math.floor(4*entry)+attempt)%4,vertical=edge===0||edge===2;
  const mirror=vertical?far:edge===1;
  let winner=null,rank=-Infinity,limit=44;
  for(let size=preferred;size>=limit;size*=.975){
   const rw=size*.5,rh=size*.435,pad=size*.013+1+travel;
   // Reserve the enlarged silhouette without changing the flight's start speed.
   const hoverW=rw*(1+probeMagnification),hoverH=rh*(1+probeMagnification);
   // Let the thin antenna tips graze the signature's outer strokes. Keep
   // the dish away from the lettering even when the probe is very small.
   const trimX=Math.min(size*.07,logoWidth*.09),trimY=Math.min(size*.07,logoHeight*.135);
   const rx=logoWidth*.565-trimX+rw+margin,ry=logoHeight*.565-trimY+rh+margin;
   for(let k=0;k<512;k++){
    const x=w*(.125+.75*((u+k*.754877666)%1));
    const y=h*(.125+.75*((v+k*.569840291)%1));
    const side=x<w/2?1:-1;
    // Keep both the silhouette centre and the offset antenna hub in the band.
    if(!inBand(x,y,pad)||!inBand(x+side*size*.185,y-size*.107,pad))continue;
    if(Math.min(x-hoverW,w-x-hoverW,y-hoverH,h-y-hoverH)<margin)continue;
    if(Math.abs(x-w/2)<rx+hoverW-rw&&Math.abs(y-h/2)<ry+hoverH-rh)continue;
    // Measure from the centre's crossing of the screen edge. Extend the
    // line backwards until the whole probe is outside, limiting grazing runs.
    const offset=vertical?(rh+2)/(edge===0?y:h-y):(rw+2)/x;
    if(offset>.75)continue;
    // Keep alternatives in the chosen quadrant. Within the long routes,
    // reward distance and size without pushing every origin to a corner.
    for(let j=0;j<5;j++){
     const inset=j ? .5*((k*.618033989+(j-.5)*.25)%1) : aim;
     const sx=vertical?w*inset:0,sy=vertical?(edge===0?0:h):h*(far?1-inset:inset);
     const length=Math.hypot(x-sx,y-sy);
     if(length<minimum&&(winner||length<=longest))continue;
     const score=2*size/preferred+.3*length/diagonal-Math.abs(inset-aim);
     if(score<=rank)continue;
     const x0=sx+(sx-x)*offset,y0=sy+(sy-y)*offset;
     if(vertical?x0< -rw||x0>w+rw:y0< -rh||y0>h+rh)continue;
     if(!clearsMark(x0,y0,x,y,w/2,h/2,rx,ry))continue;
     if(!clearsMark(x0,y0,x0+sweep*(x-x0),y0+sweep*(y-y0),w/2,(h-lift)/2,rx,ry+lift/2))continue;
     const route={x:mirror?w-x:x,y,size,x0:mirror?w-x0:x0,y0};
     if(length<minimum){longest=length;fallback=route;continue}
     // Keep at least 86% of the largest fit for this entrance edge.
     if(!winner)limit=Math.max(44,size*.86);
     rank=score;winner=route;
    }
   }
  }
  if(winner)return winner;
 }
 if(fallback)return fallback;
 // Tiny split-screen windows: stay in the wider clear strip beside or below
 // the logo. A short perpendicular approach keeps the path on that side.
 const right=fraction<.5?1:-1;
 const lateral=w*3/8-logoWidth*.565,below=h*3/8-logoHeight*.565;
 if(lateral>below)return {x:w*(.5+.37*right),y:h/2,size:44,x0:right<0?-24:w+24,y0:h/2};
 return {x:w/2,y:h*.87,size:44,x0:w/2,y0:h+24};
}

// The entry flight and signal studies use the same probe, lens and antenna.
function voyagerInstrument(T,geometry){
 const stage=new T.Scene(),camera=new T.OrthographicCamera(-6.4,6.4,5.57,-5.57,.1,100);
 const accent=new T.Color(getComputedStyle(root).getPropertyValue('--accent').trim()).convertLinearToSRGB();
 const hot={value:0},orange={value:accent};
 const body=new T.ShaderMaterial({
  uniforms:{hot,orange},toneMapped:false,
  vertexShader:`attribute float hardware;varying float part;varying vec3 local,eye;
   void main(){part=hardware;local=position;vec4 v=modelViewMatrix*vec4(position,1.);eye=v.xyz;gl_Position=projectionMatrix*v;}`,
  fragmentShader:`varying float part;varying vec3 local,eye;uniform vec3 orange;uniform float hot;
   void main(){
    vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
    float light=dot(n,normalize(vec3(-.45,.84,.4)));
    vec3 navy=vec3(.034,.092,.32),blue=vec3(.33,.49,.92),paper=vec3(1.,.988,.922);
    float r=length(local.xy);
    float lit=smoothstep(-.34,.81,light);
    float edge=1.-smoothstep(.12,.38,n.z);
    vec3 ink=mix(navy,blue,lit);
    ink=mix(ink,paper,max(.87*edge,smoothstep(.47,.74,light)));
    if(part>.5 && part<1.5 && r>.39){
     // Radiating ribs, an enamel rim and fine circular grooves on the reflector.
     float level=smoothstep(-.02,.85,light);
     float contour=abs(fract(r*4.3)-.5);
     float ring=1.-smoothstep(.014,.014+max(.04,fwidth(r)*4.6),contour);
     float seam=abs(sin(12.*atan(local.y,local.x)));
     float spokes=(1.-smoothstep(.0,.26,seam))*smoothstep(.58,1.88,r);
     ink=mix(vec3(.24,.41,.84),paper,.15+.85*level);
     ink=mix(ink,navy,.19*ring+.23*spokes);
     ink=mix(ink,navy,.84*smoothstep(1.75,1.8,r));
     ink=mix(ink,paper,smoothstep(1.82,1.868,r));
    }else if(part>1.5||r<.32&&local.z>1.75){
     ink=mix(orange,paper,.47*lit);
    }else if(local.y< -1.85 || r>2.65){
     ink=mix(ink,paper,.39+.46*lit);
    }else if(local.z>1.0){
     ink=mix(navy,paper,smoothstep(.32,.79,light));
    }
    gl_FragColor=vec4(mix(ink,paper,.115*hot),1.);
   }`
 });
 const ship=new T.Mesh(geometry,body);stage.add(ship);
 // Centre the radio ripple on the actual feed horn, including during roll.
 const radio=`uniform float time,hot;uniform vec2 origin;uniform vec3 orange;
   vec4 radioLight(vec2 uv){
    vec2 p=(uv-origin)*vec2(1.,.87);float d=length(p);
    float beat=fract(time*.41),fire=exp(-beat*6.);
    float r=beat*.28;
    float wave=(1.-smoothstep(.0009,.0037,abs(d-r)))*smoothstep(.0,.12,beat)*(1.-smoothstep(.22,.97,beat));
    float ray=min(abs(p.x),abs(p.y));
    float flare=exp(-ray*570.-d*23.);
    float core=exp(-d*48.)*(.65+fire);
    float alpha=.6*wave+.47*hot*wave+core+flare*(.6+fire);
    alpha+=1.-smoothstep(.01,.015,d);
    vec3 color=mix(orange,vec3(1.,.94,.71),.3*wave+min(1.,flare+1.-smoothstep(.004,.01,d)));
    return vec4(color,min(1.,alpha));
   }`;
 const beacon=new T.ShaderMaterial({
  transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
  uniforms:{time:{value:0},origin:{value:new T.Vector2()},hot,orange},
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:radio+`varying vec2 v;void main(){gl_FragColor=radioLight(v);}`
 });
 const lamp=new T.Mesh(new T.PlaneGeometry(2,2),beacon);lamp.frustumCulled=false;stage.add(lamp);
 const horn=new T.Vector3(0,0,2.33),projected=new T.Vector3(),axis=new T.Vector3(),up=new T.Vector3();
 const centre=new T.Vector3(0,0,1.5),pivot=new T.Vector3();
 function aim(az,elev,roll,offset,time){
  axis.set(Math.sin(az)*Math.cos(elev),-Math.cos(az)*Math.cos(elev),Math.sin(elev));
  up.set(0,0,1).applyAxisAngle(axis,roll);camera.up.copy(up);
  camera.position.copy(axis).multiplyScalar(36).add(centre);camera.lookAt(centre);
  // Offset the optical axis so the long magnetometer boom stays in frame.
  pivot.set(offset,-1.37,0).applyQuaternion(camera.quaternion);camera.position.add(pivot);
  camera.updateMatrixWorld();
  projected.copy(horn).project(camera);
  beacon.uniforms.origin.value.set(.5+projected.x*.5,.5+projected.y*.5);
  beacon.uniforms.time.value=time;
 }
 return {stage,camera,ship,body,beacon,lamp,radio,hot,aim};
}

function voyagerFlight(T,geometry,renderer,button){
 const {stage,camera,ship,body,beacon,lamp,radio,hot,aim}=voyagerInstrument(T,geometry);
 // The post-process samples only the hardware for its silhouette, then
 // adds the beacon at the same displaced coordinates.
 const plate=new T.WebGLRenderTarget(1,1,{samples:4});
 const ripple={frame:{value:plate.texture},viewport:{value:new T.Vector2()},waveAt:{value:new T.Vector2()},impact:{value:1},age:{value:3}};
 const warp=new T.Mesh(lamp.geometry,new T.ShaderMaterial({
  uniforms:{...ripple,...beacon.uniforms},defines:{PROBE_RIPPLE:1},vertexShader:beacon.vertexShader,fragmentShader:radio+lensShader,
  blending:T.NoBlending,depthTest:false,depthWrite:false,toneMapped:false
 }));
 warp.frustumCulled=false;
 const events=new AbortController(),opts={signal:events.signal,passive:true};
 let lastPulse=-Infinity;
 const fraction=Math.random(),entry=probeEntry(Math.random());
 let station,side,progress=0,start=0,last=0,raf=0,elapsed=0,entered=false;
 let depth=0,lookX=0,lookY=0,sway=0,bob=0,bank=0;
 const canvas=renderer.domElement,logo=$('#loading img');
 canvas.setAttribute('aria-hidden','true');button.append(canvas);
 // The dish and central bus set the frame. Long booms remain selectable
 // without pulling the centre of the lens away from the body.
 const projection=new T.Matrix4(),vertices=geometry.attributes.position.array;
 const bodyPoints=[];
 for(let i=0;i<vertices.length;i+=3){
  const a=vertices[i],b=vertices[i+1],c=vertices[i+2];
  if(geometry.attributes.hardware.array[i/3]||a*a+b*b<1.65**2&&c>-.5)bodyPoints.push(a,b,c);
 }
 function frameAt(x,y){
  if(button.hidden)return null;
  const r=canvas.getBoundingClientRect(),scale=1+probeMagnification*hot.value;
  const reach=T.MathUtils.clamp(r.width/scale*.125,22,50);
  const release=reach+4;
  if(x<r.left-release||x>r.right+release||y<r.top-release||y>r.bottom+release)return null;
  const m=projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
  const hw=r.width/2,hh=r.height/2;
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  // The probe is in world coordinates and the projection is orthographic.
  for(let i=0;i<bodyPoints.length;i+=3){
   const a=bodyPoints[i],b=bodyPoints[i+1],c=bodyPoints[i+2];
   const px=r.x+hw*(1+m[0]*a+m[4]*b+m[8]*c+m[12]);
   const py=r.y+hh*(1-m[1]*a-m[5]*b-m[9]*c-m[13]);
   left=Math.min(left,px);right=Math.max(right,px);
   top=Math.min(top,py);bottom=Math.max(bottom,py);
  }
  if(left<0||right>innerWidth||top<0||bottom>innerHeight)return null;
  // Measure attraction before CSS magnification. Growing the canvas must
  // not move the release boundary away from the approaching pointer.
  const cx=(left+right)/2,cy=(top+bottom)/2;
  return {x:cx,y:cy,sensorX:r.x+hw+(cx-r.x-hw)/scale,sensorY:r.y+hh+(cy-r.y-hh)/scale,
   width:(right-left)/scale,height:(bottom-top)/scale,reach,gain:1+probeMagnification};
 }
 function layout(){
  const w=innerWidth,h=innerHeight;
  depth=entryDepth(Math.min(w,h));
  const lift=($('#launch-pad').offsetHeight+parseFloat(getComputedStyle(logo.closest("#loading")).rowGap))/2;
  const style=getComputedStyle(logo.parentElement);
  const markEnd=parseFloat(style.transitionDelay)+parseFloat(style.transitionDuration);
  station=probeTrack(w,h,logo.offsetWidth,logo.offsetHeight,fraction,entry,lift,markEnd);
  const {size,x}=station;side=x<w/2?1:-1;
  button.toggleAttribute('data-mirror',side<0);
  button.style.width=size+'px';button.style.height=size*.87+'px';
  const width=Math.round(size*2.5);renderer.setSize(width,Math.round(width*.87),false);
  plate.setSize(canvas.width,canvas.height);
  position();floatPose();render();
 }
 function position(){
  const {x0,y0,x,y,size}=station;
  const cx=x0+(x-x0)*progress,cy=y0+(y-y0)*progress;
  button.style.transform=`translate3d(${cx-size*.5}px,${cy-size*.435}px,0)`;
 }
 // Keep the braking path independent of the view. Fade in free drift as
 // the probe arrives, moving the visible canvas and its hit area together.
 function floatPose(){
  const phase=elapsed-probeDelay-probeDuration;
  const drift=reduce.matches?0:T.MathUtils.smoothstep(phase,-.72,0);
  sway=drift*Math.sin(phase*.68);bob=drift*Math.sin(phase*1.04);
  bank=drift*Math.sin(phase*.79+.65);
  lookX=reduce.matches?0:orbitChart.look.x*progress;
  lookY=reduce.matches?0:orbitChart.look.y*progress;
  const dx=depth*(.91*lookX+.08*sway),dy=depth*(.79*lookY+.14*bob);
  button.style.setProperty('--drift',`${dx}px ${dy}px`);
 }
 function render(){
  const deg=Math.PI/180;
  const az=deg*(side*(38+2*hot.value)+2.4*lookX+.85*sway);
  const elev=deg*(32+3.2*hot.value-2.4*lookY+.8*bob);
  const roll=deg*(side*(-19-3.8*hot.value)+1.45*bank-.5*lookX);
  aim(az,elev,roll,-2.37*side-.22*lookX-.1*sway,reduce.matches?1.95:elapsed);
  // Magnify the full canvas and hit polygon together, keeping the long
  // antenna inside the camera frame and the fracture snapshot aligned.
  const scale=1+probeMagnification*hot.value;
  button.style.setProperty('--probe-scale',scale);
  if(ripple.age.value>=1.6&&!hot.value){renderer.render(stage,camera);return}
  ripple.viewport.value.set(station.size*scale,station.size*.87*scale);
  renderer.setRenderTarget(plate);renderer.render(ship,camera);
  renderer.setRenderTarget(null);renderer.render(warp,camera);
 }
 function tick(now){
  if(document.hidden)return;
  if(!start)start=now;
  const dt=Math.min(.05,Math.max(0,(now-last)*.001));
  elapsed=(now-start)*.001;
  if(progress<1||reduce.matches){
   progress=reduce.matches?1:probeDistance(elapsed);
   position();
   if(progress===1)button.dataset.parked='';
  }
  const beforeX=lookX,beforeY=lookY;
  floatPose();
  const target=entered&&!reduce.matches?1:0;
  ripple.age.value=T.MathUtils.clamp((now-lastPulse)*.001,0,3);
  if(progress<1||beforeX!==lookX||beforeY!==lookY||now-last>32||hot.value!==target||ripple.age.value<1.6||reduce.matches){
   hot.value=reduce.matches||Math.abs(hot.value-target)<.001?target:hot.value+(target-hot.value)*(1-Math.exp(-dt*11));
   render();last=now;
  }
  if(!reduce.matches)raf=requestAnimationFrame(tick);
 }
 function reset(){entered=false;lastPulse=-Infinity}
 function resume(){reset();cancelAnimationFrame(raf);if(!document.hidden)raf=requestAnimationFrame(tick)}
 function select(active,x,y,moved){
  if(!active||reduce.matches){entered=false;return}
  const now=performance.now();
  if(!entered||moved&&now-lastPulse>230){
   const rect=canvas.getBoundingClientRect();
   ripple.waveAt.value.set((x-rect.left)/rect.width,1-(y-rect.top)/rect.height);
   lastPulse=now;
  }
  entered=true;
 }
 function stop(){
  cancelAnimationFrame(raf);events.abort();
  plate.dispose();warp.material.dispose();
  geometry.dispose();body.dispose();lamp.geometry.dispose();beacon.dispose();
 }
 layout();
 return {
  play(){
   button.hidden=false;
   addEventListener('resize',layout,opts);document.addEventListener('visibilitychange',resume,opts);reduce.addEventListener('change',resume,opts);
   tick(performance.now());
  },
  print(){render();return orbitChart.print(canvas)},stop,frameAt,select
 };
}
