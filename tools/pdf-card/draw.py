# Copied from the opening film's card art, so the PDF is the same stationery.
# Drawing kit for foil-stamped art: colour, gold mask and emboss height, drawn as vectors (left half, then mirrored)
import numpy as np, cv2, os
from scipy import ndimage as nd
B=os.path.join(os.path.dirname(__file__),'..')
P=750; X0,X1,Y0,Y1=-1.24,1.24,-1.754,1.754   # the PDF page: 1 unit = 500 of its px (1240 x 1754), drawn at 1.5x
W=round((X1-X0)*P); H=round((Y1-Y0)*P); SH=4
A=1.0; BOT=-1.92; SPR=.86; OX=1.28; OY0=-2.2; OY1=2.3
def hexl(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)],np.float32)
IV,BL,SAGE,BERRY,WHITE,DEEP=map(hexl,['#f8f0e2','#f1d3cb','#8f9f80','#9a3560','#fffaf2','#6d7f61'])
col=np.zeros((H,W,3),np.float32); col[:]=IV; gold=np.zeros((H,W),np.float32); hgt=np.zeros((H,W),np.float32)
px=lambda p:np.stack([(np.asarray(p)[...,0]-X0)*P,(Y1-np.asarray(p)[...,1])*P],-1)
def roi(q,pad=6):
    x0,y0=np.maximum(q.min(0).astype(int)-pad,0); x1,y1=q.max(0).astype(int)+pad+1
    return x0,y0,min(x1,W),min(y1,H)
def mask(poly):
    q=px(poly); x0,y0,x1,y1=roi(q)
    if x1<=x0 or y1<=y0: return None
    m=np.zeros((y1-y0,x1-x0),np.uint8); cv2.fillPoly(m,[np.round((q-[x0,y0])*2**SH).astype(np.int32)],255,cv2.LINE_AA,SH)
    return (slice(y0,y1),slice(x0,x1)),m.astype(np.float32)/255
def fill(poly,c,c2=None,base=None,tip=None,puff=0,sink=True):
    r=mask(poly)
    if r is None: return
    s,m=r; a=m[...,None]
    if c2 is not None:
        yy,xx=np.mgrid[s]; q0,q1=px(np.array([base,tip])); d=q1-q0
        t=np.clip(((xx-q0[0])*d[0]+(yy-q0[1])*d[1])/(d@d),0,1)[...,None]; c=c*(1-t)+c2*t
    col[s]=col[s]*(1-a)+c*a; gold[s]*=(1-m)
    if sink: hgt[s]*=(1-m)
    if puff: 
        e=np.minimum(cv2.distanceTransform((m>.5).astype(np.uint8),cv2.DIST_L2,3)/(P*.03),1); hgt[s]=np.maximum(hgt[s],puff*np.sqrt(e)*m)
def stroke(p,w,mat='gold',lift=1.):
    p=np.asarray(p,float); n=len(p); w=np.broadcast_to(np.asarray(w,float),n) if np.ndim(w)==0 or len(w)==n else np.interp(np.linspace(0,1,n),np.linspace(0,1,len(w)),w)
    t=np.gradient(p,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]+1e-9; nn=np.c_[-t[:,1],t[:,0]]*w[:,None]/2
    r=mask(np.r_[p+nn,(p-nn)[::-1]])
    if r is None: return
    s,m=r; e=np.clip(cv2.distanceTransform((m>.5).astype(np.uint8),cv2.DIST_L2,5)/(max(w.max(),1e-4)*P/2),0,1)
    if mat=='gold': gold[s]=np.maximum(gold[s],m)
    else: a=m[...,None]; col[s]=col[s]*(1-a)+mat*a; gold[s]*=1-m
    hgt[s]=np.maximum(hgt[s]*(1-m*.0),lift*np.sqrt(1-(1-e)**2)*m)
def clothoid(p,ang,segs,step=.004):
    x,y=p;a=np.radians(ang);o=[(x,y)]
    for L,k0,k1 in segs:
        n=max(int(L/step),2)
        for i in range(n):
            a+=(k0+(k1-k0)*i/n)*L/n; x+=np.cos(a)*L/n; y+=np.sin(a)*L/n; o.append((x,y))
    return np.array(o),np.degrees(a)
def bez(*p,n=40):
    t=np.linspace(0,1,n)[:,None]; p=[np.array(q,float) for q in p]
    return (1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3]
G=.0085
def petal(o,ang,L,wd,curl=0,c=WHITE,c2=BL,vein=3,out=G,puff=.6):
    a=np.radians(ang); d=np.array([np.cos(a),np.sin(a)]); n=np.array([-d[1],d[0]]); o=np.array(o,float); T=o+d*L+n*curl*L
    l=bez(o,o+d*L*.25+n*wd*.75,o+d*L*.72+n*(wd*.62+curl*L*.5),T); r=bez(o,o+d*L*.25-n*wd*.75,o+d*L*.72-n*(wd*.62-curl*L*.5),T)
    fill(np.r_[l,r[::-1]],c2,c,o,T,puff); stroke(l,[out*.5,out*1.25,out*.5]); stroke(r,[out*.5,out*1.25,out*.5])
    for i in range(vein):
        f=(i-(vein-1)/2)/(vein+1)*1.3; m=l*(.5+f*.9)+r*(.5-f*.9); k=int(len(m)*(.8-.25*abs(f))); stroke(m[2:k],[out*.45,out*.4,.0008],lift=.75)
def lily(o,ang,s,c=WHITE,c2=BL):
    for d,l,cu in((62,.86,.16),(-62,.86,-.16),(34,1.0,.13),(-34,1.0,-.13),(0,.95,0)): petal(o,ang+d,s*l,s*.23,cu,c,c2)
    for d in(-24,-12,0,12,24):
        q,_=clothoid(o,ang+d*.7,[(s*.62,d*.02/s,d*.05/s)],.003); stroke(q,[G*.5,G*.35]); e=q[-1]; th=np.linspace(0,6.28,14); fill(e+np.c_[np.cos(th),np.sin(th)]*s*.035,BERRY); stroke(e+np.c_[np.cos(th),np.sin(th)]*s*.035,G*.5)
def bud(o,ang,s,c=WHITE,c2=BL):
    petal(o,ang+13,s*.9,s*.17,.05,c,c2,1);petal(o,ang-13,s*.9,s*.17,-.05,c,c2,1);petal(o,ang,s,s*.18,0,c,c2,1)
def lotus(o,s,c=WHITE,c2=hexl('#e79aae'),n=3):
    for k in range(n):       # back to front
        r=1-.14*k; angs=[a for a in np.linspace(-78+k*9,78-k*9,9-2*k)]
        for a in sorted(angs,key=lambda a:-abs(a)): petal(o,90+a,s*r*(1-.18*abs(a)/78),s*.19,-np.sign(a)*.10*abs(a)/78,c,c2,2)
    for a in(52,-52,27,-27,0): petal(np.array(o)-[0,s*.02],90+a,s*.5,s*.17,0,c,c2,1)
def leaf(o,ang,L,wd,curl=.2,c=SAGE,c2=DEEP): petal(o,ang,L,wd,curl,c,c2,1,puff=.4)
def tendril(o,ang,L,sgn,w=G): 
    q,_=clothoid(o,ang,[(L*.45,sgn*1.2/L,sgn*2.2/L),(L*.75,sgn*3/L,sgn*15/L)],.003); stroke(q,[w*1.1,w,w*.5]); e=q[-1]; th=np.linspace(0,6.28,12); stroke(e+np.c_[np.cos(th),np.sin(th)]*w*.8,w*1.4)
def arch(a,bot,spr,n=160):
    th=np.linspace(np.pi/2,np.pi,n); return np.r_[np.c_[a*np.cos(th),spr+a*np.sin(th)],[[-a,bot]]]
def arch_poly(a,bot,spr): h=arch(a,bot,spr); return np.r_[h,h[::-1]*[-1,1]]
def densify(p,st=.01):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; t=np.arange(0,d[-1],st); return np.c_[np.interp(t,d,p[:,0]),np.interp(t,d,p[:,1])],t
