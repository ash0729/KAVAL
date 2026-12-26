"""Runs KAVAL with a pretend internet, so checks of "real" websites can be tested without visiting anybody.
Every name leads to a small web server on this computer. The wall in walled.py stops everything else."""
import gzip,http.server,json,os,socket,sys,threading,time
sys.path.insert(0,os.getcwd())
import qa.walled # noqa: F401  the wall goes up here
from core.service import net
from core.service.app import create
HOME=f'127.{1+os.getpid()%200}.{1+os.getpid()//200%200}.7';PORT=8080;got=[];quiet={'host':''}
SHOP='<title>Ramu Stores</title><h1>Ramu Stores, Salem</h1><p>Rice, dal, oil and soap. We are open from nine to nine on every day except Sunday. Come and see us near the old bus stand.</p>'
# One name for each way a visit can fail: the answer, the title and the words of the page.
CLOSED={'robot-check.in':(200,'Just a moment','Checking your browser before you go on.'),'members-area.in':(401,'Members','Please log in to continue.'),'quiet-profile.in':(200,'Profile','This account is private.'),'shut-account.in':(200,'Account','This account has been suspended.'),'keep-out.in':(403,'Forbidden','You have no access.'),'not-here.in':(451,'Not here','This page is not available in your country.'),'slow-answer.in':(504,'Gateway','No answer came in time.'),'for-sale.in':(200,'For sale','This domain is for sale.')}
def page(host,phone,path='/'):
    if host in CLOSED: s,t,w=CLOSED[host];return s,{},f'<title>{t}</title><h1>{t}</h1><p>{w}</p>'
    # Two people's pages on one big service, and a page that needs a sign-in. The real services are never asked: the wall in walled.py stands in between.
    if host=='linktr.ee': return (200,{},{'/sbi-kyc-update':'<title>SBI KYC</title><h1>Update your KYC today</h1><p>Pay the fee to kyc.help@ybl and write your card number here.</p><form><label>Debit card number<input name=card></label><label>OTP<input name=otp></label></form>','/erode-chess-club':'<title>Erode chess club</title><h1>We play every Sunday</h1><p>Come to the town hall at ten in the morning. Children and beginners are welcome, and boards are there for everybody.</p>'}.get(path,'no such page'))
    if host=='sharechat.com': return (302,{'Location':f'http://sharechat.com:{PORT}/login'},'') if 'login' not in path else (200,{},'<title>Login • ShareChat</title><h1>Log in to continue</h1><p>Log in to see photos and videos from your friends.</p><form><input type=password name=pass aria-label=Password></form>')
    if host in('ramu-stores.in','young-shop.in'): return 200,{},SHOP
    if host=='two-faces.in':
        return (200,{},'<title>State Bank of India</title><h1>Your account is blocked</h1><p>Update your KYC today or lose your money.</p><form><label>Debit card number<input name=card></label><label>OTP<input name=otp></label></form>') if phone else (200,{},'<title>Garden tips</title><h1>How to water a rose</h1><p>Water the roots early in the morning and never the leaves.</p>')
    if host=='nosy.in': return 200,{},SHOP+f'<img src="http://printer.nosy.in:{PORT}/x.png"><img src="http://192.168.1.1/admin"><img src="http://helper.in:{PORT}/logo.png"><script>fetch("/take",{{method:"POST",body:"secret"}}).catch(()=>{{}})</script>'
    if host=='gives-a-file.in': return 200,{'Content-Type':'application/vnd.android.package-archive','Content-Disposition':'attachment; filename="bank.apk"'},'PK not really'
    if host=='sent-away.in': return 302,{'Location':f'http://two-faces.in:{PORT}/login'},''
    if host=='broken.in': return 404,{},'<h1>Not found</h1>'
    if host=='helper.in': return 200,{'Content-Type':'image/png'},''
    return 404,{},'no such page'
class Web(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        host=self.headers.get('Host','').split(':')[0].lower();got.append(('GET',host))
        if host==quiet['host']: self.close_connection=True;return # says nothing, like a server that is down
        s,h,b=page(host,'Mobile' in self.headers.get('User-Agent',''),self.path.split('?')[0]);b=b.encode()
        self.send_response(s)
        for k,v in {'Content-Type':'text/html; charset=utf-8','Content-Length':str(len(b)),**h}.items(): self.send_header(k,v)
        self.end_headers();self.wfile.write(b)
    def do_POST(self): got.append(('POST',self.headers.get('Host','')));self.send_response(204);self.end_headers()
    def log_message(self,*_): pass
def lookup(host,port):
    if host in('printer.nosy.in','inside-office.in'): raise net.Refused('private')
    if ':' in host or host.replace('.','').isdigit(): return net.public(host.strip('[]'),port) # a bare number is judged by the real rule
    return [] if host.removeprefix('www.')=='nobody-has-this.in' else [HOME]
turns={}
def about(host,name,ips=(),free=False,port=443):
    """What the pretend registries say. young-shop.in moves to another hosting company after its second look."""
    age={'on':'2026-12-20','days':3,'who':'pretend registry'} if name=='young-shop.in' else {'why':'How old the site is. The registry did not answer.'} if name=='nosy.in' else {'on':'2012-04-01','days':5300,'who':'pretend registry'}
    turns[name]=turns.get(name,0)+1;moved=name=='young-shop.in' and turns[name]>2
    if name=='nosy.in': return {'age':age,'ips':list(ips),'ns':[],'mx':[],'cdn':'','missing':['The registrar']}
    return {'age':age,'registrar':'Pretend Names Ltd','registrant':'','private':True,'expires':'2027-12-20','expired':False,'abuse':'abuse@pretend-names.in','ns':['ns1.pretend-host.in','ns2.pretend-host.in'],'mx':['mail.'+name],'ips':list(ips),'asn':'AS64512' if moved else 'AS64511','network':'Moved Hosting' if moved else 'Pretend Hosting','hosting':'Moved Hosting' if moved else 'Pretend Hosting','country':'IN','hostAbuse':'abuse@pretend-host.in','cdn':'','missing':[]}
# ---- A pretend public record of certificates. It grows by DAY files a day, and every file hides the same few scam names and one of its own. ----
DAY,TOP=200,5000;record={'mode':'','left':0,'after':0,'asked':[]};clock={'add':0};opened=time.time()
top=lambda:TOP+int(clock['add']/86400*DAY)
SCAMS=[['hdfcbank-kyc-update.in','www.hdfcbank-kyc-update.in'],['*.sbi-reward-points.xyz'],['demo-zerodha.vip-trades.in','zerodha.com.vip-trades.in'],['niftytipsdaily.in']]
OWN=lambda n:'zerodha-vip-'+''.join('bdfghjkmpq'[int(c)] for c in str(n))+'.com'
def file_of(n):
    at=int((opened-(TOP-n)/DAY*86400)*1000);rows=[{'Timestamp':at+i*1000,'Subject':'','DNS':[f'shop-{n}-{i}.example-town.com']} for i in range(240)]
    rows+=[{'Timestamp':at+1,'DNS':d} for d in SCAMS]+[{'Timestamp':at+2,'DNS':[OWN(n)]},{'Timestamp':at+3},{'Timestamp':at+4,'DNS':'not a list'},{'Timestamp':at+5,'DNS':['<img src=x onerror=alert(1)>.in','sbi kyc\nzerodha-login.in',7,None,'hdfcbank.com','a'*300+'.in']}]
    return gzip.compress('\n'.join([json.dumps(r) for r in rows]+['{broken','[]']).encode())
class Record(http.server.BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def do_GET(self):
        host,p=self.headers.get('Host','').split(':')[0],self.path.split('/');record['asked'].append([host,self.path,self.headers.get('User-Agent','')]);mode=record['mode'];s,b=200,b''
        if mode=='dead' or mode=='dies' and len(record['asked'])>record['left'] or mode=='one gone' and 'willow' in host: self.close_connection=True;return
        # Busy for a while, the way a real record is: from one request on, for "each" seconds. The refusal is noted beside the request.
        if mode=='busy' and len(record['asked'])>record['after'] and time.time()-record.setdefault('since',time.time())<record['each']: s=429;record['asked'][-1].append(s)
        elif mode=='away': s,b=302,b'x'
        elif p[1]!=HALF(): s=404
        elif p[-1]=='checkpoint': b=gzip.compress(f'pretend record\n{top()*256+17}\nabc=\n'.encode())
        else:
            n=int(''.join(x.lstrip('x') for x in p[4:]));s,b=(200,file_of(n)) if n<top() else (404,b'')
            if mode=='slow': time.sleep(record.get('each') or .4)
            if mode=='broken' and n%3==0: b=b'\x1f\x8bnot gzip'
            if mode=='bomb' and n%50==0: b=gzip.compress(b'0'*20_000_000)
        self.send_response(s);self.send_header('Content-Length',str(len(b)))
        if s==302: self.send_header('Location','http://two-faces.in/')
        self.end_headers();self.wfile.write(b)
    def log_message(self,*_): pass
def HALF():
    from core.service.daily import halves
    from datetime import datetime,timezone
    return halves(datetime.fromtimestamp(opened,timezone.utc).date())[-1]
class PlainLine(net.RecordLine):
    """The real reader, led to the pretend record. Everything but the address and the lock on the line is the same."""
    def connect(self): self.sock=socket.create_connection((HOME,PORT+1),5)
if __name__=='__main__':
    import uvicorn
    web=http.server.ThreadingHTTPServer((HOME,PORT),Web);web.daemon_threads=True;threading.Thread(target=web.serve_forever,daemon=True).start()
    app=create(os.environ['KAVAL_DATA']);app.state.lookup=lookup;app.state.about=about;app.state.watch_pause=1
    book=http.server.ThreadingHTTPServer((HOME,PORT+1),Record);book.daemon_threads=True;threading.Thread(target=book.serve_forever,daemon=True).start()
    app.state.record_line=PlainLine;app.state.record_pause=.1;app.state.daily_pause=.5;app.state.daily_amounts={'some':12_800,'more':25_600,'all':0};app.state.clock=lambda:time.time()+clock['add']
    @app.get('/ui/pretend-web') # what the pretend servers were asked for
    def asked(): return got
    @app.post('/ui/pretend-web/quiet')
    def hush(d:dict): quiet.update(d);return quiet
    @app.get('/ui/pretend-web/record') # what the pretend record was asked for
    def asked_record(): return record['asked']
    @app.post('/ui/pretend-web/record')
    def set_record(d:dict): record.pop('since',None);record.update(d,asked=[]);return {}
    @app.post('/ui/pretend-web/clock')
    def set_clock(d:dict): clock.update(d);return clock
    for _ in range(5): app.router.routes.insert(0,app.router.routes.pop())
    uvicorn.run(app,host='127.0.0.1',port=int(os.environ['KAVAL_PORT']),log_level='warning')
