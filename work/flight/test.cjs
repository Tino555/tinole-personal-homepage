// Prefer the project installation, retaining the original local test runtime as a fallback.
const {chromium}=require(require.resolve('playwright', {paths:[
  __dirname, process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node',
]}));
module.exports=async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--no-first-run']});const p=await b.newPage({viewport:{width:1440,height:900}}); p.on('pageerror',e=>console.log('ERROR',e));p.on('console',m=>{if(m.type()!=='debug')console.log(m.text().slice(0,500))});p.on('response',r=>{if(!r.ok()&&r.status()!=304)console.log('HTTP',r.status(),r.url())});return {b,p}};
