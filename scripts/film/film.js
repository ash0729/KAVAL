// The film. seek(t) draws the picture at second t. Nothing depends on the clock, so any picture can be made at any time.
const $=id=>document.getElementById(id),D=window.DATA,FPS=30
const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,pr=(t,a,d)=>cl((t-a)/d),mix=(a,b,p)=>a+(b-a)*p
const eo=p=>1-(1-p)**3,ei=p=>p**3,io=p=>p<.5?4*p**3:1-(-2*p+2)**3/2,spr=p=>p>=1?1:1-Math.exp(-6.2*p)*Math.cos(p*10.5)
const css=(el,o)=>{for(const k in o)el.style[k]=o[k]}
const SAY=Object.fromEntries(D.says.map(s=>[s.id,s]))
const word=(id,w,n=1)=>{const s=SAY[id],h=s.words.filter(x=>x[1].toLowerCase().startsWith(w));if(h.length<n)throw Error('no word '+id+' '+w);return s.at+h[n-1][0]}
const back=$('back').getContext('2d'),screen=$('screen').getContext('2d'),roadc=$('road').getContext('2d');screen.imageSmoothingEnabled=true;screen.imageSmoothingQuality='high'
// ---- Pictures of the app ----
const pics=new Map()
function pic(clip,n){const k=clip+'/'+n;let p=pics.get(k);if(!p){const i=new Image();i.src=`${D.folder}/${clip}/${String(n).padStart(5,'0')}.jpg`;p=i.decode().then(()=>i);pics.set(k,p);if(pics.size>14)pics.delete(pics.keys().next().value)}return p}
// ---- The night behind everything ----
const DOTS=[];for(let y=14,n=0;y<1050;y+=30,n++)for(let x=n%2?15:0;x<1920;x+=30)DOTS.push([x,y])
function night(t,glow=1){
 const g=back.createLinearGradient(0,0,0,1080);g.addColorStop(0,'#063527');g.addColorStop(.6,'#04241a');g.addColorStop(1,'#031a13');back.globalAlpha=1;back.fillStyle=g;back.fillRect(0,0,1920,1080)
 back.fillStyle='#8fd0b4';for(const [x,y] of DOTS){const v=Math.sin(x*.0042+y*.0061-t*.85)*.5+.5;back.globalAlpha=(.035+.12*v**4)*glow;back.beginPath();back.arc(x,y,2.1+1.2*v**4,0,7);back.fill()}back.globalAlpha=1
}
// ---- The road the signs stand on ----
function drive(t,a,speed=1){
 const H=560,c=back;c.save();c.globalAlpha=a
 const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#021711');g.addColorStop(1,'#0a5a41');c.fillStyle=g;c.fillRect(0,0,1920,H)
 for(let i=0;i<90;i++){const x=(i*733%1920),y=(i*389%430);c.globalAlpha=a*(.2+.5*((i*37%100)/100));c.fillStyle='#d9f2e7';c.beginPath();c.arc(x,y,1.2+(i%3)*.5,0,7);c.fill()}c.globalAlpha=a
 c.fillStyle='#063324';c.beginPath();c.moveTo(0,H);for(let x=0;x<=1920;x+=20)c.lineTo(x,H-26-26*Math.sin(x*.004+1)-16*Math.sin(x*.011));c.lineTo(1920,H);c.fill()
 const e=c.createLinearGradient(0,H,0,1080);e.addColorStop(0,'#053d2b');e.addColorStop(1,'#02150f');c.fillStyle=e;c.fillRect(0,H,1920,520)
 const at=z=>H+520/z*1,half=z=>900/z // z: 1 is near, large is far
 c.fillStyle='#1b2220';c.beginPath();c.moveTo(960-half(1)*1.25,1080);c.lineTo(960-14,H);c.lineTo(960+14,H);c.lineTo(960+half(1)*1.25,1080);c.fill()
 const quad=(x,w,z1,z2,col)=>{const p=(z,s)=>[960+(x+s*w/2)*half(z)*1.25,at(z)];c.fillStyle=col;c.beginPath();c.moveTo(...p(z1,-1));c.lineTo(...p(z2,-1));c.lineTo(...p(z2,1));c.lineTo(...p(z1,1));c.fill()}
 quad(-.93,.024,.99,40,'#f3f6f4');quad(.93,.024,.99,40,'#f3f6f4')
 const off=(t*speed*3.4)%1.5;for(let i=26;i>=0;i--){const z=.55+i*1.5-off+.35;if(z+.7<.98)continue;quad(0,.035,Math.max(.98,z),z+.7,'#ffc812')}
 const far=(t*speed*3.4)%4;for(let i=12;i>=0;i--)for(const s of [-1,1]){const z=1+i*4-far;if(z<.9)continue;const x=960+s*half(z)*1.42,y=at(z),h=130/z;c.fillStyle='#dfe8e3';c.fillRect(x-5/z,y-h,10/z,h);c.fillStyle='#ffc812';c.fillRect(x-9/z,y-h,18/z,24/z)}
 c.restore()
}
const shade=a=>{back.globalAlpha=a;back.fillStyle='#04241a';back.fillRect(0,0,1920,1080);back.globalAlpha=1}
// ---- Scene: six steps ----
const ICON=[
 q=>{const p=eo(q);return [0,1,2,3,4,5].map(i=>`<rect x="16" y="${20+i*26}" width="${[104,84,112,74,98,88][i]}" height="13" rx="6" fill="${(i===1||i===4)&&p>(i+1)/6?'#ffc812':'#fff'}"/>`).join('')+`<g transform="translate(${mix(70,84,p)} ${mix(-6,92,p)})"><circle cx="34" cy="34" r="33" fill="rgba(207,228,218,.35)" stroke="#10201a" stroke-width="9"/><path d="M59 60l28 28" stroke="#10201a" stroke-width="14" stroke-linecap="round"/></g>`},
 q=>{const P=[[38,42],[150,34],[28,140],[156,146]],c=[95,92];return P.map((a,i)=>{const p=eo(pr(q,i*.16,.4));return `<path d="M${a[0]} ${a[1]}L${mix(a[0],c[0],p)} ${mix(a[1],c[1],p)}" stroke="#ffc812" stroke-width="7"/>`}).join('')+P.map(a=>`<circle cx="${a[0]}" cy="${a[1]}" r="21" fill="#fff"/>`).join('')+`<circle cx="95" cy="92" r="${29*spr(pr(q,.45,.5))}" fill="#ffc812"/>`},
 q=>{const a=[[26,34],[26,94],[26,154]],p=eo(pr(q,0,.5)),r=eo(pr(q,.5,.5));return a.map(([x,y])=>`<path d="M${x} ${y}L${mix(x,96,p)} ${mix(y,94,p)}" stroke="#ffc812" stroke-width="8"/><circle cx="${x}" cy="${y}" r="17" fill="#fff"/>`).join('')+`<path d="M96 94H${mix(96,150,r)}" stroke="#ffc812" stroke-width="8" stroke-dasharray="11 7"/><g transform="translate(96 94) scale(${.55+.45*spr(pr(q,.3,.5))})"><rect x="-37" y="-31" width="74" height="62" rx="10" fill="#ffc812"/><path d="M-37 -10H37" stroke="#10201a" stroke-width="10"/></g><g opacity="${r}"><circle cx="166" cy="94" r="19" fill="#fff"/><path d="M158 94h15M167 87l8 7-8 7" stroke="#00704d" stroke-width="5" fill="none"/></g>`},
 q=>{const a=spr(pr(q,0,.45)),b=eo(pr(q,.35,.45));return `<g transform="translate(66 40) scale(${a})"><path d="M-52-30H60a10 10 0 0 1 10 10V14a10 10 0 0 1-10 10H-24l-20 18V24h-8a10 10 0 0 1-10-10V-20a10 10 0 0 1 10-10z" fill="#fff"/><text x="4" y="13" text-anchor="middle" font-family="Bahnschrift" font-weight="700" font-size="46" fill="#00583f">?</text></g><g opacity="${b}" transform="translate(0 ${(1-b)*18})"><rect x="26" y="92" width="150" height="84" rx="10" fill="#fff"/><rect x="38" y="104" width="126" height="13" rx="4" fill="#c3d3cb"/><rect x="38" y="127" width="126" height="15" rx="4" fill="#ffc812"/><rect x="38" y="152" width="126" height="13" rx="4" fill="#c3d3cb"/></g>`},
 q=>`<circle cx="95" cy="52" r="33" fill="#171200"/><path d="M34 178c0-46 26-76 61-76s61 30 61 76z" fill="#171200"/><path d="M58 34h74l-8-20H66z" fill="#171200"/><g transform="translate(118 ${mix(150,84,spr(q))})"><path d="M0 0v96" stroke="#fff" stroke-width="7"/><path d="M0 2c22-12 34 12 58 0v40c-24 12-36-12-58 0z" fill="#b9241a"/></g>`,
 q=>{const p=pr(q,.2,.45),y=p<1?mix(6,64,ei(p)):mix(64,20,eo(pr(q,.65,.35)));return `<rect x="22" y="112" width="146" height="66" rx="8" fill="#fff"/>${p>=1?`<g transform="rotate(-8 95 146)"><rect x="46" y="124" width="98" height="42" rx="7" fill="none" stroke="#00704d" stroke-width="6"/><path d="M78 146l12 11 24-24" fill="none" stroke="#00704d" stroke-width="8"/></g>`:''}<g transform="translate(0 ${y-20})"><rect x="78" y="2" width="34" height="52" rx="15" fill="#171200"/><path d="M52 52h86v26H52z" fill="#171200"/></g>`}]
function car(c,x,y,k=1,t=0){c.save();c.translate(x,y+Math.sin(t*19)*.6*k);c.scale(k,k);c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(0,2,62,7,0,0,7);c.fill();c.fillStyle='#fff';c.beginPath();c.roundRect(-60,-34,120,28,9);c.fill();c.beginPath();c.moveTo(-36,-33);c.lineTo(-22,-56);c.lineTo(20,-56);c.lineTo(38,-33);c.fill();c.fillStyle='#0b2f22';c.beginPath();c.moveTo(-28,-35);c.lineTo(-18,-51);c.lineTo(-3,-51);c.lineTo(-3,-35);c.fill();c.beginPath();c.moveTo(3,-35);c.lineTo(3,-51);c.lineTo(17,-51);c.lineTo(29,-35);c.fill();c.fillStyle='#00704d';c.fillRect(-60,-24,120,7);c.fillStyle='#ffc812';c.fillRect(54,-28,7,8);const g=c.createLinearGradient(60,0,190,0);g.addColorStop(0,'rgba(255,226,130,.55)');g.addColorStop(1,'rgba(255,226,130,0)');c.fillStyle=g;c.beginPath();c.moveTo(60,-26);c.lineTo(190,-46);c.lineTo(190,4);c.lineTo(60,-18);c.fill();for(const w of [-34,34]){c.fillStyle='#0c1210';c.beginPath();c.arc(w,-5,12,0,7);c.fill();c.fillStyle='#9fb0a8';c.beginPath();c.arc(w,-5,5,0,7);c.fill()}c.restore()}
// ---- The app, filmed ----
const camAt=(m,u)=>{let c=[720,405,1];for(const [at,d,x,y,k] of m.cams){if(u<at)break;const p=io(cl((u-at)/d));c=[mix(c[0],x,p),mix(c[1],y,p),mix(c[2],k,p)]}return c}
const tagAt=(m,u)=>{let a=['',0,1e9];m.tags.forEach(([s,x],i)=>{if(s<=u)a=[x,s,m.tags[i+1]?.[0]??m.long]});if(a[0]==='split')a=['',0,1e9];return a}
const cutsOf=m=>m.tags.filter(x=>x[1].startsWith('cut')).map(x=>x[0])
async function shot(seg,u,alpha=1){
 const m=D.clips[seg.clip],f=cl(Math.floor(u*FPS+1e-4),0,Math.min(m.img.length-1,Math.round(seg.to*FPS)-1)),[cx,cy,k]=camAt(m,Math.min(u,seg.to)),im=await pic(seg.clip,m.img[f]),q=im.width/1440
 screen.globalAlpha=alpha;screen.drawImage(im,(cx-720/k)*q,(cy-405/k)*q,1440/k*q,810/k*q,0,0,1600,900)
 for(const c of cutsOf(m))if(u>=c&&u<c+.34&&f>0){const o=await pic(seg.clip,m.img[Math.max(0,Math.round(c*FPS)-1)]),p=io((u-c)/.34);screen.globalAlpha=1-p;screen.drawImage(o,0,0,o.width,o.height,-60*p,0,1600,900);screen.globalAlpha=1}
 screen.globalAlpha=1;return {m,f,cx,cy,k}
}
$('letter').innerHTML=`<div class="ln" id="l1" style="top:150px"><small>The real name</small>neithal-<span>i</span>nvest.example</div><div class="ln" id="l2" style="top:330px"><small>The name in the complaint</small>neithal-<span>l</span>nvest.example</div><div class="big" id="b1" style="left:430px;top:480px;background:#fff;color:#00583f">i<small>the letter i</small></div><div class="big" id="b2" style="left:840px;top:480px;background:var(--red)">l<small>a small L</small></div>`
async function app(t,seg,prev){
 const u=t-seg.at+seg.from,since=t-seg.at
 const soft=prev?.kind==='clip'&&since<.4;if(soft)await shot(prev,prev.to)
 const {m,f,cx,cy,k}=await shot(seg,u,soft?io(since/.4):1);const s=1600/1440*k,P=(x,y)=>[(x-cx)*s+800,(y-cy)*s+450]
 const [tag,from,to]=tagAt(m,Math.min(u,seg.to-.001))
 // Marks: a yellow frame that draws itself, with the rest of the screen a little darker.
 let hole='',box='',dim=0
 for(const r of m.marks){if(u<r.t||u>=r.to||r.t<seg.from-.001)continue;const a=pr(u,r.t,.4),z=1-pr(u,r.to-.2,.2),[x,y]=P(r.r[0],r.r[1]),w=r.r[2]*s,h=r.r[3]*s,L=2*(w+h),X=Math.max(4,x),Y=Math.max(4,y),Wd=Math.min(x+w,1596)-X,Hh=Math.min(y+h,896)-Y;if(Wd<8||Hh<8)continue
  dim=Math.max(dim,a*z);hole+=`<rect x="${X}" y="${Y}" width="${Wd}" height="${Hh}" rx="10" fill="#000"/>`
  for(const [c,sw] of [['rgba(4,36,26,.75)',10],[r.kind==='red'?'#b9241a':'#ffc812',r.kind==='red'?7:5.5]])box+=`<rect x="${X}" y="${Y}" width="${Wd}" height="${Hh}" rx="10" fill="none" stroke="${c}" stroke-width="${sw}" stroke-dasharray="${L}" stroke-dashoffset="${L*(1-io(a))}" opacity="${z}"/>`
  if(r.label){const lw=r.label.length*14.6+34,near=m.marks.some(o=>o!==r&&u>=o.t&&u<o.to&&o.r[1]<r.r[1]&&o.r[1]+o.r[3]>r.r[1]-46&&Math.abs(o.r[0]-r.r[0])<200),top=Y>62&&!near,lx=cl(X,6,1594-lw),ly=top?Y-52:Y+Hh+10,q=eo(pr(u,r.t+.18,.3));box+=`<g opacity="${q*z}" transform="translate(0 ${(1-q)*(top?12:-12)})"><rect x="${lx}" y="${ly}" width="${lw}" height="42" rx="8" fill="#ffc812"/><text x="${lx+lw/2}" y="${ly+30}" text-anchor="middle" font-family="Segoe UI" font-weight="600" font-size="26" fill="#1b1500">${r.label}</text></g>`}}
 $('over').innerHTML=dim?`<mask id="mk"><rect width="1600" height="900" fill="#fff"/>${hole}</mask><rect width="1600" height="900" fill="#04241a" opacity="${.3*dim}" mask="url(#mk)"/>${box}`:''
 // The cursor and its clicks
 const [px,py,show]=m.cur[f],[X,Y]=P(px,py);let down=0,rings='';for(const [c,a,b] of m.clicks){const v=u-c;if(v>=0&&v<.5){down=Math.max(down,1-pr(v,0,.16));const [x,y]=P(a,b),r=16+44*eo(v/.5);rings+=`<div class="tick" style="left:${x-r}px;top:${y-r}px;width:${2*r}px;height:${2*r}px;opacity:${1-v/.5}"></div>`}}
 $('ticks').innerHTML=rings;css($('cursor'),{opacity:show&&tag!=='letter'&&tag!=='later'?1:0,transform:`translate(${X}px,${Y}px) scale(${(1.05+.2*(k-1))*(1-.16*down)})`})
 // Things laid over the app
 const fade=(id,on,d=.35)=>{const a=on?eo(pr(u,from,d))*(1-pr(u,to-.3,.3)):0;css($(id),{display:a?'block':'none',opacity:a});return a}
 if(fade('letter',tag==='letter')){const i=word('w2','not')-.1,l=word('w2','small')-.15,on=eo(pr(t,word('w2','this')-.1,.4)),g=(v,c)=>`display:inline-block;color:${on>.5?c:'inherit'};background:rgba(255,200,18,${on});border-radius:12px;transform:scale(${1+.14*spr(pr(t,word('w2','letter')-.1,.6))*on})`
  for(const [n,d] of [['l1',.05],['l2',.2]]){const p=eo(pr(u,from+d,.5));css($(n),{opacity:p,transform:`translateY(${(1-p)*34}px)`})}$('l1').querySelector('span').style.cssText=g(1,'#1b1500');$('l2').querySelector('span').style.cssText=g(1,'#1b1500')
  for(const [n,at] of [['b1',i],['b2',l]]){const p=pr(t,at,.7);css($(n),{opacity:cl(p*4),transform:`scale(${.55+.45*spr(p)})`})}}
 if(fade('later',tag==='later',.3)){const p=io(pr(u,from+.1,to-from-.35));$('hand1').setAttribute('transform',`rotate(${p*720})`);$('hand2').setAttribute('transform',`rotate(${60+p*60})`)}
 fade('dig',tag==='dig');if(tag==='fast'){const s=D.took['https://onlinesbi.sbi/'];$('fast').textContent=`Speeded up. The real check took ${Math.round(s)} seconds.`}fade('fast',tag==='fast')
 $('dig').style.top='74px'
}
// ---- Chapter signs on the road ----
function sign(t,seg){
 const u=t-seg.at,L=seg.long,a=eo(pr(u,0,.35));night(t,1-a);drive(t,a,u<1.5?1:1+2.2*pr(u,1.5,.6))
 const k=u<.65?mix(.2,.93,eo(u/.65)):u<L-.62?mix(.93,1.05,(u-.65)/(L-1.27)):mix(1.05,4.2,ei((u-L+.62)/.62)),y=(k>1.05?-(k-1.05)*430:0)+mix(130,0,cl(k)),fadeOut=1-pr(u,L-.22,.2),G=$('gantry')
 G.querySelector('b').textContent=seg.n;G.querySelector('h2').textContent=seg.title;G.querySelector('p').textContent=seg.sub
 css(G,{display:'flex',opacity:cl(u*6)*fadeOut,transform:`translateY(${y}px) scale(${k})`});const b=1080
 for(const [id,s] of [['gp1',-1],['gp2',1]]){const x=960+s*560*k,top=430+y+150*k;css($(id),{display:'block',left:x-13*k+'px',width:26*k+'px',top:top+'px',height:Math.max(0,b+60-top)+'px',opacity:cl(u*6)*fadeOut})}
}
// ---- Captions, chapter name, and the road that shows how far the film is ----
function strip(t,seg){
 const c=D.caps.find(c=>t>=c.at&&t<c.to),el=$('cap').firstChild;let h='';if(c)h=c.words.map(([w,at])=>`<span style="opacity:${mix(.42,1,eo(pr(t,at-.06,.16)))}">${w.replace(/&/g,'&amp;')}</span>`).join(' ')
 el.innerHTML=h;el.style.opacity=c?Math.min(pr(t,c.at,.14),1-pr(t,c.to-.12,.12)):0
 const on=seg.chapter>0&&seg.name!=='end',ch=D.chapters[seg.chapter-1],w=$('where'),g=$('tag');css(w,{opacity:on&&seg.kind!=='sign'?1:0});css(g,{opacity:on&&seg.kind!=='sign'?1:0})
 if(ch){w.firstChild.textContent=ch.n;w.lastChild.textContent=seg.clip==='unknown'?'When it cannot tell':seg.clip==='bank'?'Check a real one':ch.title==='Question the records'?'The records':ch.title}
 const real=seg.clip==='bank';g.textContent=real?'Real website':'Invented practice data';css(g,real?{background:'#ffc812',color:'#1b1500',boxShadow:'none'}:{background:'transparent',color:'#cfe4da',boxShadow:'inset 0 0 0 2px rgba(207,228,218,.45)'})
 const r=roadc,p=t/D.long,X=20+p*1880;r.clearRect(0,0,1920,34);r.fillStyle='#161c1a';r.fillRect(0,6,1920,28);r.fillStyle='rgba(233,239,236,.5)';r.fillRect(0,6,1920,2)
 for(let x=14;x<1920;x+=44){r.fillStyle=x<X-30?'#ffc812':'rgba(255,200,18,.24)';r.fillRect(x,19,24,4)}
 for(const c of D.chapters){const x=20+c.at/D.long*1880;r.fillStyle=t>=c.at?'#fff':'#7d9489';r.fillRect(x-1.5,2,3,14);r.beginPath();r.roundRect(x-11,0,22,14,3);r.fill();r.fillStyle='#00583f';r.font='700 13px Bahnschrift';r.textAlign='center';r.fillText(c.n,x,11.5)}
 car(r,X,31,.42,t)
}
const SHOW={} // filled in by scenes.js
async function seek(t){
 let i=D.segs.findIndex(s=>t<s.at+s.long-1e-6);if(i<0)i=D.segs.length-1;const seg=D.segs[i],prev=D.segs[i-1],next=D.segs[i+1]
 for(const e of document.querySelectorAll('.sc'))e.style.display='none';for(const id of ['gantry','gp1','gp2'])$(id).style.display='none'
 const F=$('frame');css(F,{opacity:0,transform:'none'});$('over').innerHTML='';$('ticks').innerHTML='';for(const id of ['letter','later','fast','dig'])$(id).style.display='none'
 if(seg.kind==='scene'){const box=$('sc-'+seg.name);if(box)css(box,{display:'block',opacity:1});SHOW[seg.name](t,seg);if(seg.inside)leave(t,seg)
  if(prev?.kind==='clip'){const u=t-seg.at,d=.45;if(u<d){await shot(prev,prev.to);const p=eo(u/d);css(F,{opacity:1-p,transform:`scale(${seg.inside?1+.35*p:1-.08*p})`})}}}
 else if(seg.kind==='sign'){sign(t,seg);const u=t-seg.at
  if(u<.35&&prev?.kind==='clip'){await shot(prev,prev.to);css(F,{opacity:1-eo(u/.35),transform:`scale(${1-.1*eo(u/.35)})`})}
  const g=pr(u,seg.long-.62,.62);if(g>0&&next?.kind==='clip'){await shot(next,next.from);css(F,{opacity:cl(g*3),transform:`translateY(${(1-eo(g))*96}px) scale(${mix(.04,1,ei(g)*.35+eo(g)*.65)})`})}
  $('cursor').style.opacity=0}
 else{night(t);css(F,{opacity:prev?.kind==='scene'?eo(pr(t,seg.at,.35)):1,transform:prev?.kind==='scene'?`scale(${mix(.94,1,eo(pr(t,seg.at,.45)))})`:'none'});await app(t,seg,prev)}
 if(seg.kind==='scene')$('cursor').style.opacity=0
 strip(t,seg)
}
