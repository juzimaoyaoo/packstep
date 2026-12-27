import {stock} from './solver.js'
export function draw(c,order,turn=0,layer=0){
 const b=stock.find(x=>x.id===c.id)
 let [X,Y,Z]=b.inner,items=c.items.map(v=>v.slice())
 for(let i=0;i<turn%4;i++){
  items=items.map(([x,y,z,w,h,d])=>[Y-y-h,x,z,h,w,d]);[X,Y]=[Y,X]
 }
 const s=Math.min(464/((X+Y)*.866),267/(Z+.39*(X+Y)))
 const cx=290-.433*(X-Y)*s,cy=165+(Z-.39*(X+Y))*s/2
 const pt=(x,y,z)=>[cx+.866*(x-y)*s,cy+(.39*(x+y)-z)*s].map(v=>v.toFixed(2)).join(',')
 let art='<svg viewBox="0 0 580 344" role="img" aria-label="Isometric placement of '+c.n+' items in carton '+c.id+'"><defs><filter id="shade"><feGaussianBlur stdDeviation="8"/></filter></defs><g stroke-linejoin="round">'
 function face(coords,fill,line='#9a6e43',extra=''){art+='<polygon fill="'+fill+'" stroke="'+line+'" stroke-width="1.1" points="'+coords.map(v=>pt(...v)).join(' ')+'" '+extra+'/>'}
 function edge(a,b,color,dots=''){art+='<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'" stroke="'+color+'" stroke-dasharray="'+dots+'"/>'}
 const floor=[[0,0,0],[X,0,0],[X,Y,0],[0,Y,0]]
 face(floor,'#435574','none','opacity=".28" transform="translate(1 10)" filter="url(#shade)"')
 face(floor,'#ceb28c')
 face([[0,0,0],[X,0,0],[X,0,Z],[0,0,Z]],'#c79762')
 face([[0,0,0],[0,Y,0],[0,Y,Z],[0,0,Z]],'#e2b57d')
 const lifts=[...new Set(items.map(v=>v[2]))].sort((a,b)=>a-b)
 const visible=items.filter(v=>!layer||v[2]===lifts[layer-1])
 const focus=items.at(-1)
 visible.sort((a,b)=>a[2]-b[2]||a[0]+a[1]-b[0]-b[1])
 for(let v of visible){
  let [x,y,z,w,h,d]=v
  let t=Math.min(9,order.gap+.5,w*.09,h*.09,d*.09)
  x+=t;y+=t;z+=t
  w-=2*t;h-=2*t;d-=2*t
  const top=z+d,R=x+w,F=y+h
  const accent=v===focus
  const [light,left,right,ink]=accent?['#ffae72','#f17043','#c7502d','#963517']:['#a2bbfb','#547ee8','#2b51be','#153b93']
  face([[x,F,z],[R,F,z],[R,F,top],[x,F,top]],left,ink)
  face([[R,y,z],[R,F,z],[R,F,top],[R,y,top]],right,ink)
  face([[x,y,top],[R,y,top],[R,F,top],[x,F,top]],light,ink)
  face([[x+.43*w,y,top],[x+.57*w,y,top],[x+.57*w,F,top],[x+.43*w,F,top]],'#fff','none','opacity=".48"')
  if(w*s>27&&d*s>20)face([[x+.1*w,F,z+.53*d],[x+.36*w,F,z+.53*d],[x+.36*w,F,z+.8*d],[x+.1*w,F,z+.8*d]],'#f7f7ef','none','opacity=".88"')
 }
 const P=(...xyz)=>pt(...xyz).split(',').map(Number)
 for(const [a,b] of [[[0,Y,Z],[X,Y,Z]],[[X,0,Z],[X,Y,Z]],[[X,Y,Z],[X,Y,0]]])edge(P(...a),P(...b),'#2d465b','4 5')
 const lip=Math.min(Z*.14,15/s)
 face([[0,Y,0],[X,Y,0],[X,Y,lip],[0,Y,lip]],'#f7d7a3')
 face([[X,0,0],[X,Y,0],[X,Y,lip],[X,0,lip]],'#d8a466')
 function label(x,y,r,t){art+='<text transform="translate('+x+' '+y+') rotate('+r+')" fill="#304c60" font-size="13" text-anchor="middle" font-family="monospace">'+t+' mm</text>'}
 let m=P(X/2,Y,0),n=P(X,Y/2,0)
 label(m[0]-7,m[1]+20,24.25,X);label(n[0]+7,n[1]+20,-24.25,Y)
 const [a,t]=P(0,Y,Z),l=P(0,Y,0)[1]
 edge([a-9,t],[a-9,l],'#7893a3');label(a-16,(t+l)/2,-90,Z)
 return art+'</g></svg>'
}
