import struct, json, sys, os, math
import numpy as np
from PIL import Image

def parse(p):
    with open(p,'rb') as f:
        f.read(12)
        clen,ctype=struct.unpack('<II',f.read(8))
        j=json.loads(f.read(clen))
        pad=(4-(clen%4))%4
        if pad: f.read(pad)
        blen,btype=struct.unpack('<II',f.read(8))
        bin_=f.read(blen)
    return j,bin_

CT={5120:('b',1),5121:('B',1),5122:('h',2),5123:('H',2),5125:('I',4),5126:('f',4)}
NCOMP={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}

def read_accessor(j,bin_,idx):
    a=j['accessors'][idx]
    bv=j['bufferViews'][a['bufferView']]
    off=bv.get('byteOffset',0)+a.get('byteOffset',0)
    fmt,sz=CT[a['componentType']]; n=NCOMP[a['type']]
    stride=bv.get('byteStride') or sz*n
    out=np.zeros((a['count'],n),dtype=np.float64)
    for i in range(a['count']):
        o=off+i*stride
        out[i]=struct.unpack_from('<'+fmt*n,bin_,o)
    return out

def quat_to_m(t):
    x,y,z,w=t
    return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),0],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),0],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y),0],[0,0,0,1]],float)

def node_matrix(n):
    if 'matrix' in n: return np.array(n['matrix'],float).reshape(4,4).T
    m=np.eye(4)
    if 'scale' in n:
        s=n['scale']; m=m@np.diag([s[0],s[1],s[2],1])
    if 'rotation' in n: m=m@quat_to_m(n['rotation'])
    if 'translation' in n:
        T=np.eye(4); T[:3,3]=n['translation']; m=T@m
    return m

def collect(p):
    j,bin_=parse(p)
    tris=[]
    def walk(idx,parent):
        n=j['nodes'][idx]; m=parent@node_matrix(n)
        if 'mesh' in n:
            mesh=j['meshes'][n['mesh']]
            for prim in mesh['primitives']:
                if 'POSITION' not in prim['attributes']: continue
                pos=read_accessor(j,bin_,prim['attributes']['POSITION'])
                ph=np.hstack([pos,np.ones((len(pos),1))])
                wp=(m@ph.T).T[:,:3]
                if 'indices' in prim:
                    ind=read_accessor(j,bin_,prim['indices']).astype(int).ravel()
                    tris.append((mesh.get('name'),wp,ind))
                else:
                    tris.append((mesh.get('name'),wp,np.arange(len(wp))))
        for c in n.get('children',[]): walk(c,m)
    for r in j['scenes'][j.get('scene',0)]['nodes']: walk(r,np.eye(4))
    return j,tris

if __name__=='__main__':
    p=sys.argv[1]; out=sys.argv[2]; mode=sys.argv[3] if len(sys.argv)>3 else 'top'
    j,tris=collect(p)
    pts=np.vstack([t[1] for t in tris])
    mn=pts.min(axis=0); mx=pts.max(axis=0)
    W=900
    if mode=='top':
        A,B=0,2
    else:
        A,B=0,1
    span=(mx[B]-mn[B]); H=int(W*(mx[A]-mn[A])/span) if span>0 else W
    H=max(100,min(1400,H))
    img=np.zeros((H,W,3),dtype=np.uint8)
    for name,wp,ind in tris:
        v=wp[ind].reshape(-1,3,3)
        for tri in v:
            xs=((tri[:,A]-mn[A])/(mx[A]-mn[A])*(W-1)).astype(int)
            if mode=='top': ys=((tri[:,B]-mn[B])/(mx[B]-mn[B])*(H-1)).astype(int)
            else: ys=(H-1-(tri[:,B]-mn[B])/(mx[B]-mn[B])*(H-1)).astype(int)
            yc=tri[:,1].mean()
            if mode=='top': c=(int(60+120*(yc-mn[1])/(mx[1]-mn[1]+1e-6)), int(40+100*(yc-mn[1])/(mx[1]-mn[1]+1e-6)), 200)
            else: c=(200,150,80)
            # fill triangle by bbox
            x0,x1=xs.min(),xs.max(); y0,y1=ys.min(),ys.max()
            if x1>x0+400 or y1>y0+400: continue
            for yy in range(max(0,y0),min(H,y1+1)):
                for xx in range(max(0,x0),min(W,x1+1)):
                    # barycentric
                    x0v,x1v,x2v=xs; y0v,y1v,y2v=ys
                    d=(y1v-y2v)*(x0v-x2v)+(x2v-x1v)*(y0v-y2v)
                    if abs(d)<1e-9: continue
                    a=((y1v-y2v)*(xx-x2v)+(x2v-x1v)*(yy-y2v))/d
                    b=((y2v-y0v)*(xx-x2v)+(x0v-x2v)*(yy-y2v))/d
                    cc=1-a-b
                    if a>=-.02 and b>=-.02 and cc>=-.02:
                        img[yy,xx]=c
    Image.fromarray(img).save(out)
    print(os.path.basename(p),'min',np.round(mn,2),'max',np.round(mx,2),'tris',sum(len(t[2])//3 for t in tris),'->',out)
    print(' node names:',[n.get('name') for n in j['nodes']][:40])
    print(' material names:',[m.get('name') for m in j.get('materials',[])][:30])
