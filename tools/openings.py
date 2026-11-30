import sys, numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0,'tools')
from render_top import collect

def analyze(p, floor_y, res=1000):
    j,tris=collect(p)
    pts=np.vstack([t[1] for t in tris]); mn=pts.min(axis=0); mx=pts.max(axis=0)
    span=max(mx[0]-mn[0], mx[2]-mn[2])
    y0,y1=floor_y+0.8, floor_y+1.6
    im=Image.new('L',(res,res),0); d=ImageDraw.Draw(im)
    for name,wp,ind in tris:
        tri=wp[ind].reshape(-1,3,3)
        m=(tri[:,:,1].max(axis=1)>=y0)&(tri[:,:,1].min(axis=1)<=y1)
        for t in tri[m]:
            xy=[((t[i,0]-mn[0])/span*res,(t[i,2]-mn[2])/span*res) for i in range(3)]
            if (max(p[0] for p in xy)-min(p[0] for p in xy))>res*0.5: continue
            d.polygon(xy,fill=255)
    a=np.array(im)>0
    # world per px
    px=span/res
    print('==',p,'bbox',np.round(mn,2),np.round(mx,2),'px',round(px,4),'wallcells',a.sum())
    def scan(name, vals, free_series):
        # free_series: boolean list of "wall present"
        runs=[]
        start=None
        for i,v in enumerate(free_series):
            if not v:
                if start is None: start=i
            else:
                if start is not None: runs.append((start,i-1)); start=None
        if start is not None: runs.append((start,len(free_series)-1))
        out=[]
        for s,e in runs:
            if (e-s+1)*px>=0.7:
                out.append((round(mn_offset(vals[0])+ (s+0.5)*px,2), round(mn_offset(vals[0])+(e+0.5)*px,2), round((e-s+1)*px,2)))
        print('  ',name,out)
    def mn_offset(v): return v
    # north edge (z=min): row 0..3
    scan('north(z=min) x-span', (mn[0],), [a[0:4, x].any() for x in range(res)])
    scan('south(z=max) x-span', (mn[0],), [a[res-4:res, x].any() for x in range(res)])
    scan('west(x=min) z-span', (mn[2],), [a[z, 0:4].any() for z in range(res)])
    scan('east(x=max) z-span', (mn[2],), [a[z, res-4:res].any() for z in range(res)])
    Image.fromarray((a*255).astype(np.uint8)).save(p.replace('/','_')+'.walls.png')

analyze('horror_corridor_1.glb', 2.39)
analyze('horror_corridor_4.glb', 1.41)
