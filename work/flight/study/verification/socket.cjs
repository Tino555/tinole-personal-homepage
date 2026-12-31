const {join}=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const preview=fs.readFileSync(join(__dirname,'../../../../outputs/tinole-render-study.html'),'utf8');
const url='https://tinole.site/';
const hook=`window.qa={
 slot(x,y){const item=gallery.items[selected],node=pick(x*2/innerWidth-1,y*2/innerHeight-1);return node===item.socket?'socket':node===item.exhibit?'model':'other'},
 probe(){
  const item=gallery.items[selected],target=bounds(item.exhibit),dock=bounds(item.socket);
  const rect=document.querySelector('#glass').getBoundingClientRect();
  return {selected,hover,scale:item.magnification,locked:framed===item.socket?'socket':framed===item.exhibit?'model':'other',target:[target.x,target.y,target.width,target.height].map(Math.round),dock:[dock.x,dock.y,dock.width,dock.height].map(Math.round),frame:[rect.x+rect.width/2,rect.y+rect.height/2,rect.width,rect.height].map(Math.round)};
 },
 dockPoint(){
  const item=gallery.items[selected],dock=bounds(item.socket),target=bounds(item.exhibit);
  for(let r=0;r<dock.width/2;r+=9)for(let j=0;j<12;j++){
   const x=Math.round(dock.x+r*Math.cos(j*.524)),y=Math.round(dock.y+r*Math.sin(j*.524));
   if(Math.abs(x-target.x)>target.width/2||Math.abs(y-target.y)>target.height/2)continue;
   if(![[0,0],[10,0],[-10,0],[0,10],[0,-10]].every(([u,v])=>this.slot(x+u,y+v)==='socket'))continue;
   if(this.slot(x,y)==='socket'&&document.elementFromPoint(x,y)===renderer.domElement)return {x,y}
  }
 },
 get ready(){return slide===1}
};`;
(async()=>{
 const {b,p}=await require('../../test.cjs')();
 try{
  await p.route(url,r=>r.fulfill({body:preview.replace('// QA_HOOK',hook),contentType:'text/html'}));
  await p.goto(url+'#gridworks');await p.waitForSelector('#enter-orbit:not([hidden])');
  await p.keyboard.press('Enter');await p.waitForFunction(()=>document.querySelector('#loading').hidden);
  for(const i of [2,0,1]){
   if(i!==2){await p.locator('#interface #bay button').nth(i).click();await p.waitForFunction(()=>qa.ready)}
   const [cx,cy]=await p.evaluate(()=>qa.probe().target);
   await p.mouse.move(cx,cy);await p.waitForTimeout(850);
   const pt=await p.evaluate(()=>qa.dockPoint());assert(pt);
   await p.mouse.move(pt.x,pt.y);await p.waitForTimeout(1350);
   const info=await p.evaluate(pt=>({at:qa.slot(pt.x,pt.y),...qa.probe()}),pt);console.log(i,pt,info);
   await p.screenshot({path:join(__dirname,'selection','socket-'+i+'.png')});
   assert.equal(info.locked,'model');
   const [x,y,w,h]=info.frame,[X,Y,W,H]=info.target;
   assert(w>=W+2*Math.abs(x-X)&&h>=H+2*Math.abs(y-Y),'full frame');
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
