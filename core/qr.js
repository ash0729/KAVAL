// Reads a QR code from a small grey picture, so a payment code on a web page shows where the money would go.
// Classic script with no dependencies. The picture is only measured here, never opened as a link.
(function(root){
const K=root.Kaval
// Check bytes in each block and number of blocks, for sizes 1 to 40 (ISO/IEC 18004). Order: L, M, Q, H.
const EACH=['7 10 15 20 26 18 20 24 30 18 20 24 26 30 22 24 28 30 28 28 28 28 30 30 26 28 30 30 30 30 30 30 30 30 30 30 30 30 30 30','10 16 26 18 24 16 18 22 22 26 30 22 22 24 24 28 28 26 26 26 26 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28','13 22 18 26 18 24 18 22 20 24 28 26 24 20 30 24 28 28 26 30 28 30 30 30 30 28 30 30 30 30 30 30 30 30 30 30 30 30 30 30','17 28 22 16 22 28 26 26 24 28 24 28 22 24 24 30 28 28 26 28 30 24 30 30 30 30 30 30 30 30 30 30 30 30 30 30 30 30 30 30'].map(s=>s.split(' ').map(Number))
const BLOCKS=['1 1 1 1 1 2 2 2 2 4 4 4 4 4 6 6 6 6 7 8 8 9 9 10 12 12 12 13 14 15 16 17 18 19 19 20 21 22 24 25','1 1 1 2 2 4 4 4 5 5 5 8 9 9 10 10 11 13 14 16 17 17 18 20 21 23 25 26 28 29 31 33 35 37 38 40 43 45 47 49','1 1 2 2 4 4 6 6 8 8 8 10 12 16 12 17 16 18 21 20 23 23 25 27 29 34 34 35 38 40 43 45 48 51 53 56 59 62 65 68','1 1 2 4 4 4 5 6 8 8 11 11 16 16 18 16 19 21 25 25 25 34 30 32 35 37 40 42 45 48 51 54 57 60 63 66 70 74 77 81'].map(s=>s.split(' ').map(Number))
const MASKS=[(x,y)=>(x+y)%2,(x,y)=>y%2,x=>x%3,(x,y)=>(x+y)%3,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2]
// The number system the check bytes use.
const EXP=[],LOG=[];for(let i=0,x=1;i<255;i++){EXP[i]=EXP[i+255]=x;LOG[x]=i;x<<=1;if(x>255)x^=0x11d}
const mul=(a,b)=>a&&b?EXP[LOG[a]+LOG[b]]:0,div=(a,b)=>a?EXP[LOG[a]+255-LOG[b]]:0,at=(p,x)=>p.reduceRight((s,c)=>mul(s,x)^c,0)
// Repairs a block in place. Returns false when too much of it is damaged.
function repair(block,check){
 const n=block.length,synd=Array.from({length:check},(_,i)=>block.reduce((s,c)=>mul(s,EXP[i])^c,0));if(synd.every(s=>!s))return true
 let loc=[1],old=[1],len=0,gap=1,b=1
 for(let i=0;i<check;i++){
  let d=synd[i];for(let j=1;j<=len;j++)d^=mul(loc[j]||0,synd[i-j])
  if(!d){gap++;continue}
  const keep=[...loc],f=div(d,b);old.forEach((c,j)=>{loc[j+gap]=(loc[j+gap]||0)^mul(f,c)});for(let j=0;j<loc.length;j++)loc[j]||=0
  if(2*len<=i){len=i+1-len;old=keep;b=d;gap=1}else gap++
 }
 if(len*2>check)return false
 const omega=Array.from({length:check},(_,i)=>{let s=0;for(let j=0;j<=i&&j<loc.length;j++)s^=mul(loc[j],synd[i-j]);return s}),slope=loc.map((c,i)=>i%2?c:0).slice(1);let found=0
 for(let i=0;i<n;i++){const back=EXP[(255-i)%255];if(at(loc,back))continue;found++;block[n-1-i]^=mul(EXP[i%255],div(at(omega,back),at(slope,back)||1))}
 return found===len&&synd.every((_,i)=>!block.reduce((s,c)=>mul(s,EXP[i])^c,0))
}
// ---- Finding the three corner squares ----
function corners(dark,w,h){
 const hits=[],near=(a,b,t)=>Math.abs(a-b)<=t
 const fits=r=>{const u=(r[0]+r[1]+r[2]+r[3]+r[4])/7;return u>=1&&near(r[0],u,u*.6+.4)&&near(r[1],u,u*.6+.4)&&near(r[2],3*u,u+.6)&&near(r[3],u,u*.6+.4)&&near(r[4],u,u*.6+.4)?u:0}
 const across=(x,y,dx,dy)=>{ // widths of the five stripes through one point
  const r=[0,0,0,0,0],go=(s,k)=>{let i=s>0?1:0,part=2;for(;;i++){const X=x+dx*i*s,Y=y+dy*i*s,on=X>=0&&Y>=0&&X<w&&Y<h?dark[Y*w+X]:-1;if(on<0)return part===2+2*k;const want=part%2===0;if(!!on!==want){if(part===2+2*k)return true;part+=k}r[part]++}}
  return go(-1,-1)&&go(1,1)?r:null
 }
 for(let y=0;y<h;y++)for(let x=0,runs=[],from=0;x<=w;x++){
  if(x<w&&x&&dark[y*w+x]===dark[y*w+x-1])continue
  if(!x)continue
  runs.push(x-from);from=x;if(runs.length>5)runs.shift()
  if(!dark[y*w+x-1]||runs.length<5||!fits(runs))continue
  const cx=Math.round(x-runs[4]-runs[3]-runs[2]/2-.5),v=across(cx,y,0,1);if(!v||!fits(v))continue
  let up=0;while(y-up>=0&&dark[(y-up)*w+cx])up++;const cy=y-up+v[2]/2+.5,u=(fits(runs)+fits(v))/2,X=x-runs[4]-runs[3]-runs[2]/2
  const old=hits.find(p=>near(p.x,X,u*2)&&near(p.y,cy,u*2));if(old){old.n++;old.x+=(X-old.x)/old.n;old.y+=(cy-old.y)/old.n;old.u+=(u-old.u)/old.n}else hits.push({x:X,y:cy,u,n:1})
 }
 return hits.filter(p=>p.n>1).sort((a,b)=>b.n-a.n).slice(0,8)
}
// Three corners in order: top left, top right, bottom left. They make a right angle with two equal sides.
function threes(c){
 const out=[],d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
 for(const a of c)for(const b of c)for(const e of c){
  if(a===b||a===e||b===e)continue
  const p=d(a,b),q=d(a,e),turn=(b.x-a.x)*(e.y-a.y)-(b.y-a.y)*(e.x-a.x),u=(a.u+b.u+e.u)/3
  if(turn<=0||Math.abs(p-q)>p*.12||Math.abs(d(b,e)-Math.hypot(p,q))>p*.12||Math.max(a.u,b.u,e.u)>u*1.4)continue
  out.push({a,b,e,u,side:(p+q)/2,odd:Math.abs(p-q)/p+Math.abs(d(b,e)-Math.hypot(p,q))/p})
 }
 return out.sort((x,y)=>x.odd-y.odd).slice(0,6)
}
const spread=(v,size)=>{if(v<2)return [];const n=Math.floor(v/7)+2,step=v===32?26:Math.ceil((v*4+4)/(n*2-2))*2,out=[6];for(let i=n-2,p=size-7;i>=0;i--,p-=step)out.splice(1,0,p);return out}
function own(v,size){ // squares that hold no data
 const f=new Uint8Array(size*size),box=(x,y,w,h)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)f[j*size+i]=1}
 box(0,0,9,9);box(size-8,0,8,9);box(0,size-8,9,8);box(6,0,1,size);box(0,6,size,1)
 const p=spread(v,size),z=p.length-1;p.forEach((x,i)=>p.forEach((y,j)=>{if(!(i===0&&j===0||i===0&&j===z||i===z&&j===0))box(x-2,y-2,5,5)}))
 if(v>6){box(size-11,0,3,6);box(0,size-11,6,3)}
 return f
}
const FORMATS=Array.from({length:32},(_,d)=>{let r=d;for(let i=0;i<10;i++)r=r<<1^(r>>9)*0x537;return (d<<10|r)^0x5412})
function letters(bytes,v){
 let p=0;const bits=n=>{let r=0;while(n--){r=r<<1|(p<bytes.length*8?bytes[p>>3]>>(7-p%8)&1:0);p++}return r},left=()=>bytes.length*8-p,size=v<10?0:v<27?1:2,raw=[];let text=''
 const flush=()=>{if(raw.length){text+=new TextDecoder().decode(new Uint8Array(raw));raw.length=0}},SIGNS='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:'
 while(left()>=4){
  const mode=bits(4);if(!mode)break
  if(mode===7){if(bits(1))bits(bits(1)?22:15);else bits(7);continue}
  if(mode===3){bits(16);continue}
  if(mode===5||mode===9){if(mode===9)bits(8);continue}
  let n
  if(mode===4){n=bits([8,16,16][size]);if(n*8>left())return null;while(n--)raw.push(bits(8))}
  else if(mode===2){flush();n=bits([9,11,13][size]);for(;n>1;n-=2){const c=bits(11);text+=SIGNS[Math.floor(c/45)]+SIGNS[c%45]}if(n)text+=SIGNS[bits(6)]}
  else if(mode===1){flush();n=bits([10,12,14][size]);for(;n>2;n-=3)text+=String(bits(10)).padStart(3,'0');if(n===2)text+=String(bits(7)).padStart(2,'0');else if(n)text+=bits(4)}
  else return null
 }
 flush();return text
}
function readGrid(cell,size){
 const v=(size-17)/4,g=(x,y)=>cell[y*size+x];let a=0,b=0
 for(let i=0;i<=5;i++)a|=g(8,i)<<i;a|=g(8,7)<<6|g(8,8)<<7|g(7,8)<<8;for(let i=9;i<15;i++)a|=g(14-i,8)<<i
 for(let i=0;i<8;i++)b|=g(size-1-i,8)<<i;for(let i=8;i<15;i++)b|=g(8,size-15+i)<<i
 const far=(x,y)=>{let n=0;for(let z=x^y;z;z&=z-1)n++;return n},best=FORMATS.map((f,d)=>[Math.min(far(f,a),far(f,b)),d]).sort((x,y)=>x[0]-y[0])[0];if(best[0]>3)return null
 const level=[1,0,3,2][best[1]>>3],mask=MASKS[best[1]&7],skip=own(v,size),all=[];let byte=0,n=0
 for(let right=size-1,up=true;right>=1;right-=2,up=!up){if(right===6)right=5;for(let i=0;i<size;i++)for(let j=0;j<2;j++){const x=right-j,y=up?size-1-i:i;if(skip[y*size+x])continue;byte=byte<<1|(g(x,y)^(mask(x,y)===0?1:0));if(++n===8){all.push(byte);byte=n=0}}}
 const blocks=BLOCKS[level][v-1],check=EACH[level][v-1],short=Math.floor(all.length/blocks),longs=all.length%blocks,parts=Array.from({length:blocks},()=>[]);let k=0
 for(let i=0;i<=short-check;i++)for(let j=0;j<blocks;j++)if(i<short-check||j>=blocks-longs)parts[j].push(all[k++])
 for(let i=0;i<check;i++)for(let j=0;j<blocks;j++)parts[j].push(all[k++])
 const out=[];for(const p of parts){if(!repair(p,check))return null;out.push(...p.slice(0,-check))}
 return letters(out,v)
}
// picture: {w,h,data} with one byte of grey for each dot, written as base64. Returns the words in the code, '' when there is a code
// that cannot be read, and null when there is no code at all.
function readQR(picture){
 const {w,h}=picture,raw=typeof picture.data==='string'?Uint8Array.from(atob(picture.data),c=>c.charCodeAt(0)):picture.data;if(!w||!h||raw.length<w*h)return null
 let low=255,high=0;for(const v of raw){if(v<low)low=v;if(v>high)high=v}
 if(high-low<60)return null
 let seen=false
 for(const cut of [.5,.35,.65])for(const flip of [false,true]){
  const dark=new Uint8Array(w*h),line=low+(high-low)*cut;for(let i=0;i<dark.length;i++)dark[i]=raw[i]<line!==flip?1:0
  for(const t of threes(corners(dark,w,h))){
   seen=true
   const guess=Math.round((t.side/t.u+7-17)/4)
   for(const v of [guess,guess+1,guess-1]){
    if(v<1||v>40)continue
    const size=17+4*v,far=size-7,cell=new Uint8Array(size*size);let ok=true
    for(let y=0;y<size&&ok;y++)for(let x=0;x<size;x++){const i=(x-3)/far,j=(y-3)/far,X=Math.floor(t.a.x+(t.b.x-t.a.x)*i+(t.e.x-t.a.x)*j),Y=Math.floor(t.a.y+(t.b.y-t.a.y)*i+(t.e.y-t.a.y)*j);if(X<0||Y<0||X>=w||Y>=h){ok=false;break}cell[y*size+x]=dark[Y*w+X]}
    const said=ok?readGrid(cell,size):null;if(said)return said
   }
  }
 }
 return seen?'':null
}
Object.assign(K,{readQR,readCodes:list=>list.map(readQR)})
})(globalThis)
