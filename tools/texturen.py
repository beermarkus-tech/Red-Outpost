# Erzeugt die Oberflächen der Bauwerke in tex/ (nahtlos kachelbar, 1024 Pixel). Braucht numpy, scipy und Pillow.
# Beton und Stoff beruhen auf Fotos von Poly Haven (polyhaven.com, Lizenz CC0), alles andere ist gerechnet.
# Aufruf: python3 tools/texturen.py [name ...]
# Je Sorte zwei Bilder: <name>-farbe.jpg (Wurzel der Farbe, 0,707 = Farbe des Bauteils unverändert)
# und <name>-karten.jpg, vier Felder: Normale x, Normale y / Rauheit, Metall.
import io,json,os,sys,urllib.request
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
N=1024;ZIEL=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'tex')
Y,X=np.mgrid[0:N,0:N].astype(np.float32)/N
fy=np.fft.fftfreq(N)[:,None]*N;fx=np.fft.rfftfreq(N)[None,:]*N

def rausch(seed,lo,hi,steil=1.,ax=1.,ay=1.):
    """Kachelbares Rauschen zwischen den Frequenzen lo und hi, Mittel 0, Streuung 1. ax/ay > 1 streckt die Struktur quer dazu."""
    r=np.random.default_rng(seed);f=np.hypot(fx*ax,fy*ay);f[0,0]=1
    a=f**-steil*(1-np.exp(-(f/lo)**4))*np.exp(-(f/hi)**2);a[0,0]=0
    w=np.fft.rfft2(r.standard_normal((N,N)))*a;v=np.fft.irfft2(w,s=(N,N));return ((v-v.mean())/v.std()).astype(np.float32)
def st(a,b,v):t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
def weich(a,s):return nd.gaussian_filter(a.astype(np.float32),s,mode='wrap')
def kratzer(seed,n,lmin,lmax,breite=1,winkel=None):
    """Feine Kratzer, laufen über den Rand hinweg weiter"""
    r=np.random.default_rng(seed);im=Image.new('L',(N*2,N*2));out=np.zeros((N,N),np.float32)
    for hell in(90,160,255):
        im=Image.new('L',(N*2,N*2));d=ImageDraw.Draw(im)
        for _ in range(n//3):
            x,y=r.random(2)*N;a=r.random()*np.pi if winkel is None else winkel+r.normal()*.12;l=r.uniform(lmin,lmax);k=r.normal()*.25
            p=[(x+np.cos(a+k*t)*l*t+N/4,y+np.sin(a+k*t)*l*t+N/4) for t in np.linspace(0,1,7)];d.line(p,fill=hell,width=breite)
        b=np.asarray(im,np.float32)/255
        out=np.maximum(out,np.maximum.reduce([b[:N,:N],b[N:,:N],b[:N,N:],b[N:,N:]]))
    return weich(out,.55)
def normale(h,kraft):
    """Höhe in Pixeln zu Neigung"""
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*.5*kraft;dy=(np.roll(h,1,0)-np.roll(h,-1,0))*.5*kraft
    l=np.sqrt(dx*dx+dy*dy+1);return -dx/l,-dy/l
def grau(v):return np.repeat(v[...,None],3,2)
def misch(a,b,m):return a*(1-m[...,None])+np.asarray(b,np.float32)*m[...,None]
def ab(name,farbe,h,rau,metall,kraft=1.,neig=None):
    """farbe: Faktor auf die Bauteilfarbe (1 = unverändert, höchstens 2); bei blankem Metall die halbe Eigenfarbe"""
    os.makedirs(ZIEL,exist_ok=True);u8=lambda v:np.clip(np.rint(v*255),0,255).astype(np.uint8)
    Image.fromarray(u8(np.sqrt(np.clip(farbe/2,0,1)))).save(f'{ZIEL}/{name}-farbe.jpg',quality=86,subsampling=0)
    nx,ny=normale(h,kraft)
    if neig is not None:nx,ny=nx+neig[0],ny+neig[1];l=np.maximum(1,np.hypot(nx,ny)/.95);nx,ny=nx/l,ny/l
    k=np.block([[nx*.5+.5,ny*.5+.5],[np.clip(rau,.04,1),np.clip(metall,0,1)]])
    Image.fromarray(u8(k)).save(f'{ZIEL}/{name}-karten.jpg',quality=78);print(name)

def foto(name,bunt=.6,glatt=.7,kraft=1.,hart=1.,hoch=2.):
    """Foto von Poly Haven: Farbe als Faktor um 1, Neigung und Rauheit. bunt: Anteil der Eigenfarbe, glatt: große Flecken ausgleichen, hart: Kontrast, hoch: hellster Wert"""
    def netz(u):return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'texturen.py'}),timeout=60).read()
    d=json.loads(netz(f'https://api.polyhaven.com/files/{name}'))
    bild=lambda k:np.asarray(Image.open(io.BytesIO(netz(d[k]['1k']['jpg']['url']))).convert('RGB').resize((N,N)),np.float32)/255
    f=bild('Diffuse')**2.2;f=f/f.mean((0,1));g=f.mean(2);f=grau(g)*(1-bunt)+f*bunt
    f=f/((1-glatt)+glatt*weich(g,110))[...,None];n=bild('nor_gl')*2-1
    f=1+(f-1)*hart;f=np.where(f>1,1+(hoch-1)*np.tanh((f-1)/(hoch-1)),f)
    return np.clip(f,0,2),(n[...,0]*kraft,n[...,1]*kraft),bild('Rough')[...,1]
NULL=np.zeros((N,N),np.float32)

def narbe(seed):
    """Feine Narbung von gespritztem Kunststoff"""
    return .10*rausch(seed,130,360,0)+.035*rausch(seed+1,40,110,.2)
def mach_kunststoff():
    w=rausch(10,1.5,10,1.2);kr=kratzer(12,14,20,140)
    ab('kunststoff',grau(1+.018*w+.03*kr),narbe(13)-.15*kr,.46+.03*w+.02*rausch(14,30,200,.3)+.05*kr,NULL,.5)
def rund(cx,cy,hx,hy,r):
    """Abstand zum Rand eines abgerundeten Rechtecks in Pixeln, innen negativ"""
    qx=np.abs(X*N-cx)-hx+r;qy=np.abs(Y*N-cy)-hy+r
    return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
def mach_verbund():
    # Große, abgerundete Platte mit dunkler Dichtung in der Fuge und wenigen versenkten Schrauben
    M=N/2;platte=rund(M,M,M-5,M-5,46);dicht=st(-2,1.5,platte);h=-7*st(-9,1,platte)
    feld=rund(M,M,M-92,M-92,40);h+=2.6*st(5,-5,feld);linie=np.exp(-(feld/3.2)**2)
    schr=np.zeros((N,N),np.float32);nut=np.zeros((N,N),np.float32)
    for x in(50,M,N-50):
        for y in(50,M,N-50):
            if x==M and y==M:continue
            r=np.hypot(X*N-x,Y*N-y);schr=np.maximum(schr,st(11,9.5,r));h-=2.2*st(13,10,r)
            w=np.maximum.reduce([np.abs((X*N-x)*np.cos(t)+(Y*N-y)*np.sin(t)) for t in(0,np.pi/3,2*np.pi/3)]);nut=np.maximum(nut,st(5,4,w))
    h-=2.5*nut;w=rausch(20,1.5,9,1.2);kr=kratzer(22,12,30,160)
    c=1+.018*w+.025*kr-.10*linie;c=grau(c);c=misch(c,np.array([.10,.105,.11]),dicht);c=misch(c,np.array([.52,.54,.56])*1.2,schr);c=c*(1-.75*nut)[...,None]
    ab('verbund',c,h+narbe(23)*(1-schr)-.15*kr,(.42+.03*w+.04*kr)*(1-dicht)+.85*dicht-.1*schr,schr*.8*(1-nut),.6)
def mach_alu():
    b=rausch(40,20,500,.1,.03,1.);w=rausch(42,1.5,10,1.2);kr=kratzer(43,16,20,140)
    ab('alu',grau(1+.025*b+.02*w+.06*kr),.16*b-.2*kr,.36+.025*b+.02*w,np.full((N,N),.92),.35)
def mach_noppen():
    # Rutschfester Belag mit flachen runden Noppen, versetzt
    n=10;u=X*n;v=Y*n;h=np.zeros((N,N),np.float32)
    for o in(0,.5):h=np.maximum(h,st(.27,.21,np.hypot((u-o)%1-.5,(v-o)%1-.5)))
    w=rausch(50,1.5,12,1.1)
    ab('noppen',grau(.93+.12*h+.03*w)-.10*grau(st(.0,1,weich(h,4))*(1-h)),3.6*h+narbe(53),.62-.10*h+.03*w,NULL,.6)
def mach_beton():
    f,n,r=foto('concrete_floor_02',.5,.6,1,.55);ab('beton',f,NULL,r,NULL,1,n)
def mach_keramik():
    # Hitzeschutzkacheln wie an einem Raumgleiter: glatt, matt, jede einen Hauch anders
    n=8;u=X*n;v=Y*n;i=np.floor(u).astype(int)%n;k=np.floor(v).astype(int)%n;g=np.random.default_rng(7)
    p=np.abs(u%1-.5);q=np.abs(v%1-.5);d=(.5-np.maximum(p,q))*N/n;fuge=1-st(1.5,4,d);ton=g.normal(0,1,(n,n))[k,i];nx=g.normal(0,.014,(n,n))[k,i];ny=g.normal(0,.014,(n,n))[k,i]
    c=grau(1+.045*ton+.02*rausch(70,3,30,1.)+.012*rausch(71,100,400,0))*(1-.72*fuge)[...,None]
    ab('keramik',c,3.2*st(1,7,d)+.18*rausch(72,80,300,.1),.66+.04*ton+.2*fuge,NULL,.6,(nx,ny))
def mach_stoff():
    f,n,r=foto('denim_fabric_03',.0,.5);ab('stoff',f,NULL,r,NULL,1,n)
def mach_solar():
    n=6;u=X*n;v=Y*n;r=np.floor(v).astype(int);s=np.floor(u).astype(int);p=np.abs(u%1-.5);q=np.abs(v%1-.5);zelle=1-st(.462,.47,np.maximum(p,q));zelle*=1-st(.86,.875,p+q)
    g=np.random.default_rng(9);ton=g.normal(0,1,(n,n))[r,s];bus=np.zeros((N,N))
    for o in(-.25,0,.25):bus=np.maximum(bus,1-st(.007,.012,np.abs(u%1-.5-o)))
    fing=(1-st(.12,.3,np.abs((v*26)%1-.5)))*.16*zelle
    pol=rausch(90,10,60,.5);staub=np.clip(st(-.6,3.2,rausch(91,2,40,1.3)),0,1);bus*=zelle
    c=np.stack([1+.1*ton+.10*pol,1+.1*ton+.10*pol,1.05+.14*ton+.12*pol],2)*(zelle*.8+.05)[...,None];c+=fing[...,None];c=misch(c,np.array([.9,.95,1.])*1.9,(1-zelle)*.55);c=misch(c,np.array([1.,.98,.94]),bus*.9);c=misch(c,np.array([1.95,1.15,.55]),staub*.25)
    ab('solar',c,1.2*zelle+.5*bus,.16+.55*staub,bus*.8*(1-staub),.5)
ALLE=['kunststoff','verbund','alu','noppen','beton','stoff','solar','keramik']
if __name__=='__main__':
    for n in sys.argv[1:] or ALLE:globals()['mach_'+n]()
