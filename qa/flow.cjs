// Exercises the actual bundled scripts using a minimal DOM substitute. No rendering.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const html=fs.readFileSync(__dirname+'/../KAVAL-Demo.html','utf8')
const nodes={},node=id=>nodes[id]??={value:'',selectedIndex:0,children:[],click(){this.onclick?.()}}
let output
const ctx={window:null,document:{getElementById:node,createElement:()=>node('download')},URL:{createObjectURL(blob){output=blob;return 'blob:'}},Blob,setTimeout(){}}
ctx.window=ctx
for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInNewContext(m[1],ctx)
async function run(){
assert.match(node('detail').innerHTML,/TN-044/)
node('search').value='Salem';node('search').oninput()
assert.match(node('detail').innerHTML,/Contact match excluded/)
node('review').click();node('export').click()
assert.equal(JSON.parse(await output.text()).record.id,'TN-043')
node('reset').click()
assert.match(node('stats').innerHTML,/0 \/ 6/)
await node('file').onchange({target:{files:[{text:async()=> 'bad'}]}})
assert.match(node('msg').textContent,/sample CSV/)
await node('file').onchange({target:{files:[{text:async()=>ctx.sample.replace('Coimbatore','<img>')}]}})
assert.match(node('detail').innerHTML,/&#60;img&#62;/)
console.log('PASS · 6 bundled interaction checks with DOM substitute')
}
run().catch(e=>{console.error(e);process.exitCode=1})
