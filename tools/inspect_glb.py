import struct, json, sys, math, os
import numpy as np

def load(p):
    with open(p,'rb') as f:
        magic=f.read(4); ver,length=struct.unpack('<II',f.read(8))
        clen,ctype=struct.unpack('<II',f.read(8))
        j=json.loads(f.read(clen))
        f.read((4-(clen%4))%4) if False else None
        # binary chunk
        rest=f.read()
    return j, rest

def quat_to_m(t):
    x,y,z,w=t
    return np.array([
      [1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w), 0],
      [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w), 0],
      [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y), 0],
      [0,0,0,1]],dtype=float)

def node_matrix(n):
    if 'matrix' in n:
        return np.array(n['matrix'],dtype=float).reshape(4,4).T
    m=np.eye(4)
    if 'scale' in n:
        s=n['scale']; m=m@np.diag([s[0],s[1],s[2],1])
    if 'rotation' in n:
        m=m@quat_to_m(n['rotation'])
    if 'translation' in n:
        t=n['translation']; T=np.eye(4); T[:3,3]=t; m=T@m
    return m

def world_boxes(p):
    j,_=load(p)
    out=[]
    def walk(idx, parent, depth):
        n=j['nodes'][idx]
        m=parent@node_matrix(n)
        if 'mesh' in n:
            mesh=j['meshes'][n['mesh']]
            for prim in mesh['primitives']:
                acc=j['accessors'][prim['attributes']['POSITION']]
                mn=np.array(acc['min']+[1.0]); mx=np.array(acc['max']+[1.0])
                corners=[]
                for x in (mn[0],mx[0]):
                    for y in (mn[1],mx[1]):
                        for z in (mn[2],mx[2]):
                            corners.append(m@np.array([x,y,z,1.0]))
                c=np.array(corners)[:,:3]
                out.append((mesh.get('name'), n.get('name'), c.min(axis=0), c.max(axis=0), depth))
        for ch in n.get('children',[]):
            walk(ch,m,depth+1)
    roots=j['scenes'][j.get('scene',0)]['nodes']
    for r in roots: walk(r,np.eye(4),0)
    return j,out

for p in sys.argv[1:]:
    j,boxes=world_boxes(p)
    if not boxes:
        print(p,'no meshes'); continue
    allmin=np.min([b[2] for b in boxes],axis=0); allmax=np.max([b[3] for b in boxes],axis=0)
    print(os.path.basename(p))
    print('  WORLD bbox min',np.round(allmin,2),'max',np.round(allmax,2),'size',np.round(allmax-allmin,2))
    print('  meshes:',len(boxes),'nodes',len(j['nodes']),'anims',len(j.get('animations',[])))
    # print largest 12 meshes
    boxes_sorted=sorted(boxes,key=lambda b:-np.prod(b[3]-b[2]))[:8]
    for b in boxes_sorted:
        print('   ',b[0],'| node',b[1],'| min',np.round(b[2],1),'max',np.round(b[3],1))
