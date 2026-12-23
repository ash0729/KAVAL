// The night map: Tamil Nadu as rows of dots, the way a kolam starts, seen from a low height.
// A patrol drives the state and its headlight follows the pointer. Posts are districts, and taller means more complaints.
const PLACE=Kaval.PLACE
const COAST=[[80.3,13.5],[80.33,13.1],[80.2,12.6],[79.95,12.15],[79.83,11.9],[79.77,11.6],[79.85,11.15],[79.86,10.75],[79.87,10.3],[79.45,10.3],[79.25,10.1],[79.1,9.75],[78.95,9.45],[79.2,9.28],[79.32,9.2],[78.75,9.22],[78.4,9.08],[78.18,8.8],[78.13,8.5],[77.85,8.2],[77.55,8.06],[77.2,8.27],[77.1,8.45],[77.28,8.75],[77.18,9],[77.3,9.4],[77.2,9.6],[77.17,9.9],[77.25,10.15],[77.12,10.33],[76.85,10.3],[76.9,10.75],[76.73,11],[76.62,11.2],[76.4,11.35],[76.25,11.5],[76.6,11.75],[77,11.78],[77.4,11.75],[77.65,11.95],[77.75,12.15],[77.5,12.4],[77.65,12.65],[77.83,12.75],[78.2,12.7],[78.4,12.6],[78.6,12.95],[78.9,13.05],[79.2,13.15],[79.45,13.3],[79.6,13.17],[79.9,13.35],[80.05,13.5]],SHORE=21
const XY=([lon,lat])=>[(lon-76)*108+14,(13.72-lat)*108],EDGE=COAST.map(XY)
const inside=(x,y)=>{let on=false;for(let i=0,j=EDGE.length-1;i<EDGE.length;j=i++){const [a,b]=EDGE[i],[c,d]=EDGE[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)on=!on}return on}
// Distance to the sea side of the border, for the waves.
const shoreAt=(x,y)=>{let best=1e9;for(let i=0;i<SHORE-1;i++){const [a,b]=EDGE[i],[c,d]=EDGE[i+1],t=clamp(((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2));best=Math.min(best,Math.hypot(x-a-t*(c-a),y-b-t*(d-b)))}return best}
let ground=null
function dots(){
 if(ground)return ground
 const land=[[],[],[]],sea=[[],[],[]],keep=(list,n,m,dot)=>{list[0].push(dot);if(!((n+m)%2))list[1].push(dot);if(!(n%2)&&!(m%2))list[2].push(dot)}
 for(let y=6,n=0;y<616;y+=8.6,n++)for(let x=(n%2)*5,m=0;x<610;x+=10,m++){
  if(inside(x,y))keep(land,n,m,[x,y]);else if(x>118){const d=shoreAt(x,y);if(d<104&&(x>EDGE[SHORE-1][0]-20||y>560)&&!(x<440&&y<330))keep(sea,n,m,[x,y,d])}
 }
 return ground={land,sea}
}
const ROUTE=['Chennai','Kancheepuram','Vellore','Tiruvannamalai','Villupuram','Cuddalore','Mayiladuthurai','Nagapattinam','Thanjavur','Tiruchirappalli','Pudukkottai','Sivaganga','Ramanathapuram','Thoothukudi','Kanniyakumari','Tirunelveli','Tenkasi','Virudhunagar','Madurai','Theni','Dindigul','Karur','Tiruppur','Coimbatore','Nilgiris','Erode','Namakkal','Salem','Dharmapuri','Krishnagiri','Ranipet'].filter(d=>PLACE[d]).map(d=>XY(PLACE[d]))
// Round dots painted once and copied, from unlit green to full headlight.
let lamps=null
function lampSet(){
 if(lamps)return lamps
 const make=(rgb,a)=>{const k=document.createElement('canvas');k.width=k.height=24;const c=k.getContext('2d');c.fillStyle=`rgba(${rgb.map(Math.round).join()},${a})`;c.beginPath();c.arc(12,12,11,0,7);c.fill();return k},from=[66,140,110],to=[255,238,176]
 return lamps={land:Array.from({length:14},(_,i)=>{const t=i/13;return make(from.map((v,j)=>mix(v,to[j],Math.min(1,t*1.25))),mix(.5,1,t))}),sea:Array.from({length:8},(_,i)=>make([112,190,176],mix(.05,.6,i/7)))}
}
// host: the box the map lives in. seat: where the middle of the state sits and how large it is, for a width and height.
function nightMap(host,{seat,label=()=>'',pick=null,quietMap=false}={}){
 host.innerHTML='<canvas aria-hidden="true"></canvas><div class="posts" aria-hidden="true"></div>'
 const canvas=host.firstChild,names=host.lastChild,{land,sea}=dots(),L=lampSet(),posts=new Map
 let arcs=[],hub='',cam={yaw:-.5,pitch:.2},aim=null,point=null,car={i:0,t:0,x:ROUTE[0][0],y:ROUTE[0][1],a:1.6},beam=1.6,W=0,H=0,X0=0,Y0=0,S=1,tilt=0,born=0
 const FAR=1500
 let cy=0,sy=0,cp=0,sp=0
 const set=()=>{cy=Math.cos(cam.yaw);sy=Math.sin(cam.yaw);cp=Math.cos(cam.pitch);sp=Math.sin(cam.pitch)}
 const see=(x,y,z=0)=>{const a=x-262,b=y-316,u=a*cy-b*sy,v=a*sy+b*cy,k=S*FAR/(FAR-v*sp-z*cp);return [X0+u*k,Y0+(v*cp-z*sp)*k,k]}
 const spotOf=(px,py)=>{const a=px-X0,b=py-Y0,v=b*FAR/(S*FAR*cp+b*sp),k=S*FAR/(FAR-v*sp),u=a/k;return [u*cy+v*sy+262,-u*sy+v*cy+316]}
 function draw(c,w,h,time,step,plain=0){
  const fat=[1,1.3,1.75][plain]
  W=w;H=h;const s=seat(w,h);born=Math.min(born+step,9);const rise=calm()?1:easeOut(clamp(born/2)),sway=calm()?0:Math.sin(time*.13)*.045
  X0=s.x;Y0=s.y-tilt*40;S=s.size/620*mix(.8,1,rise)*(1+tilt*.18)
  const px=point?(point[0]/w-.5):0,py=point?(point[1]/h-.5):0,to={yaw:mix(-1.15,-.42,rise)+sway+px*.12+tilt*.34,pitch:mix(.15,.94,rise)-tilt*.42+py*-.05},k=calm()?1:Math.min(1,step*5);cam.yaw=mix(cam.yaw,to.yaw,k);cam.pitch=mix(cam.pitch,to.pitch,k);set()
  c.clearRect(0,0,w,h)
  // The patrol follows the road from town to town.
  if(!calm()){let go=step*46;while(go>0){const [x,y]=ROUTE[(car.i+1)%ROUTE.length],d=Math.hypot(x-car.x,y-car.y);if(d<go){car.x=x;car.y=y;car.i=(car.i+1)%ROUTE.length;go-=d}else{car.x+=(x-car.x)/d*go;car.y+=(y-car.y)/d*go;let t=Math.atan2(y-car.y,x-car.x)-car.a;t=Math.atan2(Math.sin(t),Math.cos(t));car.a+=t*Math.min(1,step*2.6);go=0}}}
  aim=point&&spotOf(...point);{let t=(aim?Math.atan2(aim[1]-car.y,aim[0]-car.x):car.a)-beam;t=Math.atan2(Math.sin(t),Math.cos(t));beam+=t*Math.min(1,step*5)}
  const bx=Math.cos(beam),by=Math.sin(beam),reach=aim?Math.max(150,Math.min(330,Math.hypot(aim[0]-car.x,aim[1]-car.y)+60)):190
  const light=(x,y)=>{const a=x-car.x,b=y-car.y,d=Math.hypot(a,b);let v=d<16?.8:0;if(d<reach){const f=(a*bx+b*by)/(d||1);if(f>.8)v=Math.max(v,clamp((f-.8)/.12)*(1-d/reach)**.55)}if(aim){const q=Math.hypot(x-aim[0],y-aim[1]);if(q<64)v=Math.max(v,(1-q/64)*.95)}return v}
  const wave=(1.1-rise)*900
  for(const [x,y,d] of sea[plain]){const b=.5+.5*Math.sin(d*.13-time*1.5+Math.sin(y*.03)*1.4),f=(1-d/104)*rise;if(f<.05)continue;const [a,q,k]=see(x,y),r=1.35*fat*k,n=clamp((b*.75*f+light(x,y)*.6)*7.99,0,7)|0;c.drawImage(L.sea[n],a-r,q-r,r*2,r*2)}
  for(const [x,y] of land[plain]){
   const late=clamp((Math.hypot(x-300,y-300)-1000+wave)/260),z=late*260;if(late>=1)continue
   const [a,q,k]=see(x,y,z);if(a<-9||a>w+9||q<-9||q>h+9)continue
   const v=light(x,y),r=(1.75+v*1.05)*fat*k;c.globalAlpha=1-late;c.drawImage(L.land[clamp(v*13.99,0,13)|0],a-r,q-r,r*2,r*2)
  }
  c.globalAlpha=1
  // Lines between districts that hold parts of the same scam. They stand up like wires, and a pulse runs along each.
  c.lineCap='round'
  for(const [i,arc] of arcs.entries()){
   arc.on=calm()?1:Math.min(1,arc.on+step/(.9+arc.far/500)*(born>1.5?1:0));const p=easeBoth(arc.on);if(!p)continue
   const at=t=>see(mix(arc.a[0],arc.b[0],t),mix(arc.a[1],arc.b[1],t),4*arc.high*t*(1-t)+mix(arc.za,arc.zb,t)),N=30
   c.strokeStyle='rgba(255,200,18,.72)';c.lineWidth=1.5;c.beginPath();for(let j=0;j<=N*p;j++){const [x,y]=at(j/N);j?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()
   if(arc.on===1&&!calm())for(let j=0;j<9;j++){const f=((time*.24+i*.173)%1.25)-j*.014;if(f<0||f>1)continue;const [x,y,k]=at(f);c.fillStyle=`rgba(255,250,224,${.95-j*.1})`;c.beginPath();c.arc(x,y,(2.7-j*.22)*k,0,7);c.fill()}
  }
  for(const p of [...posts.values()].sort((a,b)=>a.depth-b.depth)){
   const go=calm()?1:Math.min(1,step*7);p.h=mix(p.h,p.to*(born>1||calm()?1:0),go);p.warm=mix(p.warm,p.kind?1:0,go)
   const [x,y,k]=see(p.x,p.y),[tx,ty]=see(p.x,p.y,p.h);p.depth=y;p.el.style.transform=`translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px)`;p.el.style.opacity=clamp(p.h/8)
   if(p.h<.6)continue
   const lit=light(p.x,p.y),big=(p.kind==='hub'?5.4:p.kind?4.5:3.5)*k,g=c.createLinearGradient(x,y,tx,ty),tone=p.kind?'255,200,18':'150,214,188';g.addColorStop(0,`rgba(${tone},.05)`);g.addColorStop(1,`rgba(${tone},${.75+lit*.25})`)
   c.strokeStyle=g;c.lineWidth=big*1.05;c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty);c.stroke()
   c.strokeStyle=`rgba(${tone},.45)`;c.lineWidth=1;c.beginPath();c.ellipse(x,y,big*1.9,big*1.9*cp,0,0,7);c.stroke()
   if(p.kind==='hub'&&!calm()){const f=(time*.5)%1;c.strokeStyle=`rgba(255,200,18,${(1-f)*.7})`;c.lineWidth=1.6;c.beginPath();c.ellipse(x,y,big*(2+f*7),big*(2+f*7)*cp,0,0,7);c.stroke()}
   c.fillStyle=p.kind==='hub'?'#fff':p.kind?'#ffd23d':lit>.4?'#f1fff8':'#a9dcc6';c.beginPath();c.arc(tx,ty,big*.95,0,7);c.fill()
  }
  if(!calm()){const [x,y,k]=see(car.x,car.y);c.fillStyle='#fff';c.beginPath();c.arc(x,y,2.6*k,0,7);c.fill()}
 }
 // Names: the busiest first, and a name that would cover another one is left out.
 let named=0
 function name(){
  if(!W)return void(named=setTimeout(name,120))
  const keep={...cam},s=seat(W,H);cam={yaw:-.42,pitch:.94};X0=s.x;Y0=s.y;S=s.size/620;set();const boxes=[],top=[...posts.values()].filter(p=>p.to)
  for(const p of top){const [x,y]=see(p.x,p.y,p.to);p.at=[x,y];boxes.push([x-7,y-7,x+7,y+7,p.name])}
  for(const p of top.sort((a,b)=>b.rank-a.rank)){
   const w=p.name.length*7.6+12;p.el.classList.remove('named','left');if(!p.kind&&p.rank<4)continue
   for(const left of [false,true]){const x=left?p.at[0]-w-10:p.at[0]+10,b=[x,p.at[1]-11,x+w,p.at[1]+11];if(b[0]<4||b[2]>W-4||boxes.some(o=>o[4]!==p.name&&o[0]<b[2]&&o[2]>b[0]&&o[1]<b[3]&&o[3]>b[1]))continue;boxes.push([...b,p.name+' name']);p.el.classList.add('named');p.el.classList.toggle('left',left);break}
  }
  cam=keep;set()
 }
 function show({count,here={},lines=[],start=''}){
  hub=start
  for(const p of posts.values())if(!count[p.name]){p.to=0;p.kind='';p.el.className='d'}
  for(const [d,n] of Object.entries(count)){
   if(!PLACE[d])continue
   let p=posts.get(d)
   if(!p){const [x,y]=XY(PLACE[d]),el=document.createElement(pick?'button':'span');el.className='d';el.dataset.d=d;if(pick){el.tabIndex=-1;el.onclick=()=>pick(d)}names.append(el);p={name:d,x,y,h:0,warm:0,depth:y,el};posts.set(d,p)}
   p.kind=d===hub&&here[d]?'hub':here[d]?'on':'';p.to=10+Math.sqrt(n)*17;p.rank=(p.kind==='hub'?1e3:p.kind?100:0)+n;p.el.className='d '+(p.kind==='hub'?'hub on':p.kind);p.el.innerHTML=`<b>${e(d)}</b><small>${e(label(d,n,here[d]||0))}</small>`
  }
  const old=new Map(arcs.map(a=>[a.id,a]));arcs=lines.filter(([a,b])=>PLACE[a]&&PLACE[b]&&a!==b).map(([a,b])=>{const A=XY(PLACE[a]),B=XY(PLACE[b]),far=Math.hypot(A[0]-B[0],A[1]-B[1]),id=a+'>'+b;return {id,a:A,b:B,far,high:20+far*.3,za:posts.get(a)?.to||0,zb:posts.get(b)?.to||0,on:old.get(id)?.on||0}})
  clearTimeout(named);name();if(calm())run.kick()
 }
 const run=animate(canvas,draw),area=host.closest('[data-light]')||host
 if(!quietMap){area.addEventListener('pointermove',ev=>{if(ev.pointerType==='touch')return;const r=canvas.getBoundingClientRect();point=[ev.clientX-r.left,ev.clientY-r.top]});area.addEventListener('pointerleave',()=>{point=null})}
 let sized=0;new ResizeObserver(()=>{clearTimeout(sized);sized=setTimeout(name,150)}).observe(canvas)
 return {show,tip:t=>{tilt=t},end:run.end}
}
