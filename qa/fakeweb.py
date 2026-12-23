"""Runs KAVAL with a pretend internet, so checks of "real" websites can be tested without visiting anybody.
Every name leads to a small web server on this computer. The wall in walled.py stops everything else."""
import http.server,os,sys,threading
sys.path.insert(0,os.getcwd())
import qa.walled # noqa: F401  the wall goes up here
from core.service import net
from core.service.app import create
HOME=f'127.{1+os.getpid()%200}.{1+os.getpid()//200%200}.7';PORT=8080;got=[];quiet={'host':''}
SHOP='<title>Ramu Stores</title><h1>Ramu Stores, Salem</h1><p>Rice, dal, oil and soap. We are open from nine to nine on every day except Sunday. Come and see us near the old bus stand.</p>'
def page(host,phone):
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
        s,h,b=page(host,'Mobile' in self.headers.get('User-Agent',''));b=b.encode()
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
if __name__=='__main__':
    import uvicorn
    web=http.server.ThreadingHTTPServer((HOME,PORT),Web);web.daemon_threads=True;threading.Thread(target=web.serve_forever,daemon=True).start()
    app=create(os.environ['KAVAL_DATA']);app.state.lookup=lookup;app.state.about=about;app.state.watch_pause=1
    @app.get('/ui/pretend-web') # what the pretend servers were asked for
    def asked(): return got
    @app.post('/ui/pretend-web/quiet')
    def hush(d:dict): quiet.update(d);return quiet
    for _ in range(2): app.router.routes.insert(0,app.router.routes.pop())
    uvicorn.run(app,host='127.0.0.1',port=int(os.environ['KAVAL_PORT']),log_level='warning')
