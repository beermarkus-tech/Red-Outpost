# Setzt die Build-Nummer auf eins über der veröffentlichten. Vor jedem Push auf main aufrufen, nach dem Zusammenführen.
import os,re,subprocess,sys
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));F='js/version.js'
def git(*a):
    r=subprocess.run(['git','-C',ROOT,*a],capture_output=True,text=True);return r.stdout if r.returncode==0 else None
nr=lambda s:int(m[1]) if (m:=re.search(r'NR=(\d+)',s or '')) else 0
def stand():
    """(eigene Nummer, veröffentlichte Nummer, Spiel geändert?)"""
    git('fetch','-q','origin','main')
    return nr(open(f'{ROOT}/{F}').read()),nr(git('show',f'origin/main:{F}')),bool(git('diff','--name-only','origin/main','--','js','css','icons','tex','vendor','index.html','sw.js','manifest.webmanifest'))
if __name__=='__main__':
    da,live,neu=stand()
    if da<=live:
        s=open(f'{ROOT}/{F}').read();open(f'{ROOT}/{F}','w').write(re.sub(r'NR=\d+',f'NR={live+1}',s));da=live+1
    print(f'Build {da} (veröffentlicht: {live})')
