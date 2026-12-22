(function(root){
function parseCSV(s){
 const rows=[], h='id,district,language,story,payee,contact,role'.split(',')
 let row=[],f='',q=false,closed=false
 for(let i=0;i<=s.length;i++){
 let c=i===s.length?'\n':s[i]
 if(q){if(c==='"'){if(s[i+1]==='"'){f+='"';i++}else{q=false;closed=true}}else f+=c;continue}
 if(c===','||c==='\n'||c==='\r'){row.push(f.trim());f='';closed=false
 if(c!==','){if(row.some(Boolean))rows.push(row);row=[]}continue}
 if(closed)throw Error('Unexpected character after quote')
 if(c==='"'){if(f)throw Error('Invalid quote');q=true}else f+=c
 }
 if(q||!rows.length||JSON.stringify(rows.shift())!==JSON.stringify(h)||!rows.length||rows.length>500)throw Error('Use the sample CSV header and 1–500 complete records.')
 const seen=new Set()
 return rows.map((r,i)=>{
 if(r.length!==7||!r[0]||!r[1]||!r[3]||seen.has(r[0])||!['victim','support','reported','unknown'].includes(r[6]))throw Error('Check record '+(i+1)+' for missing fields, duplicate ID or invalid role.')
 seen.add(r[0]);return Object.fromEntries(h.map((k,j)=>[k,r[j]]))})
}
function analyze(rows){
 const groups=new Map()
 for(let r of rows)if(r.payee){let k=r.payee.toLowerCase();if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
 return rows.map(r=>{
 const peers=(groups.get(r.payee.toLowerCase())||[]).filter(p=>p.id!==r.id)
 const corroborated=peers.some(p=>r.contact&&r.role==='reported'&&p.role==='reported'&&p.contact===r.contact)
 const excluded=rows.filter(p=>r.contact&&p.id!==r.id&&p.contact===r.contact&&(r.role!=='reported'||p.role!=='reported')).map(p=>p.id)
 return {...r,peers:peers.map(p=>p.id),excluded,priority:corroborated?'High':peers.length?'Review':'Routine'}
 }).sort((a,b)=>['High','Review','Routine'].indexOf(a.priority)-['High','Review','Routine'].indexOf(b.priority))
}
root.Kaval={analyze,parseCSV}
})(globalThis)
