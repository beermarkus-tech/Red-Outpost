import sys,asyncio
from playwright.sync_api import sync_playwright
import http.server,threading,functools
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=''+__import__('os').path.dirname(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))+''));threading.Thread(target=srv.serve_forever,daemon=True).start()
P=sync_playwright().start();B=P.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
def page(q='?debug&halt',w=1480,h=924):
    c=B.new_context(viewport={'width':w,'height':h},has_touch=True);p=c.new_page();p.set_default_timeout(120000)
    p.on('pageerror',lambda e:print('PAGEERR',e.message,(e.stack or '')[:500]));p.on('console',lambda m:m.type in('error','warning') and 'GPU stall' not in m.text and print('CON',m.text[:900]))
    p.goto(f'http://127.0.0.1:{srv.server_address[1]}/'+q);p.wait_for_function('window.__ro');p.evaluate("()=>{const g=__ro;g.sim=(s,d=1/30)=>{for(let i=0;i<s/d;i++)g.step(d)};g.shot=()=>{while(g.terrain.update(g.cam.position.x,g.cam.position.z,1e5));g.r.render(g.scene,g.cam)}}");return p
def shot(p,n):
    p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>{__ro.shot();r()}))');p.screenshot(path=f'/tmp/shot_{n}.jpg',type='jpeg',quality=80)
