import {height} from './terrain.js';

const CH=16;
// Pre-converted linear RGB matching THREE.Color(0x69c94b / 0x8b4b32 / 0x858b8d) so the worker stays pure JS.
const colors={
 grass:{r:0.141263,g:0.584078,b:0.07036},
 dirt:{r:0.258183,g:0.07036,b:0.031896},
 stone:{r:0.234551,g:0.258183,b:0.266356}
};
self.onmessage=({data})=>{
 const {id,cx,cz,outlineWidth}=data;
 try{
  const x0=cx*CH,z0=cz*CH;
  const heights=new Int16Array((CH+2)*(CH+2));
  const idx=(x,z)=>(x+1)*(CH+2)+(z+1);
  for(let x=-1;x<=CH;x++)for(let z=-1;z<=CH;z++)heights[idx(x,z)]=height(x0+x,z0+z);
  const positions=[],normals=[],cols=[],indices=[],edgePositions=[];
  let count=0;
  const addQuad=(points,n,color,shade)=>{
   for(const p of points){
    positions.push(p[0],p[1],p[2]);
    normals.push(n[0],n[1],n[2]);
    cols.push(color.r*shade,color.g*shade,color.b*shade);
   }
   indices.push(count,count+1,count+2,count,count+2,count+3);
   count+=4;
  };
  const addSide=(points,n,shade,lower,top)=>{
   const stoneTop=top-3;
   if(lower<stoneTop)addQuad(points(lower,stoneTop),n,colors.stone,shade);
   const dirtStart=Math.max(lower,stoneTop);
   if(dirtStart<top+.75)addQuad(points(dirtStart,top+.75),n,colors.dirt,shade);
   addQuad(points(top+.75,top+1),n,colors.grass,shade);
  };
  const addEdge=(x1,z1,x2,z2,y)=>{
   const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz);
   if(!len)return;
   const ox=-dz/len*outlineWidth*.5,oz=dx/len*outlineWidth*.5;
   edgePositions.push(x1+ox,y,z1+oz,x2+ox,y,z2+oz,x2-ox,y,z2-oz,x1-ox,y,z1-oz);
  };
  const topUsed=new Uint8Array(CH*CH);
  for(let x=0;x<CH;x++)for(let z=0;z<CH;z++){
   const cell=x*CH+z;
   if(topUsed[cell])continue;
   const h=heights[idx(x,z)];
   let width=1,depth=1;
   while(z+depth<CH&&!topUsed[x*CH+z+depth]&&heights[idx(x,z+depth)]===h)depth++;
   let extend=true;
   while(x+width<CH&&extend){
    for(let dz=0;dz<depth;dz++){
     if(topUsed[(x+width)*CH+z+dz]||heights[idx(x+width,z+dz)]!==h){extend=false;break}
    }
    if(extend)width++;
   }
   for(let dx=0;dx<width;dx++)for(let dz=0;dz<depth;dz++)topUsed[(x+dx)*CH+z+dz]=1;
   const wx=x0+x,wz=z0+z,top=h+1;
   addQuad([[wx,top,wz+depth],[wx+width,top,wz+depth],[wx+width,top,wz],[wx,top,wz]],[0,1,0],colors.grass,1.13);
  }
  for(let x=0;x<CH;x++)for(let z=0;z<CH;z++){
   const wx=x0+x,wz=z0+z,h=heights[idx(x,z)],top=h+1;
   const east=heights[idx(x+1,z)],west=heights[idx(x-1,z)];
   const south=heights[idx(x,z+1)],north=heights[idx(x,z-1)];
   if(h>east)addSide((lo,hi)=>[[wx+1,lo,wz],[wx+1,hi,wz],[wx+1,hi,wz+1],[wx+1,lo,wz+1]],[1,0,0],.83,east+1,h);
   if(h>west)addSide((lo,hi)=>[[wx,lo,wz+1],[wx,hi,wz+1],[wx,hi,wz],[wx,lo,wz]],[ -1,0,0],.83,west+1,h);
   if(h>south)addSide((lo,hi)=>[[wx+1,lo,wz+1],[wx+1,hi,wz+1],[wx,hi,wz+1],[wx,lo,wz+1]],[0,0,1],.92,south+1,h);
   if(h>north)addSide((lo,hi)=>[[wx,lo,wz],[wx,hi,wz],[wx+1,hi,wz],[wx+1,lo,wz]],[0,0,-1],.92,north+1,h);
   const y=top+.004;
   if(h>east)addEdge(wx+1,wz,wx+1,wz+1,y);
   if(h>west)addEdge(wx,wz,wx,wz+1,y);
   if(h>south)addEdge(wx,wz+1,wx+1,wz+1,y);
   if(h>north)addEdge(wx,wz,wx+1,wz,y);
  }
  const posArr=new Float32Array(positions);
  const skyArr=new Float32Array(posArr.length/3);
  skyArr.fill(1);
  const edgeArr=new Float32Array(edgePositions);
  const edgeSkyArr=new Float32Array(edgeArr.length/3);
  edgeSkyArr.fill(1);
  const result={
   id,cx,cz,
   positions:posArr,
   normals:new Float32Array(normals),
   colors:new Float32Array(cols),
   skyLights:skyArr,
   indices:new Uint32Array(indices),
   edgePositions:edgeArr,
   edgeSkyLights:edgeSkyArr
  };
  self.postMessage(result,[result.positions.buffer,result.normals.buffer,result.colors.buffer,result.skyLights.buffer,result.indices.buffer,result.edgePositions.buffer,result.edgeSkyLights.buffer]);
 }catch(error){
  self.postMessage({id,cx,cz,error:String(error&&error.message||error)});
 }
};