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
 observer.observe(ui,{subtree:true,attributes:true,childList:true,characterData:true});
 observer.observe($('#jitter'),{subtree:true,attributes:true});
 for(const event of ['pointerover','pointerout'])ui.addEventListener(event,e=>{
  for(let el=e.target;el&&el!==ui;el=el.parentElement)copies.get(el)?.toggleAttribute('data-hover',event==='pointerover');
 });
 ui.addEventListener('scroll',e=>{
  const clone=copies.get(e.target);if(clone)clone.scrollTop=e.target.scrollTop;
 },true);
 let radius=0,half=0;
 function resize(){
  radius=Math.round(Math.max(38,Math.min(84,Math.min(innerWidth,innerHeight)*.081)));
  // Extra pixels outside the square keep all three channels in bounds.
  const pad=Math.ceil(radius*zoom*fringe)+3;
  half=radius+pad;
  $('#scene').style.setProperty('--lens-size',2*radius+'px');surface.style.inset=-pad+'px';
  const n=Math.ceil(half*2*Math.min(2,devicePixelRatio));
  if(plate.width!==n)plate.width=plate.height=n;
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
 function place(focus,amount){
  const show=amount>.003;
  if(glass.hidden===show)glass.hidden=!show;
  if(!show){cursor.place(0,0,0);return}
  const x=Math.round(focus.x*innerWidth),y=Math.round((1-focus.y)*innerHeight);
  cursor.place(x,y,amount);
  glass.style.transform=`translate3d(${x-radius}px,${y-radius}px,0)`;
  glass.style.opacity=amount;
  // Copy just the lens crop synchronously, before the WebGL buffer is cleared.
  const sx=scene.width/innerWidth,sy=scene.height/innerHeight,r=half/zoom;
  ctx.drawImage(scene,(x-r)*sx,(y-r)*sy,2*r*sx,2*r*sy,0,0,plate.width,plate.height);
  paper.style.transform=`translate(${half-x*zoom}px,${half-y*zoom}px) scale(${zoom})`;
 }
 return {resize,place,hit:cursor.hit,surface:cursor.surface,clear:cursor.clear};
}
