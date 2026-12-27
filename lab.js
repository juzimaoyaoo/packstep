import {drills,example} from './drills.js'
import {validate} from './runtime.js'
import {audit} from './solver.js'
const $=k=>document.getElementById(k)
async function replay(proof){
 try{
  const schema=(await (await fetch('./catalog.json')).json()).actions.find(a=>a.name==='replay_cartons').inputSchema
  validate(schema,proof)
  const r=audit(proof)
  $('proof').className=''
  $('proof').textContent='Verified · '+r.units+' items · '+r.pairs+' pairs · $'+(r.total/100).toFixed(2)+' in modeled charges'
 }catch(e){reject(e)}
}
function reject(e){$('proof').className='error';$('proof').textContent='Rejected · '+e.message}
for(const k of ['clean','bad','price'])$(k).onclick=async()=>{
 try{
  const proof=await (await fetch('./example.json')).json()
  if(k==='bad')proof.cartons[0].items[1]=proof.cartons[0].items[0]
  if(k==='price')proof.cartons[0].cost++
  await replay(proof)
 }catch(e){reject(e)}
}
$('file').onchange=async()=>{
 const f=$('file').files[0]
 if(!f)return
 try{
  if(f.size>90000)throw Error('File exceeds 90 KB.')
  await replay(JSON.parse(await f.text()))
 }catch(e){reject(e)}
}
$('run').onclick=async()=>{
 const button=$('run');button.disabled=true;$('log').replaceChildren()
 let n=0
 try{
  await drills(fetch,new URL('.',location.href),(name,result)=>{
   const row=document.createElement('div'),title=document.createElement('b'),body=document.createElement('span')
   row.className='line';title.textContent='✓ '+name;body.textContent=result;row.append(title,body);$('log').appendChild(row);n++
  })
  $('summary').textContent=n+' of 16 expected outcomes confirmed.'
 }catch(e){$('summary').textContent='Stopped after '+n+' checks · '+e.message}
 finally{button.disabled=false}
}
