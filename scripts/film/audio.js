// All the sound of the film, made by sums: no recordings except the voice.
window.mix=async function(T,{voice=true,music=true,fx=true,made=false}){
 const SR=48000,ctx=new OfflineAudioContext(2,Math.ceil((T.long+.2)*SR),SR),out=ctx.createGain(),lim=ctx.createDynamicsCompressor();lim.threshold.value=-4;lim.knee.value=2;lim.ratio.value=18;lim.attack.value=.002;lim.release.value=.12;out.connect(lim);lim.connect(ctx.destination)
 const gain=(v,to=out)=>{const g=ctx.createGain();g.gain.value=v;g.connect(to);return g},filt=(type,f,q,to,db)=>{const b=ctx.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;if(db!==undefined)b.gain.value=db;b.connect(to);return b}
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647
 const noise=ctx.createBuffer(1,SR*3,SR);{const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=rnd()*2-1}
 const room=(sec,pow)=>{const b=ctx.createBuffer(2,sec*SR,SR);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=(rnd()*2-1)*(1-i/d.length)**pow}return b}
 const rev=(sec,pow,level,to)=>{const c=ctx.createConvolver();c.buffer=room(sec,pow);c.connect(gain(level,to));return c}
 // Notes are set up a few seconds before they sound, so the mixer never carries the whole film at once.
 const todo=[],later=(t,f)=>todo.push([Math.max(0,t),f])
 // Voice
 const says=[];for(const [id,at] of T.says){const b=await ctx.decodeAudioData(await (await fetch('voice/'+id+'.wav')).arrayBuffer());says.push([at,b])}
 if(voice){const bus=gain(1),comp=ctx.createDynamicsCompressor();comp.threshold.value=-22;comp.ratio.value=3;comp.attack.value=.006;comp.release.value=.16;comp.connect(gain(1.18,bus));const air=filt('highshelf',5200,1,comp,2.5),pres=filt('peaking',2700,.9,air,2.5),mud=filt('peaking',240,1,pres,-2),hp=filt('highpass',85,.7,mud);const small=rev(.28,3,.05,bus);hp.connect(small)
  for(const [at,b] of says){const s=ctx.createBufferSource();s.buffer=b;s.connect(hp);s.start(at)}}
 // Music. Four chords, soft pads, a plucked line and hand drums, made in blocks of eight bars. It goes down while the voice speaks.
 if(music){
  const BPM=92,beat=60/BPM,bar=4*beat,hz=n=>440*2**((n-69)/12),block=8*bar,tail=5,stop=T.long-2.6
  const A=[[57,60,64,67],[53,57,60,64],[60,64,67,71],[55,59,62,64]],B=[[50,57,60,65],[57,60,64,67],[53,57,60,64],[55,59,62,67]],LINE=[[0,2,3,1,2,3,1,2],[0,1,2,3,2,1,3,2],[3,2,1,2,0,2,1,3]]
  const seg=t=>T.segs.find(s=>t>=s.at&&t<s.at+s.long)||T.segs.at(-1),title=T.says.find(x=>x[0]==='o4')[1]
  // How full the music is at a moment: 0 pads only, 1 with plucks, 2 with drums
  const full=t=>t<title-1?0:t<T.segs[1].at?1:seg(t).inside||seg(t).name==='end'?1:2
  const whole=ctx.createBuffer(2,Math.ceil((T.long+tail+block)*SR),SR),WL=whole.getChannelData(0),WR=whole.getChannelData(1)
  const make=async n0=>{
   const from=n0*block,c=new OfflineAudioContext(2,Math.ceil((block+tail)*SR),SR),lvl=c.createGain();lvl.connect(c.destination)
   const low=(type,f,q,to)=>{const b=c.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;b.connect(to);return b},hall=c.createConvolver(),wet=c.createGain();hall.buffer=HALL;wet.gain.value=.5;hall.connect(wet);wet.connect(lvl)
   const pad=(n,t,d,v)=>{for(const det of [-6,5]){const o=c.createOscillator(),g=c.createGain();o.type='sawtooth';o.frequency.value=hz(n);o.detune.value=det;const f=low('lowpass',520,.4,g);f.frequency.setValueAtTime(380,t);f.frequency.linearRampToValueAtTime(820,t+d*.5);f.frequency.linearRampToValueAtTime(420,t+d+.8);o.connect(f);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.9);g.gain.setValueAtTime(v,t+d-.2);g.gain.linearRampToValueAtTime(0,t+d+1.1);g.connect(lvl);g.connect(hall);o.start(t);o.stop(t+d+1.2)}}
   const pluck=(n,t,v,pan)=>{const o=c.createOscillator(),o2=c.createOscillator(),g=c.createGain(),p=c.createStereoPanner(),h=c.createGain();o.type='triangle';o.frequency.value=hz(n);o2.frequency.value=hz(n)*2.001;h.gain.value=.28;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.0004,t+.75);o.connect(g);o2.connect(h);h.connect(g);p.pan.value=pan;g.connect(p);p.connect(lvl);p.connect(hall);o.start(t);o2.start(t);o.stop(t+.8);o2.stop(t+.8)}
   const bass=(n,t,d,v)=>{const o=c.createOscillator(),g=c.createGain();o.frequency.value=hz(n);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.02);g.gain.exponentialRampToValueAtTime(v*.35,t+d*.7);g.gain.linearRampToValueAtTime(0,t+d);o.connect(g);g.connect(lvl);o.start(t);o.stop(t+d+.02)}
   const drum=(t,f,v,dec)=>{const o=c.createOscillator(),g=c.createGain(),s=c.createGain();o.frequency.setValueAtTime(f*1.9,t);o.frequency.exponentialRampToValueAtTime(f,t+.035);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0005,t+dec);o.connect(g);g.connect(lvl);s.gain.value=.16;g.connect(s);s.connect(hall);o.start(t);o.stop(t+dec+.02)}
   const hat=(t,v)=>{const s=c.createBufferSource(),g=c.createGain();s.buffer=noise;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0003,t+.05);s.connect(low('highpass',7000,.7,g));g.connect(lvl);s.start(t,rnd()*2,.07)}
   for(let j=0;j<8;j++){const k=n0*8+j,t=j*bar,now=from+t;if(now>=stop)break
    const ch=(n0%2?B:A)[k%4],f=full(now+.1),line=LINE[Math.floor(k/4)%3],end=now+bar>=stop
    for(const n of ch)pad(n,t,bar,f?.034:.042);if(f)bass(ch[0]-(ch[0]>55?24:12),t,bar*.96,.2)
    if(f>=1)for(let i=0;i<8;i++){const at=t+i*beat/2;if(from+at<stop&&!(f===1&&i%2&&k%2))pluck(ch[line[i]]+12,at,.05+.022*(i%4===0),i%2?.35:-.35)}
    if(f>=2&&!end){for(const [b,fr,v,d] of [[0,72,.34,.26],[1.5,148,.085,.15],[2,96,.2,.2],[2.75,148,.07,.13],[3.25,196,.06,.12],[3.5,148,.085,.14]])drum(t+b*beat,fr,v,d);for(let i=0;i<8;i++)hat(t+i*beat/2+(i%2?beat*.03:0),i%2?.02:.011)}
    if(end)for(const n of [45,57,60,64,69])pad(n,Math.max(t,stop-from),1.4,.05)
   }
   const b=await c.startRendering(),L=b.getChannelData(0),R=b.getChannelData(1),o=Math.round(from*SR);for(let i=0;i<L.length&&o+i<WL.length;i++){WL[o+i]+=L[i];WR[o+i]+=R[i]}
  }
  const HALL=room(2.6,2.4);if(!made)for(let n=0;n*block<stop;n+=4)await Promise.all([0,1,2,3].filter(i=>(n+i)*block<stop).map(i=>make(n+i))) // four pieces at the same time
  const duck=gain(1),lvl=gain(1,duck),s=ctx.createBufferSource(),top=(voice?.5:.62)/(made?.62:1),g=lvl.gain;s.buffer=made?await ctx.decodeAudioData(await (await fetch('music.wav')).arrayBuffer()):whole;s.connect(lvl);s.start(0)
  if(voice){const g=duck.gain;g.setValueAtTime(1,0);let last=-9;for(const [a,b] of T.voiced){if(a-last>1.1){if(last>0)g.setTargetAtTime(1,last+.15,.35);g.setTargetAtTime(.42,Math.max(0,a-.22),.09)}last=b}g.setTargetAtTime(1,last+.15,.4)}
  g.setValueAtTime(0,0);g.linearRampToValueAtTime(top,1.6);g.setValueAtTime(top,T.long-1.6);g.linearRampToValueAtTime(0,T.long-.05)
 }
 // Small sounds
 if(fx){const bus=gain(.8),hall=rev(1.1,3,.35,bus)
  const burst=(t,d,v,type,f,q,f2)=>{const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=noise;const b=filt(type,f,q,g);if(f2){b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(f2,t+d)}g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0004,t+d);s.connect(b);g.connect(bus);s.start(t,rnd()*2,d+.05)}
  const tone=(t,f,d,v,type='sine',wet=true)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.005);g.gain.exponentialRampToValueAtTime(.0004,t+d);o.connect(g);g.connect(bus);if(wet)g.connect(hall);o.start(t);o.stop(t+d+.02)}
  const swell=(t,d,peak,v,lo,hi)=>{const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=noise;s.loop=true;const b=filt('bandpass',lo,.8,g);b.frequency.setValueAtTime(lo,t);b.frequency.exponentialRampToValueAtTime(hi,t+peak);b.frequency.exponentialRampToValueAtTime(lo,t+d);g.gain.setValueAtTime(.0004,t);g.gain.exponentialRampToValueAtTime(v,t+peak);g.gain.exponentialRampToValueAtTime(.0004,t+d);s.connect(b);g.connect(bus);g.connect(hall);s.start(t);s.stop(t+d+.05)}
  const thump=(t,v,f=62)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(f*2.6,t);o.frequency.exponentialRampToValueAtTime(f,t+.06);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0005,t+.45);o.connect(g);g.connect(bus);g.connect(hall);o.start(t);o.stop(t+.5)}
  const DO={click:t=>{burst(t,.022,.2,'bandpass',2600,1.2);tone(t,190,.05,.12,'sine',false);burst(t+.085,.018,.1,'bandpass',3200,1.2)},key:t=>burst(t,.02+rnd()*.012,.07+rnd()*.04,'bandpass',2100+rnd()*1500,1.4),drive:t=>{swell(t,2.45,1.95,.2,220,1500);thump(t+.18,.16,70)},mark:t=>{tone(t,1318,.16,.028);tone(t+.05,1760,.18,.022)},swish:t=>swell(t-.08,.55,.2,.1,500,2600),card:t=>{swell(t-.16,.4,.16,.07,500,1800);thump(t,.24,85)},step:(t,i)=>{thump(t,.17,80);tone(t+.02,[440,523.3,587.3,659.3,784,880][i],.7,.05,'triangle')},join:t=>{thump(t,.42,50);tone(t,220,1.2,.05,'triangle');tone(t,261.6,1.2,.04,'triangle')},bad:t=>{thump(t,.5,46);tone(t,146.8,.9,.06,'triangle');tone(t,155.6,.9,.045,'triangle')},good:t=>{tone(t,659.3,.7,.055,'triangle');tone(t+.13,880,.9,.055,'triangle')},boing:t=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type='triangle';o.frequency.setValueAtTime(170,t);o.frequency.exponentialRampToValueAtTime(520,t+.09);o.frequency.exponentialRampToValueAtTime(240,t+.34);g.gain.setValueAtTime(.16,t);g.gain.exponentialRampToValueAtTime(.0005,t+.42);o.connect(g);g.connect(bus);g.connect(hall);o.start(t);o.stop(t+.45);thump(t,.2,70)},hang:t=>{swell(t-.1,.6,.3,.08,400,1500);thump(t+.33,.4,55)}}
  for(const [t,k,i] of T.sounds)later(t-.3,()=>DO[k](Math.max(.02,t),i))
 }
 todo.sort((a,b)=>a[0]-b[0]);let next=0;const fill=to=>{while(next<todo.length&&todo[next][0]<to)todo[next++][1]()};fill(4.5);for(let q=3;q<T.long;q+=3)ctx.suspend(q).then(()=>{fill(q+4.5);ctx.resume()})
 const buf=await ctx.startRendering(),L=buf.getChannelData(0),R=buf.getChannelData(1),pcm=new Int16Array(L.length*2);let peak=0;const win=SR*.5|0,rms=[];for(let i=0,s=0;i<L.length;i++){const a=L[i],b=R[i];peak=Math.max(peak,Math.abs(a),Math.abs(b));s+=a*a+b*b;if((i+1)%win===0){rms.push(+(10*Math.log10(s/win/2+1e-9)).toFixed(1));s=0}pcm[2*i]=Math.max(-1,Math.min(1,a))*32767;pcm[2*i+1]=Math.max(-1,Math.min(1,b))*32767}
 window.PCM=new Uint8Array(pcm.buffer);return {bytes:window.PCM.length,peak,rms}
}
window.part=(a,n)=>{const u=window.PCM.subarray(a,a+n);let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)}
