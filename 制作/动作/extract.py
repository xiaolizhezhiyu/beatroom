from pathlib import Path
from ultralytics import YOLO
import cv2, numpy as np, torch, time
p=Path(__file__).resolve().parent
cap=cv2.VideoCapture(str(p.parents[2]/'制作/reference.mp4'))
model=YOLO(str(p/'yolo11s-pose.pt'))
N=int(cap.get(7));assert N==11038
k=np.zeros((N,8,17,3),np.float32);boxes=np.zeros((N,8,5),np.float32)
cuts=np.zeros(N);last=None;thumbs=[]
torch.set_num_threads(4);start=time.time()
model(np.zeros((480,852,3),np.uint8),imgsz=832,device=0,half=True,verbose=False)
for i in range(0,N,16):
    batch=[]
    for j in range(i,min(N,i+16)):
        ok,x=cap.read();assert ok
        small=cv2.resize(x,(64,36),interpolation=cv2.INTER_AREA)
        if last is not None:cuts[j]=cv2.absdiff(small,last).mean()
        last=small
        if j%10==0:thumbs.append(cv2.resize(x,(160,90),interpolation=cv2.INTER_AREA))
        batch.append(x)
    for l,r in enumerate(model(batch,imgsz=832,device=0,half=True,verbose=False,conf=.24,iou=.57,max_det=8)):
        n=len(r.boxes)
        if n:
            k[i+l,:n]=r.keypoints.data.cpu().numpy()
            boxes[i+l,:n]=r.boxes.data[:,:5].cpu().numpy()
    if i%512==0 or i==3888 or i+16>=N:
        print(i,round(time.time()-start,1),flush=True)
        np.savez(p/'pose25.new.npz',k=k[:i+16],boxes=boxes[:i+16],cuts=cuts[:i+16],thumbs=np.array(thumbs))
        (p/'pose25.new.npz').replace(p/'pose25.npz')

