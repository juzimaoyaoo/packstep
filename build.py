from pathlib import Path as P
import base64,re,hashlib,json
get=lambda name:(P('.')/name).read_text()
for page,leaf in [('index','app'),('lab','lab')]:
 docs=['agent-manifest.json','links.json','catalog.json','intent.json','packstep.network.json']
 if leaf=='lab':docs+=['peer/agent-manifest.json','peer/loadcheck.network.json','example.json']
 data={k:json.loads(get(k)) for k in docs}
 code="""const snapshot="""+json.dumps(data,ensure_ascii=False,separators=(',',':'))+""";
const nativeGet=globalThis.fetch.bind(globalThis)
const snapshotGet=(url,init)=>{
 const key=new URL(url,location.href)
 const prefix=new URL('.',location.href).href
 if(key.href.startsWith(prefix)){
   const name=key.href.slice(prefix.length)
   if(Object.hasOwn(snapshot,name))return Promise.resolve(Response.json(snapshot[name]))
 }
 return nativeGet(url,init)
}
"""
 for mod in ['solver','mcp','runtime']+(['draw','app'] if leaf=='app' else ['drills','lab']):
  txt=get(mod+'.js')
  if mod=='mcp':txt=txt.replace('handlers','mcpHandlers').replace('const version=', 'const mcpVersion=').replace('protocolVersion:version','protocolVersion:mcpVersion').replace('!==version','!==mcpVersion')
  txt=re.sub('(?m)^import .*?$','',txt)
  txt=re.sub('(?m)^export ','',txt)
  if mod=='app':txt=txt.replace('const ui=runtime()','const ui=runtime({get:snapshotGet})')
  if mod=='lab':txt=txt.replace("fetch('./","snapshotGet('./").replace('drills(fetch,','drills(snapshotGet,')
  code+='\n'+txt+'\n'
 assert '</script' not in code.lower()
 codeHash=base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()
 html=P('planner.template' if page=='index' else 'lab.template').read_text().replace("default-src 'self';","default-src 'self'; script-src 'sha256-"+codeHash+"';")
 html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+get('style.css')+'</style>')
 html=html.replace('<script type="module" src="'+leaf+'.js"></script>','<script type="module">'+code+'</script>')
 P(page+'.html').write_text(html)

 print(page,len(html.encode()),codeHash)
