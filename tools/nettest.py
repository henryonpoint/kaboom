# Two players in two tabs over the real room code (?net=local): join, ride, seats, bombs, chat, and the host leaving.
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from t import *
with T() as t:
    Q='manual=1&q=low&net=local'; a=t.page(Q,900,560); b=t.page(Q,900,560,ctx=t.c)
    a.evaluate("G.Settings.name='Henry';G.Game.host()"); a.wait_for_function('G.NET.active'); code=a.evaluate('G.NET.code'); print('room',code)
    b.evaluate(f"G.Settings.name='Leo';G.Settings.hat=3;G.Settings.color=1;G.Game.join('{code}')"); b.wait_for_function("G.NET.peers.size===2",timeout=20000); a.wait_for_timeout(600); shot(a,'n_room')
    a.evaluate('G.Game.startRoom()'); b.wait_for_function("G.mode==='play'",timeout=10000)
    def both(sec):
        for i in range(int(sec/0.1)):
            step(a,0.1,draw=False); a.wait_for_timeout(45); step(b,0.1,draw=False); b.wait_for_timeout(45)
    J=lambda g,s:g.evaluate('JSON.stringify('+s+')')
    both(2); print('b sees', J(b,"[G.S.form,G.players.size,[...G.players.values()].map(r=>[r.name,r.seat]),G.cargo.length,G.Vehicle.pos]")); print('a sees',J(a,"[[...G.players.values()].map(r=>[r.name,r.pos,r.hat])]"))
    a.evaluate("G.me.sit(0);G.Keys.add('KeyW')"); both(3); print('both drive: a',J(a,'G.Vehicle.pos'),'b',J(b,'G.Vehicle.pos'),'b inside at',J(b,'[G.me.f,G.me.pos]'))
    b.evaluate('G.me.sit(1)'); both(.6); print('seats',J(a,'G.seats'),J(b,'G.seats')); b.evaluate("G.me.pitch=-.25;G.me.primary()"); both(2.2); print('booms',J(a,'G.S.booms'),J(b,'G.S.booms'))
    b.evaluate("G.act({c:'form',f:'boat'})"); both(3.5); print('form',J(a,'G.S.form'),J(b,'G.S.form')); a.evaluate("G.Keys.clear();G.net.say('hello crew')"); both(.5); print('chat on b:',b.evaluate("document.getElementById('chat').innerText"))
    b.evaluate("G.me.stand();G.me.yaw=2.6;G.me.pos.set(-.6,-.75,-.3)"); both(.6); a.evaluate("G.me.stand();G.me.pos.set(.6,-.75,1.6);G.me.yaw=.6"); both(1); step(a,.01); step(b,.01); shot(a,'n_a'); shot(b,'n_b')
    a.evaluate("G.Quest.begin(3);G.Quest.next()"); both(.6); print('b sees adventure', J(b,'G.S.q&&[G.QUESTS[G.S.q.i].name,G.S.q.s,G.Quest.text()]'), 'yeti on both', J(a,'!!G.S.q'), J(b,'!!G.S.q')); b.evaluate("G.act({c:'quit'})"); both(.5); print('b sees it dropped', J(a,'G.S.q'), J(b,'G.S.q'))
    b.evaluate("G.act({c:'tune'});G.me.dance()"); a.evaluate("G.S.hitch={i:2,x:G.Vehicle.pos.x,y:1,z:9,to:0,on:1,m:80,t:0,d:200}"); both(.7); print('radio',J(a,'G.S.radio'),J(b,'G.S.radio'),'a sees b dancing',J(a,'[...G.players.values()].map(r=>r.emo)'),'b sees rider',J(b,'G.S.hitch&&G.S.hitch.on')); a.evaluate('G.S.hitch=null')
    b.evaluate("G.act({c:'grab',id:G.cargo.find(c=>c.type==='duck').id})"); both(1); print('b holds',J(b,"[!!G.me.holding(),G.cargo.find(c=>c.type==='duck').held]"),'a duck held by',J(a,"typeof G.cargo.find(c=>c.type==='duck').held"))
    a.close(); 
    for i in range(110): step(b,.1,draw=False); b.wait_for_timeout(100)
    print('after host left: host?',J(b,'[G.NET.isHost,G.mode,G.S.form,G.NET.status]')); x=J(b,'G.Vehicle.pos.x'); b.evaluate("G.me.sit(0);G.act({c:'form',f:'rv'});G.Keys.add('KeyW')"); step(b,6); print('drives on',x,J(b,'G.Vehicle.pos.x'))
