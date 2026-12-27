import {solve,audit} from './solver.js'
const version='2025-06-18',handlers=new Map([['solve_cartons',solve],['replay_cartons',audit]])
export function server(catalog,validate){
 let state='cold'
 const tools=catalog.actions.map(({name,description,inputSchema})=>({name,description,inputSchema,annotations:{readOnlyHint:true,openWorldHint:false}}))
 return function handle(m){
  const id=m?.id??null
  const reject=(code,message)=>({jsonrpc:'2.0',id,error:{code,message}})
  const ok=result=>({jsonrpc:'2.0',id,result})
  if(m?.jsonrpc!=='2.0'||typeof m.method!=='string')return reject(-32600,'Invalid request')
  if(id===null){
   if(m.method==='notifications/initialized'&&state==='negotiating')state='ready'
   return
  }
  if(m.method==='ping')return ok({})
  if(m.method==='initialize'&&state==='cold'){
   if(!m.params?.clientInfo||typeof m.params.protocolVersion!=='string'||!m.params.capabilities)return reject(-32602,'Invalid initialization')
   state='negotiating'
   return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},serverInfo:{name:'packstep',version:'1.0.0'}})
  }
  if(state!=='ready')return reject(-32600,'Initialize first')
  if(m.method==='tools/list')return ok({tools})
  if(m.method!=='tools/call')return reject(-32601,'Unknown method')
  const tool=tools.find(v=>v.name===m.params?.name)
  if(!tool||!handlers.has(tool.name))return reject(-32602,'Unknown tool')
  try{
   validate(tool.inputSchema,m.params.arguments)
   const value=handlers.get(tool.name)(m.params.arguments)
   return ok({structuredContent:value,content:[{type:'text',text:JSON.stringify(value)}],isError:false})
  }catch(e){return ok({isError:true,content:[{type:'text',text:e.message}]})}
 }
}
// The browser uses an in-memory JSON transport. The same server is exposed over stdio by stdio.mjs.
export function connect(exchange){
 let seq=0
 function call(method,params){
  const id=++seq
  const rsp=exchange({jsonrpc:'2.0',method,params,id})
  if(rsp?.jsonrpc!=='2.0'||rsp.id!==id||rsp.error)throw Error(rsp?.error?.message||'MCP response mismatch.')
  return rsp.result
 }
 const caps=call('initialize',{protocolVersion:version,capabilities:{},clientInfo:{name:'packstep-browser',version:'1.0.0'}})
 if(caps.protocolVersion!==version||!caps.capabilities?.tools)throw Error('Unsupported MCP capability.')
 exchange({jsonrpc:'2.0',method:'notifications/initialized'})
 const {tools}=call('tools/list',{})
 return (name,args)=>{
  if(!tools.some(t=>t.name===name&&t.annotations.readOnlyHint))throw Error('Unlisted tool.')
  const res=call('tools/call',{name,arguments:args})
  if(res.isError)throw Error(res.content[0].text)
  return res.structuredContent
 }
}
