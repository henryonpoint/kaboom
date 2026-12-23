# Two players over the room code: punch to a knockout, pick up, wriggle free, throw, thrown cargo, and the host's off switch.
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from t import *
SHOTS=len(sys.argv)>1  # pictures stall both tabs long enough for the room to drop a player, so they are off by default
if not SHOTS: shot=lambda *a:None
with T() as t:
    Q='manual=1&q=low&net=local'; a=t.page(Q,900,560); b=t.page(Q,900,560,ctx=t.c)
    a.evaluate("G.Settings.name='Henry';G.Settings.fight='on';G.Game.host()"); a.wait_for_function('G.NET.active'); code=a.evaluate('G.NET.code')
    b.evaluate(f"G.Settings.name='Leo';G.Settings.hat=3;G.Settings.color=1;G.Game.join('{code}')"); b.wait_for_function("G.NET.peers.size===2",timeout=20000)
    a.evaluate('G.Game.startRoom()'); b.wait_for_function("G.mode==='play'",timeout=10000)
    def both(sec):
        for i in range(int(sec/0.1+.5)):
            step(a,0.1,draw=False); a.wait_for_timeout(45); step(b,0.1,draw=False); b.wait_for_timeout(45)
    J=lambda g,s:g.evaluate('JSON.stringify('+s+')')
    def face(gap=1.2):
        a.evaluate(f"G.me.bonk=0;G.me.f='v';G.me.pos.set(0,-.75,{gap});G.me.vel.set(0,0,0);G.me.yaw=0;G.me.pitch=-.1"); b.evaluate("G.me.bonk=0;G.me.f='v';G.me.pos.set(0,-.75,0);G.me.vel.set(0,0,0);G.me.yaw=3.14;G.me.pitch=-.1"); both(.5)
    both(1); hp=J(a,'G.S.health'); face(); print('a aims at',J(a,'G.me.target&&G.me.target.label')); step(a,.01,draw=SHOTS); shot(a,'f_aim')
    for i in range(3):
        a.evaluate("G.me.primary()"); both(.4); print('punch',i+1,'b bonk',J(b,'+G.me.bonk.toFixed(1)'),'pos',J(b,'G.me.pos.toArray().map(v=>+v.toFixed(1))')); b.evaluate("G.me.bonk>0||G.me.pos.set(0,-.75,0)"); both(.1)
        if i==2: step(a,.01,draw=SHOTS); shot(a,'f_ko')
    both(2); face(); b.evaluate("G.me.primary()"); both(.5); print('client punches host, host moved', J(a,'+G.me.pos.z.toFixed(2)'))
    face(); a.evaluate("G.me.use()"); both(.8); print('carry',J(a,'G.S.carry'),J(b,'[G.S.carry,G.me.rider,G.me.target&&G.me.target.label]')); step(a,.01,draw=SHOTS); step(b,.01,draw=SHOTS); shot(a,'f_carry'); shot(b,'f_carried')
    for i in range(6): b.evaluate("G.me.wiggle()"); both(.1)
    both(.5); print('link',J(a,'[G.NET.status,G.NET.peers.size,G.players.size]'),J(b,'[G.NET.status,G.NET.peers.size,G.NET.isHost,G.mode]')); print('after wriggling',J(a,'G.S.carry'),J(b,'[G.me.rider,G.me.pos.toArray().map(v=>+v.toFixed(1))]'))
    both(1); face(); b.evaluate("G.me.use()"); both(.6); print('client carries host',J(b,'G.S.carry'),J(a,'G.me.rider')); b.evaluate("G.me.primary()"); both(.3); print('host thrown: bonk',J(a,'+G.me.bonk.toFixed(1)'),J(a,'G.me.pos.toArray().map(v=>+v.toFixed(1))'))
    # outside, a long throw
    both(2); w="G.me.bonk=0;G.me.toW();G.me.vel.set(0,0,0);G.me.pos.set({x},G.groundAt({x},14),14);G.me.yaw={y};G.me.pitch=.35"
    x=a.evaluate('G.Vehicle.pos.x'); a.evaluate(w.format(x=x,y=-1.57)); b.evaluate(w.format(x=x+1.3,y=1.57)); both(.6); a.evaluate("G.me.use()"); a.evaluate("G.act({c:'lift',to:[...G.players.keys()][0]})"); both(.8); step(a,.01,draw=SHOTS); shot(a,'f_out'); a.evaluate("G.me.primary()"); both(.4); step(a,.01,draw=SHOTS); shot(a,'f_fly'); both(1.6); print('thrown outside from',round(x,1),'to',J(b,'[G.me.f,...G.me.pos.toArray().map(v=>+v.toFixed(1))]'))
    both(1); face(2.2); a.evaluate("G.act({c:'grab',id:G.cargo.find(c=>c.type==='duck').id})"); both(.7); a.evaluate("G.me.pitch=0;G.me.primary()"); both(.5); print('duck thrown at b: bonk',J(b,'+G.me.bonk.toFixed(1)'))
    both(2); a.evaluate("G.Settings.fight='off'"); face(); a.evaluate("G.me.primary();G.act({c:'lift',to:[...G.players.keys()][0]})"); both(.5); print('switched off: carry',J(a,'G.S.carry'),'b at',J(b,'+G.me.pos.z.toFixed(2)'),'crew health',hp,'to',J(a,'G.S.health'))
