# Opens the real page in headless Chrome with local copies of the two libraries, runs a script, saves pictures to shots/
import sys, os, http.server, threading, functools
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); LIB=os.environ.get('KB_LIB','/home/claude/lib/node_modules')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
def serve():
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=ROOT)); threading.Thread(target=s.serve_forever,daemon=True).start(); return s.server_address[1]
def route(ctx):
    def f(r):
        p=r.request.url.split('/npm/')[1].replace('three@0.180.0','three').replace('cannon-es@0.20.0','cannon-es'); r.fulfill(path=os.path.join(LIB,p),content_type='text/javascript',headers={'access-control-allow-origin':'*'})
    ctx.route('**/cdn.jsdelivr.net/npm/**',f); ctx.route('**/fonts.g*/**',lambda r:r.abort())
class T:
    def __enter__(s):
        s.port=serve(); s.p=sync_playwright().start(); s.b=s.p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); s.logs=[]; return s
    def page(s,q='manual=1',w=1280,h=720,touch=False,ctx=None):
        c=ctx or s.b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch); 
        if not ctx: route(c)
        g=c.new_page(); g.on('console',lambda m:s.logs.append(m.type+': '+m.text[:600]) if m.type in('error','warning') and 'GPU stall' not in m.text else None); g.on('pageerror',lambda e:s.logs.append('PAGEERROR '+str(e)[:900])); g.goto(f'http://127.0.0.1:{s.port}/index.html?{q}'); g.wait_for_function('window.__ready||window.__fatal',timeout=180000); f=g.evaluate('window.__fatal'); 
        if f: print('FATAL',f)
        s.c=c; return g
    def __exit__(s,*a):
        print('\n'.join(dict.fromkeys(s.logs))[:4000]); s.b.close(); s.p.stop()
def step(g,sec,dt=1/30,draw=True): g.evaluate(f'(()=>{{const g=G.Game;g.noDraw=true;for(let i=0;i<{int(sec/dt)};i++)g.frame({dt});g.noDraw=false;{"g.frame(0.001);" if draw else ""}}})()')
def shot(g,n): os.makedirs(ROOT+'/shots',exist_ok=True); g.screenshot(path=f'{ROOT}/shots/{n}.jpg',type='jpeg',quality=80,timeout=120000)
