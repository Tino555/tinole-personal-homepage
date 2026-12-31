// A printable planisphere. Reuse the moon plate and the Cassini radial
// profile already in memory. Only the markers change while browsing.
function atlasPlate(moon){
 const plate=document.createElement('canvas'),g=plate.getContext('2d');
 plate.width=plate.height=1200;
 g.translate(600,600);g.scale(2,2);
 const pi=Math.PI,tau=2*pi,paper='#fffced',ink=getComputedStyle(root).getPropertyValue('--atlas-ink').trim();
 let seed=72417;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 function arc(a,b,angle,alpha,from=0,to=tau){
  g.globalAlpha=alpha;g.beginPath();g.ellipse(0,0,a,b,angle,from,to);g.stroke();
 }
 function rule(x,y,u,v){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
 }
 g.fillStyle=ink;g.strokeStyle=ink;g.lineWidth=.85;
 for(let n=0;n<1800;n++){
  const x=random()*600-300,y=random()*600-300,r=.25+random()**4*.88;
  g.globalAlpha=(1-Math.hypot(x,y)/400)*(.23+random());
  g.fillRect(x,y,r*1.4,r*1.4);
  if(n%64===0){rule(x-3,y,x+3,y);rule(x,y-3,x,y+3)}
 }
 for(const r of [144,218,265,271])arc(r,r,0,r===218?.6:.26);
 g.setLineDash([2,5]);arc(184,184,0,.43);
 for(const angle of [-.48,.59,1.66])arc(266,83,angle,.28);
 g.setLineDash([]);
 g.globalAlpha=.22;
 rule(-292,0,292,0);rule(0,-292,0,292);
 for(let k=0;k<360;k++){
  const x=Math.cos(k*pi/180),y=Math.sin(k*pi/180);
  const extent=k%30===0?280:k%5===0?262:256;
  g.globalAlpha=k%5===0?.74:.43;rule(x*252,y*252,x*extent,y*extent);
 }
 g.textAlign='center';g.textBaseline='middle';g.font='12px '+getComputedStyle(root).fontFamily;g.globalAlpha=.9;
 ['E','S','W','N'].forEach((t,i)=>g.fillText(t,292*Math.cos(i*pi/2),292*Math.sin(i*pi/2)));
 const ring=atob(ringData);
 g.rotate(-.43);
 function band(from){
  g.lineWidth=.55;g.strokeStyle=paper;
  for(let j=0;j<ring.length;j+=3){
   const r=113+j*.082;
   arc(r,r*.245,0,(ring.charCodeAt(j)/255)**2*.88,from,from+pi);
  }
  g.lineWidth=1;arc(201,49,0,.54,from,from+pi);
  g.lineWidth=.6;arc(208,51,0,.32,from,from+pi);
 }
 band(pi);
 const glow=g.createRadialGradient(0,0,94,0,0,176);
 glow.addColorStop(0,'#fff2ae60');glow.addColorStop(1,'#fff2ae00');
 g.globalAlpha=1;g.fillStyle=glow;g.fillRect(-180,-180,360,360);
 g.save();
 // The back ring leaves a white stroke selected. Clip without stroking the limb.
 g.beginPath();g.arc(0,0,100,0,tau);g.clip();
 g.fillStyle='#082074';g.fillRect(-100,-100,200,200);
 g.globalCompositeOperation='screen';g.drawImage(moon,-100,-100,200,200);
 g.globalCompositeOperation='source-over';
 g.strokeStyle='#091e70';g.lineWidth=.75;g.globalAlpha=.56;
 for(let t=-100;t<=100;t+=2.3)rule(-105,t,105,t);
 g.restore();
 band(0);
 return plate;
}

// Shape Overlays, demo 1 (Yoichi Kobayashi, github.com/ykob/shape-overlays).
// The third edge clips the live chart and its lens together.
function atlasWave(panel){
 const layers=panel.querySelectorAll('#atlas-waves path');
 const count=18,travel=640,lag=110;
 let frame=0,phase=0,delays;
 function path(ms,exit){
  const edge=exit?1:0;
  let d='M0 '+edge,prev;
  for(let i=0;i<count;i++){
   const t=Math.max(0,Math.min(1,(ms-delays[i])/travel));
   // Keep the crest continuous through the middle of the screen.
   const y=t*t*(3-2*t);
   const mid=(i-.5)/(count-1);
   d+=i?`C${mid} ${prev} ${mid} ${y} ${i/(count-1)} ${y}`:`V${y}`;
   prev=y;
  }
  return d+'V'+edge+'Z';
 }
 return function sweep(exit,done){
  // Escape during entry rewinds the *same* front, with no full-page flash.
  const rewind=exit&&frame!==0,from=rewind?phase:0;
  cancelAnimationFrame(frame);
  if(!rewind){
   const ripples=6+Math.random()*4;
   delays=Array.from({length:count},(_,i)=>{
    const a=Math.PI*i/(count-1);
    return 75*(2-Math.sin(a)-Math.sin(a*ripples));
   });
  }
  const end=travel+Math.max(...delays)+lag*(layers.length-1);
  panel.dataset.wave=exit?'exit':'enter';
  let start;
  function paint(now){
   if(start===undefined)start=now;
   const elapsed=now===undefined?0:now-start;
   phase=rewind?from-elapsed:elapsed;
   if(reduce.matches||(rewind?phase<=0:phase>=end)){
    frame=0;delete panel.dataset.wave;done?.();return;
   }
   layers.forEach((layer,i)=>{
    const draining=exit&&!rewind;
    const order=draining?layers.length-1-i:i;
    layer.setAttribute('d',path(phase-lag*order,draining));
   });
   frame=requestAnimationFrame(paint);
  }
  // Set the initial clip synchronously, then start the clock on the first paint.
  paint();
 };
}

function inspirationAtlas(moon,glass,pause,resume){
 const panel=$('#atlas'),page=$('#atlas-content'),opener=$('#open-atlas');
 const chart=$('#star-map'),groups=$('#atlas-groups'),list=$('#atlas-entries');
 const stage=$('#atlas-stage'),outgoing=$('.atlas-leaving'),sweep=atlasWave(panel);
 const works=inspirationGroups.flatMap(group=>group.works);
 const serial=i=>String(i+1).padStart(2,'0');
 const pins=[],rows=[],filters=[];
 let active=-1,category=null,closing=false;
 function node(tag,parent,caption){
  const element=document.createElement(tag);
  if(caption)element.textContent=caption;
  parent.append(element);
  return element;
 }
 function illuminate(i){
  chart.querySelector('[data-lit]')?.removeAttribute('data-lit');
  pins[i]?.setAttribute('data-lit','');
 }
 // Superfluid Layout (Codrops). Measure the browser's actual line breaks
 // before adding masks, including balanced Chinese text and Latin names.
 function splitNote(detail){
  const p=detail.querySelector('p'),text=p.firstChild;
  if(p.childElementCount)return;
  const range=document.createRange(),lines=[];
  let start=0,top;
  for(let j=0;j<text.length;j++){
   range.setStart(text,j);range.setEnd(text,j+1);
   const rect=range.getBoundingClientRect();
   if(!rect.width)continue;
   if(top!==undefined&&rect.top-top>rect.height/2){
    lines.push(text.data.slice(start,j));start=j;
   }
   top=rect.top;
  }
  lines.push(text.data.slice(start));
  const fragment=document.createDocumentFragment();
  lines.forEach((line,n)=>{
   const mask=node('span',fragment);
   mask.className='atlas-mask';
   mask.style.setProperty('--order',n);
   node('span',mask,line);
  });
  p.replaceChildren(fragment);
  detail.style.setProperty('--lines',lines.length);
 }
 function clearLines(detail){
  detail.removeAttribute('data-flow');
  const p=detail.querySelector('p');
  if(p.childElementCount)p.textContent=p.textContent;
  detail.querySelectorAll('.atlas-mask > span').forEach(line=>line.style.removeProperty('--launch'));
 }
 function flow(detail,open){
  if(reduce.matches)return;
  const next=open?'in':'out';
  if(detail.dataset.flow===next)return;
  if(detail.dataset.flow){
   // Capture all the poses before any writes, even during a stagger delay.
   const poses=Array.from(detail.querySelectorAll('.atlas-mask > *'),el=>[el,getComputedStyle(el).transform]);
   for(const [el,pose] of poses)el.style.setProperty('--launch',pose);
  }else splitNote(detail);
  detail.dataset.flow=next;
 }
 let foldFrame=0,follow=false;
 // The detail heights and the minimum scroll needed to reveal the selection
 // share a clock. A second selection starts at the last painted heights.
 function finishFold(){
  cancelAnimationFrame(foldFrame);foldFrame=0;follow=false;
  rows.forEach(({detail},n)=>{
   if(detail.hidden)return;
   detail.hidden=n!==active;
   if(detail.hidden||reduce.matches)clearLines(detail);
   detail.removeAttribute('data-folding');
   detail.style.removeProperty('height');
  });
 }
 function fold(i){
  cancelAnimationFrame(foldFrame);
  active=i;illuminate(i);
  const changes=[];
  rows.forEach(({button,detail},n)=>{
   const open=n===i;
   if(!open&&detail.hidden)return;
   if(detail.hidden){detail.style.height='0px';detail.hidden=false}
   flow(detail,open);
   detail.setAttribute('data-folding','');
   detail.inert=!open;
   button.setAttribute('aria-expanded',String(open));
   changes.push({n,detail});
  });
  // Measure once. The inner body keeps its natural height behind the clip.
  let above=0,delta=0;
  for(const part of changes){
   const {n,detail}=part;
   part.from=detail.getBoundingClientRect().height;
   part.to=n===i?detail.firstElementChild.getBoundingClientRect().height:0;
   if(n<i)above+=part.from;
   if(n===i)delta=part.to-part.from;
  }
  const scroll=list.scrollTop;
  let shift=0;
  if(i>=0){
   const box=rows[i].item.getBoundingClientRect();
   const listTop=list.getBoundingClientRect().top;
   const top=box.top-listTop-above;
   const height=box.height+delta;
   const available=list.parentElement.getBoundingClientRect().bottom-listTop;
   shift=top<0||height>available?top:Math.max(0,top+height-available);
  }
  follow=Math.abs(shift)>.5;
  const duration=340+Math.min(90,Math.abs(shift)*.25);
  const start=performance.now();
  function step(now){
   const t=reduce.matches?1:Math.min(1,Math.max(0,(now-start)/duration));
   const k=t*t*(3-2*t);
   for(const {detail,from,to} of changes)detail.style.height=from+(to-from)*k+'px';
   if(follow)list.scrollTop=scroll+shift*k;
   if(t<1)foldFrame=requestAnimationFrame(step);
   else finishFold();
  }
  step(start);
 }
 for(const type of ['wheel','pointerdown','keydown'])list.addEventListener(type,()=>{follow=false},{passive:true});
 addEventListener('resize',()=>{
  if(foldFrame)finishFold();
  if(active>=0)clearLines(rows[active].detail);
 });
 // Superfluid Layout (github.com/codrops/SuperfluidLayout): mask each line.
 // Only visible rows leave a visual copy. The real list, scroll and focus
 // belong to the newly selected group from the very first frame.
 function depart(){
  const box=list.getBoundingClientRect();
  const copies=[];
  for(const {item,button} of rows){
   if(item.hidden)continue;
   const r=item.getBoundingClientRect();
   if(r.bottom<=box.top||r.top>=box.bottom)continue;
   const pose=getComputedStyle(button).transform;
   // A second switch can arrive before this row has even entered its mask.
   if(pose!=='none'&&new DOMMatrixReadOnly(pose).m42>=button.offsetHeight)continue;
   const copy=item.cloneNode(true);
   copy.querySelector('div').removeAttribute('id');
   copy.querySelector('button').removeAttribute('aria-controls');
   copy.querySelectorAll('.jump-ink').forEach(el=>el.remove());
   copy.querySelectorAll('[data-jumping]').forEach(el=>el.removeAttribute('data-jumping'));
   copy.style.top=r.top-box.top+'px';
   copy.style.setProperty('--pose',pose);
   copy.style.setProperty('--beat',copies.length*20+'ms');
   copies.push(copy);
  }
  if(!copies.length)return;
  outgoing.style.top=list.offsetTop+'px';
  outgoing.replaceChildren(...copies);
 }
 outgoing.addEventListener('animationend',e=>{
  if(e.animationName==='atlas-out'&&e.target.parentElement===outgoing.lastElementChild)outgoing.replaceChildren();
 });
 list.addEventListener('animationend',e=>{
  if(e.animationName==='atlas-line-in'){
   const detail=e.target.closest('[data-flow="in"]');
   if(detail&&[...detail.querySelectorAll('.atlas-mask > span')].at(-1)===e.target)clearLines(detail);
  }
  if(e.animationName==='atlas-in'&&e.target===rows.findLast(row=>!row.item.hidden)?.button)list.removeAttribute('data-reveal');
 });
 function arrive(delay){
  if(reduce.matches)return;
  let n=0;
  for(const {item} of rows)if(!item.hidden){
   item.style.setProperty('--beat',delay+n++*38+'ms');
  }
  list.setAttribute('data-reveal','');
 }
 function showGroup(group){
  if(category===group)return;
  const animate=panel.open&&!reduce.matches;
  if(animate)depart();
  if(active>=0)rows[active].button.setAttribute('aria-expanded','false');
  active=-1;illuminate(-1);finishFold();
  category=group;
  filters.forEach((button,n)=>button.setAttribute('aria-pressed',inspirationGroups[n]===group));
  rows.forEach(({item},j)=>{
   const member=group.works.includes(works[j]);
   item.hidden=!member;pins[j].toggleAttribute('data-member',member);
  });
  list.scrollTop=0;
  if(animate)arrive(35);
 }
 function choose(i){
  // Selecting a star can also switch groups. Only an explicit selection opens a row.
  showGroup(inspirationGroups.find(g=>g.works.includes(works[i])));
  fold(i);
 }
 function build(){
  if(rows.length)return;
  // The optical mirror copies this completed plate once, not on every frame.
  chart.append(atlasPlate(moon));
  // Adjacent stars on the 218-unit orbit are one chord apart.
  const orbit=218/6;
  chart.style.setProperty('--star-spacing',2*orbit*Math.sin(Math.PI/works.length)+'%');
  for(const group of inspirationGroups){
   const button=node('button',groups,group.name);
   button.setAttribute('aria-controls',list.id);
   button.onclick=()=>showGroup(group);
   filters.push(button);
  }
  works.forEach(({id,title,by,use,note,links},i)=>{
   const angle=2*Math.PI*i/works.length-2.12;
   const pin=node('i',chart);
   pin.style.left=50+Math.cos(angle)*orbit+'%';
   pin.style.top=50+Math.sin(angle)*orbit+'%';
   pin.dataset.number=serial(i);
   pin.onclick=()=>choose(i);
   pins.push(pin);
   const item=node('article',list),button=node('button',item);
   button.dataset.number=serial(i);button.setAttribute('aria-expanded','false');
   const label=node('span',button);
   node('strong',label,title);node('small',label,by);
   node('em',button,use);
   const detail=node('div',item);
   detail.id='work-'+id;button.setAttribute('aria-controls',detail.id);
   const body=node('section',detail);
   detail.hidden=true;node('p',body,note);
   let order=0;
   for(const [caption,href] of Object.entries(links)){
    const mask=node('span',body);
    mask.className='atlas-mask';mask.style.setProperty('--link',order++);
    const link=node('a',node('span',mask),caption);
    link.href=href;link.target='_blank';link.rel='noopener noreferrer';
    link.setAttribute('aria-label',title+' · '+caption);
   }
   button.onclick=()=>active===i?fold(-1):choose(i);
   // Keep the catalog's linked preview. Direct pin hover is driven by
   // the lens, except when reduced motion disables the lens altogether.
   item.onpointerenter=e=>{if(e.pointerType==='mouse')illuminate(i)};
   item.onpointerleave=()=>illuminate(active);
   pin.onpointerenter=e=>{if(reduce.matches&&e.pointerType==='mouse')illuminate(i)};
   pin.onpointerleave=()=>{if(reduce.matches)illuminate(active)};
   button.onfocus=()=>illuminate(i);button.onblur=()=>illuminate(active);
   rows.push({item,button,detail});
  });
  showGroup(inspirationGroups[0]);
  glass.prepareAtlas((next,previous)=>{
   const i=pins.indexOf(next);
   if(i>=0)illuminate(i);
   else if(pins.includes(previous))illuminate(active);
  });
 }
 function open(){
  if(panel.open)return;
  build();
  pause();page.hidden=false;
  glass.atlas(stage);
  panel.showModal();
  sweep(false);
  arrive(470);
 }
 function close(){
  if(closing||!panel.open)return;
  closing=true;
  sweep(true,()=>{
   finishFold();
   panel.close();closing=false;page.hidden=true;
   outgoing.replaceChildren();list.removeAttribute('data-reveal');
   glass.atlas(null);
   opener.focus({preventScroll:true});resume();
  });
 }
 reduce.addEventListener('change',()=>{
  finishFold();
  outgoing.replaceChildren();list.removeAttribute('data-reveal');
 });
 // Prepare the static plate, catalog and optical copy while the entry is idle.
 if('requestIdleCallback' in window)requestIdleCallback(build,{timeout:1500});
 else setTimeout(build,0);
 opener.onclick=open;
 $('#close-atlas').onclick=close;
 panel.addEventListener('cancel',e=>{e.preventDefault();close()});
 return panel;
}
