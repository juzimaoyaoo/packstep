import {fields,stock} from './solver.js'
import {runtime} from './runtime.js'
import {draw} from './draw.js'
const $=id=>document.getElementById(id),money=i=>'$'+(i/100).toFixed(2)
const ui=runtime(),examples=[[146,51,96,156,46,3,true],[205,132,12,82,18,2,true],[109,95,105,1150,16,6,true],[540,320,190,2850,1,6,false],[71,76,84,306,52,4,true]]
const labels={cost:'Lowest cost',count:'Fewest cartons',space:'Least carton volume'}
let active=null,turn=0,layer=0,index=0,version=0,busy=false,queue=null
for(const [key,[min,max]] of Object.entries(fields)){Object.assign($(key),{min,max,step:1})}
function load(i){
 let v=examples[i]
 Object.keys(fields).forEach((k,n)=>$(k).value=v[n])
 $('upright').checked=v[6];$('slide').value=$('qty').value;$('goal').value='cost';$('request').value='';turn=0
 update()
}
function fieldsNow(){return {...Object.fromEntries(Object.keys(fields).map(k=>[k,$(k).valueAsNumber])),upright:$('upright').checked,goal:$('goal').value}}
function btn(parent,text,fn,on=false){
 const e=document.createElement('button')
 e.textContent=text;e.type='button';e.onclick=fn;e.classList.toggle('on',on);if(on)e.setAttribute('aria-pressed','true')
 $(parent).appendChild(e);return e
}
function showCarton(){
 if(!active||active.plan.blocked)return
 const {plan:p,order:o}=active
 $('tabs').replaceChildren()
 const groups=new Map()
 p.cartons.forEach((c,i)=>{
  const k=c.id+' · '+c.n+' units'
  if(!groups.has(k))groups.set(k,{n:0,i})
  groups.get(k).n++
 })
 for(let [name,g] of groups)btn('tabs',(g.n>1?g.n+' × ':'')+name,()=>{index=g.i;layer=0;showCarton()},g.i===index)
 const c=p.cartons[index],levels=[...new Set(c.items.map(a=>a[2]))]
 $('sketch').innerHTML=draw(c,o,turn,layer)
 $('layers').replaceChildren()
 if(levels.length>1){
  btn('layers','All layers',()=>{layer=0;showCarton()},!layer)
  let picker=document.createElement('select')
  picker.style.cssText='width:auto;max-width:175px;height:30px;font-size:12px;margin:0;padding:3px'
  picker.setAttribute('aria-label','Inspect one layer')
  picker.add(new Option('Inspect one layer',0))
  levels.forEach((z,i)=>picker.add(new Option('Layer '+(i+1)+' / '+levels.length,i+1)))
  picker.value=layer;picker.onchange=()=>{layer=+picker.value;showCarton()}
  $('layers').appendChild(picker)
 }
 const n=layer?c.items.filter(v=>v[2]===levels[layer-1]).length:c.n
 $('caption').textContent=n+' shown · '+c.gross+' g packed · '+(layer&&layer!==levels.length?'single layer':'orange marks the last placement')
}
function adjust(n){$('qty').value=n;$('slide').value=n;custom()}
function custom(){$('preset').selectedIndex=5;update()}
function plot(){
 const {order:o,plan:p}=active
 const up=p.curve.find(v=>v.q>o.qty&&v.cost>p.cost),peak=Math.max(...p.curve.map(v=>v.cost))
 $('curve').replaceChildren()
 for(const v of p.curve){
  let el=btn('curve','',()=>adjust(v.q),v.q===o.qty)
  el.style.height=(50*v.cost/peak)+'px'
  el.title=v.q+' units · '+money(v.cost)+' · '+v.count+(v.count===1?' carton':' cartons')
  el.setAttribute('aria-label',el.title)
  if(v===up)el.classList.add('cliff')
  if(v.q===o.qty||v===up)el.innerHTML='<span>'+v.q+'</span>'
 }
 $('jump').textContent=up?'+'+money(up.cost-p.cost)+' at '+up.q+' units':'No increase in view'
 const f=p.fits.find(f=>p.cartons.some(c=>c.id===f.id&&c.n>f.uniform))
 $('insight').textContent=(f?'Mixed rows fit '+f.capacity+' in '+f.id+' instead of '+f.uniform+' on one grid. ':'')+(up&&up.q>o.qty+1?'Up to '+(up.q-1)+' ship for this price or less. ':'')+'Select a bar to replan.'
}
function enable(ok){for(let id of ['spin','print','export','peer'])$(id).disabled=!ok}
function clear(reason){
 active=null;enable(false)
 for(const id of ['quote','caption','layers','tabs','jump','curve','tested','insight','result'])$(id).replaceChildren()
 $('sketch').innerHTML='<div class="empty"><h2>Plan on hold</h2><p></p></div>'
 $('sketch').querySelector('p').textContent=reason
 $('quote').textContent='No quote'
}
function render(data){
 const {order:o,plan:p,local:r}=data
 if(p.blocked){
  clear('No carton fits within these limits. '+p.fits.map(f=>f.id+' · '+(!f.geometric?'too large':'over weight')).join(' / ')+'. Try less padding or allow rotation.')
  return
 }
 active=data;index=p.cartons.findIndex(c=>c.n===Math.max(...p.cartons.map(v=>v.n)));layer=0;enable(true)
 $('goal').value=o.goal;showCarton();plot()
 const rows={}
 for(let c of p.cartons){
  const key=c.id+' · '+c.n+' units'
  rows[key]??={n:0,cost:0};rows[key].n++;rows[key].cost+=c.cost
 }
 const savings=p.floor-p.cost, dollars=money(p.cost).slice(1).split('.')
 const msg=o.goal==='cost'?(savings>0?'Save '+money(savings)+' vs. one size ('+money(p.floor)+')':'Matches the best single-size rate'):labels[o.goal]+' selected'
 $('quote').innerHTML='<div class="cash"><span>$</span>'+dollars[0]+'.'+dollars[1]+'</div><div class="save">'+msg+'</div><div class="stamp">'+Object.entries(rows).map(([k,v])=>'<div><span>'+v.n+' × '+k+'</span><b>'+money(v.cost)+'</b></div>').join('')+'</div>'+[['Cartons',r.cartons],['Per unit',money(p.cost/o.qty)],['Product fill',(p.fill*100).toFixed(1)+'%']].map(([k,v])=>'<div class="stat">'+k+'<b>'+v+'</b></div>').join('')
 $('tested').textContent=r.units+' placements · '+r.pairs+' pairs checked. Weight, fit and price replayed locally.'
 $('result').textContent=''
}
async function update(request=''){
 version++
 const now=version
 if(busy){queue=()=>update(request);return}
 busy=true;enable(false)
 $('status').textContent='';$('status').className=''
 try{
  let data=await ui.run({order:fieldsNow(),request})
  if(now!==version)return
  render(data)
  if(request){$('status').textContent='Goal interpreted as “'+labels[data.order.goal]+'”.';$('request').value=''}
 }catch(e){
  if(!request)clear('Enter values inside each field’s range.')
  else enable(!!active)
  $('status').textContent=e.message;$('status').className='error'
 }finally{finish()}
}
function finish(){busy=false;const next=queue;queue=null;next?.()}
$('preset').onchange=e=>load(e.target.selectedIndex)
for(const k of [...Object.keys(fields),'upright','goal'])$(k).oninput=()=>{if(k==='qty')$('slide').value=$('qty').value;custom()}
$('slide').oninput=()=>adjust(+$('slide').value)
$('order').onsubmit=e=>{e.preventDefault();update($('request').value.trim())}
$('spin').onclick=()=>{turn=(turn+1)%4;showCarton()}
function consent(url){
 return new Promise(resolve=>{
  const gate=$('gate')
  $('why').textContent=url.endsWith('manifest.json')?'1 / 2 · Check which inspection networks are published.':'2 / 2 · Retrieve the exact loadcheck network as data.'
  $('dest').textContent=url
  gate.returnValue='deny'
  $('allow').onclick=()=>gate.close('yes');$('deny').onclick=()=>gate.close('deny')
  gate.onclose=()=>resolve(gate.returnValue==='yes');gate.showModal()
 })
}
$('peer').onclick=async()=>{
 if(!active||busy)return
 busy=true;$('peer').disabled=true
 $('result').className='';$('result').textContent='Awaiting inspection…'
 try{
  let data=await ui.run({order:active.order},{inspect:true,consent})
  if(data.receipt.total!==active.plan.cost)throw Error('Totals differ.')
  $('result').textContent='Passed · loadcheck confirmed '+money(data.receipt.total)+' across '+data.receipt.cartons+' cartons.'
 }catch(e){$('result').className='error';$('result').textContent=e.message}
 finally{$('peer').disabled=false;finish()}
}
function panel(title,body){
 $('content').innerHTML='<h2>'+title+'</h2>'+body;$('modal').showModal()
}
$('close').onclick=()=>$('modal').close()
$('network').onclick=()=>{
 panel('Agent log','<p>Latest 32 events. Neural text classification runs on this device. Explicit choices skip inference. Inspection loads only the peer definition.</p><code style="white-space:pre-wrap"></code><p><a href="lab.html">Run failure drills ↗</a></p>')
 $('content').querySelector('code').textContent=ui.history().join('\n')
}
$('tariff').onclick=()=>panel('Illustrative rates',stock.map(b=>'<h3>'+b.id+' · '+b.inner.join(' × ')+' mm inside</h3><p>'+b.tare+' g tare · '+b.limit+' g maximum gross<br>'+money(b.base)+' + '+money(b.step)+' per started 500 g including box.</p>').join('')+'<p>USD. No taxes, handling charges or external rate calls. Weight per item must include its individual wrap.</p>')
$('guide').onclick=()=>panel('Run a small dispatch desk','<p>Start with 46 tea tins. The large carton fits 42 in mixed rows. A small one takes four. Select 47 on the chart and watch the small carton change. For a three-way comparison select Jars, then try “fewest boxes” or “use less space”.</p><h3>What is optimized?</h3><p>One rectangular product, identical padding per face. A layer can contain two kinds of rows rotated by 90°. Layers repeat so every upper unit has a matching support below. Turn off the upright lock to allow a different top face.</p><p>The planner compares every carton count and split within these patterns. It cannot guarantee the best result for arbitrary 3D packing. Space uses total internal box volume. Ties favor fewer boxes for cost, lower cost for other goals.</p><h3>What stays here?</h3><p>Everything you type. The reference only appears on the local print sheet. The second check fetches two public JSON files with separate permission and runs them in this tab. This is a second code path, not certification by a carrier.</p><p><a href="lab.html">See network diagnostics</a></p>')
$('export').onclick=()=>{
 if(!active)return
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({order:active.order,cartons:active.plan.cartons},null,2)],{type:'application/json'}))
 a.download='packstep-proof.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('print').onclick=()=>{
 if(!active)return
 let {plan:p,order:o}=active
 const targets=new Map()
 p.cartons.forEach(c=>{let k=c.id+'-'+c.n;if(!targets.has(k))targets.set(k,{c,n:0});targets.get(k).n++})
 $('sheet').innerHTML='<h1>Packstep / '+o.qty+' units</h1><p id="ref"></p><p>'+[o.x,o.y,o.z].join(' × ')+' mm · '+o.mass+' g · pad '+o.gap+' mm per face · '+(o.upright?'upright':'rotation allowed')+' · '+money(p.cost)+' illustrative total</p>'+[...targets.values()].map(({c,n})=>'<div class="card"><h2>Prepare '+n+' × '+c.id+' · '+c.n+' pieces each</h2><p>'+c.gross+' g gross each · '+money(c.cost)+' each</p>'+draw(c,o)+'<p>Layer counts from bottom: '+[...new Set(c.items.map(t=>t[2]))].map(z=>c.items.filter(v=>v[2]===z).length).join(' / ')+'</p></div>').join('')
 $('ref').textContent=$('note').value;window.print();$('sheet').replaceChildren()
}
enable(false);load(0)
