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
function pic(clip,n){const k=clip+'/'+n;let p=pics.get(k);if(!p){const i=new Image();i.src=`clips/${clip}/${String(n).padStart(5,'0')}.jpg`;p=i.decode().then(()=>i);pics.set(k,p);if(pics.size>14)pics.delete(pics.keys().next().value)}return p}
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
// ---- Tamil Nadu in dots, as in the app ----
const XY=([lon,lat])=>[(lon-76)*108+14,(13.72-lat)*108],EDGE=COAST.map(XY)
const inside=(x,y)=>{let on=false;for(let i=0,j=EDGE.length-1;i<EDGE.length;j=i++){const [a,b]=EDGE[i],[c,d]=EDGE[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)on=!on}return on}
const LAND=[];for(let y=6,n=0;y<616;y+=8.6,n++)for(let x=(n%2)*5;x<610;x+=10)if(inside(x,y))LAND.push([x,y])
let map={x:560,y:60,k:1.55}
const spot=d=>{const [x,y]=XY(PLACE[d]);return [map.x+x*map.k,map.y+y*map.k]}
function land(t,a,lit=[]){
 for(const [x,y] of LAND){const X=map.x+x*map.k,Y=map.y+y*map.k,p=eo(pr(a*1.6,(x*.4+y)/1100,.6));if(!p)continue
  let g=.4+.13*Math.sin(x*.05+y*.03+t*1.6);for(const [d,s] of lit){const [u,v]=XY(PLACE[d]),r=Math.hypot(x-u,y-v);g+=s*Math.max(0,1-r/52)*.9}
  back.globalAlpha=Math.min(1,g)*p;back.fillStyle=g>.7?'#ffe08a':'#7fcaa9';back.beginPath();back.arc(X,Y,2.500*map.k*.8*(.7+.5*Math.min(1,g)),0,7);back.fill()}
 back.globalAlpha=1
}
function arc(a,b,p,col='#ffc812',w=3.4,lift=.22){if(p<=0)return;const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2-Math.hypot(a[0]-b[0],a[1]-b[1])*lift;back.strokeStyle=col;back.lineWidth=w;back.lineCap='round';back.beginPath();back.moveTo(...a);const n=Math.max(1,Math.ceil(34*p));for(let i=1;i<=n;i++){const q=Math.min(p,i/34);back.lineTo((1-q)**2*a[0]+2*q*(1-q)*mx+q*q*b[0],(1-q)**2*a[1]+2*q*(1-q)*my+q*q*b[1])}back.stroke()}
const pin=(xy,p,col='#ffc812',r=11)=>{if(p<=0)return;back.fillStyle=col;back.beginPath();back.arc(...xy,r*spr(p),0,7);back.fill();const q=p%1;back.globalAlpha=(1-q)*.7;back.strokeStyle=col;back.lineWidth=3;back.beginPath();back.arc(...xy,r+34*eo(q),0,7);back.stroke();back.globalAlpha=1}
// ---- Scene: three people, one payment ID ----
const WHO=['Vellore','Madurai','Salem'],SAME=['Vellore','Madurai','Salem','Krishnagiri','Cuddalore','Villupuram','Thoothukudi']
const OTHERS=[['Karur','Kancheepuram'],['Kanniyakumari','Thoothukudi'],['Namakkal','Salem'],['Dindigul','Madurai'],['Tiruppur','Coimbatore'],['Erode','Tiruvallur'],['Theni','Virudhunagar']]
function hook(t,seg){
 const cue=[word('o1','vellore'),word('o1','madurai'),word('o1','salem')],same=word('o3','same'),brand=word('o4','kaaval'),links=word('o4','links'),checks=word('o4','checks'),out=pr(t,brand-.55,.6),m=io(pr(t,brand-.5,1.1))
 map={x:mix(585,150,m),y:mix(48,30,m),k:mix(1.5,1.52,m)};night(t,.6);const intro=pr(t,seg.at,1.4)
 land(t,intro,SAME.map((d,i)=>[d,i<3?eo(pr(t,cue[i]-.05,.5)):pr(t,links+i*.07,.4)]))
 if(t<links+.3)WHO.forEach((d,i)=>pin(spot(d),pr(t,cue[i]-.05,.6)+Math.max(0,t-cue[i]-.55)*.55))
 let s='';WHO.forEach((d,i)=>{const p=pr(t,cue[i]-.12,.75),el=$('slip'+i),side=i===2?-1:1
  css(el,{opacity:cl(p*4)*(1-out),transform:`translate(${side*(1-eo(p))*160+side*out*120}px,${Math.sin(t*1.1+i*2)*4}px) rotate(${(1-spr(p))*side*7+side*.6}deg)`})
  const on=pr(t,same-.7+i*.22,.35);el.querySelector('.pay').style.cssText=`background:rgba(255,200,18,${on});box-shadow:0 0 0 ${2*on}px rgba(16,32,26,${on*.8})`
  const a=spot(d),b=i===2?[684,480]:[1240,i?770:150],q=eo(pr(t,cue[i]+.15,.5))*(1-out);if(q>0)s+=`<path d="M${a[0]} ${a[1]}L${mix(a[0],b[0],q)} ${mix(a[1],b[1],q)}" stroke="#ffc812" stroke-width="3.500" stroke-dasharray="4 11" stroke-linecap="round" fill="none" opacity="${1-out}"/>`
 })
 const n=pr(t,same-.05,.7),N=$('node');css(N,{opacity:cl(n*4)*(1-out),transform:`translate(-50%,-50%) scale(${.6+.4*spr(n)})`})
 const flow=[[1560,266,1545,420],[1560,666,1545,540],[684,500,1262,486]];flow.forEach(([x,y,u,v],i)=>{const q=eo(pr(t,same-.35+i*.12,.6));if(q>0&&out<1)s+=`<path d="M${x} ${y}L${mix(x,u,q)} ${mix(y,v,q)}" stroke="#ffc812" stroke-width="7" stroke-linecap="round" opacity="${1-out}"/><circle cx="${mix(x,u,(t*1.1+i*.3)%1)}" cy="${mix(y,v,(t*1.1+i*.3)%1)}" r="${q===1?9:0}" fill="#fff" opacity="${1-out}"/>`})
 $('wires').innerHTML=s
 if(m>.5){SAME.forEach((d,i)=>{for(let j=i+1;j<SAME.length;j++)if((i+j)%2||j===i+1)arc(spot(d),spot(SAME[j]),io(pr(t,links-.1+i*.09,.7)))});OTHERS.forEach(([a,b],i)=>arc(spot(a),spot(b),io(pr(t,links+.55+i*.08,.6)),'rgba(207,228,218,.55)',2.4));SAME.forEach((d,i)=>pin(spot(d),pr(t,links+i*.07,.5)+Math.max(0,t-links-.6)*.45,'#ffc812',9))}
 const B=pr(t,brand-.15,.8);css($('brand'),{opacity:cl(B*3),transform:`translateY(${(1-spr(B))*-70}px)`});for(const [id,at] of [['br1',links-.1],['br2',checks-.1],['br3',word('o4','follows')-.1]]){const q=eo(pr(t,at,.5));css($(id),{opacity:q,transform:`translateX(${(1-q)*40}px)`})}
 const go=pr(t,seg.at+seg.long-.35,.35);$('sc-hook').style.opacity=1-go;if(go)shade(go)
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
const STEP=['Looks for scams before a complaint','Joins complaints, checks sites','Follows the money','Answers questions on a case','An officer decides','A senior officer approves']
$('sc-steps').innerHTML=STEP.map((s,i)=>`<div class="post" id="sp${i}" style="left:${100+i*290+129}px;top:560px;height:220px"></div><div class="board ${i>3?'man':''}" id="bd${i}" style="left:${100+i*290}px;top:180px"><i>${i+1}</i><svg viewBox="0 0 190 190"></svg><h3>${s}</h3></div>`).join('')+`<div class="who" id="who0" style="left:104px;top:118px;color:var(--pale)">KAVAL does this</div><div class="who" id="who1" style="left:1264px;top:118px;color:var(--yellow)">People do this</div>
<div class="half" id="hf0" style="left:170px;top:190px;background:#fff;color:var(--ink)"><h2>Invented</h2><ul style="padding:0">${['The people and complaints','The scam sites','Bank and call records'].map(x=>`<li><svg width="46" height="46" viewBox="0 0 46 46"><rect x="3" y="3" width="40" height="40" rx="9" fill="none" stroke="#46584f" stroke-width="4" stroke-dasharray="8 6"/></svg>${x}</li>`).join('')}</ul></div><div class="half" id="hf1" style="left:990px;top:190px;background:var(--sign);box-shadow:inset 0 0 0 5px var(--sign),inset 0 0 0 10px #fff"><h2>Real</h2><ul style="padding:0"><li><svg width="46" height="46" viewBox="0 0 46 46"><circle cx="23" cy="23" r="21" fill="#fff"/><path d="M13 23l7 8 13-16" fill="none" stroke="#00583f" stroke-width="5"/></svg>The State Bank of India website</li><li style="font:600 40px var(--mono);color:var(--yellow);margin-left:66px">onlinesbi.sbi</li></ul></div>`
function car(c,x,y,k=1,t=0){c.save();c.translate(x,y+Math.sin(t*19)*.6*k);c.scale(k,k);c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(0,2,62,7,0,0,7);c.fill();c.fillStyle='#fff';c.beginPath();c.roundRect(-60,-34,120,28,9);c.fill();c.beginPath();c.moveTo(-36,-33);c.lineTo(-22,-56);c.lineTo(20,-56);c.lineTo(38,-33);c.fill();c.fillStyle='#0b2f22';c.beginPath();c.moveTo(-28,-35);c.lineTo(-18,-51);c.lineTo(-3,-51);c.lineTo(-3,-35);c.fill();c.beginPath();c.moveTo(3,-35);c.lineTo(3,-51);c.lineTo(17,-51);c.lineTo(29,-35);c.fill();c.fillStyle='#00704d';c.fillRect(-60,-24,120,7);c.fillStyle='#ffc812';c.fillRect(54,-28,7,8);const g=c.createLinearGradient(60,0,190,0);g.addColorStop(0,'rgba(255,226,130,.55)');g.addColorStop(1,'rgba(255,226,130,0)');c.fillStyle=g;c.beginPath();c.moveTo(60,-26);c.lineTo(190,-46);c.lineTo(190,4);c.lineTo(60,-18);c.fill();for(const w of [-34,34]){c.fillStyle='#0c1210';c.beginPath();c.arc(w,-5,12,0,7);c.fill();c.fillStyle='#9fb0a8';c.beginPath();c.arc(w,-5,5,0,7);c.fill()}c.restore()}
function steps(t,seg){
 const cue=[word('s1','before'),word('s1','complaints'),word('s1','bank'),word('s1','inside'),word('s2','officer'),word('s2','senior')],inv=word('s3','everything')-.25,real=word('s3','bank'),out=io(pr(t,inv-.35,.7)),c=back,X=i=>100+i*290+142
 night(t,.7);const up=eo(pr(t,seg.at,.7));c.globalAlpha=up*(1-out);c.fillStyle='#1b2220';c.fillRect(0,772,1920,112);c.fillStyle='#e9efec';c.fillRect(0,778,1920,4);c.fillRect(0,874,1920,4)
 let x=-160;cue.forEach((q,i)=>{x=mix(x,X(i),io(pr(t,q-.75,.8)))});x=mix(x,2100,ei(pr(t,inv-1.1,1)));c.fillStyle='#ffc812';for(let k=-1;k<20;k++)c.fillRect(k*110+20,824,58,7);if(up)car(c,x,868,1.15,t);c.globalAlpha=1
 cue.forEach((q,i)=>{const p=pr(t,q-.2,.7),b=$('bd'+i);const wait=.17*eo(pr(t,seg.at+.3+i*.1,.6));css(b,{opacity:Math.max(wait,cl(p*5))*(1-out),transform:`translateY(${-out*140}px) scale(${p?.7+.3*spr(p):1}) rotate(${p?(1-spr(p))*5:0}deg)`,filter:p?'none':'grayscale(1)'});b.lastChild.style.opacity=b.querySelector('svg').style.opacity=p?1:0;css($('sp'+i),{opacity:Math.max(wait,cl(p*5))*(1-out),transform:`translateY(${-out*140}px)`});if(p>0)b.querySelector('svg').innerHTML=ICON[i](pr(t,q,1.3))})
 css($('who0'),{opacity:eo(pr(t,cue[0]-.2,.5))*(1-out)});css($('who1'),{opacity:eo(pr(t,cue[4]-.2,.5))*(1-out)})
 for(const [i,at] of [[0,inv],[1,real-.35]]){const p=pr(t,at,.7);css($('hf'+i),{opacity:cl(p*4),transform:`translateY(${(1-spr(p))*90}px)`})}
 const go=pr(t,seg.at+seg.long-.35,.35);$('sc-steps').style.opacity=cl((t-seg.at)*3)*(1-go);if(go)shade(go)
}
// ---- Scene: the folder ----
const FILES=[['core',1],['data',1],['docs',1],['guide',1],['prompts',1],['qa',1],['scripts',1],['ui',1],['AGENTS.md',0],['KAVAL-Demo.html',0],['README.md',0],['Start-Demo.cmd',2],['Start-KAVAL.cmd',2]]
const FSVG=k=>k===1?'<svg viewBox="0 0 34 34"><path d="M2 6h11l4 4h15v19H2z" fill="#e9b200"/><path d="M2 13h30v16H2z" fill="#ffc812"/></svg>':k===2?'<svg viewBox="0 0 34 34"><rect x="2" y="4" width="30" height="26" rx="3" fill="#1c2220"/><path d="M7 12l6 5-6 5M16 23h9" stroke="#fff" stroke-width="2.600" fill="none"/></svg>':'<svg viewBox="0 0 34 34"><path d="M7 2h14l7 7v23H7z" fill="#fff" stroke="#8b9a93" stroke-width="2"/><path d="M12 16h11M12 21h11M12 26h7" stroke="#8b9a93" stroke-width="2"/></svg>'
$('win').innerHTML+=FILES.map(([n,k],i)=>`<div class="row" id="fr${i}" style="top:${82+i*55}px">${FSVG(k)}${n}<small>${k===1?'File folder':k===2?'Windows Command Script':n.endsWith('md')?'Text file':'Web page'}</small></div>`).join('')
function folder(t,seg){
 night(t);const dbl=word('a1','double'),p=pr(t,seg.at+.05,.55),hit=dbl+.42,q=pr(t,hit+.25,.35),zoom=io(pr(t,seg.at+.9,1.5))
 css($('win'),{opacity:cl(p*3),transform:`scale(${.86+.14*eo(p)+zoom*.05}) translateY(${-zoom*8}px)`})
 const at=i=>[300+190,70+82+i*55+26],R=$('fr11');R.style.background=t>hit-.55?(t>hit?'#cfe6da':'#e6f2ec'):'transparent';R.style.boxShadow=t>hit?'inset 0 0 0 2px #00704d':'none'
 const m=io(pr(t,seg.at+.7,Math.max(.5,hit-seg.at-.95))),r=R.getBoundingClientRect(),tx=r.left+190,ty=r.top+r.height/2;Q={x:mix(1320,tx,m),y:mix(930,ty,m)-Math.sin(m*Math.PI)*46,down:Math.max(1-pr(t,hit,.12),1-pr(t,hit+.2,.12))*(t>=hit?1:0),clicks:[[hit,tx,ty],[hit+.2,tx,ty]]}
 const C=$('con');css(C,{opacity:q,transform:`scale(${.9+.1*eo(q)})`});const L=[[0,'\n  Preparing a fresh demo. This takes a few seconds.'],[.75,'\n  The demo is ready. Your own work was not touched.'],[1.15,'\n  KAVAL is running at http://127.0.0.1:8765/']];C.textContent=L.filter(l=>t>hit+.45+l[0]).map(l=>l[1]).join('')
 $('sc-folder').style.opacity=1-pr(t,seg.at+seg.long-.25,.25)
}
// ---- Scene: the end ----
const TALLY=[['Clues found in 36 new complaints',35,40,'35 of 40'],['Scam addresses it warned about',35,40,'35 of 40'],['New scam posts the patrol found',15,30,'15 of 30'],['New questions about a case',52,60,'52 of 60'],['Hidden messages in words it never saw',5,16,'5 of 16']]
$('miss').innerHTML=`<h2 id="mh" style="position:absolute;left:250px;top:86px;font-size:108px">What it still misses</h2><div id="ms" style="position:absolute;left:250px;top:206px;font:400 32px/1.4 var(--text);color:var(--pale)">Our own test, 25 December 2026. Hollow means missed.</div>`+TALLY.map(([l,n,of,s],i)=>`<div class="tally" id="tl${i}" style="top:${296+i*122}px"><b>${l}</b><div class="dots">${Array.from({length:of},(_,k)=>'<i></i>').join('')}</div><em>${s}</em></div>`).join('')
function end(t,seg){
 night(t);const a=seg.at+.35,wrong=word('e1','miss'),e2=SAY.e2.at,out=io(pr(t,e2-1.15,.7))
 const h=pr(t,a,.7);css($('miss'),{opacity:1-out,transform:`translateY(${-out*90}px)`});css($('mh'),{opacity:cl(h*3),transform:`translateY(${(1-eo(h))*40}px)`});css($('ms'),{opacity:eo(pr(t,a+.25,.6))})
 TALLY.forEach(([l,n,of],i)=>{const b=a+.4+i*.6,p=eo(pr(t,b,.5));css($('tl'+i),{opacity:p,transform:`translateX(${(1-p)*50}px)`});[...$('tl'+i).querySelectorAll('.dots i')].forEach((d,k)=>{const q=spr(pr(t,b+.1+k*.012,.45)),ok=k<n;d.style.cssText=`transform:scale(${q});background:${ok?'#8fd0b4':'transparent'};box-shadow:${ok?'none':'inset 0 0 0 4px #ffc812'}`})})
 const b=pr(t,e2-.55,1.1),sw=t-e2+.55;css($('bye'),{opacity:b>0?1:0,transform:`translateY(${(1-eo(cl(b*1.5)))*-760}px) rotate(${b>0?Math.exp(-sw*1.3)*Math.sin(sw*5.5)*2.2:0}deg)`});for(const i of ['bp1','bp2'])css($(i),{opacity:b>0?1:0,transform:`translateY(${(1-eo(cl(b*1.5)))*-760}px)`})
 for(const [i,w] of [['by1',word('e2','your')],['by2',word('e2','double')]])$(i).style.opacity=eo(pr(t,w-.1,.5));$('fine').style.opacity=eo(pr(t,word('e2','double')+.9,.7))
 const last=pr(t,seg.at+seg.long-.7,.65);$('sc-end').style.opacity=1-last;if(last)shade(last)
}
// ---- The app, filmed ----
const camAt=(m,u)=>{let c=[720,405,1];for(const [at,d,x,y,k] of m.cams){if(u<at)break;const p=io(cl((u-at)/d));c=[mix(c[0],x,p),mix(c[1],y,p),mix(c[2],k,p)]}return c}
const tagAt=(m,u)=>{let a=['',0,1e9];m.tags.forEach(([s,x],i)=>{if(s<=u)a=[x,s,m.tags[i+1]?.[0]??m.long]});return a}
const cutsOf=m=>m.tags.filter(x=>x[1].startsWith('cut')).map(x=>x[0])
let Q=null
async function shot(seg,u,alpha=1){
 const m=D.clips[seg.name],f=cl(Math.floor(u*FPS+1e-4),0,m.img.length-1),[cx,cy,k]=camAt(m,u),im=await pic(seg.name,m.img[f]),q=im.width/1440
 screen.globalAlpha=alpha;screen.drawImage(im,(cx-720/k)*q,(cy-405/k)*q,1440/k*q,810/k*q,0,0,1600,900)
 for(const c of cutsOf(m))if(u>=c&&u<c+.34&&f>0){const o=await pic(seg.name,m.img[Math.max(0,Math.round(c*FPS)-1)]),p=io((u-c)/.34);screen.globalAlpha=1-p;screen.drawImage(o,0,0,o.width,o.height,-60*p,0,1600,900);screen.globalAlpha=1}
 screen.globalAlpha=1;return {m,f,cx,cy,k}
}
$('letter').innerHTML=`<div class="ln" id="l1" style="top:150px"><small>The real name</small>neithal-<span>i</span>nvest.example</div><div class="ln" id="l2" style="top:330px"><small>The name in the complaint</small>neithal-<span>l</span>nvest.example</div><div class="big" id="b1" style="left:430px;top:480px;background:#fff;color:#00583f">i<small>the letter i</small></div><div class="big" id="b2" style="left:840px;top:480px;background:var(--red)">l<small>a small L</small></div>`
async function app(t,seg,prev){
 const u=t-seg.at
 const soft=prev?.kind==='clip'&&u<.4;if(soft)await shot(prev,prev.long-.02)
 const {m,f,cx,cy,k}=await shot(seg,u,soft?io(u/.4):1);const s=1600/1440*k,P=(x,y)=>[(x-cx)*s+800,(y-cy)*s+450]
 const [tag,from,to]=tagAt(m,u)
 // Marks: a yellow frame that draws itself, with the rest of the screen a little darker.
 let hole='',box='',dim=0
 for(const r of m.marks){if(u<r.t||u>=r.to)continue;const a=pr(u,r.t,.4),z=1-pr(u,r.to-.2,.2),[x,y]=P(r.r[0],r.r[1]),w=r.r[2]*s,h=r.r[3]*s,L=2*(w+h),X=Math.max(4,x),Y=Math.max(4,y),Wd=Math.min(x+w,1596)-X,Hh=Math.min(y+h,896)-Y;if(Wd<8||Hh<8)continue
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
 if(ch){w.firstChild.textContent=ch.n;w.lastChild.textContent=seg.name==='unknown'?'When it cannot tell':seg.name==='bank'?'Check a real one':ch.title}
 const real=seg.name==='bank';g.textContent=real?'Real website':'Invented practice data';css(g,real?{background:'#ffc812',color:'#1b1500',boxShadow:'none'}:{background:'transparent',color:'#cfe4da',boxShadow:'inset 0 0 0 2px rgba(207,228,218,.45)'})
 const r=roadc,p=t/D.long,X=20+p*1880;r.clearRect(0,0,1920,34);r.fillStyle='#161c1a';r.fillRect(0,6,1920,28);r.fillStyle='rgba(233,239,236,.5)';r.fillRect(0,6,1920,2)
 for(let x=14;x<1920;x+=44){r.fillStyle=x<X-30?'#ffc812':'rgba(255,200,18,.24)';r.fillRect(x,19,24,4)}
 for(const c of D.chapters){const x=20+c.at/D.long*1880;r.fillStyle=t>=c.at?'#fff':'#7d9489';r.fillRect(x-1.5,2,3,14);r.beginPath();r.roundRect(x-11,0,22,14,3);r.fill();r.fillStyle='#00583f';r.font='700 13px Bahnschrift';r.textAlign='center';r.fillText(c.n,x,11.5)}
 car(r,X,31,.42,t)
}
const SHOW={hook,steps,folder,end}
async function seek(t){
 let i=D.segs.findIndex(s=>t<s.at+s.long-1e-6);if(i<0)i=D.segs.length-1;const seg=D.segs[i],prev=D.segs[i-1],next=D.segs[i+1];Q=null
 for(const e of document.querySelectorAll('.sc'))e.style.display='none';for(const id of ['gantry','gp1','gp2'])$(id).style.display='none'
 const F=$('frame');css(F,{opacity:0,transform:'none'});$('over').innerHTML='';$('ticks').innerHTML='';for(const id of ['letter','later','fast','dig'])$(id).style.display='none'
 if(seg.kind==='scene'){$('sc-'+seg.name).style.display='block';css($('sc-'+seg.name),{opacity:1});SHOW[seg.name](t,seg)
  if(seg.name==='folder'&&Q){css(F,{opacity:0});const c=$('cursor');document.body.append(c);css(c,{opacity:1-pr(t,seg.at+seg.long-.25,.25),transform:`translate(${Q.x}px,${Q.y}px) scale(${1.15*(1-.16*Q.down)})`});let s='';for(const [at,x,y] of Q.clicks){const v=t-at;if(v>=0&&v<.5){const r=16+44*eo(v/.5);s+=`<div class="tick" style="left:${x-r}px;top:${y-r}px;width:${2*r}px;height:${2*r}px;opacity:${1-v/.5}"></div>`}}$('sc-folder').querySelectorAll('.tick').forEach(x=>x.remove());$('sc-folder').insertAdjacentHTML('beforeend',s)}
  if(seg.name==='end'&&prev?.kind==='clip'){const u=t-seg.at;if(u<.35){await shot(prev,prev.long-.02);css(F,{opacity:1-u/.35,transform:`scale(${1-.08*u/.35})`})}}}
 else if(seg.kind==='sign'){sign(t,seg);const u=t-seg.at
  if(u<.35&&prev?.kind==='clip'){await shot(prev,prev.long-.02);css(F,{opacity:1-eo(u/.35),transform:`scale(${1-.1*eo(u/.35)})`})}
  const g=pr(u,seg.long-.62,.62);if(g>0&&next?.kind==='clip'){await shot(next,0);css(F,{opacity:cl(g*3),transform:`translateY(${(1-eo(g))*96}px) scale(${mix(.04,1,ei(g)*.35+eo(g)*.65)})`})}
  $('cursor').style.opacity=0}
 else{night(t);if($('cursor').parentNode!==$('view'))$('view').append($('cursor'));css(F,{opacity:prev?.kind==='scene'?eo(pr(t,seg.at,.35)):1,transform:prev?.kind==='scene'?`scale(${mix(.94,1,eo(pr(t,seg.at,.45)))})`:'none'});await app(t,seg,prev)}
 if(seg.kind!=='scene'||seg.name!=='folder')if($('cursor').parentNode!==$('view'))$('view').append($('cursor'));if(seg.kind==='scene'&&seg.name!=='folder')$('cursor').style.opacity=0
 strip(t,seg)
}
document.fonts.ready.then(()=>seek(0)).then(()=>{window.ready=true})
