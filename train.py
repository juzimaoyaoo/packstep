"""Train a small in-browser English objective classifier, no network or tokens required."""
import torch, re, json, itertools
torch.manual_seed(83)
torch.set_num_threads(1)
learn=[
'cost|the cheapest|cheapest|lowest price|cut postage|pay less|save money|lowest total|budget|cheap|lowest charge|economical|dollars|lower my bill|reduce spending|minimize rate|costs|save cash|low fees|cheaper shipping|spend less|prices|lower fees',
'space|volume|least volume|reduce air|ship less empty space|small footprint|minimize waste|compact|smallest cartons|pack tight|minimal void|reduce packaging|use less cardboard|least air|save room|highest fill|avoid waste|tighter packing|less filler|save space|less volume|less plastic',
'count|fewest boxes|fewer cartons|least parcels|one box|less handling|minimize packages|fewer labels|fewer trips|fewest shipments|fewest packages|fewest parcels|one carton|fewer boxes|fewer packages|fewer shipments|one parcel|reduce carton count|single shipment|one package|single box|single parcel|fewer parcels|fewest cartons',
'unknown|nothing|tell me|hello|weather|book pickup|write a story|whatever|pack this|show me a box|why|recommend|order|send|cancel|ship|shop|label|new cartons|box|boxes|packages|what if|help|print|parcels|estimate|postal|a package|carton|shipments|save|one|single|less|least|more|lower|reduce|small|few|only|parcel|money back|clear|shipping|the total|100 items'
]
prefix=['','please','i want','find','help me get','could i get','i would like','show me','give me','switch to','try','my goal is','prioritize','choose','i need','optimize for','use']
suffix=['','please','for this order','when shipping','for this batch','in this quote','for my shop']
def tokens(text):
 a=re.findall('[a-z]+',text.lower())
 return a+[x+' '+y for x,y in zip(a,a[1:])]
voc=sorted(set(k for row in learn for p in row.split('|') for k in tokens(p)))
def data(rows):
 X=torch.zeros(len(rows),len(voc))
 for i,(s,c) in enumerate(rows):
  for t in set(tokens(s)):
   if t in voc:X[i,voc.index(t)]=1
 return X,torch.tensor([c for s,c in rows])
rows=[(' '.join(v),i) for i,r in enumerate(learn) for v in itertools.product(prefix,r.split('|'),suffix)]
train=data(rows)
model=torch.nn.Sequential(torch.nn.Linear(len(voc),20),torch.nn.Tanh(),torch.nn.Linear(20,4))
opt=torch.optim.AdamW(model.parameters(),lr=.035)
for _ in range(160):
 opt.zero_grad()
 loss=torch.nn.functional.cross_entropy(model(train[0]),train[1])
 loss.backward()
 opt.step()
test=['The cheapest option','cut the postage','lowest possible price','help me save money','How do we spend less','Cheaper please','use less space','can we reduce the volume','I dislike waste','avoid shipping air','most compact option','minimize wasted space','use fewer boxes','fewest possible cartons','less handling for the crew','want fewer trips','how about one package','try to minimize count','print a label','order pickup','how is the weather','hi','add two boxes','tell me a joke']
x,y=data([(s,i//6)for i,s in enumerate(test)])
logits=model(x)
for s,c,p in zip(test,y.tolist(),logits.argmax(1).tolist()): print('ok' if c==p else 'MISS',s,c,p)
print('probe',int((logits.argmax(1)==y).sum()),'of',len(y))
json.dump(dict(vocab=voc,params=[(p.detach()*100000).round().int().tolist() for p in model.parameters()]),open('intent.json','w'),separators=(',',':'))
