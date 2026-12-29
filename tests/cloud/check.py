"""Guest saves, email login and syncing between phones, without touching the real project. From tests/cloud, in three terminals:
     npx firebase-tools emulators:start --only auth --project demo-emma
     node server.mjs
     python3 check.py          (needs Playwright, Chrome, and three@0.158.0 from npm if you are offline: set THREE=path/to/three.min.js)"""
import json,os,urllib.request as u
from playwright.sync_api import sync_playwright
def ctl(p=''): return json.loads(u.urlopen('http://127.0.0.1:8088/ctl'+p).read() or b'0')
bad=[]
def R(n,ok): print('ok  ' if ok else 'FAIL',n); ok or bad.append(n)
E,P='nick@example.com','diesel-corgi-9'
exe=next((p for p in(os.environ.get('CHROME',''),'/usr/bin/google-chrome','/usr/bin/chromium') if p and os.path.exists(p)),None)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],**({'executable_path':exe} if exe else {})); errs=[]
    def phone(w=390,h=760):
        c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1); c.route('**/fonts.g*/**',lambda r:r.abort())
        if os.environ.get('THREE'): c.route('**/three.min.js',lambda r:r.fulfill(path=os.environ['THREE'],content_type='text/javascript'))
        g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.goto('http://localhost:8080/'); g.wait_for_timeout(2200); return g
    coins=lambda g:g.evaluate('S.coins'); level=lambda g:g.evaluate('S.level')
    def play(g,n,lv=None): g.evaluate("([n,lv])=>{S.level=lv||S.level+1;S.coins=n;loadLevel(S.level);save()}",[n,lv]); g.wait_for_timeout(2600)
    vis=lambda g,s:g.locator(s).is_visible()
    def acct(g):
        if not vis(g,'#dlgAccount'): g.click('#acHome')
    msg=lambda g:g.inner_text('#acMsg') if vis(g,'#acForm') else g.inner_text('#acMsg2')
    def fill(g,e,pw,btn): acct(g); g.fill('#acEmail',e); g.fill('#acPass',pw); g.click(btn); g.wait_for_timeout(1800)
    back=lambda g:(g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"),g.wait_for_timeout(3500))
    A=phone(); R('visitor makes no player',ctl()['writes']==0); A.screenshot(path='shots/1-home.png')
    A.click('#play'); A.wait_for_timeout(2500); R('opening a level still makes no player',ctl()['writes']==0)
    A.evaluate("()=>{const k=G.L.trucks[G.L.sol[0][1]];tapTruck(k)}"); A.wait_for_timeout(3500); d=ctl()['docs']; R('guest is saved after the first truck, no login',len(d)==1); A.reload(); A.wait_for_timeout(2200)
    play(A,111,4); d=ctl()['docs']; R('same guest, new level saved',len(d)==1 and d[0][1:]==[111,4]); uid=d[0][0]
    A.click('#acHome'); A.wait_for_timeout(300); A.screenshot(path='shots/2-login.png'); A.click('#acNew'); A.wait_for_timeout(200); R('asks for an email','email' in msg(A)); fill(A,'nope','x','#acNew'); R('bad email refused','email address' in msg(A)); fill(A,E,'123','#acNew'); R('short password refused','6 characters' in msg(A)); A.screenshot(path='shots/3-refused.png')
    fill(A,E,P,'#acNew'); d=ctl()['docs']; R('guest became a login, same player, same save',len(d)==1 and d[0][0]==uid and A.inner_text('#acWho')==E); A.wait_for_timeout(300); A.screenshot(path='shots/4-account.png'); A.click('#acClose')
    A.reload(); A.wait_for_timeout(2200); R('stays logged in',E in A.inner_text('#acHome')); A.click('#play'); A.wait_for_timeout(400); A.click('#pause'); A.wait_for_timeout(400); R('login is in the pause menu',A.locator('#box button',has_text='Your login').count()==1); A.screenshot(path='shots/5-pause.png'); A.click('#box >> text=Your login'); A.keyboard.press('Escape'); A.wait_for_timeout(200); R('Escape closes the login, game stays paused',not vis(A,'#dlgAccount') and A.evaluate('G.paused')); A.click('#box >> text=Keep driving')
    B=phone(); fill(B,E,'wrong-one','#acLogin'); R('wrong password refused',"don't match" in msg(B)); fill(B,E,P,'#acNew'); R('email already used','already has a login' in msg(B))
    fill(B,E,P,'#acLogin'); B.wait_for_timeout(3000); R('new phone gets the game',(coins(B),level(B))==(111,4)); R('and says so',vis(B,'#acHome') and E in B.inner_text('#acHome'))
    play(B,222); back(A); R('play on B shows up on A',coins(A)==222); play(A,333); back(B); R('and back again',coins(B)==333)
    B.context.set_offline(True); B.evaluate("()=>{S.level=9;S.coins=500;loadLevel(9);save()}"); play(A,444); B.wait_for_timeout(800); B.context.set_offline(False); B.wait_for_timeout(3000)
    for _ in range(3):
        if not vis(B,'#dlgKeep'): back(B)
    R('asks when both moved on',vis(B,'#dlgKeep')); B.screenshot(path='shots/6-keep.png'); B.keyboard.press('Escape'); R('cannot skip it by accident',vis(B,'#dlgKeep'))
    if vis(B,'#dlgKeep'): B.click('#keepHere')
    B.wait_for_timeout(2000); R('kept the picked game',ctl()['docs'][0][1]==500); back(A); R('A follows',coins(A)==500)
    def restart(g): g.reload(); g.wait_for_timeout(2200); g.click('#again'); g.wait_for_timeout(600); g.click('#box >> text=Yes'); g.wait_for_timeout(600); t=g.inner_text('#box h2'); g.click('#box >> text=Yes'); g.wait_for_timeout(4500); return t
    R('restart asks twice',restart(B)=='ARE YOU SURE?'); R('restart goes to level 1',(level(B),coins(B))==(1,100)); R('online save restarts too',ctl()['docs'][0][1:]==[100,1]); B.reload(); B.wait_for_timeout(3000); R('old game does not come back',(level(B),coins(B))==(1,100)); back(A); R('other phone follows the restart',(level(A),coins(A))==(1,100)); play(A,500,9); back(B)
    C=phone(360,620); play(C,77); fill(C,E,P,'#acLogin'); C.wait_for_timeout(900); R('guest with progress is asked',vis(C,'#dlgKeep')); C.screenshot(path='shots/7-small.png'); C.click('#keepFar'); C.wait_for_timeout(3200); R('picked the online game',coins(C)==500)
    acct(C); C.click('#acOut'); C.wait_for_timeout(200); C.screenshot(path='shots/8-out.png'); C.click('#acYes'); C.wait_for_timeout(3200); R('logged out, new game here, save safe',level(C)==1 and any(x[1]==500 for x in ctl()['docs'])); fill(C,E,P,'#acLogin'); C.wait_for_timeout(3200); R('log back in',coins(C)==500)
    D=phone(); acct(D); D.fill('#acEmail',E); D.click('#acForgot'); D.wait_for_timeout(1000); R('reset link sent','reset link' in msg(D))
    play(A,900); ctl('/down'); acct(A) if vis(A,'#acHome') else (A.click('#pause'),A.click('#box >> text=Your login')); A.click('#acOut'); A.click('#acYes'); A.wait_for_timeout(1800); R('will not log out if it could not save',coins(A)==900 and vis(A,'#acIn')); ctl('/down')
    A.click('#acNo'); A.click('#acDel'); A.fill('#acPass2','bad'); A.click('#acYes'); A.wait_for_timeout(1400); R('delete needs the right password',"don't match" in msg(A) and any(x[0]==uid for x in ctl()['docs'])); A.fill('#acPass2',P); A.click('#acYes'); A.wait_for_timeout(1500); R('login and save deleted, game stays',not any(x[0]==uid for x in ctl()['docs']) and coins(A)==900 and vis(A,'#acForm'))
    W=phone(1280,760); W.screenshot(path='shots/9-wide.png')
    print('denied',ctl()['denied'],'page errors',errs); print('ALL GOOD' if not bad and not errs else f'PROBLEMS: {bad}')
