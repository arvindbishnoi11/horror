import sys, numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0,'tools')
from render_top import collect
def plan(p,out,y0,y1,res=800):
    j,tris=collect(p)
    pts=np.vstack([t[1] for t in tris]); mn=pts.min(axis=0); mx=pts.max(axis=0)
    lo=np.percentile(pts,1,axis=0); hi=np.percentile(pts,99,axis=0)
    x0,x1=lo[0],hi[0]; z0,z1=lo[2],hi[2]
    span=max(x1-x0,z1-z0)
    im=Image.new('RGB',(res,res),(0,0,0)); d=ImageDraw.Draw(im)
    for name,wp,ind in tris:
        tri=wp[ind].reshape(-1,3,3)
        m=(tri[:,:,1].max(axis=1)>=y0)&(tri[:,:,1].min(axis=1)<=y1)
        for t in tri[m]:
            xy=[((t[i,0]-x0)/span*res,(t[i,2]-z0)/span*res) for i in range(3)]
            yy=(t[:,1].mean()-y0)/max(1e-6,(y1-y0))
            d.polygon(xy,fill=(30+int(200*yy),40,90+int(120*yy)))
    im.save(out); print(p,'->',out,'x',round(x0,1),round(x1,1),'z',round(z0,1),round(z1,1))
plan('horror_corridor_3.glb','/tmp/c3_24.png',24.5,25.2)
plan('horror_corridor_3.glb','/tmp/c3_92.png',91.5,92.5)
plan('horror_corridor_3.glb','/tmp/c3_all.png',-3,100)
plan('horror_corridor_1.glb','/tmp/c1_floor.png',2.3,2.5)
plan('horror_corridor_4.glb','/tmp/c4_floor.png',1.35,1.5)
