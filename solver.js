// All dimensions are integer millimetres. Prices are cents, weights grams.
export const stock=[
 {id:"S",inner:[240,180,120],limit:2000,tare:115,base:428,step:37},
 {id:"M",inner:[360,260,200],limit:5000,tare:260,base:634,step:41},
 {id:"L",inner:[520,380,300],limit:10000,tare:435,base:982,step:46}
]
export const fields={x:[10,650],y:[10,650],z:[10,650],mass:[1,12000],qty:[1,96],gap:[0,25]}
export const purposes=['cost','space','count']
export const schema={type:'object',additionalProperties:false,required:[...Object.keys(fields),'upright','goal'],properties:{
 ...Object.fromEntries(Object.entries(fields).map(([k,[minimum,maximum]])=>[k,{type:'integer',minimum,maximum}])),upright:{type:'boolean'},goal:{enum:purposes}}}
export function check(o){
 if(!o||Object.getPrototypeOf(o)!==Object.prototype||Object.keys(o).length!==schema.required.length||!schema.required.every(k=>Object.hasOwn(o,k)))throw Error('Use only the eight shipment fields.')
 for(const [k,[a,b]] of Object.entries(fields))if(!Number.isSafeInteger(o[k])||o[k]<a||o[k]>b)throw Error(k+' must be a whole number from '+a+' to '+b+'.')
 if(typeof o.upright!=='boolean'||!purposes.includes(o.goal))throw Error('Choose orientation and a supported goal.')
 return o
}
const vol=([a,b,c])=>a*b*c
const sorted=a=>a.slice().sort((x,y)=>x-y)
export function fit(o,b){
 const dims=[o.x,o.y,o.z].map(x=>x+2*o.gap)
 const [X,Y,Z]=b.inner, weight=Math.floor((b.limit-b.tare)/o.mass)
 let best=0,uniform=0,pattern
 for(let k of o.upright?[2]:[2,0,1]){
  const w=dims[(k+1)%3],h=dims[(k+2)%3],z=dims[k],levels=Math.floor(Z/z)
  if(!levels)continue
  for(const flip of [false,true]){
   const [A,B]=flip?[Y,X]:[X,Y]
   const N=Math.floor(A/w),M=Math.floor(A/h)
   for(let i=0;i<=Math.floor(B/h);i++){
    const j=Math.floor((B-i*h)/w)
    const n=(i*N+j*M)*levels
    if(!i||!j)uniform=Math.max(uniform,n)
    if(n>best){best=n;pattern={flip,i,j,N,M,w,h,z,levels}}
   }
  }
 }
 return {id:b.id,capacity:Math.min(best,Math.max(0,weight)),geometric:best,weight:Math.max(0,weight),uniform:Math.min(uniform,Math.max(0,weight)),pattern}
}
function lay(p,count){
 const {flip,i,j,N,M,w,h,z,levels}=p,arr=[]
 for(let k=0;k<levels;k++)for(let r=0;r<i+j;r++)for(let a=0;a<(r<i?N:M);a++){
  const W=r<i?w:h,H=r<i?h:w,x=a*W,y=r<i?r*h:i*h+(r-i)*w
  arr.push(flip?[y,x,k*z,H,W,z]:[x,y,k*z,W,H,z])
  if(arr.length===count)return arr
 }
 throw Error('Insufficient placement slots.')
}
function rate(o,b,n){return b.base+b.step*Math.ceil((b.tare+o.mass*n)/500)}
const order={cost:['cost','count','space'],count:['count','cost','space'],space:['space','cost','count']}
function less(a,b,goal){
 if(!b)return true
 for(const key of order[goal])if(a[key]!==b[key])return a[key]<b[key]
 return false
}
function optimize(o,options,max){
 const table=[{cost:0,count:0,space:0}]
 for(let i=1;i<=max;i++){
  let best
  for(const {b,f} of options)for(let n=Math.min(i,f.capacity);n>=1;n--){
   const tail=table[i-n]
   if(!tail)continue
   const test={cost:tail.cost+rate(o,b,n),count:tail.count+1,space:tail.space+vol(b.inner),id:b.id,n}
   if(less(test,best,o.goal))best=test
  }
  table.push(best)
 }
 return table
}
export function solve(o){
 check(o)
 const all=stock.map(b=>({b,f:fit(o,b)})),fits=all.map(v=>v.f)
 const table=optimize(o,all,Math.min(96,o.qty+12)),best=table[o.qty]
 if(!best)return {fits,blocked:true}
 const cartons=[]
 for(let i=o.qty;i>0;){
  const {n,id}=table[i],{b,f}=all.find(x=>x.b.id===id)
  cartons.push({id,n,cost:rate(o,b,n),gross:o.mass*n+b.tare,items:lay(f.pattern,n)})
  i-=n
 }
 const curve=table.map((v,q)=>({q,cost:v.cost,count:v.count,space:v.space})).slice(Math.max(1,o.qty-12))
 const single=all.map(s=>({id:s.b.id,plan:optimize(o,[s],o.qty)[o.qty]||null}))
 const floor=Math.min(...single.filter(v=>v.plan).map(v=>v.plan.cost))
 return {fits,cartons,cost:best.cost,space:best.space,curve,single,floor,fill:o.qty*vol([o.x,o.y,o.z])/best.space}
}
// Independently replay a public placement certificate. No optimizer, notes, account or tariff supplied by the caller.
export function audit({order:o,cartons}){
 check(o)
 if(!Array.isArray(cartons)||!cartons.length||cartons.length>o.qty)throw Error('Invalid carton list.')
 let total=0,units=0,pairs=0
 for(const c of cartons){
  const b=stock.find(x=>x.id===c.id)
  if(!b||!Number.isInteger(c.n)||c.n<1||c.n>96||!Array.isArray(c.items)||c.items.length!==c.n)throw Error('Invalid carton.')
  const grams=b.tare+c.n*o.mass
  if(grams>b.limit||grams!==c.gross)throw Error('Gross mass mismatch.')
  const cents=b.base+b.step*Math.floor((grams+499)/500)
  if(c.cost!==cents)throw Error('Rate mismatch.')
  for(const [i,item] of c.items.entries()){
   if(!Array.isArray(item)||item.length!==6||!item.every(Number.isSafeInteger))throw Error('Invalid solid.')
   const dim=item.slice(3)
   if(sorted(dim).join()!=sorted([o.x,o.y,o.z].map(v=>v+2*o.gap)).join()||o.upright&&dim[2]!==o.z+2*o.gap)throw Error('Orientation mismatch.')
   if(b.inner.some((d,j)=>item[j]<0||item[j]+dim[j]>d))throw Error('Outside carton.')
   let support=item[2]===0
   for(let u=0;u<i;u++){
    const t=c.items[u]
    if([0,1,2].every(j=>item[j]<t[j]+t[j+3]&&t[j]<item[j]+dim[j]))throw Error('Overlap.')
    if(item[2]===t[2]+t[5]&&[0,1,3,4].every(j=>item[j]===t[j]))support=true
    pairs++
   }
   if(!support)throw Error('Unsupported stack.')
  }
  units+=c.n;total+=cents
 }
 if(units!==o.qty)throw Error('Quantity mismatch.')
 return {units,pairs,total,cartons:cartons.length}
}
