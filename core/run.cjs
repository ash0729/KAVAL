// Lets the local Python app call the same rules the browser uses, so there is only one set.
// stdin: {"fn":"review","args":[...]}  stdout: {"ok":result} or {"error":message}
for(const f of ['engine','campaigns','address','clues','places','sources','money','gate','qr','risk','profile','known','patrol','pile','cases','ask','casepile'])require('./'+f+'.js')
let text='';process.stdin.setEncoding('utf8')
process.stdin.on('data',d=>text+=d).on('end',()=>{
 try{const {fn,args}=JSON.parse(text);if(!Object.hasOwn(Kaval,fn)||typeof Kaval[fn]!=='function')throw Error('Unknown rule '+fn);process.stdout.write(JSON.stringify({ok:Kaval[fn](...args)}))}
 catch(x){process.stdout.write(JSON.stringify({error:x.message}))}
})
