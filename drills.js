import {runtime} from './runtime.js'
import {audit} from './solver.js'
export const example={x:146,y:51,z:96,mass:156,gap:3,qty:46,upright:true,goal:'cost'}
export async function drills(get,root,report){
 const blobs=new Map()
 for(const f of ['intent.json','agent-manifest.json','links.json','catalog.json','packstep.network.json','peer/agent-manifest.json','peer/loadcheck.network.json']){
  const res=await get(new URL(f,root))
  if(!res.ok)throw Error('Could not load '+f)
  blobs.set(f,await res.json())
 }
 const input={order:example,request:'save money',privateNote:'sentinel-private'}
 const cases=[
 ['Bad front','agent-manifest.json',v=>v.networks[0].front_man='missing','front agent'],
 ['Duplicate agent','packstep.network.json',v=>v.tools.push(v.tools[0]),'Invalid agent'],
 ['Missing reference','packstep.network.json',v=>v.tools[1].tools=['other'],'Missing agent'],
 ['Embedded code','packstep.network.json',v=>v.tools[0].code='disallowed','Invalid agent'],
 ['Internal cycle','packstep.network.json',v=>{v.tools[1].tools=['dispatcher'];v.tools[1].mode='delegate'},'Composition cycle'],
 ['Cross-site cycle','links.json',v=>v.networks.packstep.loadcheck=new URL('packstep',root).href,'Composition cycle'],
 ['Over budget',null,null,'Invocation budget'],
 ['Denied origin','agent-manifest.json',v=>v.peer_policy.allowed_origins=[],'Origin denied'],
 ['User declined',null,null,'Contact denied'],
 ['Wrong network','peer/agent-manifest.json',v=>v.networks[0].name='different','No exact network'],
 ['Forbidden peer action','peer/loadcheck.network.json',v=>v.tools[1].tools=['solve_cartons'],'Invalid read action'],
 ['Unavailable peer',null,null,'Could not read'],
 ['Valid replay',null,null,''],
 ['Short shipment',null,null,'Quantity mismatch'],
 ['Bad rate',null,null,'Rate mismatch'],
 ['Collision',null,null,'Overlap.']
 ]
 for(const [label,path,edit,expected] of cases){
  let contacts=0,consents=0,error='',reads=[]
  const api=runtime({root,budget:label==='Over budget'?1:9,get:async(raw,init)=>{
   const url=new URL(raw),remote=url.origin!==root.origin
   if(remote)contacts++
   if(label==='Unavailable peer'&&remote)return new Response('missing',{status:404})
   const key=(remote?'peer/':'')+url.pathname.split('/').pop()
   const v=structuredClone(blobs.get(key))
   if(path===key)edit(v)
   if(remote&&key.endsWith('manifest.json'))v.llm={model:'other',router:'untrusted'}
   reads.push([raw,init])
   return Response.json(v)
  }})
  try{
   const {order,plan,receipt}=await api.run(input,{inspect:true,consent:()=>{consents++;return label!=='User declined'}})
   if(receipt.total!==2128||receipt.units!==46||contacts!==2||consents!==2||!api.history().some(v=>v.includes('Local execution · browser:packstep')))throw Error('Unexpected replay.')
   if(label==='Short shipment')plan.cartons.shift()
   if(label==='Bad rate')plan.cartons[0].cost+=1
   if(label==='Collision')plan.cartons[0].items[1]=plan.cartons[0].items[0]
   audit({order,cartons:plan.cartons})
  }catch(e){error=e.message}
  if(reads.some(([url,init])=>init.credentials!=='omit'||init.redirect!=='error'||init.body||init.headers||url.includes('?')||JSON.stringify([url,init]).includes('sentinel-private'))||api.history().join().includes('sentinel-private'))throw Error('Privacy failure.')
  if((label==='Denied origin'||label==='User declined')&&contacts)throw Error('Unapproved request.')
  if(expected?!error.includes(expected):error)throw Error(label+' unexpected result: '+error)
  report(label,error||'2 approvals · 2 static GETs · 0 private fields · $21.28')
 }
}
