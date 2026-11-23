from PIL import Image
import numpy as np, colorsys
D='public/sorcerer/full/'
def load(n):
    if n!='dormant': return Image.open(D+n+'.png').convert('RGB')
    d=Image.open(D+'dormant.jpg').convert('RGB')
    s=1.5
    d=d.resize((round(d.width*s),round(d.height*s)),Image.LANCZOS)
    c=Image.new('RGB',(848,1264),(0,0,0))
    c.paste(d,(round(425-692*s),round(63-38*s)))
    a=np.array(c).astype(np.float32)
    h=a.shape[0]; y=np.arange(h)[:,None,None]
    f=np.clip((1185-y)/330,0,1)  # fade out cut bottom
    a=a*f
    return Image.fromarray(a.astype(np.uint8))
def grade(im):
    a=np.array(im).astype(np.float32)/255
    mx=a.max(2);mn=a.min(2);d=mx-mn
    r,g,b=a[...,0],a[...,1],a[...,2]
    # hue
    dd=np.where(d==0,1,d)
    h=np.where(mx==r,((g-b)/dd)%6,np.where(mx==g,(b-r)/dd+2,(r-g)/dd+4))*60
    s=d/np.where(mx==0,1,mx)
    # blue weight: hue 190..270 smooth
    w=np.clip((h-170)/25,0,1)*np.clip((285-h)/25,0,1)
    w=w*np.clip(s*3,0,1)
    lum=(0.3*r+0.59*g+0.11*b)
    k=0.88*w  # desaturation amount
    gray=np.stack([lum*1.0,lum*0.98,lum*1.0],2)
    a=a*(1-k[...,None])+gray*k[...,None]
    a=a*(1-0.25*w[...,None])  # darken blue regions
    return Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8))

from scipy import ndimage as ndi
import os
for n in ['front','left','right','up','down','dormant']:
    im=grade(load(n))
    arr=np.array(im)
    m=arr.max(2)>9
    m=ndi.binary_opening(m,iterations=2)
    m=ndi.binary_closing(m,iterations=6)
    m=ndi.binary_fill_holes(m)
    # keep largest component
    lab,k=ndi.label(m)
    if k>1:
        sz=ndi.sum(m,lab,range(1,k+1)); m=lab==(1+int(np.argmax(sz)))
    al=ndi.gaussian_filter(m.astype(np.float32),2.2)
    out=np.dstack([arr,(np.clip(al,0,1)*255).astype(np.uint8)])
    img=Image.fromarray(out,'RGBA').resize((640,954),Image.LANCZOS)
    for q in (85,80,72):
        img.save(D+f'web/{n}.webp',quality=q,method=6)
        sz=os.path.getsize(D+f'web/{n}.webp')
        if sz<150000: break
    print(n,q,sz)
