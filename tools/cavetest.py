# Two players in the caverns: the guest rolls, whacks, sings and rides, and both see the same thing. The host's camper stays up top.
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from t import *
with T() as t:
    Q='manual=1&q=low&net=local'; a=t.page(Q,900,560); b=t.page(Q,900,560,ctx=t.c)
    a.evaluate("G.Settings.name='Henry';G.Game.host()"); a.wait_for_function('G.NET.active'); code=a.evaluate('G.NET.code')
    b.evaluate(f"G.Settings.name='Leo';G.Settings.hat=3;G.Settings.color=1;G.Game.join('{code}')"); b.wait_for_function("G.NET.peers.size===2",timeout=20000); a.wait_for_timeout(600)
    a.evaluate('G.Game.startRoom()'); b.wait_for_function("G.mode==='play'",timeout=10000)
    def both(sec):
        for i in range(int(sec/0.1)):
            step(a,0.1,draw=False); a.wait_for_timeout(40); step(b,0.1,draw=False); b.wait_for_timeout(40)
    J=lambda g,s:g.evaluate('JSON.stringify('+s+')')
    both(1.5); car=J(a,'G.Vehicle.pos.x')
    while not all([g.evaluate("(()=>{const t=performance.now();while(!G.CaveArt.done&&performance.now()-t<300)G.CaveArt.build(false,true);return G.CaveArt.done})()") for g in (a,b)]): both(.2)
    for g in (a,b): g.evaluate("G.Cave.down(G.me,0)"); both(.3)
    both(1); print('both down',J(a,'[G.CaveArt.on,[...G.players.values()].map(r=>[r.name,Math.round(r.pos.z)])]'),J(b,'[G.CaveArt.on,[...G.players.values()].map(r=>[r.name,Math.round(r.pos.z)])]'))
    b.evaluate("G.me.pos.set(48,.2,G.CZ);G.me.yaw=-Math.PI/2;G.me.pitch=0"); both(.6); b.evaluate("G.me.primary()"); both(.8); print('ball on both',J(a,'G.Cave.balls.length'),J(b,'G.Cave.balls.length')); both(1.6); print('bowl',J(a,'G.S.cv.bowl'),J(b,'G.S.cv.bowl'))
    b.evaluate("G.me.pos.set(24,.2,G.CZ+42)"); b.evaluate("G.act({c:'cave',g:'mole',go:1})"); hits=0
    for i in range(30):
        both(.3); hits+=b.evaluate("()=>{const q=[...G.Cave.moles].find(([i,q])=>q.t1>G.time&&!q.hit&&q.kd!==2);if(!q)return 0;const h=G.MOLES.holes[q[0]];G.me.pos.set(h[0]+1.9,.1,h[1]+G.CZ);G.me.yaw=Math.PI/2;G.me.primary();return 1}")
    both(.4); print('moles',hits,J(a,'G.S.cv.mole'),J(b,'G.S.cv.mole'))
    b.evaluate("G.me.pos.set(0,.2,G.CZ-101);G.Cave.board(G.me)"); a.evaluate("G.me.pos.set(3,.2,G.CZ-101);G.Cave.board(G.me)"); both(4); print('carts seen by a, b',J(a,'G.CaveArt.cs.size'),J(b,'G.CaveArt.cs.size')); step(a,.01); step(b,.01); shot(a,'cv_a'); shot(b,'cv_b')
    b.evaluate("G.Sim.warn={};G.act({c:'horn'})"); both(1); a.evaluate("G.Sim.wreck('test')"); both(4); print('after a wreck up top, still down',J(a,'G.CaveArt.on'),J(b,'G.CaveArt.on'))
    b.evaluate("G.me.cart=null;G.me.climbIn()"); both(.6); print('b back aboard',J(b,'[G.me.f,G.CaveArt.on]'),'a sees',J(a,'[...G.players.values()].map(r=>r.f)'))
    a.close()
    for i in range(110): step(b,.1,draw=False); b.wait_for_timeout(100)
    b.evaluate("G.Cave.down(G.me,0);G.act({c:'cave',g:'sing',go:1})"); step(b,4,draw=False); print('after host left: host?',J(b,'[G.NET.isHost,G.S.cv.sing.ph]'))
