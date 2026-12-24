# Erzeugt die Oberflächen der Bauwerke in tex/ (nahtlos kachelbar, 1024 Pixel). Braucht numpy, scipy und Pillow.
# Sechs Sorten beruhen auf Fotos von Poly Haven (polyhaven.com, Lizenz CC0), Stahl und Solarzellen sind gerechnet.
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

ROST=np.array([.30,.125,.055])*2;BLANK=np.array([.50,.49,.47])*2
def lack(seed,extra_h=None,schmutz=None,mehr=None):
    """Lackiertes Blech: Orangenhaut, Laufspuren, Kratzer, Abplatzer mit Rostrand"""
    fleck=rausch(seed,2,14,1.2);fein=rausch(seed+1,60,420,.3);lauf=rausch(seed+2,3,120,.7,1.,14.)
    f=1+.045*fleck+.018*fein-.085*st(.3,2.4,lauf)-.05*st(.6,2.2,rausch(seed+3,5,60,1.))
    abpl=rausch(seed+4,5,260,1.05)+.9*rausch(seed+5,2,7,1.)+(0 if mehr is None else mehr)
    chip=st(3.62,3.72,abpl);rand=st(3.25,3.7,abpl)*(1-chip)
    kr=kratzer(seed+6,46,30,330);tief=kratzer(seed+7,9,40,240,2)
    g=f*(1+.16*kr*(1-chip));
    if schmutz is not None:g=g*(1-.62*np.clip(schmutz,0,1))
    c=grau(g)*np.array([1,.99,.975],np.float32)
    c=misch(c,np.array([.62,.42,.30]),rand*.55)
    m=np.clip(chip+tief*.8,0,1);rost=st(-.2,1.3,rausch(seed+8,20,200,.8))*chip
    c=misch(c,BLANK*.8,m);c=misch(c,ROST*.75,rost*.85)
    h=1.6*rausch(seed+9,2,7,1.)+.05*fein-1.5*weich(chip,.8)-.9*tief-.3*kr
    if extra_h is not None:h=h+extra_h
    rau=.50+.06*fleck+.05*fein*.5+.10*st(.3,2.4,lauf)-.10*kr
    if schmutz is not None:rau=rau+.3*np.clip(schmutz,0,1)
    rau=rau*(1-m)+(.42+.35*rost)*m
    return c,h,rau,m*(1-rost*.9)

def mach_lack():
    f,n,r=foto('green_metal_rust',.65,.8,1,1,1.15);ab('lack',f,NULL,r,NULL,1,n)
def mach_paneel():
    # Fuge am Kachelrand, Nietenreihen daneben, eine eingeprägte Sicke
    d=np.minimum(np.minimum(X,1-X),np.minimum(Y,1-Y))*N
    fuge=1-st(2.5,5.5,d);h=-5*fuge+1.2*st(5,16,d)
    h+=1.0*(st(0,1,1-np.abs(d-74)/7))
    niet=np.zeros((N,N),np.float32);unten=np.zeros((N,N),np.float32);n=12
    for i in range(n):
        for a,b in[((i+.5)/n,30/N),((i+.5)/n,1-30/N),(30/N,(i+.5)/n),(1-30/N,(i+.5)/n)]:
            x0,y0=a*N,b*N;xi,yi=int(x0),int(y0);R=11
            xs=np.arange(max(0,xi-R),min(N,xi+R+1));ys=np.arange(max(0,yi-R),min(N,yi+R+1));gx,gy=np.meshgrid(xs,ys)
            r=np.hypot(gx-x0,gy-y0);niet[np.ix_(ys,xs)]=np.maximum(niet[np.ix_(ys,xs)],np.sqrt(np.clip(1-(r/7.5)**2,0,1)))
            unten[int(y0)%N,int(x0)%N]=1
    h+=5.5*niet;hof=st(.0,.5,weich(niet,4))*(niet<.05)
    # Schmutzfahnen unter Nieten und Fugen
    k=np.zeros(260);k[:]=np.exp(-np.arange(260)/75);fahne=nd.convolve1d(weich(unten,2.2)*30,np.r_[np.zeros(259),k],axis=0,mode='wrap')
    s=rausch(31,4,160,.6,1.,10.);schm=.95*fuge+.42*hof+.30*np.clip(fahne,0,1)*st(-.6,1.2,s)+.24*(1-st(3,46,d))*st(-1,1.4,rausch(32,6,90,.9))
    _,hh,_,m=lack(20,h,schm,.55*np.exp(-d/20)+.5*niet)
    f,n,r=foto('green_metal_rust',.65,.8,1,1,1.15);f=f[:,::-1];n=(-n[0][:,::-1],n[1][:,::-1]);r=r[:,::-1] # gespiegelt, damit es anders aussieht als der Lack
    f=f*(1-.6*np.clip(schm,0,1))[...,None];f=misch(f,BLANK*.8,m*.8);ab('paneel',f,hh,np.clip(r+.25*schm,0,1),m*.8,.6,n)
def mach_stahl():
    b=rausch(40,8,500,.15,.03,1.);b2=rausch(41,4,300,.4,.05,1.);wolke=rausch(42,2,20,1.2);kr=kratzer(43,150,20,260);t=kratzer(44,18,40,300,2)
    ox=st(1.15,2.6,rausch(45,4,240,1.1)+.35*wolke)
    c=grau(1+.05*b+.05*b2+.04*wolke+.28*kr+.3*t);c=misch(c,np.array([.62,.40,.28]),ox*.7)
    ab('stahl',c,.35*b+.3*b2-.5*kr-1.1*t+.7*ox*rausch(46,40,300,.3),.40+.045*b+.035*wolke-.06*kr+.4*ox,.95-.8*ox,.35)
def mach_riffel():
    f,n,r=foto('metal_plate',.25,.85,1,.6,1.5);hell=st(1.15,1.5,f.mean(2));ab('riffel',f*.9,NULL,r,hell*.3,1,n)
def mach_beton():
    f,n,r=foto('concrete_floor_02',.5,.6,1,.55);ab('beton',f,NULL,r,NULL,1,n)
def mach_ziegel():
    f,n,r=foto('factory_brick',.7,.4);ab('ziegel',f,NULL,r,NULL,1,n)
def mach_stoff():
    f,n,r=foto('denim_fabric_03',.0,.5);ab('stoff',f,NULL,r,NULL,1,n)
def mach_solar():
    n=6;u=X*n;v=Y*n;r=np.floor(v).astype(int);s=np.floor(u).astype(int);p=np.abs(u%1-.5);q=np.abs(v%1-.5);zelle=1-st(.462,.47,np.maximum(p,q));zelle*=1-st(.86,.875,p+q)
    g=np.random.default_rng(9);ton=g.normal(0,1,(n,n))[r,s];bus=np.zeros((N,N))
    for o in(-.25,0,.25):bus=np.maximum(bus,1-st(.007,.012,np.abs(u%1-.5-o)))
    fing=(1-st(.12,.3,np.abs((v*26)%1-.5)))*.16*zelle
    pol=rausch(90,10,60,.5);staub=np.clip(st(-.6,3.2,rausch(91,2,40,1.3)),0,1);bus*=zelle
    c=np.stack([1+.1*ton+.10*pol,1+.1*ton+.10*pol,1.05+.14*ton+.12*pol],2)*(zelle*.8+.05)[...,None];c+=fing[...,None];c=misch(c,np.array([.9,.95,1.])*1.9,(1-zelle)*.55);c=misch(c,BLANK,bus*.9);c=misch(c,np.array([1.95,1.15,.55]),staub*.42)
    ab('solar',c,1.2*zelle+.5*bus,.16+.55*staub,bus*.8*(1-staub),.5)
ALLE=['lack','paneel','stahl','riffel','beton','stoff','solar','ziegel']
if __name__=='__main__':
    for n in sys.argv[1:] or ALLE:globals()['mach_'+n]()
