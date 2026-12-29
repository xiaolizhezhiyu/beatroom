"""Reconstruct the performance in stage coordinates and fit a separate cinema camera track."""
import numpy as np,math,json,os,tempfile
from pathlib import Path
from functools import lru_cache
D=Path(os.environ.get('BR_VINYL_CACHE',Path(tempfile.gettempdir())/'br-vinyl-rt'))
w=D/'animation'
p=json.loads((w/'plan.json').read_text('utf8'))
base=json.loads((w/'concert.json').read_text('utf8'))['nodes']
curves={v['id']:v for v in p['curves']}
N=p['frames']
mot=np.memmap(w/'motion.f32',dtype='f',mode='r',shape=(N,p['stride']))
land=mot[:,p['land']:].reshape(N,5,4,3)
@lru_cache(None)
def world(i):
    obj=base[i]
    if i in curves:
        a=curves[i]['offset'];loc=mot[:,a:a+10].astype('d')
    else:loc=np.asarray(obj['transform'],dtype='d')[None,:]
    w,x,y,z=loc[:,3:7].T
    m=np.zeros((len(loc),4,4),dtype='d')
    m[:,0,:3]=np.stack((1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)),axis=1)
    m[:,1,:3]=np.stack((2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)),axis=1)
    m[:,2,:3]=np.stack((2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)),axis=1)
    m[:,:3,:3]*=loc[:,None,7:10]
    m[:,:3,3]=loc[:,:3];m[:,3,3]=1.
    if obj['parent']>=0:m=world(obj['parent'])@m
    return m
def at(i,local=(0.,0.,0.)):
    m=world(i);v=m[:,:3,3]+m[:,:3,:3]@np.asarray(local,dtype='d')
    return np.broadcast_to(v,(N,3))
def pts(items):return np.stack([at(i) for i in items],axis=1)
def smooth(a,sigma=10):
    n=max(1,int(3.25*sigma));q=np.exp(-.5*(np.arange(-n,n+1)/sigma)**2);q/=q.sum()
    return np.stack([np.convolve(np.pad(z,(n,n),mode='edge'),q,mode='valid') for z in a.T],axis=1)
def norm(a):return np.linalg.norm(a,axis=-1,keepdims=True)
def unit(a):return a/np.maximum(1e-8,norm(a))
def envelope(u):
    return u*u*(3-2*u)
heads=land[:,:,3,:].astype('d');eyes=land[:,:,0,:].astype('d')
hands=[pts(a) for a in [[226,270,232,239,246,253,258,292],[403,411,406,414],[54,60,79,85],[823,831,824,826,828,832,834,836],[652,660,653,655,657,661,663,665]]]
shoes=pts([309,329])
if __name__=='__main__':
    np.set_printoptions(precision=3,suppress=True)
    print('Head error',np.max(np.abs(heads[:,0]-at(168,(0,-.04,0)))))
    for j,cloud in enumerate(hands):
        print(j,'low',cloud.min((0,1)),'mean',cloud.mean((0,1)),'high',cloud.max((0,1)))
    for t in (0,4,8,12,13.4,14,15,16,18,20,22,23.2,24,25,28,32,36,48,57,61,65,71,77,78,80,84,87,88,90,96,101,105,109,118,125,129,131,134,138,141,144,146,150):
        i=round(t*25);q=hands[0][i]
        print(t,'face',heads[i,0],'eyes',eyes[i,0],'mic',q[-1],'hand',q[0],'shoe',shoes[i].mean(0),'bass',heads[i,1])
    for j in [54,60,79,85,652,660,823,831,403,411]:
        v=at(j);print(j,'span',v.min(0),v.max(0),'typical',v[1450])

