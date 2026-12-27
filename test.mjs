import {solve,stock,audit,fit} from './solver.js'
import {drills,example} from './drills.js'
import {runtime} from './runtime.js'
import {draw} from './draw.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const read=async url=>Response.json(JSON.parse(fs.readFileSync(url)))
const root=new URL('./',import.meta.url)
// Use fake HTTPS origins for fixture tests. Browser drills load the same real local data.
const host=new URL('https://packstep.test/')
const local=async url=>read(new URL(new URL(url).pathname.slice(1),root))
await drills(local,host,(a,b)=>console.log(a,b))
const api=runtime({root:host,get:local})
for(const [words,goal] of Object.entries({'less handling':'count','fewest boxes':'count','use less space':'space','cheap':'cost','minimize waste':'space','fewer labels':'count','cut postage':'cost'})){
 const r=await api.run({order:example,request:words})
 assert.equal(r.order.goal,goal)
}
await assert.rejects(api.run({order:example,request:'hello'}))
await assert.rejects(api.run({order:example,request:'not cheap'}))
const slow=runtime({root:host,get:()=>new Promise(()=>{}),timeout:10})
await assert.rejects(slow.run({order:example}),/budget/)
let r=solve(example);assert.equal(r.cost,2128);assert.equal(r.floor,2746);assert.equal(r.fits[2].uniform,36);assert.equal(r.fits[2].capacity,42)
assert.equal(solve({...example,qty:47}).cost,2383)
let seed=20261227
const rnd=n=>(seed=Math.imul(1664525,seed)+1013904223>>>0)%n
let checks=0,blocked=0,fits=0,drawn=0,compares=0,units=0
function layout(o,b){
 // Exhaustive independent enumeration: every pair of row counts, both axes, all allowed vertical choices.
 let d=[o.x,o.y,o.z].map(a=>a+2*o.gap),best=0
 for(let k of o.upright?[2]:[0,1,2]){
  let x=d[(k+1)%3],y=d[(k+2)%3],z=d[k]
  for(let [X,Y] of [b.inner,[b.inner[1],b.inner[0]]])
   for(let a=0;a*x<=X;a++)for(let t=0;t*y<=X-a*x;t++){
    best=Math.max(best,(a*Math.floor(Y/y)+t*Math.floor(Y/x))*Math.floor(b.inner[2]/z))
   }
 }
 return Math.min(best,Math.floor((b.limit-b.tare)/o.mass))
}
function brute(o,caps){
 // Exhaustive search over unordered multisets of carton/quantity choices for small cases.
 const choices=[]
 stock.forEach((b,i)=>{for(let n=1;n<=Math.min(caps[i],o.qty);n++)choices.push([n,b.base+b.step*(1+Math.trunc((o.mass*n+b.tare-1)/500)),b.inner.reduce((a,b)=>a*b)])})
 let opt=null
 function walk(left,start,cost,count,space){
  if(!left){
   const tuple=o.goal==='cost'?[cost,count,space]:o.goal==='count'?[count,cost,space]:[space,cost,count]
   const i=opt?tuple.findIndex((x,j)=>x!==opt[j]):-1
   if(!opt||i!==-1&&tuple[i]<opt[i])opt=tuple
  }else for(let j=start;j<choices.length;j++){
   const [n,v,s]=choices[j];if(n<=left)walk(left-n,j,cost+v,count+1,space+s)
  }
 }
 walk(o.qty,0,0,0,0)
 return opt
}
for(let i=0;i<2600;i++){
 let order={x:10+rnd(310),y:10+rnd(230),z:10+rnd(195),mass:1+rnd(2700),gap:rnd(21),qty:i<900?1+rnd(8):1+rnd(96),upright:rnd(7)<4,goal:['count','space','cost'][i%3]}
 const p=solve(order),caps=stock.map(b=>layout(order,b))
 assert.deepEqual(p.fits.map(v=>v.capacity),caps);fits+=3
 if(p.blocked){assert.equal(Math.max(...caps),0);blocked++;continue}
 const verified=audit({order,cartons:p.cartons})
 checks++;units+=verified.units;assert.equal(verified.total,p.cost);assert(p.fill<=1&&p.fill>0)
 if(i<900){
  const {cost,space,cartons}=p,count=cartons.length
  assert.deepEqual(brute(order,caps),order.goal==='cost'?[cost,count,space]:order.goal==='count'?[count,cost,space]:[space,cost,count]);compares++
 }
 if(i%10===0)for(let j=0;j<4;j++){
   const svg=draw(p.cartons[0],order,j);assert(!/NaN|undefined|Infinity/.test(svg));drawn++
 }
}
for(const x of [0,-1,NaN,1.5,97,'10',undefined])assert.throws(()=>solve({...example,qty:x}))
for(const [goal,price,n] of [['cost',3522,3],['count',3528,2],['space',5147,9]]){
 let r=solve({x:71,y:76,z:84,mass:306,gap:4,qty:52,upright:true,goal})
 assert.equal(r.cost,price);assert.equal(r.cartons.length,n)
}
console.log({checks,blocked,fits,compares,units,drawn})
console.log('PASS')
for(const o of [{x:650},{mass:9566},{x:540,y:320,z:190,qty:1,gap:6,upright:false}])assert(solve({...example,...o}).blocked)
const edge=solve({...example,mass:9565,qty:1});assert.equal(edge.cartons[0].gross,10000)
import {spawnSync} from 'node:child_process'
const msg=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params})
const input=[msg(1,'tools/list'),msg(2,'initialize',{clientInfo:{name:'lab',version:'1'},protocolVersion:'2025-06-18',capabilities:{}}),msg(undefined,'notifications/initialized'),msg(3,'tools/list'),msg(4,'tools/call',{name:'solve_cartons',arguments:example}),msg(5,'tools/call',{name:'replay_cartons',arguments:JSON.parse(fs.readFileSync('example.json'))}),msg(6,'tools/call',{name:'place_order',arguments:{}}),msg(7,'tools/call',{name:'solve_cartons',arguments:{...example,qty:0}}),'{'].join('\n')+'\n'
const child=spawnSync(process.execPath,['stdio.mjs'],{input,encoding:'utf8'})
assert.equal(child.status,0)
const replies=child.stdout.trim().split('\n').map(x=>JSON.parse(x))
assert.equal(replies.length,8);assert(replies[0].error);assert.equal(replies[2].result.tools.length,2);assert.equal(replies[3].result.structuredContent.cost,2128);assert.equal(replies[4].result.structuredContent.pairs,867);assert(replies[5].error);assert(replies[6].result.isError);assert.equal(replies[7].error.code,-32700)
console.log('PASS · oversize, weight boundary, MCP stdio 8 responses')
