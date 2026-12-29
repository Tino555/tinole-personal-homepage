"""Bake a three-channel spiral atlas: graphite, young stars, emission knots.
Only the lightweight plate is needed at runtime. All locations are seeded.
"""
from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter,ImageDraw

n=1536
rng=np.random.default_rng(411)
axis=np.linspace(-1,1,n,dtype='f')
x,y=np.meshgrid(axis,axis)

def clouds(freq,octaves):
    field=np.zeros((n,n),'f')
    for k in range(octaves):
        m=int(freq*2**k)
        lattice=Image.fromarray(rng.standard_normal((m,m),dtype='f'))
        field+=.68**k*np.asarray(lattice.resize((n,n),Image.Resampling.BICUBIC))
    return field

def sat(a):return np.clip(a,0,1)
def bell(v):return np.exp(-v*v)
def channel(a):return Image.fromarray(np.uint8(255*sat(a)))

# Unwind the disc to draw log arms with asymmetric forks and dust lanes.
r=np.hypot(x,y)
wind=clouds(7,6)
gas=clouds(24,6)
grit=clouds(81,5)
ripple=r+.014*wind+.0048*gas
phase=np.arctan2(y,x)+3.5*np.log(.151+np.maximum(ripple,0))+.11*wind+.037*gas+.31
crest=np.sin(phase)
spur=np.sin(phase+1.04+.32*np.cos(13*r)+.16*wind)
taper=sat((1-r)/.123)
fall=sat((.966-ripple+.048*wind)/.48)*taper
arm=(bell(crest/.39)+.38*bell(spur/.23))*fall
ridge=bell(np.sin(phase-.275-.026*grit)/.098)+.62*bell(np.sin(phase+.54)/.067)
dust=sat(.64+.16*wind+.24*gas+.084*grit)
wash=sat((.8-r+.052*wind+.023*gas)*1.99+.47*arm)*taper
ink=sat(wash*(.89+.125*gas+.079*grit)+(.3*arm+.28*ridge*dust)*fall)
filaments=.54*arm*(1.-.74*ridge)*dust*(1.+.21*grit)
emission=.46*arm*sat(.18+.28*wind+.25*gas)**2

# Each nursery contains fine points, a compact bright knot and a diffuse halo.
for i,field in enumerate([filaments,emission]):
    count=[4100,420][i]
    a,b=np.unravel_index(rng.choice(n*n,count,p=(arm**1.3).ravel()/(arm**1.3).sum()),r.shape)
    p=np.zeros_like(r)
    for scale,mass,samples in [(17,.32,100),(6,.55,23),(1.6,1.,4)]:
        w=rng.exponential(.66,(count,1))
        def offset(pos):return (pos[:,None]+rng.normal(size=(count,samples))*scale).astype(int).clip(0,n-1)
        np.add.at(p,(offset(a),offset(b)),w*rng.random((count,samples))*mass)
    fine=channel(p)
    clusters=.51*sat(p)+np.asarray(fine.filter(ImageFilter.GaussianBlur(2.1)))*.0031+np.asarray(fine.filter(ImageFilter.GaussianBlur(8)))*.003
    if i==0:
        field+=clusters*(.26+.44*sat(.42+.62*gas))
        field*=sat(.52+.27*gas+.13*grit+.16*wind)
    else:
        field+=clusters*(.83+.59*sat(.5-.6*wind))

# Broken ink marks carry the same handedness as the clouds above.
matte=channel(ink);draw=ImageDraw.Draw(matte)
for i in range(730):
    start=rng.uniform(.133,.878);k=rng.uniform(.029,.117)
    radius=np.linspace(start,start+k,16)
    angle=rng.integers(2)*np.pi-3.5*np.log(.151+radius)-.31+rng.normal(0,.42)
    pts=list(zip((.5+.5*radius*np.cos(angle))*n,(.5+.5*radius*np.sin(angle))*n))
    draw.line(pts,fill=int(min(1,(1-start)*1.79)*rng.choice([28,130,240])),width=1)
plate=Image.merge('RGB',(matte,channel(filaments*taper),channel(emission*taper)))
plate.save(Path(__file__).with_name('spiral.webp'),quality=84,method=6)
