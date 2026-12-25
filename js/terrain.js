// Procedural terrain generation. Kept independent from rendering and input code.
function hash(x,z){let n=Math.sin(x*127.1+z*311.7+19.19)*43758.5453;return n-Math.floor(n)}
function smooth(t){return t*t*(3-2*t)}
function noise(x,z){let ix=Math.floor(x),iz=Math.floor(z),fx=smooth(x-ix),fz=smooth(z-iz);let a=hash(ix,iz),b=hash(ix+1,iz),c=hash(ix,iz+1),d=hash(ix+1,iz+1);return (a+(b-a)*fx)*(1-fz)+(c+(d-c)*fx)*fz}
// Mostly level, naturally rolling grassland (Y=58..70) with very occasional broad mountain ranges.
const terrainHeightCache=new Map();
function height(x,z){
 const cacheable=Number.isInteger(x)&&Number.isInteger(z),cacheKey=cacheable?x+','+z:null;
 if(cacheable&&terrainHeightCache.has(cacheKey))return terrainHeightCache.get(cacheKey);
 const broad=noise(x*.012+120,z*.012-70);
 const rolling=noise(x*.032-45,z*.032+90);
 const detail=noise(x*.095+30,z*.095-20);
 const mountainField=noise(x*.0035+310,z*.0035-190);
 const ridge=1-Math.abs(noise(x*.018-45,z*.018+90)*2-1);
 const normalTerrain=64+(broad-.5)*7+(rolling-.5)*4+(detail-.5)*1.5;
 const rareMountain=smooth(Math.max(0,Math.min(1,(mountainField-.91)*11)));
 const elevation=Math.max(58,Math.min(128,Math.floor(normalTerrain+rareMountain*(20+ridge*44))));
 if(cacheable){
  terrainHeightCache.set(cacheKey,elevation);
  if(terrainHeightCache.size>32768)terrainHeightCache.delete(terrainHeightCache.keys().next().value);
 }
 return elevation;
}
function biome(x,z,h){return 'grass'}

export {hash,smooth,noise,height,biome};
