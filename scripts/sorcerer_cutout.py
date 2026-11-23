# Builds public/sorcerer/full/web/*.webp from the source images. Run from the project root: python scripts/sorcerer_cutout.py
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
src=open(os.path.join(os.path.dirname(__file__),'sorcerer_grade.py')).read().split('from scipy')[0]
exec(src)
D='public/sorcerer/full/'
poses=['front','left','right','up','down']
arrs={n:np.array(grade(load(n))) for n in poses+['dormant']}
def raw(a): return a.max(2)>6
def solid(m, close=14):
    m=ndi.binary_opening(m,iterations=2)
    m=ndi.binary_closing(m,iterations=close)
    # row-span fill only inside the torso band (shoulders..just above hands) where the body is solid
    h=m.shape[0]
    for y in range(int(h*0.12), int(h*0.60)):
        xs=np.flatnonzero(m[y])
        if xs.size: m[y,xs[0]:xs[-1]+1]=True
    m=ndi.binary_fill_holes(m)
    lab,k=ndi.label(m)
    if k>1:
        sz=ndi.sum(m,lab,range(1,k+1)); m=lab==(1+int(np.argmax(sz)))
    return m
shared=solid(np.any([raw(arrs[n]) for n in poses],axis=0))
masks={}
for n in poses:
    own=solid(raw(arrs[n])); m=shared.copy(); cut=int(m.shape[0]*0.30)
    m[:cut]=own[:cut]; masks[n]=m
masks['dormant']=solid(raw(arrs['dormant']))
prev=[]
for n,arr in arrs.items():
    al=ndi.gaussian_filter(masks[n].astype(np.float32),2.2)
    out=np.dstack([arr,(np.clip(al,0,1)*255).astype(np.uint8)])
    img=Image.fromarray(out,'RGBA').resize((640,954),Image.LANCZOS)
    for q in (85,80,72):
        img.save(D+f'web/{n}.webp',quality=q,method=6)
        sz=os.path.getsize(D+f'web/{n}.webp')
        if sz<150000: break
    print(n,q,sz)
    bg=Image.new('RGBA',img.size,(140,30,30,255)); bg.alpha_composite(img); prev.append(bg.convert('RGB').resize((214,318)))
sheet=Image.new('RGB',(214*6,318))
for i,p in enumerate(prev): sheet.paste(p,(i*214,0))
sheet.save('masks_preview.jpg',quality=70)
