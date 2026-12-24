// Reads a long list for the local app, in its own process, so the page stays quick. No network.
// stdin: {category, rows} for the practice pile, or {category, file, name} for an officer's list. Also results (complaints) and weights.
// stdout: one JSON line at a time: {state}, then {done} or {error}.
for(const f of ['engine','campaigns','address','patrol','pile'])require('./'+f+'.js')
const fs=require('fs'),{createHash}=require('crypto'),K=globalThis.Kaval,say=x=>fs.writeSync(1,JSON.stringify(x)+'\n')
let text='';process.stdin.setEncoding('utf8')
process.stdin.on('data',d=>text+=d).on('end',()=>{
 try{
  const o=JSON.parse(text),began=Date.now();let last=0
  const run=K.patrol(o.category,{known:K.knownClues(o.results),weights:o.weights}),tell=more=>{const t=Date.now();if(t-last>=150){last=t;say({state:{...run.state(),...more}})}}
  const close=(result,more)=>say({done:{...result,...more,seconds:Math.round((Date.now()-began)/100)/10}})
  if(o.rows){
   const truth=new Map,n=Math.min(o.rows,K.PATROL_MOST);for(let i=0;i<n;i++){const p=K.pile(i);if(p.gang)truth.set(i+1,p.gang);run.add(p.text);if(!(i&2047))tell({of:n})}
   return close(K.finishPractice(run,truth),{practice:true,name:'Practice pile',column:'',more:false,warning:'',digest:''})
  }
  const size=fs.statSync(o.file).size,fd=fs.openSync(o.file,'r'),piece=Buffer.alloc(1<<20),digest=createHash('sha256');let at=0,decoder=null
  const reader=K.patrolReader(o.name,t=>run.add(t))
  for(;;){
   const n=fs.readSync(fd,piece,0,piece.length,at);if(!n)break
   const part=piece.subarray(0,n);if(!decoder)decoder=new TextDecoder(part[0]===255&&part[1]===254?'utf-16le':part[0]===254&&part[1]===255?'utf-16be':'utf-8')
   at+=n;digest.update(part);reader.push(decoder.decode(part,{stream:true}));tell({of:size,at})
  }
  fs.closeSync(fd);const tail=decoder?decoder.decode():'';if(tail)reader.push(tail)
  const info=reader.end();if(!run.state().read)throw Error('There is nothing to read in this file.')
  close(run.finish(),{practice:false,name:o.name,column:info.column,more:info.more,warning:info.warning,digest:digest.digest('hex')})
 }catch(x){say({error:x instanceof SyntaxError||x instanceof TypeError?'The list could not be read.':x.message})}
})
