import numpy as np, sys
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from multiprocessing import Pool
A=np.array(Image.open('art.png').convert('RGBA')).astype(float);H,W=A.shape[:2]
R,G,B=[A[...,i] for i in range(3)];op=A[...,3]>100
yy,xx=np.mgrid[0:H,0:W]
def poly(p): m=Image.new('L',(W,H));ImageDraw.Draw(m).polygon(p,fill=1);return np.array(m)>0
def box(a,b,c,d): return (xx>=a)&(xx<c)&(yy>=b)&(yy<d)
skin=(R>B+28)&(R>150)
green=(G>R+18)&(G>B+4)
cape=op&((green&(yy>180)&(yy<305))|poly([(183,190),(196,190),(204,205),(196,222),(186,222),(176,215),(178,200)]))
cape=op&nd.binary_closing(cape,iterations=2)&~skin&(yy>185)&(yy<306)
flake=box(177,78,201,108)&op&((xx>184)|(yy>82))
tail=op&poly([(179,104),(200,104),(228,135),(240,155),(238,190),(214,190),(212,181),(215,177),(213,166),(207,161),(201,158),(198,150),(192,147),(181,146),(179,125)])&~skin&~flake
warm=(R>G+6)&(G>B)               # fur / outline stay with the body
tail&=~(warm&(yy>158)&(xx<216))
hairc=(B>=R-4)
lockR=op&hairc&poly([(167,118),(177,118),(179,150),(179,160),(173,170),(160,166),(159,152),(166,140)])
lockL=op&hairc&poly([(133,126),(141,126),(146,140),(147,150),(140,166),(128,162),(129,140)])
loose=op&hairc&(R+G+B<690)&box(122,132,182,172)&poly([(124,150),(136,130),(180,130),(182,146),(182,170),(124,170)])&~skin&~((xx<126)&(yy>150))
lockL|=loose&(xx<152);lockR|=loose&(xx>=152)&(xx<181)
sL=op&box(126,127,140,146)&(R>B)&(yy<147-(xx-126)*.2);sR=op&box(172,121,183,145)&(R>B)&((xx>177)|(yy>126))
lockL|=sL;lockR|=sR
line=[(113,150),(119.5,160),(138.5,200),(156,240),(180,300),(186,318)]
sh=np.zeros((H,W),bool)
for (x0,y0),(x1,y1) in zip(line,line[1:]):
  L=np.hypot(x1-x0,y1-y0);u=((xx-x0)*(x1-x0)+(yy-y0)*(y1-y0))/L**2;d=np.abs((xx-x0)*(y1-y0)-(yy-y0)*(x1-x0))/L
  sh|=(u>=0)&(u<=1)&(d<4.6)
shaft=op&((sh&(yy>153))|(poly([(182,303),(190,312),(199,340),(197,344),(186,328),(182,318)])))
head_st=op&(xx<110)&(yy<136)&~((R>B+15)&(xx>106)&(yy<90)&(yy>66))
lq,m=nd.label(shaft,np.ones((3,3)));sq=nd.sum(shaft,lq,range(m+1));shaft&=(sq[lq]>40)
staff=shaft|head_st
lb,n=nd.label(op,np.ones((3,3)));sz=nd.sum(op,lb,range(n+1));op&=~((sz[lb]<5)&(yy>140))
pL=op&poly([(110,300),(106,330),(101,365),(92,398),(83,424),(74,446),(46,446),(46,410),(80,340),(100,300)])
pR=op&poly([(190,298),(198,328),(205,355),(214,390),(222,420),(228,450),(275,450),(275,410),(235,345),(204,300)])
pM=op&poly([(134,318),(131,345),(130,365),(122,398),(110,424),(110,432),(134,441),(135,420),(136,380),(136,340),(138,318)])
def fill(im,hole,src,maxd=99):
  d,(iy,ix)=nd.distance_transform_edt(~src,return_indices=True);o=im.copy();m=hole&(d<=maxd);o[m]=im[iy[m],ix[m]];o[m,3]=255;return o
def layer(m,ext=0,src=True):
  o=A.copy();o[~m]=0;o[...,3]=m*255
  return fill(o,(~m)&op,m&src,ext) if ext else o
for lk in (lockL,lockR):
  lq,m=nd.label(lk,np.ones((3,3)));sq=nd.sum(lk,lq,range(m+1));lk&=(sq[lq]>5)
front=staff|lockL|lockR|pL|pR|pM
behind=cape|tail
bodym=op&~front&~behind
body=A.copy();body[~bodym]=0
neck=(lockL|lockR)&(yy<172)&((yy>147)|((xx>146)&(xx<166)&(yy>134)))
body=fill(body,neck,bodym&skin&(R+G+B>560)&(yy>126)&(yy<176))
bodym=bodym|neck
body=fill(body,(nd.binary_dilation(shaft,iterations=1)&op&~behind&(yy>158)&(R+G+B<200))|(shaft&(yy>158)),bodym&~nd.binary_dilation(R+G+B<270));body=fill(body,(pL|pR|pM),bodym&(yy>300)&(B>R+22)&(R+G+B>240)&((xx<125)|(xx>176)),11)
dk=(body[...,3]>0)&(body[...,:3].sum(-1)<330)&box(122,152,182,176);lq,m=nd.label(dk,np.ones((3,3)));sq=nd.sum(dk,lq,range(m+1));spk=dk&(sq[lq]<7)
md=np.stack([nd.median_filter(body[...,c],7) for c in range(3)],-1);body[spk,:3]=md[spk]
zone=nd.binary_dilation((lockL|lockR)&(yy>146),iterations=3)&(yy>148)&(yy<172)&(xx>122)&~staff
for _ in range(3):
  md=np.stack([nd.median_filter(body[...,c],7) for c in range(3)],-1);z=zone&(body[...,3]>0)&(np.abs(body[...,:3]-md).sum(-1)>45);body[z,:3]=md[z]
# left shoulder: leftovers of the lock's curls become plain skin
sh=box(124,146,150,168)&(body[...,3]>0)&(xx>118+(168-yy)*.55)
md=np.stack([nd.median_filter(body[...,c],11) for c in range(3)],-1)
z=sh&(np.abs(body[...,:3]-md).sum(-1)>22)&(yy>149);body[z,:3]=md[z]
# behind the staff on the neckline: no dark cloth specks, plain fur shadow
z=box(124,174,143,191)&shaft&(body[...,2]>body[...,0]+6)&(body[...,:3].sum(-1)<520);body[z,:3]=(172,162,156)
L=dict(cape=layer(cape,16,green&(G>120))*np.where(((yy<274)|cape)[...,None],1,0),tail=layer(tail&~front,9,(R+G+B>330)&(B>=R))*np.where(((yy<176)|tail)[...,None],1,0),body=body,pL=layer(pL),pR=layer(pR),pM=layer(pM),lL=layer(lockL),lR=layer(lockR),staff=layer(staff))
if __name__=='__main__' and sys.argv[1:]==['masks']:
  q=Image.new('RGBA',(W*5,H*2),(200,60,160,255))
  for i,(k,v) in enumerate(L.items()): q.alpha_composite(Image.fromarray(v.clip(0,255).astype('uint8')),(i%5*W,i//5*H))
  q.save('masks.png')
