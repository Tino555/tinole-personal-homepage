// Read layout once when entering a text block. The same <br> can disappear
// on mobile and either fragment can wrap again at a larger text size.
const segments=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
const controls='button,a,summary';
function typeRows(item){
 const heading=item.matches('h1'),control=item.matches(controls);
 const walker=document.createTreeWalker(item,NodeFilter.SHOW_TEXT),range=document.createRange();
 const top=item.getBoundingClientRect().top,rows=[],members=new Map();
 while(walker.nextNode()){
  const text=walker.currentNode,parent=text.parentElement;
  if(!text.data.trim()||!control&&parent.closest(controls))continue;
  const origin=parent.getClientRects()[0];if(!origin)continue;
  const left=origin.x+parent.clientLeft,y0=origin.y+parent.clientTop;
  // Use the same baseline markers as the in-flight title renderer. Latin
  // and Chinese glyphs may have very different font bounding boxes.
  const baseline=heading?parent.querySelector('i').getBoundingClientRect().top:null;
  const source=heading?parent.closest('.line'):item;
  let offset=0;
  for(const part of segments?segments.segment(text.data):text.data){
   const char=part.segment??part;
   range.setStart(text,offset);offset+=char.length;range.setEnd(text,offset);
   if(!char.trim())continue;
   const r=range.getBoundingClientRect();if(!r.width)continue;
   const center=r.y+r.height/2,key=baseline??center;
   let row=rows.at(-1);
   if(!row||!control&&Math.abs(row.key-key)>(heading?1:r.height*.5)){
    row={key,center:center-top,item:source,glyphs:[]};rows.push(row);
   }else if(row.item!==source)row.item=item;
   row.glyphs.push({parent,char,x:r.x-left,y:heading?0:center-y0});
   if(heading)members.set(parent,row);
  }
 }
 // The signature is an image with its own distortion pass.
 if(!rows.length)rows.push({item,glyphs:[]});
 return {item,at(node,clientY){
  if(rows.length===1)return rows[0];
  const exact=members.get(node.closest('b,.line>span'));if(exact)return exact;
  const y=(clientY??node.getBoundingClientRect().top)-item.getBoundingClientRect().top;
  return rows.reduce((a,b)=>Math.abs(a.center-y)<=Math.abs(b.center-y)?a:b);
 }};
}

// The real text holds the hover color once the temporary glyphs have landed.
// Use the same data attributes in the magnifier's mirrored DOM.
function resetInk(parent){
 parent.removeAttribute('data-tint');parent.style.removeProperty('--jump-y');
}
function jumpingType(row){
 const runs=new Map(),letters=[];
 for(const {parent,char,x,y} of row.glyphs){
  if(!runs.has(parent)){
   const layer=document.createElement('span');layer.className='jump-ink';
   layer.setAttribute('aria-hidden','true');runs.set(parent,{layer,y});
  }
  const glyph=document.createElement('span');glyph.dataset.glyph=char;
  glyph.style.left=x+'px';glyph.style.top=y+'px';runs.get(parent).layer.append(glyph);
  // Codrops CrosshairDistortion uses CSS pixels even for small type.
  const poses=Array.from({length:4},()=>({
   x:Math.random()*30-15,y:Math.random()*30-20,
   angle:Math.random()*10-5,accent:Math.random()<1/6?1:0
  }));
  letters.push({glyph,poses});
 }
 for(const [parent,{layer,y}] of runs){
  resetInk(parent);
  parent.dataset.jumping='';parent.append(layer);
  if(parent.matches('#sources p'))parent.style.setProperty('--jump-y',y+'px');
 }
 const rest={x:0,y:0,angle:0,accent:0},land={...rest,accent:1};
 function frame(ms,inside){
  // Four rapid, independent poses, a one-beat hold, then home on beat six.
  const beat=Math.floor(ms/50),ease=1-(1-ms%50/50)**4;
  for(const {glyph,poses} of letters){
   const a=poses[Math.min(3,beat-1)]??rest,b=beat===4?a:poses[beat]??(inside?land:rest);
   const x=a.x+(b.x-a.x)*ease,y=a.y+(b.y-a.y)*ease,angle=a.angle+(b.angle-a.angle)*ease;
   glyph.style.transform=`translate(${x}px,${y}px) rotate(${angle}deg)`;
   glyph.style.setProperty('--flash',`${100*(a.accent+(b.accent-a.accent)*ease)}%`);
  }
 }
 function remove(hold){
  for(const [parent,{layer}] of runs){
   layer.remove();parent.removeAttribute('data-jumping');
   if(hold)parent.dataset.tint='held';else resetInk(parent);
  }
 }
 return {frame,remove};
}

// Enter once per line or control. Cursor distortion and glyphs run on one clock.
function crosshair(){
 const axes=$('#crosshair');
 const noise=$('#jitter feTurbulence'),map=$('#jitter feDisplacementMap'),offset=$('#jitter feOffset');
 const scanX=$('#scan-x feTurbulence'),scanY=$('#scan-y feTurbulence');
 const targets=controls+',h1,.meta,.tag,.meter,.arrows small,#sources p,#sources .credit';
 let layout,last,active,letters,raf=0,lastSurface=null;
 const ui=$('#interface');
 ui.addEventListener('animationend',e=>{
  if(e.animationName==='release-ink'&&e.target.dataset.tint==='out')resetInk(e.target);
 });
 function leave(){
  if(!last)return;
  for(const {parent} of last.glyphs)if(parent.dataset.tint==='held')parent.dataset.tint='out';
  last=null;
 }
 function restoreType(hold=false){
  letters?.remove(hold);letters=null;
  active?.removeAttribute('data-jitter');active=null;
 }
 function settle(){
  cancelAnimationFrame(raf);raf=0;
  restoreType();axes.removeAttribute('data-jitter');
 }
 function clear(){
  layout=last=lastSurface=null;settle();
  ui.querySelectorAll('[data-tint]').forEach(resetInk);
 }
 reduce.addEventListener('change',clear);
 function hit(node,clientY){
  if(reduce.matches){clear();return}
  const target=node?.closest(targets);
  if(!target){leave();layout=null;return}
  lastSurface=null;
  if(layout?.item!==target){settle();layout=typeRows(target)}
  const row=layout.at(node,clientY);
  if(row===last)return;
  leave();last=row;pulse(row);
 }
 function surface(target){
  if(target===lastSurface)return;
  lastSurface=target;
  if(target&&!reduce.matches)pulse();
 }
 function pulse(row){
  settle();
  const item=row?.item;
  if(item){active=item;letters=jumpingType(row);item.dataset.jitter=''}
  const start=performance.now();
  let beat=-1;
  axes.dataset.jitter='';
  function tick(now){
   const ms=Math.max(0,now-start);
   if(reduce.matches||item&&!item.isConnected){clear();return}
   if(letters&&ms>=300)restoreType(last===row);
   if(ms>=500){settle();return}
   // Both axes follow the reference's power1.out frequency sweep. Keep
   // displacement constant through the extra 200 ms after the type settles.
   const frequency=(1-ms/500)**2;
   scanX.setAttribute('baseFrequency',frequency);
   scanY.setAttribute('baseFrequency',frequency);
   if(letters){
    letters.frame(ms,last===row);
    const k=Math.floor(ms/50);
    if(item.id==='brand'&&k!==beat){
     beat=k;
     const gain=(1-ms/300)**1.3;
     noise.setAttribute('seed',Math.floor(Math.random()*8192));
     noise.setAttribute('baseFrequency',`${.005+gain*.012} ${.024+gain*.095}`);
     map.setAttribute('scale',gain*12);
     offset.setAttribute('dx',(k%2?1:-1)*gain*5);
     offset.setAttribute('dy',gain*(Math.random()-.5)*7);
    }
   }
   raf=requestAnimationFrame(tick);
  }
  tick(start);
 }
 function place(x,y,amount){
  axes.hidden=amount<=.003;
  if(axes.hidden)return;
  axes.style.setProperty('--aim-x',x+'px');
  axes.style.setProperty('--aim-y',y+'px');
  axes.style.opacity=amount;
 }
 return {hit,surface,place,clear};
}
