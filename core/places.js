// Districts of Tamil Nadu, the ways people spell them, and the GeoJSON export.
// Every point is the middle of a district town. It is never the place where something happened.
(function(root){
const K=root.Kaval
const PLACE={Chennai:[80.27,13.08],Coimbatore:[76.96,11.02],Madurai:[78.12,9.93],Tiruchirappalli:[78.7,10.8],Salem:[78.15,11.66],Tirunelveli:[77.7,8.73],Erode:[77.72,11.34],Vellore:[79.13,12.92],Thoothukudi:[78.13,8.8],Dindigul:[77.98,10.36],Thanjavur:[79.13,10.79],Kancheepuram:[79.7,12.83],Tiruppur:[77.34,11.11],Cuddalore:[79.75,11.75],Karur:[78.08,10.96],Namakkal:[78.17,11.22],Theni:[77.48,10.01],Virudhunagar:[77.96,9.58],Nagapattinam:[79.84,10.77],Krishnagiri:[78.21,12.53],Dharmapuri:[78.16,12.13],Kanniyakumari:[77.43,8.18],Nilgiris:[76.7,11.41],Sivaganga:[78.48,9.85],Ramanathapuram:[78.83,9.37],Pudukkottai:[78.82,10.38],Villupuram:[79.49,11.94],Tiruvannamalai:[79.07,12.23],Ariyalur:[79.08,11.14],Perambalur:[78.88,11.23],Tiruvarur:[79.64,10.77],Tiruvallur:[79.91,13.14],Chengalpattu:[79.98,12.69],Ranipet:[79.33,12.93],Tirupathur:[78.57,12.49],Kallakurichi:[78.96,11.74],Tenkasi:[77.31,8.96],Mayiladuthurai:[79.65,11.1]}
const ALSO={Chennai:'Madras|சென்னை',Coimbatore:'Kovai|கோயம்புத்தூர்|கோவை',Madurai:'மதுரை',Tiruchirappalli:'Trichy|Tiruchi|Tiruchchirappalli|Thiruchirappalli|திருச்சிராப்பள்ளி|திருச்சி',Salem:'சேலம்',Tirunelveli:'Nellai|Thirunelveli|திருநெல்வேலி|நெல்லை',Erode:'ஈரோடு',Vellore:'வேலூர்',Thoothukudi:'Tuticorin|Thoothukkudi|தூத்துக்குடி',Dindigul:'Dindugal|திண்டுக்கல்',Thanjavur:'Tanjore|Thanjai|தஞ்சாவூர்|தஞ்சை',Kancheepuram:'Kanchipuram|Kanchi|காஞ்சிபுரம்',Tiruppur:'Tirupur|Thiruppur|திருப்பூர்',Cuddalore:'கடலூர்',Karur:'கரூர்',Namakkal:'நாமக்கல்',Theni:'தேனி',Virudhunagar:'Virudunagar|விருதுநகர்',Nagapattinam:'Nagai|நாகப்பட்டினம்|நாகை',Krishnagiri:'கிருஷ்ணகிரி',Dharmapuri:'தருமபுரி|தர்மபுரி',Kanniyakumari:'Kanyakumari|Nagercoil|கன்னியாகுமரி',Nilgiris:'The Nilgiris|Ooty|Udhagamandalam|நீலகிரி',Sivaganga:'Sivagangai|சிவகங்கை',Ramanathapuram:'Ramnad|Ramanad|இராமநாதபுரம்|ராமநாதபுரம்',Pudukkottai:'Pudukottai|புதுக்கோட்டை',Villupuram:'Viluppuram|Vilupuram|விழுப்புரம்',Tiruvannamalai:'Thiruvannamalai|திருவண்ணாமலை',Ariyalur:'அரியலூர்',Perambalur:'பெரம்பலூர்',Tiruvarur:'Thiruvarur|திருவாரூர்',Tiruvallur:'Thiruvallur|Tiruvallore|திருவள்ளூர்',Chengalpattu:'Chengalpet|Chingleput|செங்கல்பட்டு',Ranipet:'Ranipettai|இராணிப்பேட்டை|ராணிப்பேட்டை',Tirupathur:'Tirupattur|Thirupathur|திருப்பத்தூர்',Kallakurichi:'Kallakkurichi|கள்ளக்குறிச்சி',Tenkasi:'தென்காசி',Mayiladuthurai:'Mayavaram|மயிலாடுதுறை'}
const bare=s=>String(s||'').normalize('NFC').toLowerCase().replace(/\b(?:district|dist|dt|city)\b\.?|மாவட்டம்/g,'').replace(/[\s.,()\-]+/g,'')
const NAMES=new Map(Object.keys(PLACE).flatMap(d=>[d,...(ALSO[d]||'').split('|')].filter(Boolean).map(n=>[bare(n),d])))
// The usual name of a district, or '' when KAVAL does not know the place. It never guesses a near match.
const placeOf=s=>NAMES.get(bare(s))||''

const inTime=(r,o)=>!(o.from||o.to)||!!r.date&&(!o.from||r.date>=o.from)&&(!o.to||r.date<=o.to)
// options: {type, group, from, to, records}. records are replies from banks and phone companies.
function places(results,options={}){
 const rows=results.filter(r=>(!options.type||r.type?.id===options.type)&&(!options.group||r.campaign===options.group)&&inTime(r,options))
 const byName=new Map(),lost=new Map()
 for(const r of rows){
  const d=placeOf(r.district)
  if(!d){lost.set(r.district,[...(lost.get(r.district)||[]),r.id]);continue}
  if(!byName.has(d))byName.set(d,{name:d,at:PLACE[d],ids:[],groups:new Set(),types:{},dates:[]})
  const x=byName.get(d);x.ids.push(r.id);if(r.campaign)x.groups.add(r.campaign);if(r.date)x.dates.push(r.date)
  const t=r.type?.label||'Type not clear';x.types[t]=(x.types[t]||0)+1
 }
 const districts=[...byName.values()].map(x=>{
  const dates=x.dates.sort(),types=Object.entries(x.types).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1))
  return {name:x.name,at:x.at,count:x.ids.length,ids:x.ids,groups:[...x.groups].sort(),types:types.map(([label,n])=>({label,n})),first:dates[0]||'',last:dates[dates.length-1]||''}
 }).sort((a,b)=>b.count-a.count||(a.name<b.name?-1:1))
 // Two districts share a group when both hold complaints from it. These are the stations that should talk.
 const pairs=new Map()
 for(let i=0;i<districts.length;i++)for(let j=i+1;j<districts.length;j++){
  const shared=districts[i].groups.filter(g=>districts[j].groups.includes(g))
  if(shared.length)pairs.set(i+'|'+j,{a:districts[i].name,b:districts[j].name,groups:shared,count:rows.filter(r=>shared.includes(r.campaign)&&[districts[i].name,districts[j].name].includes(placeOf(r.district))).length})
 }
 // Where a bank or phone company says an account or number belongs, and which districts' complaints lead there.
 const spots=[],away=[]
 for(const s of options.records||[]){
  if(!s.place)continue
  const mine=rows.filter(r=>K.cluesOf(r).some(c=>c.kind===s.kind&&c.value===s.value)),to=placeOf(s.place)
  if(!mine.length)continue
  const from={};for(const r of mine){const d=placeOf(r.district);if(d)from[d]=(from[d]||0)+1}
  const spot={kind:s.kind,value:s.value,place:to||s.place,at:to?PLACE[to]:null,source:s.source,label:s.label,ref:s.ref,on:s.on,count:mine.length,from:Object.entries(from).map(([name,n])=>({name,n})).sort((a,b)=>b.n-a.n||(a.name<b.name?-1:1))}
  ;(to?spots:away).push(spot)
 }
 const top=(a,b)=>b.count-a.count||(a.value<b.value?-1:1)
 return {total:rows.length,noDate:options.from||options.to?results.filter(r=>!r.date).length:0,districts,unknown:[...lost].map(([name,ids])=>({name,ids})),pairs:[...pairs.values()].sort((a,b)=>b.groups.length-a.groups.length||b.count-a.count||(a.a+a.b<b.a+b.b?-1:1)),spots:spots.sort(top),away:away.sort(top)}
}
// GeoJSON as described in RFC 7946: longitude first, no reference system field, and no location given for unknown places.
function geojson(p,meta={}){
 const f=(geometry,properties)=>({type:'Feature',geometry,properties}),point=at=>at?{type:'Point',coordinates:[...at]}:null
 const note='The point is the district town, not the place where anything happened.'
 return {type:'FeatureCollection',
  kaval:{about:'KAVAL practice data. All complaints are invented.',made:meta.made||'',set:meta.set||'',filters:meta.filters||{},complaints:p.total,note},
  features:[
   ...p.districts.map(d=>f(point(d.at),{layer:'complaints',district:d.name,complaints:d.count,groups:d.groups,main_type:d.types[0]?.label||'',first:d.first,last:d.last,precision:'district'})),
   ...p.unknown.map(u=>f(null,{layer:'complaints',district:u.name,complaints:u.ids.length,groups:[],main_type:'',first:'',last:'',precision:'unknown place'})),
   ...p.spots.concat(p.away).map(s=>f(point(s.at),{layer:'source places',clue:s.value,kind:s.kind,place:s.place,complaints:s.count,source:s.label,reference:s.ref,as_of:s.on,precision:s.at?'district':'unknown place'})),
   ...p.spots.flatMap(s=>s.from.filter(x=>x.name!==s.place).map(x=>f({type:'LineString',coordinates:[[...PLACE[x.name]],[...s.at]]},{layer:'links',clue:s.value,from:x.name,to:s.place,complaints:x.n,meaning:'Complaints in the first district name this clue. The source places the clue in the second.'})))]}
}
Object.assign(K,{PLACE,placeOf,places,geojson})
})(globalThis)
