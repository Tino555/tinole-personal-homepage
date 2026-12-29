// Start the model stream while the renderer is still downloading. Its bytes
// and the renderer can arrive in either order. Only a rendered frame earns 100.
const orbitLaunch=(()=>{
 const meter=document.querySelector('#loading progress');
 const {signal}=new AbortController();
 let received=0,runtime=0;
 function update(n){meter.value=n}
 function report(){update(runtime+Math.min(54,Math.round(54*received/orbiterSize)))}
 async function loadOrbiter(){
  const response=await fetch(orbiterURL,{signal});
  if(!response.ok)throw new Error('Orbiter asset unavailable');
  const stream=response.body.pipeThrough(new TransformStream({
   transform(chunk,out){received+=chunk.byteLength;report();out.enqueue(chunk)}
  }));
  return new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 }
 const data=loadOrbiter();
 // The network can fail before the module has a chance to await the data.
 data.catch(unavailable);
 return {data,signal,update,runtimeReady(){runtime=25;report()}};
})();
