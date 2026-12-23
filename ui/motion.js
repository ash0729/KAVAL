// Movement shared by every page: things arrive, numbers count up, pinned scenes follow the scroll.
// A person who asks their computer for less movement gets the finished picture at once.
const quiet=matchMedia('(prefers-reduced-motion:reduce)'),calm=()=>quiet.matches
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,easeOut=t=>1-(1-t)**3,easeBoth=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2
// Runs a drawing only while it can be seen. draw(context,width,height,seconds,step,plain)
// It times itself. On a weak computer it asks for a plainer picture (plain is 1 or 2) and then rests between pictures,
// so a press on a button is always answered first.
function animate(canvas,draw){
 const c=canvas.getContext('2d');let raf=0,timer=0,seen=false,w=0,h=0,last=0,began=0,cost=0,lag=0,rest=0,plain=0,n=0
 const fit=()=>{const r=canvas.getBoundingClientRect(),k=Math.min(2,devicePixelRatio||1);if(Math.abs(r.width-w)>.5||Math.abs(r.height-h)>.5){w=r.width;h=r.height;canvas.width=Math.round(w*k);canvas.height=Math.round(h*k)}c.setTransform(k,0,0,k,0,0)}
 const frame=now=>{
  raf=0;if(!canvas.isConnected)return end()
  fit();if(!w||!h)return
  began||=now;const between=last?now-last-rest:16,step=Math.min(.14,last?(now-last)/1000:.016),from=performance.now();last=now
  draw(c,w,h,calm()?1e4:(now-began)/1000,calm()?10:step,calm()?0:plain)
  const took=performance.now()-from;cost=n?mix(cost,took,.2):took;lag=n?mix(lag,Math.min(between,600),.2):16
  if(++n>9&&plain<2&&(cost>8||lag>42)){plain++;n=0}
  rest=n>4?Math.min(260,Math.max(0,cost*2-9,lag>42?lag*.8:0)):rest
  if(seen&&!calm()){if(rest<10){rest=0;raf=requestAnimationFrame(frame)}else{raf=-1;timer=setTimeout(()=>{raf=seen?requestAnimationFrame(frame):0},rest)}}
 }
 const kick=()=>{if(!raf&&seen){last=0;raf=requestAnimationFrame(frame)}}
 const watch=new IntersectionObserver(x=>{seen=x.at(-1).isIntersecting;kick()}),grow=new ResizeObserver(kick),end=()=>{cancelAnimationFrame(raf);clearTimeout(timer);watch.disconnect();grow.disconnect()}
 watch.observe(canvas);grow.observe(canvas);return {kick,end}
}
// Numbers with data-n count up the first time they are seen. The page already holds the final text.
function countUp(el){
 const full=el.textContent,to=+el.dataset.n,unit=full.replace(/^[\d,.]+/,'');if(calm()||!(to>0)||!/^\d+$/.test(full.replace(unit,'')))return
 const t0=performance.now(),long=Math.min(1100,420+to*14),tick=t=>{if(!el.isConnected)return;const p=clamp((t-t0)/long);el.textContent=p<1?Math.round(easeOut(p)*to)+unit:full;if(p<1)requestAnimationFrame(tick)};requestAnimationFrame(tick)
}
const seeing=new IntersectionObserver(all=>{for(const x of all)if(x.isIntersecting){const t=x.target;seeing.unobserve(t);t.classList.add('seen');if(t.dataset.n)countUp(t)}},{rootMargin:'0px 0px -8% 0px'})
// A page that was only refreshed must not fly in again, so only a page just opened, or the story on Today, moves.
function notice(box){for(const t of box.querySelectorAll('[data-in]:not(.seen),[data-n]:not(.seen)')){if(t.closest('.view')?.classList.contains('enter')||t.closest('.story-line'))seeing.observe(t);else t.classList.add('seen')}}
let arriving=0
function arrive(box){
 box.classList.remove('enter');void box.offsetWidth;box.classList.add('enter');notice(box)
 clearTimeout(arriving);arriving=setTimeout(()=>box.classList.remove('enter'),1500)
}
new MutationObserver(m=>{const box=new Set;for(const x of m){const v=x.target.closest?.('.view');if(v&&!v.hidden)box.add(v)}for(const v of box)notice(v)}).observe(document.getElementById('views'),{childList:true,subtree:true})
// Pinned scenes: --p runs from 0 to 1 while the scene is held on the screen, and data-step says which part is on.
const scenes=new Map
function pin(box,steps,on){scenes.set(box,{steps,on,step:-1,p:-1});follow()}
let following=0
function follow(){
 if(following)return
 following=requestAnimationFrame(()=>{
  following=0
  for(const [box,s] of scenes){
   if(!box.isConnected){scenes.delete(box);continue}
   const r=box.getBoundingClientRect(),room=r.height-innerHeight,p=calm()?1:room>40?clamp(-r.top/room):clamp((innerHeight*.72-r.top)/(r.height*.8))
   if(p===s.p)continue
   s.p=p;box.style.setProperty('--p',p.toFixed(4));const step=Math.min(s.steps-1,Math.floor(p*s.steps*.9999));if(step!==s.step){s.step=step;box.dataset.step=step}
   s.on?.(p,step)
  }
 })
}
addEventListener('scroll',follow,{passive:true});addEventListener('resize',follow)
