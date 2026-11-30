import sys, numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0,'tools')
from render_top import collect

def plan(p, out, res=800):
    j,tris=collect(p)
    pts=np.vstack([t[1] for t in tris])
    mn=pts.min(axis=0); mx=pts.max(axis=0)
    # core extents using 0.5/99.5 percentile
    lo=np.percentile(pts,0.2,axis=0); hi=np.percentile(pts,99.8,axis=0)
    print('==',p)
    print('  full',np.round(mn,2),np.round(mx,2),'core',np.round(lo,2),np.round(hi,2))
    floor=mn[1]
    span=max(mx[0]-mn[0], mx[2]-mn[2])
    def img_for(y0,y1,color):
        im=Image.new('L',(res,res),0); d=ImageDraw.Draw(im)
        for name,wp,ind in tris:
            tri=wp[ind].reshape(-1,3,3)
            m=(tri[:,:,1].max(axis=1)>=y0)&(tri[:,:,1].min(axis=1)<=y1)
            for t in tri[m]:
                xy=[((t[i,0]-mn[0])/span*res, (t[i,2]-mn[2])/span*res) for i in range(3)]
                d.polygon(xy,fill=color)
        return im
    floorim=img_for(floor-1, floor+0.25, 255)
    ceilim=img_for(mx[1]-0.5, mx[1]+1, 120)
    rgb=Image.merge('RGB',(floorim,ceilim,Image.new('L',(res,res),0)))
    rgb.save(out)
    # report coverage extents
    a=np.array(floorim)
    ys,xs=np.nonzero(a>0)
    if len(xs):
        print('  floor extent px x',xs.min(),xs.max(),'z',ys.min(),ys.max(),'-> m x', round((xs.min()/res)*span+mn[0],2),round((xs.max()/res)*span+mn[0],2),'z',round((ys.min()/res)*span+mn[2],2),round((ys.max()/res)*span+mn[2],2))
    return mn, mx, span, a

for p,out in [('horror_corridor_1.glb','/tmp/f1.png'),('horror_corridor_4.glb','/tmp/f4.png'),('horror_corridor_3.glb','/tmp/f3.png')]:
    plan(p,out)
