import sys, numpy as np
sys.path.insert(0,'tools')
from render_top import collect

def raster(tris, mn, mx, cell, ymin, ymax):
    W=int((mx[0]-mn[0])/cell)+1; H=int((mx[2]-mn[2])/cell)+1
    grid=np.zeros((H,W),dtype=int)
    for name,wp,ind in tris:
        tri=wp[ind].reshape(-1,3,3)
        # triangles whose vertical span intersects band
        m=(tri[:,:,1].max(axis=1)>ymin)&(tri[:,:,1].min(axis=1)<ymax)
        tri=tri[m]
        for t in tri:
            xs=((t[:,0]-mn[0])/cell).astype(int).clip(0,W-1)
            zs=((t[:,2]-mn[2])/cell).astype(int).clip(0,H-1)
            x0,x1=xs.min(),xs.max(); z0,z1=zs.min(),zs.max()
            if (x1-x0)>60 or (z1-z0)>60: continue
            grid[z0:z1+1, x0:x1+1]+=1
    return grid

for p in sys.argv[1:]:
    j,tris=collect(p)
    pts=np.vstack([t[1] for t in tris])
    mn=pts.min(axis=0); mx=pts.max(axis=0)
    print('==',p,'size',np.round(mx-mn,2),'y',round(mn[1],2),round(mx[1],2))
    cell=(mx[0]-mn[0])/110
    floor=mn[1]
    for band,name in [((0.3,0.7),'feet'),((0.9,1.5),'body'),((1.8,2.4),'upper'),((2.6,99),'above')]:
        g=raster(tris,mn,mx,cell,floor+band[0], floor+band[1])
        print(' --',name,band)
        for row in g[::2]:
            print(''.join('#' if v else '.' for v in row[::1]))
