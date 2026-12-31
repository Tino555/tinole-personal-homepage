// Compose the finished frame (including the wake) and browser-rendered type
// inside one small, non-interactive viewport. Split RGB only after both layers.
function squareLens(){
 const cursor=crosshair();
 const glass=$('#glass'),scene=$('#scene canvas'),ui=$('#interface');
 const surface=$('#glass-ink'),shadow=surface.attachShadow({mode:'closed'});
 const sheet=document.createElement('style'),paper=document.createElement('div');
 const plate=document.createElement('canvas'),ctx=plate.getContext('2d',{alpha:false});
 const zoom=1.58,fringe=.096;
 sheet.textContent=$('head style').textContent.replaceAll(':hover','[data-hover]')+`
  canvas{position:absolute;inset:0;width:100%;height:100%}
  .paper{width:100vw;height:100dvh;transform-origin:0 0}
  .paper *{pointer-events:none!important}
 `;
 paper.className='paper';shadow.append(sheet,plate,paper);
 const copies=new WeakMap();
 function copy(node){
  const clone=node.cloneNode(false);copies.set(node,clone);
  if(node instanceof HTMLCanvasElement)clone.getContext('2d').drawImage(node,0,0);
  for(const child of node.childNodes)clone.append(copy(child));
  return clone;
 }
 paper.append(copy(ui));
 const defs=document.createElementNS('http://www.w3.org/2000/svg','svg');
 defs.style.cssText='position:absolute;width:0;height:0';defs.append(copy($('#jitter')));shadow.append(defs);
 const observer=new MutationObserver(changes=>{
  for(const {target,attributeName:key,type} of changes){
   const clone=copies.get(target);if(!clone)continue;
   if(type==='characterData')clone.data=target.data;
   else if(!key)clone.replaceChildren(...Array.from(target.childNodes,copy));
   else if(!target.hasAttribute(key))clone.removeAttribute(key);
   else if(clone.getAttribute(key)!==target.getAttribute(key))clone.setAttribute(key,target.getAttribute(key));
  }
 });
 observer.observe($('#jitter'),{subtree:true,attributes:true});
 function mirror(element){
  observer.observe(element,{subtree:true,attributes:true,childList:true,characterData:true});
  for(const event of ['pointerover','pointerout'])element.addEventListener(event,e=>{
   for(let el=e.target;el&&el!==element;el=el.parentElement)copies.get(el)?.toggleAttribute('data-hover',event==='pointerover');
  });
  element.addEventListener('scroll',e=>{
   const clone=copies.get(e.target);if(clone)clone.scrollTop=e.target.scrollTop;
  },true);
 }
 mirror(ui);
 // A modal lives above #scene. Keep one pair of optics, and mirror only
 // its content, never the lens itself. The opaque chart needs no GL read.
 const magnet=magneticFrame(),axes=$('#crosshair'),atlasPage=$('#atlas-content');
 let onAtlas=false,previous=0,atlasFocus;
 function prepareAtlas(onFocus){
  atlasFocus=onFocus;
  paper.append(copy(atlasPage));mirror(atlasPage);
 }
 function mount(panel){
  if(magnet.locked)atlasFocus?.(null,magnet.locked);
  magnet.reset();previous=0;
  if(panel)panel.append(axes,glass);
  else ui.before(axes,glass);
  copies.get(ui).hidden=!!panel;
  glass.hidden=axes.hidden=true;
 }
 function atlas(panel){onAtlas=!!panel;mount(panel)}
 const loading=$('#loading'),header=ui.querySelector('header'),footer=ui.querySelector('footer');
 let radius=0,half=0,restPixels=0;
 function resize(){
  radius=Math.round(Math.max(38,Math.min(84,Math.min(innerWidth,innerHeight)*.081)));
  // Extra pixels outside the square keep all three channels in bounds.
  const pad=Math.ceil(radius*zoom*fringe)+3;
  half=radius+pad;
  root.style.setProperty('--lens-size',2*radius+'px');surface.style.inset=-pad+'px';
  restPixels=Math.ceil(half*2*Math.min(2,devicePixelRatio));
  if(plate.width!==restPixels)plate.width=plate.height=restPixels;
  const field=document.createElement('canvas');field.width=field.height=4*half;
  const g=field.getContext('2d'),size=field.width,pixels=g.createImageData(size,size);
  // A small off-axis component keeps fine stars and strokes split even at
  // the cursor. Different focal lengths increase the spread towards the rim.
  for(let j=0,o=0;j<size;j++)for(let i=0;i<size;i++,o+=4){
   pixels.data[o]=255*(i+.5)/size+127.5*1.6/(half*zoom*fringe);
   pixels.data[o+1]=255*(j+.5)/size-127.5*.85/(half*zoom*fringe);
   pixels.data[o+3]=255;
  }
  g.putImageData(pixels,0,0);$('#field').setAttribute('href',field.toDataURL());
  $('#optics').querySelectorAll('feDisplacementMap').forEach((channel,i)=>{
   channel.setAttribute('scale',(i?-1:1)*2*half*zoom*fringe);
  });
 }
 // Change the aperture without scaling its hairline edges or regenerating
 // the displacement map. Reserve pixels for the entire opening in one go.
 function aperture(frame){
  if(!frame.mix){
   for(const node of [glass,axes]){
    node.style.removeProperty('--lens-w');node.style.removeProperty('--lens-h');
   }
   if(plate.width!==restPixels||plate.height!==restPixels)plate.width=plate.height=restPixels;
   return;
  }
  for(const node of [glass,axes]){
   node.style.setProperty('--lens-w',2*frame.rx+'px');
   node.style.setProperty('--lens-h',2*frame.ry+'px');
  }
  if(onAtlas)return;
  const pixels=r=>Math.ceil((r+half-radius)*2*Math.min(2,devicePixelRatio)/64)*64;
  const w=pixels(frame.targetX),h=pixels(frame.targetY);
  if(plate.width<w)plate.width=w;
  if(plate.height<h)plate.height=h;
 }
 function place(focus,amount,frame){
  aperture(frame);
  const show=amount>.003;
  if(glass.hidden===show){
   glass.hidden=!show;
   // Scrolls made while the lens is hidden cannot move its unlaid-out copy.
   if(onAtlas&&show){
    const list=$('#atlas-entries');
    copies.get(list).scrollTop=list.scrollTop;
   }
  }
  if(!show){cursor.place(0,0,0);return}
  const rx=frame?.mix?frame.rx:radius,ry=frame?.mix?frame.ry:radius;
  const insetX=rx+half-radius,insetY=ry+half-radius;
  // Large exhibits are already enlarged by the 3D pass. Taper the extra
  // optical zoom as the frame approaches the header and footer.
  const fill=entry||onAtlas?0:Math.max(0,Math.min(1,(2*ry/innerHeight-.40)*3));
  const magnification=zoom+(frame.zoom-.065*fill-zoom)*frame.mix;
  const x=Math.round(focus.x*innerWidth),y=Math.round((1-focus.y)*innerHeight);
  cursor.place(x,y,amount);
  glass.style.transform=`translate3d(${x-rx}px,${y-ry}px,0)`;
  glass.style.opacity=amount;
  // Copy just the lens crop synchronously, before the WebGL buffer is cleared.
  const sx=scene.width/innerWidth,sy=scene.height/innerHeight,r=insetX/magnification,s=insetY/magnification;
  if(entry)entry.draw(ctx,x,y,r,s);
  else if(!onAtlas)ctx.drawImage(scene,(x-r)*sx,(y-s)*sy,2*r*sx,2*s*sy,0,0,plate.width,plate.height);
  paper.style.transform=`translate(${insetX-x*magnification}px,${insetY-y*magnification}px) scale(${magnification})`;
 }
 mount(loading);
 let entry=entryOptics({cursor,resize,place,paper,copy,mirror,rest:()=>radius});
 function followProbe(probe){entry?.followProbe(probe)}
 function finishEntry(){
  if(!entry)return;
  entry.stop();entry=null;mount(null);
 }
 // Resolve the lock against what is currently on screen. The 3D pass
 // consumes it before the lens samples the newly rendered pixels.
 function follow(px,py,amount,active,world,now){
  if(entry)return false;
  const before=magnet.locked;
  if(!active&&amount<=.003){
   magnet.reset();previous=0;
   if(onAtlas&&before)atlasFocus(null,before);
   return false;
  }
  const dt=previous?Math.max(0,Math.min(.05,(now-previous)/1000)):1/60;
  previous=now;
  // The actual pointer keeps driving hit tests and parallax independently.
  const control=active&&magneticControl(magnet,px,py,onAtlas?atlasPage:ui);
  if(world&&!control){
   const top=header.getBoundingClientRect().bottom+4,bottom=footer.getBoundingClientRect().top-4;
   if(bottom-top>innerHeight*.5){
    world.top=top;world.bottom=bottom;
   }
  }
  const hit=control||(active&&!onAtlas&&world?magnet.field(world.node,world,px,py):null);
  const moving=magnet.step(px,py,hit,radius,now,dt);
  if(onAtlas&&before!==magnet.locked)atlasFocus(magnet.locked,before);
  if(!moving)previous=0;
  return moving;
 }
 function paint(amount){
  if(!entry)place(magnet.focus,amount,magnet.frame);
 }
 return {followProbe,finishEntry,prepareAtlas,atlas,resize,follow,paint,get locked(){return magnet.locked},
  hit:cursor.hit,surface:cursor.surface,clear:cursor.clear};
}
