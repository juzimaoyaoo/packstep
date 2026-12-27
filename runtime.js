import {connect,server} from './mcp.js'
import {solve,audit,purposes} from './solver.js'
const base=new URL('.',import.meta.url)
const fail=message=>{throw Error(message)}
const valid=(v,ok)=>ok||fail('Invalid '+v+'.')
const plain=o=>o&&Object.getPrototypeOf(o)===Object.prototype
const names=(o,keys)=>plain(o)&&Object.keys(o).every(k=>keys.includes(k))
const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y)
const named=s=>typeof s==='string'&&/^[a-z][a-z0-9_]{0,36}$/.test(s)
export function validate(s,x){
 if(s.enum)return valid('choice',s.enum.includes(x))
 if(s.type==='integer')return valid('integer in '+s.minimum+'–'+s.maximum,Number.isSafeInteger(x)&&s.minimum<=x&&x<=s.maximum)
 if(s.type==='boolean')return valid('switch',typeof x==='boolean')
 if(s.type==='string')return valid('request',typeof x==='string'&&x.length<=s.maxLength)
 if(s.type==='array'){
  valid('list length',Array.isArray(x)&&x.length>=s.minItems&&x.length<=s.maxItems)
  x.forEach(t=>validate(s.items,t));return
 }
 valid('object',s.type==='object'&&names(x,Object.keys(s.properties))&&s.required.every(k=>Object.hasOwn(x,k)))
 for(let k of Object.keys(x))validate(s.properties[k],x[k])
}
export function parse(def,entry,actions,links,peer=false){
 valid('resolved network',names(def,['metadata','tools'])&&names(def.metadata,['name','description'])&&def.metadata.name===entry.name&&typeof def.metadata.description==='string'&&Array.isArray(def.tools)&&def.tools.length>0&&def.tools.length<=12)
 const agents=new Map()
 for(const a of def.tools){
  valid('agent',names(a,['name','function','instructions','tools','mode'])&&named(a.name)&&!agents.has(a.name)&&!actions.has(a.name)&&!Object.hasOwn(links,a.name)&&typeof a.instructions==='string'&&names(a.function,['description','parameters'])&&typeof a.function.description==='string'&&a.function.parameters?.type==='object'&&Array.isArray(a.tools)&&a.tools.length>0&&a.tools.every(named)&&new Set(a.tools).size===a.tools.length)
  agents.set(a.name,a)
 }
 valid('front agent',agents.has(entry.front_man))
 for(let a of agents.values()){
  for(let key of a.tools)if(!agents.has(key)&&!actions.has(key)&&!Object.hasOwn(links,key))fail('Missing agent or unsupported capability: '+key)
  if(a.mode==='route')valid('router',!peer&&a.name===entry.front_man&&a.tools.length===2&&agents.has(a.tools[0])&&Object.hasOwn(links,a.tools[1]))
  else if(a.mode==='delegate')valid('delegation',a.tools.length===1&&agents.has(a.tools[0]))
  else if(a.mode==='action'){
   const action=actions.get(a.tools[0])
   valid('read action',a.tools.length===1&&action?.effect==='read'&&eq(a.function.parameters,action.inputSchema)&&(!peer||action.name==='replay_cartons'))
  }else fail('Unsupported agent mode.')
 }
 const visit=(key,path)=>{
  if(path.includes(key))fail('Composition cycle.')
  if(path.length>=5)fail('Depth budget exceeded.')
  for(let next of agents.get(key).tools)if(agents.has(next))visit(next,path.concat(key))
 }
 for(const name of agents.keys())visit(name,[])
 return agents
}
export function localRouter(model){
 function dense(x,w,b){return w.map((row,i)=>(b[i]+row.reduce((t,v,j)=>t+x[j]*v,0))/1e5)}
 return {id:'browser:packstep / intent-20-v2',async *infer(text){
  const tokens=text.toLowerCase().match(/[a-z]+/g)||[]
  if(!tokens.length||/\b(no|not|never|don't|without|except|instead|avoid paying)\b/i.test(text))fail('Use one positive goal, e.g. “less handling”.')
  const feats=new Set([...tokens,...tokens.slice(1).map((x,i)=>tokens[i]+' '+x)])
  const [w,b,v,c]=model.params
  const h=dense(model.vocab.map(t=>+feats.has(t)),w,b).map(Math.tanh)
  const y=dense(h,v,c)
  const high=Math.max(...y),p=1/y.reduce((s,n)=>s+Math.exp(n-high),0),goal=purposes[y.indexOf(high)]
  if(!goal||p<.78)fail('Unclear goal. Try “cheaper shipping”, “less air” or “fewest boxes”.')
  yield {goal}
 }}
}
const handlers=new Map([['solve_cartons',solve],['replay_cartons',audit]])
export function runtime({root=base,get=fetch,router=null,budget=9,timeout=75000}={}){
 let app,running=false
 const history=[]
 async function run(input,{inspect=false,consent=()=>false,trace=()=>{}}={}){
  if(running)fail('Another plan is running.')
  running=true
  let calls=0,requests=0
  const controller=new AbortController(),signal=controller.signal
  const timer=setTimeout(()=>controller.abort(),Math.min(timeout,90000))
  const say=t=>{history.push(t);if(history.length>32)history.shift();trace(t)}
  async function wait(p){
   signal.throwIfAborted()
   return new Promise((ok,no)=>{
    const stop=()=>no(Error('Time budget exceeded.'))
    signal.addEventListener('abort',stop,{once:true})
    Promise.resolve(p).then(ok,no).finally(()=>signal.removeEventListener('abort',stop))
   })
  }
  async function read(u,safeOrigins=[]){
   const url=new URL(u,root)
   if(++requests>8)fail('Fetch budget exceeded.')
   if(url.username||url.password||url.search||url.hash||url.protocol!=='https:'&&url.origin!==root.origin)fail('Unsupported destination.')
   if(url.origin!==root.origin){
    if(!safeOrigins.includes(url.origin))fail('Origin denied by policy.')
    if(!await wait(consent(url.href))){say('Permission declined');fail('Contact denied. Local plan retained.')}
    say('Approved GET · '+url.origin+' · '+url.pathname.split('/').pop())
   }
   const r=await wait(get(url.href,{mode:'cors',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal}))
   if(!r.ok||r.redirected||!r.body)fail('Could not read '+url.pathname.split('/').pop()+'.')
   const reader=r.body.getReader();let total=0,raw=''
   const decoder=new TextDecoder()
   while(true){
    const {value,done}=await wait(reader.read())
    if(done)break
    if((total+=value.length)>90000){controller.abort();fail('Artifact too large.')}
    raw+=decoder.decode(value,{stream:true})
   }
   return JSON.parse(raw+decoder.decode())
  }
  async function load(url,actions,links,origins,peer){
   const host=new URL('.',url),name=url.pathname.split('/').pop()
   const manifest=await read(new URL('agent-manifest.json',host),origins)
   valid('manifest',named(name)&&Array.isArray(manifest.networks)&&manifest.networks.every(n=>named(n.name)&&named(n.front_man)&&typeof n.hocon==='string')&&new Set(manifest.networks.map(n=>n.name)).size===manifest.networks.length)
   const entry=manifest.networks.find(n=>n.name===name)
   if(!entry)fail('No exact network match.')
   const def=await read(new URL(entry.hocon,host),origins)
   const agents=parse(def,entry,actions,links,peer)
   return {manifest,agents,front:entry.front_man}
  }
  try{
   if(!app){
    const cat=await read('catalog.json')
    const actions=new Map(cat.actions.map(a=>[a.name,a]))
    valid('site catalog',actions.size===2&&cat.actions.length===2&&cat.actions.every(a=>handlers.has(a.name)&&a.effect==='read'))
    const links=(await read('links.json')).networks.packstep
    const home=await load(new URL('packstep',root),actions,links,[],false)
    valid('model',home.manifest.llm?.router==='browser:packstep'&&home.manifest.llm?.model==='intent-20-v2')
    const model=router||localRouter(await read('intent.json'))
    const handle=server(cat,validate)
    const mcp=connect(msg=>handle(JSON.parse(JSON.stringify(msg))))
    app={home,actions,links,model,mcp}
   }
   const {home,actions,links,model}=app
   say('Router · '+model.id)
   async function invoke(net,name,args){
    signal.throwIfAborted()
    if(++calls>Math.min(9,budget))fail('Invocation budget exceeded.')
    const a=net.agents.get(name)
    validate(a.function.parameters,args)
    say('Agent · '+a.name)
    if(a.mode==='action'){
     const key=a.tools[0],act=actions.get(key)
     validate(act.inputSchema,args)
     say('MCP · local read · '+key)
     return app.mcp(key,args)
    }
    if(a.mode==='delegate')return invoke(net,a.tools[0],args)
    const order={...args.order}
    if(args.request){
     let n=0
     const stream=model.infer(args.request,signal)[Symbol.asyncIterator]()
     while(true){
      let part=await wait(stream.next())
      if(part.done)break
      if(++n>12)fail('Model response limit.')
      valid('model goal',purposes.includes(part.value.goal));order.goal=part.value.goal
     }
     if(!n)fail('Empty model response.')
     say('Predicted goal · '+order.goal)
    }else say('Explicit goal · '+order.goal)
    const plan=await invoke(net,a.tools[0],order)
    if(plan.blocked)return {order,plan}
    const proof={order,cartons:plan.cartons}
    const local=audit(proof)
    if(local.total!==plan.cost)fail('Price replay failed.')
    say('Local replay · '+local.units+' pieces')
    if(!inspect)return {order,plan,local}
    const url=new URL(links[a.tools[1]],root)
    if(url.href===new URL('packstep',root).href)fail('Composition cycle.')
    if(url.origin===root.origin||!url.pathname.endsWith('/'+a.tools[1]))fail('Invalid peer destination.')
    const peer=await load(url,actions,{},home.manifest.peer_policy.allowed_origins,true)
    say('Local execution · '+model.id+' · private keys 0')
    const receipt=await invoke(peer,peer.front,structuredClone(proof))
    if(!eq(receipt,local))fail('Certificate disagreement.')
    return {order,plan,local,receipt}
   }
   return await invoke(home,home.front,{order:structuredClone(input.order),request:input.request||''})
  }catch(e){say('Stopped · '+e.message);throw e}finally{clearTimeout(timer);running=false}
 }
 return {run,history:()=>history.slice()}
}
