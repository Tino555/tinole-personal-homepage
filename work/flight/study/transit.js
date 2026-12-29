// The DOM owns type at rest (including the optical magnifier). During a
// crossing, put just the lettering into the same pass as the hull depth.
function flightType(T,uniforms){
 const main=$('main'),title=$('h1'),upper=$('.meta'),lower=$('.tag');
 const page=document.createElement('canvas'),ctx=page.getContext('2d');
 const texture=new T.CanvasTexture(page);
 texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
 const box=new T.Vector4(),ramp=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
 Object.assign(uniforms,{lettering:{value:texture},letterBox:{value:box},letterAlpha:{value:0}});
 let rect,dirty=true;
 // Only on chapter or viewport change. Measure actual DOM baselines incl.
 // fallback CJK fonts, the Latin word and the collapsed line break on phones.
 function prepare(){
  main.style.translate='none';
  const bounds=title.getBoundingClientRect(),pad=8;
  rect={x:bounds.x-pad,y:bounds.y-pad,w:bounds.width+2*pad,h:bounds.height+2*pad};
  const scale=Math.min(2.5,2400/rect.w);
  texture.dispose();
  page.width=Math.ceil(rect.w*scale);page.height=Math.ceil(rect.h*scale);
  ctx.scale(page.width/rect.w,page.height/rect.h);
  const css=getComputedStyle(title);
  ctx.font=`${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  ctx.letterSpacing=css.letterSpacing;
  for(const glyph of title.querySelectorAll('b,.line>span')){
   const mark=glyph.firstElementChild;
   ctx.fillStyle=glyph.tagName==='B'?'#fff':'#f00';
   ctx.fillText(glyph.textContent,glyph.offsetLeft+pad,glyph.offsetTop+mark.offsetTop+pad);
  }
  texture.needsUpdate=true;dirty=false;
 }
 function place(t,index,px,py){
  const d=Math.abs(t-index),mobile=innerWidth/innerHeight<.96;
  const side=index%2===0?1:-1;
  const depth=ramp(.015,.51,d),squeeze=ramp(.36,.52,d);
  const shiftX=px*Math.min(innerWidth*.014,26),shiftY=py*Math.min(innerHeight*.014,17);
  if(dirty&&d>.015)prepare();
  const midX=.50,midY=mobile?.428:.494;
  const dx=shiftX+depth*(rect?innerWidth*midX-rect.x-rect.w*.5:0);
  const dy=shiftY+depth*(rect?innerHeight*midY-rect.y-rect.h*.5:0)+side*Math.sin(depth*Math.PI)*innerHeight*(mobile?.015:.048);
  const handoff=ramp(.055,.115,d),label=1-ramp(.11,.33,d);
  main.style.translate=`${dx}px ${dy}px`;
  title.style.opacity=1-handoff;
  upper.style.opacity=lower.style.opacity=label;
  // Slide the short caption clear of the fin as it approaches the text column.
  const clearance=index===1&&!mobile?ramp(0,.58,px)*(1-ramp(1.7,2.2,innerWidth/innerHeight)):0;
  upper.style.translate=`${innerWidth*(.062*clearance*label-side*depth*.11)}px 0`;
  lower.style.translate=`${-side*depth*innerWidth*.056}px 0`;
  main.inert=d>.15;
  const scale=1-.15*ramp(.13,.39,d)-.53*squeeze;
  if(handoff>0){
   const w=rect.w*scale,h=rect.h*scale;
   box.set(rect.x+dx+(rect.w-w)*.5,innerHeight-rect.y-dy-(rect.h+h)*.5,w,h);
  }
  uniforms.letterAlpha.value=handoff*(1-ramp(.432,.499,d));
 }
 return {place,refresh(){dirty=true;rect=null}};
}
