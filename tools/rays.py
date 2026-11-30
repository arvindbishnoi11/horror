import sys, numpy as np
sys.path.insert(0,'tools')
from render_top import collect

def triangles(p):
    j,tris=collect(p)
    T=[]; N=[]
    for name,wp,ind in tris:
        v=wp[ind].reshape(-1,3,3)
        T.append(v)
    T=np.concatenate(T,axis=0)
    return T

def ray_hit(T, origins, dirs, maxd=3.0):
    # vectorized Möller–Trumbore for rays vs all triangles (chunked)
    out=np.zeros(len(origins),dtype=bool)
    for i0 in range(0,len(origins),200):
        o=origins[i0:i0+200]; d=dirs[i0:i0+200]
        for t0 in range(0,len(T),4000):
            tri=T[t0:t0+4000]
            v0=tri[:,0]; e1=tri[:,1]-v0; e2=tri[:,2]-v0
            # batch: len(o) x len(tri)
            h=np.cross(d[:,None,:], e2[None,:,:])
            a=np.einsum('ij,ij->i',np.repeat(e1[None],len(o),axis=0).reshape(-1,3), h.reshape(-1,3)).reshape(len(o),-1)
            f=1.0/np.where(np.abs(a)<1e-9,1e-9,a)
            s=o[:,None,:]-v0[None,:,:]
            u=f*np.einsum('ijk,ijk->ij',s,np.repeat(h[:,None],1,1) if False else np.broadcast_to(h,(len(o),len(tri),3)))
            q=np.cross(s,e1[None,:,:])
            v=f*np.einsum('ijk,ijk->ij',np.broadcast_to(d[:,None,:],(len(o),len(tri),3)),q)
            t=f*np.einsum('ijk,ijk->ij',s,np.broadcast_to(np.cross(np.broadcast_to(d[:,None,:],(len(o),len(tri),3)),0)+ (np.broadcast_to(d[:,None,:],(len(o),len(tri),3))*0), (len(o),len(tri),3)) ) if False else f*np.einsum('ijk,ijk->ij', s, e2[None,:,:])*-1
            # t = f * dot(e2, q) ; recompute properly
            t=f*np.einsum('ijk,ijk->ij', e2[None,:,:].repeat(1,0) if False else np.broadcast_to(e2,(len(o),len(tri),3)), q)
            hit=(u>=0)&(u<=1)&(v>=0)&(u+v<=1)&(t>0.02)&(t<maxd)
            out[i0:i0+len(o)] |= hit.any(axis=1)
    return out

def analyze(p, floor_y):
    T=triangles(p)
    pts=T.reshape(-1,3)
    mn=pts.min(axis=0); mx=pts.max(axis=0)
    print('==',p,'bbox',np.round(mn,2),np.round(mx,2))
    step=0.05
    heights=[floor_y+0.8, floor_y+1.5, floor_y+2.0]
    for edge,axis,sign in [('north',2,-1),('south',2,1),('west',0,-1),('east',0,1)]:
        # sample along edge
        o_axis=0 if axis==2 else 2
        vals=np.arange(mn[o_axis], mx[o_axis], step)
        origins=[];dirs=[]
        for v in vals:
            for hy in heights:
                o=[0,0,0]; o[axis]=mn[axis] if sign<0 and axis==2 else (mx[axis] if sign>0 and axis==2 else (mn[axis] if sign<0 else mx[axis]))
                o[o_axis]=v; o[1]=hy
                d=[0,0,0]; d[axis]= -sign if axis==2 else -sign
                origins.append(o); dirs.append(d)
        origins=np.array(origins); dirs=np.array(dirs)
        hit = np.zeros(len(origins),dtype=bool)
        free=np.ones(len(origins),dtype=bool)
        # do per-edge: ray inward 0.8 m
        hit=ray_hit(T, origins, dirs, maxd=0.9)
        blocked=hit.reshape(len(vals),len(heights)).all(axis=1)  # blocked at all heights
        # spans where not blocked and inside bbox
        runs=[];start=None
        for i,b in enumerate(blocked):
            if not b:
                if start is None: start=i
            else:
                if start is not None: runs.append((start,i-1)); start=None
        if start is not None: runs.append((start,len(vals)-1))
        spans=[(round(vals[s],2), round(vals[e],2), round((e-s+1)*step,2)) for s,e in runs if (e-s+1)*step>=0.8]
        print('  ',edge,'open spans:',spans)

analyze('horror_corridor_1.glb',2.39)
analyze('horror_corridor_4.glb',1.41)
