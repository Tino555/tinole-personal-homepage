// Render just the two small subjects. Stars, orbit artwork and text never enter
// the feedback texture. A single GL context serves both sides of the comparison.
function signalSurface(T,geometry,mark,lost){
 const canvas=$('#radio'),renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false});
 const {stage,camera,aim}=voyagerInstrument(T,geometry);
 const live=new T.WebGLRenderTarget(1,1,{samples:4});
 const {sample,pass,flat,prior}=signalPass(T,renderer,lost?null:mark);
 let bounds,dpr;
 // Each pass writes a bounded viewport with a transparent margin. Keep
 // targets at most 1280px across even on high-density phones.
 function resize(probe,logo){

  const width=Math.max(probe.w,logo?.w||0),height=Math.max(probe.h,logo?.h||0);
  dpr=Math.min(2.25,Math.max(1.55,devicePixelRatio),1280/width,1120/height);
  live.setSize(Math.round(width*dpr),Math.round(height*dpr));prior.setSize(live.width,live.height);
  camera.zoom=.69;camera.updateProjectionMatrix();
  const a=logo||probe;
  const left=Math.floor(Math.min(probe.x-probe.w/2,a.x-a.w/2)-36);
  const top=Math.floor(Math.min(probe.y-probe.h/2,a.y-a.h/2)-36);
  const w=Math.ceil(Math.max(probe.x+probe.w/2,a.x+a.w/2)+36-left);
  const h=Math.ceil(Math.max(probe.y+probe.h/2,a.y+a.h/2)+36-top);
  bounds={left,top,w,h};
  dpr=Math.min(dpr,Math.sqrt(2600000/(w*h)));
  Object.assign(canvas.style,{left:left+'px',top:top+'px',width:w+'px',height:h+'px'});
  renderer.setSize(Math.ceil(w*dpr),Math.ceil(h*dpr),false);
 }
 function render(rect,time,mode,phase,logo,look,pose){
  function view(shift){
   const angle=Math.PI/180;
   aim(angle*(38+pose.sway+look.x*2.5+shift*13),angle*(32+pose.bob-look.y*2.4+shift*5),
       angle*(-19+pose.roll+shift*7),-2.37-.19*look.x,time);
  }
  if(!logo){
   view(0);renderer.setRenderTarget(live);renderer.render(stage,camera);
   if(mode===4){
    view(1);renderer.setRenderTarget(prior);renderer.render(stage,camera);
   }
  }
  sample(time,mode,phase,logo?null:live.texture);
  renderer.setViewport(Math.round((rect.x-rect.w/2-bounds.left)*dpr),
   Math.round((bounds.top+bounds.h-rect.y-rect.h/2)*dpr),Math.round(rect.w*dpr),Math.round(rect.h*dpr));
  // Draw the probe first, then the lockup in the same frame without clearing.
  renderer.autoClear=!logo;renderer.render(pass,flat);renderer.autoClear=true;
 }
 return {resize,render,renderer,camera,live,prior};
}
