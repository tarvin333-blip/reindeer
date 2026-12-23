# python3 poses.py [preview.png]  -> cuts every cut-in pose (and the Vanguard portrait) into rig layers:
# public/assets/rigs/{key}.webp + src/graphics/rigBoxes.ts (sizes and layer boxes for layerRig.ts).
# Polygons are in art pixels (the stored pictures are 2x). Unclear edge pixels stay with the body; a layer
# that lies behind something is painted on underneath it (`under` px), so nothing opens up when it moves.
import numpy as np, sys, json, os
from PIL import Image, ImageDraw
from scipy import ndimage as nd
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../');PUB=ROOT+'public/assets/'
hair=lambda r,g,b:(b>=r-4)&(b-r<62)
green=lambda r,g,b:(g>r+16)&(b-g<4)
teal=lambda r,g,b:(g>r+22)&(b-g<24)
cloth=lambda r,g,b:~((r>g+45)&(r>125)&(b<r-55))&~((b>r+22)&(r+g+b>400)) # not skin, not lavender steel
# key: (file, rows kept, {layer: (polygons, colour rule, painted px underneath)}, back layers, front layers, fx polygons)
S={
'frost_atk_a':('heroes/frost/cut_atk_a',262,{
  'capeL':([[(0,100),(150,100),(150,215),(0,215)]],green,18),
  'capeR':([[(180,110),(225,110),(225,200),(180,200)]],green,10),
  'tail':([[(55,50),(110,50),(125,71),(143,71),(147,77),(158,77),(164,86),(163,101),(152,103),(140,111),(126,113),(122,121),(80,125),(55,125)]],hair,14),
  'staff':([[(70,180),(122,166),(122,174),(82,194),(70,194)],[(144,160),(272,125),(279,125),(282,133),(148,170)],[(299,111),(318,100),(330,88),(345,88),(348,76),(372,74),(374,84),(400,78),(428,82),(428,88),(402,106),(392,117),(376,124),(362,130),(352,128),(330,126),(316,125),(300,126)]],None,0)},
  ['capeL','capeR','tail'],['staff'],[[(224,0),(427,0),(427,262),(258,262),(240,208),(262,190),(262,136),(300,136),(300,110),(240,105)]]),
'frost_atk_b':('heroes/frost/cut_atk_b',300,{
  'capeL':([[(45,150),(140,150),(140,250),(45,250)]],green,16),
  'capeR':([[(172,165),(250,165),(250,275),(172,275)]],green,14),
  'tail':([[(103,141),(105,122),(120,111),(133,115),(146,118),(149,142),(123,140),(117,138)],[(86,151),(96,151),(117,160),(121,166),(118,178),(112,184),(88,184)]],hair,16),
  'staff':([[(95,84),(108,60),(110,30),(116,16),(160,-1),(160,20),(150,48),(134,54),(120,60),(104,80),(98,90),(91,90),(88,87)],[(79,101),(82,107),(20,180),(12,204),(0,204),(0,194),(72,102)]],None,0)},
  ['capeL','capeR','tail'],['staff'],[[(287,100),(369,100),(369,210),(280,210),(280,172),(287,165)]]),
'frost_hurt_a':('heroes/frost/cut_hurt_a',262,{
  'capeL':([[(8,105),(118,105),(130,118),(160,128),(168,134),(150,136),(150,215),(8,232)]],teal,18),
  'capeR':([[(198,145),(222,145),(222,192),(198,192)]],teal,8),
  'tail':([[(12,22),(66,22),(100,45),(118,56),(140,37),(147,37),(148,42),(156,52),(149,58),(147,66),(147,76),(143,78),(120,90),(105,96),(85,92),(55,85),(55,65),(42,84),(28,84),(28,66),(12,62)]],hair,14),
  'staff':([[(56,261),(56,255),(80,236),(100,224),(140,193),(149,200),(105,240),(88,252),(72,261)],[(156,181),(246,113),(250,121),(164,190)],[(258,101),(280,82),(282,62),(294,48),(318,34),(352,26),(350,50),(342,70),(326,82),(308,92),(296,88),(266,108),(262,108)]],None,0)},
  ['capeL','capeR','tail'],['staff'],[[(234,0),(431,0),(431,262),(280,262),(262,230),(264,160),(262,96),(222,80),(222,66),(234,60)]]),
'frost_hurt_b':('heroes/frost/cut_hurt_b',282,{
  'capeL':([[(25,222),(25,158),(80,157),(118,156),(150,131),(155,136),(155,146),(147,157),(141,166),(135,176),(127,190),(117,203),(111,211),(105,222),(100,226),(86,205),(60,200)]],None,14),
  'capeR':([[(232,129),(244,138),(249,143),(258,152),(266,170),(280,188),(300,208),(303,234),(288,256),(280,240),(270,222),(250,215),(240,204),(228,179),(219,170),(220,160),(226,146)]],None,14),
  'tail':([[(80,55),(162,60),(166,64),(180,68),(184,74),(186,92),(170,97),(160,108),(156,117),(151,122),(148,132),(145,140),(120,150),(80,150)]],hair,14)},
  ['capeL','capeR','tail'],[],[]),
'vanguard_atk_a':('heroes/vanguard/cut_atk_a',245,{
  'capeL':([[(0,202),(0,155),(20,131),(60,119),(112,106),(112,120),(110,150),(109,175),(114,184),(130,186),(144,184),(151,172),(150,152),(152,140),(156,124),(167,122),(170,132),(170,150),(162,156),(159,170),(149,178),(145,192),(136,204),(130,215),(121,232),(121,245),(70,230),(50,200)]],cloth,16),
  'capeR':([[(264,150),(265,162),(252,190),(243,197),(241,190),(246,170),(256,160)]],None,10),
  'shield':([[(288,88),(348,73),(382,99),(382,160),(372,245),(290,245),(289,178),(280,160),(287,142)]],None,0)},
  ['capeL','capeR'],['shield'],[]),
'vanguard_atk_b':('heroes/vanguard/cut_atk_b',262,{
  'capeL':([[(0,186),(0,160),(28,119),(60,110),(110,110),(148,101),(145,110),(125,120),(113,131),(102,146),(97,180),(91,196),(88,215),(94,230),(110,232),(130,228),(136,206),(128,190),(137,176),(148,166),(151,157),(170,156),(171,172),(171,190),(164,198),(160,214),(149,222),(143,235),(134,262),(50,262),(40,215)]],cloth,16),
  'capeR':([[(288,174),(293,180),(275,229),(262,234),(263,215),(271,196)]],None,10),
  'shield':([[(312,60),(385,25),(398,26),(449,66),(450,92),(461,146),(452,262),(352,262),(334,190),(316,146),(322,96)]],None,0)},
  ['capeL','capeR'],['shield'],[[(455,100),(475,100),(475,262),(448,262),(456,190)],[(312,205),(334,205),(350,262),(300,262),(300,240)]]),
'vanguard_hurt_a':('heroes/vanguard/cut_hurt_a',245,{
  'capeL':([[(25,245),(25,205),(60,179),(104,156),(105,165),(105,190),(107,206),(117,217),(138,218),(149,207),(149,192),(138,180),(150,160),(151,146),(167,141),(171,160),(167,175),(165,192),(155,207),(148,222),(138,245)]],cloth,16),
  'capeR':([[(265,162),(276,165),(273,206),(263,208),(257,190)]],None,10),
  'shield':([[(290,84),(320,78),(345,58),(350,58),(388,88),(388,125),(394,145),(388,245),(322,245),(305,195),(289,148),(297,130),(291,110)]],None,0)},
  ['capeL','capeR'],['shield'],[[(384,40),(452,40),(452,245),(392,245),(395,146),(389,128),(389,88)]]),
'vanguard_hurt_b':('heroes/vanguard/cut_hurt_b',285,{
  'capeL':([[(0,285),(5,245),(18,222),(78,206),(84,230),(92,254),(92,285)],[(131,186),(149,184),(151,200),(151,214),(142,222),(144,235),(138,246),(126,244),(125,222),(131,206)]],cloth,16),
  'shield':([[(284,116),(320,107),(374,84),(383,84),(439,123),(438,185),(445,212),(438,285),(298,285),(278,210),(290,190),(288,152)]],None,0)},
  ['capeL'],['shield'],[]),
'vanguard':('portraits/vanguard',593,{
  'cape':([[(28,420),(34,395),(52,260),(60,230),(68,222),(67,255),(61,272),(60,292),(68,320),(78,342),(83,362),(95,374),(103,380),(101,398),(102,410),(110,418),(110,444),(66,462)],
           [(114,284),(112,262),(122,246),(127,256),(127,284),(125,300),(119,318),(114,326)],[(164,446),(176,402),(187,395),(194,434),(188,446)],[(243,243),(258,258),(258,266),(243,272)]],cloth,16),
  'shield':([[(228,277),(262,269),(280,263),(284,252),(290,244),(318,240),(336,262),(336,275),(360,279),(360,320),(364,360),(350,470),(303,570),(290,565),(240,470),(222,360),(232,320)]],None,0)},
  ['cape'],['shield'],[]),
}
def cut(key):
  f,rows,layers,back,front,fxp=S[key]
  im=Image.open(PUB+f+('.png' if f[0]=='p' else '.webp')).convert('RGBA');im=im.resize((im.width//2,im.height//2),0).crop((0,0,im.width//2,rows))
  A=np.array(im).astype(int);H,W=A.shape[:2];r,g,b=(A[...,i] for i in range(3));op=A[...,3]>100
  def poly(ps):
    m=Image.new('L',(W,H));d=ImageDraw.Draw(m)
    for p in ps:d.polygon([(x,y+6 if y>=rows-1 else y) for x,y in p],fill=1)
    return np.array(m)>0
  M={}
  for n,(ps,rule,_) in layers.items():
    m=op&poly(ps)
    if rule:
      m&=rule(r,g,b)|((r+g+b<150) if rule is cloth else False)
      m=nd.binary_closing(m,iterations=2)&op&poly(ps)&nd.binary_dilation(m,iterations=1)
      # outline pixels on the free side belong to the layer
      free=nd.binary_dilation(~op,iterations=2)
      m|=op&poly(ps)&nd.binary_dilation(m,iterations=2)&free
    M[n]=m
  # loose pieces fly on their own layer
  lb,k=nd.label(op,np.ones((3,3)));sz=nd.sum(op,lb,range(k+1));big=int(np.argmax(sz[1:]))+1
  taken=np.zeros((H,W),bool)
  for n in layers: taken|=M[n]
  fx=op&(lb!=big)
  if fxp: fx|=op&poly(fxp)
  for n in layers:
    if n in ('staff','shield'): fx&=~M[n]
    else: M[n]&=~fx
  for n in layers: # crumbs go back to the body
    l2,q=nd.label(M[n],np.ones((3,3)));s2=nd.sum(M[n],l2,range(q+1));M[n]&=s2[l2]>30
  F=np.zeros((H,W),bool);B=F.copy()
  for n in front:F|=M[n]
  for n in back:M[n]&=~F;B|=M[n]
  body=op&~F&~B&~fx
  if 'shield' in M: # slivers of the shield's rim go to the shield
    rim=body&~nd.binary_opening(body,np.ones((5,5)))&nd.binary_dilation(M['shield'],iterations=4)
    l2,q=nd.label(body&~rim,np.ones((3,3)));s2=nd.sum(body&~rim,l2,range(q+1))
    rim|=body&~rim&(s2[l2]<120)&nd.binary_dilation(M['shield'],iterations=6)
    M['shield']|=rim;F|=rim;body&=~rim
  l2,q=nd.label(body,np.ones((3,3)));s2=nd.sum(body,l2,range(q+1));crumb=body&(s2[l2]<12);body&=~crumb
  for n in back: # crumbs along a seam join the cloth or hair next to them
    t=crumb&nd.binary_dilation(M[n],iterations=2);M[n]|=t;B|=t;crumb&=~t
  fx|=crumb
  def paint(m,hole,src,dist):
    o=np.zeros_like(A);o[m]=A[m]
    if dist:
      d,(iy,ix)=nd.distance_transform_edt(~src,return_indices=True);h=hole&~m&(d<=dist);o[h]=A[iy[h],ix[h]]
      o[h,3]=255
    o[m|(o[...,3]>0),3]=255
    if dist: # calm the painted part
      md=np.stack([nd.median_filter(o[...,c],5) for c in range(3)],-1);h&=md.sum(-1)>130;o[h,:3]=md[h]
    return o
  lum=r+g+b;out={}
  for i,n in enumerate(back):
    above=body|F
    near=nd.binary_dilation(M[n],iterations=3)
    for k2 in back[i+1:]: above|=M[k2]&near
    above&=nd.binary_erosion(op,iterations=5,border_value=1)|near # never peeks out past the outline
    ps,rule,dist=layers[n];good=M[n]&(lum>130);good&=rule(r,g,b) if rule else True
    out[n]=paint(M[n],above,good,dist)
  # under a staff the whole body goes on, under a shield only its edge
  out['body']=paint(body,F,body&(lum>210)&~nd.binary_dilation(lum<180),9)
  for n in front: out[n]=paint(M[n],F,M[n],0)
  if fx.sum()>60: out['fx']=paint(fx,F,fx,0)
  return (W,H),{n:v.clip(0,255).astype('uint8') for n,v in out.items()}
def pack(L):
  G=3;it=[]
  for n,v in L.items():
    i=Image.fromarray(v);bb=i.getbbox();it.append((n,bb,i.crop(bb)))
  AW=512 if max(i.width for _,_,i in it)+2*G<=512 else 640
  x=y=G;row=0;pos={}
  for n,bb,i in sorted(it,key=lambda q:-q[2].height):
    if x+i.width+G>AW:x=G;y+=row+G;row=0
    pos[n]=(x,y);x+=i.width+G;row=max(row,i.height)
  at=Image.new('RGBA',(AW,y+row+G))
  for n,_,i in it:at.paste(i,pos[n])
  return at,{n:[*pos[n],bb[0],bb[1],i.width,i.height] for n,bb,i in it}
if __name__=='__main__':
  data={};prev=[]
  for key in S:
    size,L=cut(key);at,boxes=pack(L);at.save(PUB+f'rigs/{key}.webp',lossless=True,exact=False)
    data[key]={'size':list(size),'atlas':list(at.size),'box':boxes};prev.append((key,size,L));print(key,at.size,os.path.getsize(PUB+f'rigs/{key}.webp')//1024,'KB',list(L))
  t='/** Generated by docs/rig/poses.py: [atlas x, atlas y, art x, art y, width, height] of every rig layer. */\n'
  t+='export type RigBox = [number, number, number, number, number, number];\nexport const RIG_BOXES: Record<string, { size: [number, number]; atlas: [number, number]; box: Record<string, RigBox> }> = {\n'
  t+=',\n'.join(f"  {k}: {{ size: {v['size']}, atlas: {v['atlas']}, box: {{ "+', '.join(f'{n}: {b}' for n,b in v['box'].items())+' } }' for k,v in data.items())+'\n};\n'
  open(ROOT+'src/graphics/rigBoxes.ts','w').write(t)
  if sys.argv[1:]:
    for key,(W,H),L in prev:
      q=Image.new('RGBA',(W*3,H*2),(200,60,160,255))
      for i,v in enumerate(L.values()):q.alpha_composite(Image.fromarray(v),(i%3*W,i//3*H))
      q=q.resize((q.width*2,q.height*2),0) if W<400 or 1 else q
      q.convert('RGB').save(f'{sys.argv[1]}/{key}_L.png')
