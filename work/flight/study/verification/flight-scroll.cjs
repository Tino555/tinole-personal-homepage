const assert=require('node:assert/strict');
const {join,basename}=require('node:path');
const {chromium}=require('playwright');
const release=join(__dirname,'../../../../outputs/tinole-orbit');
const home='https://tinole.site/';

async function check(browser){
 const page=await browser.newPage({viewport:{width:1280,height:608},deviceScaleFactor:1.5,reducedMotion:'no-preference'});
 const errors=[];
 page.setDefaultTimeout(120000);
 page.on('pageerror',error=>errors.push(error.message));
 page.on('console',message=>{if(message.type()==='error')errors.push(message.text().slice(0,300))});
 await page.route(home+'**',route=>route.fulfill({path:join(release,basename(new URL(route.request().url()).pathname)||'index.html')}));
 await page.addInitScript(()=>{
  const proto=WebGL2RenderingContext.prototype,lookup=proto.getUniformLocation;
  const programs=new Set();
  const stats=window.flightStats={main:0,ripple:false,lost:false};
  document.addEventListener('webglcontextlost',event=>{
   if(event.target.matches('#scene canvas'))stats.lost=true;
  },true);
  proto.getUniformLocation=function(program,name){
   const location=lookup.call(this,program,name);
   if(location&&this.canvas.matches('#scene canvas')){
    if(name==='writeCoverage')stats.main=programs.add(program).size;
    if(name==='waveAt')stats.ripple=true;
   }
   return location;
  };
 });
 await page.goto(home);
 await page.waitForSelector('#loading[data-ready]',{state:'attached'});
 await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('#loading').hidden);
 await page.waitForFunction(()=>!document.querySelector('#entry-fragments'));
 const before=await page.evaluate(()=>flightStats);
 assert.equal(before.main,1,'The flight must have a single sky program at entry');
 await page.mouse.move(817,277);
 await page.waitForFunction(()=>flightStats.ripple);
 await page.mouse.wheel(0,120);
 await page.waitForFunction(()=>Number(document.documentElement.dataset.frame)===1);
 const after=await page.evaluate(()=>flightStats);
 assert.deepEqual(errors,[]);
 assert.equal(after.lost,false);
 assert.equal(after.main,before.main,'The ripple must reuse the original flight program');
 console.log('Flight scroll passed',after);
}

(async()=>{
 const browser=await chromium.launch({channel:process.argv[2]||'chrome',headless:true,args:['--enable-gpu']});
 try{await check(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
