"""Everything about websites after a check: the full picture of each one, the officer's answer, the red-flag settings,
and sites that KAVAL looks at again on a timer. Used by app.py.
A timed look happens only for a site an officer agreed to watch, only until the day they chose, and only while KAVAL is open."""
import hashlib,json,re,threading,time
from datetime import datetime,timedelta,timezone
from typing import Literal
from fastapi.responses import JSONResponse,Response
from pydantic import BaseModel,Field
from . import connectors,lab,notices,rules
from .desk import need
from .store import Conflict,now
class Review(BaseModel):
    answer:Literal['accepted','changed','rejected','examine','benign'];type:str=Field('',max_length=80);payment:Literal['Pending','Confirmed','Rejected']='Pending';remarks:str=Field('',max_length=1000);flags:dict[str,Literal['confirmed','rejected']]=Field({},max_length=90);expectedVersion:int=Field(0,ge=0)
class Watch(BaseModel): url:str=Field(max_length=2000);yes:bool=False;every:int=Field(ge=1,le=10080);days:int=Field(ge=1,le=30)
class Risk(BaseModel): text:str=Field('',max_length=60000);settings:dict|None=None
MOST,HOUR,MANY=20,60,3000
SAID={'accepted':'agreed with the suggestion','changed':'chose another kind','rejected':'said the suggestion is wrong','examine':'asked for a further look','benign':'marked it as genuine'}
def add(app,store,shots,data):
    from .app import Problem
    file=data/'risk.yaml';lock=threading.Lock();kept={};made={};stop=threading.Event();busy=set()
    # ---- Red-flag settings: a plain text file, like the weights ----
    def settings():
        """Reads the file again only after it changed. A change made outside KAVAL is written in the history."""
        if not file.exists(): file.write_text(rules.call('riskText',{}),encoding='utf8',newline='\n')
        raw=file.read_bytes();d=hashlib.sha256(raw).hexdigest()
        with lock:
            if kept.get('digest')!=d:
                x=rules.call('parseRisk',raw.decode('utf8','replace'));wrong=x.pop('wrong');old=json.loads(store.recall('risk') or 'null') or rules.call('firstRisk')
                if old!=x: store.remember('risk',json.dumps(x,ensure_ascii=False),'red flags changed',{'changes':changes(old,x),'where':'in the file, outside KAVAL'})
                kept.update(digest=d,now=x,wrong=wrong)
            return kept['now'],kept['wrong'],kept['digest']
    def settings_are():
        """Which red-flag settings are in use: a number that goes up with every change, the day, and a fingerprint."""
        s=settings()[0];n,at=store.times('red flags changed');return {'version':n+1,'at':at,'print':hashlib.sha256(json.dumps(s,sort_keys=True).encode()).hexdigest()[:12]}
    app.state.risk_text=lambda:rules.call('riskText',settings()[0])
    def changes(a,b):
        out=[f'{k}: {a["weights"].get(k)} to {v}' for k,v in b['weights'].items() if a['weights'].get(k)!=v]+[f'level {k}: {a["levels"].get(k)} to {v}' for k,v in b['levels'].items() if a['levels'].get(k)!=v]
        for k,t in (('flags','flag'),('types','website type'),('gateways','payment company'),('barred','company not approved')):
            x,y={i['name']:i for i in a[k]},{i['name']:i for i in b[k]};out+=[f'{t} added: {n}' for n in y if n not in x]+[f'{t} removed: {n}' for n in x if n not in y]+[f'{t} changed: {n}' for n in y if n in x and x[n]!=y[n]]
        return out[:60]
    def shown():
        s,wrong,_=settings();return {'settings':s,'is':settings_are(),'wrong':wrong,'file':str(file),'text':file.read_text(encoding='utf8',errors='replace'),**rules.call('riskChoices',s)}
    @app.get('/api/v1/risk')
    def see_risk(u=need('read')): return shown()
    @app.post('/api/v1/risk')
    def set_risk(d:Risk,u=need('tune')):
        old=settings()[0]
        try: text=rules.call('riskText',{**old,**(d.settings or {})}) if d.settings is not None else d.text;new=rules.call('parseRisk',text);wrong=new.pop('wrong')
        except ValueError: raise Problem(422,'invalid','KAVAL cannot read these settings.',['text'])
        if wrong: raise Problem(422,'invalid','Line '+', '.join(map(str,wrong[:5]))+' cannot be read. Use 0 to 3 for a flag and 1 to 100 for a level.',['text'])
        c=changes(old,new)
        if c:
            text=rules.call('riskText',new);file.write_text(text,encoding='utf8',newline='\n')
            with lock: kept.update(digest=hashlib.sha256(file.read_bytes()).hexdigest(),now=new,wrong=[]);store.remember('risk',json.dumps(new,ensure_ascii=False),'red flags changed',{'changes':c},u)
        return shown()
    # ---- What the complaints say about each site and payment ID ----
    def told():
        rows=list({(r['id'],r['story']):{**r,'batch':b} for b,f in app.state.files_read().items() for r in f['rows']}.values());by,ids,pages={},{},{p for r in rows for p in r['pages']}
        for r in rows:
            for h in r['sites']: by.setdefault(h,[]).append({k:r[k] for k in ('id','batch','type','typeLabel')})
            for v in set(r['ids']): ids[v]=ids.get(v,0)+1
        return by,ids,pages
    def internal():
        """Notices approved here, and complaints an officer flagged, for each site."""
        out={}
        for p in store.papers():
            try: h=lab.parse(p['data'].get('url',''))[1] if p['kind']=='notice' and p['state'] in('approved','old') else ''
            except lab.LabError: h=''
            if h: out.setdefault(h,[]).append({'kind':'notice','what':'Notice','ref':p['ref'],'at':p['data'].get('approvedAt') or p['at']})
        return out
    def add_missing_facts():
        old=store.without_facts()
        for i in range(0,len(old),20):
            for f in rules.call('factsOf',old[i:i+20],settings()[0]): store.add_facts(f)
    def table():
        """Every site at once. Worked out again only when something was written since the last time."""
        s,_,digest=settings();k=(store.version(),digest,json.dumps(app.state.weights()[0]))
        with lock:
            if made.get('key')==k: return made['table']
        add_missing_facts();by,ids,pages=told();inside,answers,watches,facts=internal(),store.reviews(),store.watches(),store.facts();caps={}
        for c in store.latest_captures(): caps.setdefault(c['host'],c)
        added={}
        for x in store.proofs(): x['scope']=='site' and added.setdefault(x['subject'],[]).append({k:x[k] for k in('id','name','reference','withdrawn') if k in x})
        seen={}
        for x in store.numbered():
            if x['state']=='kept':
                for h in dict.fromkeys([*([x['lead']['value']] if x['lead']['kind']=='site' else []),*x['sites']]): seen.setdefault(h,[]).append({k:x[k] for k in('number','at','by','label')})
        rows=[]
        known=[*caps,*sorted(set(by)-set(caps)-pages,key=lambda h:(-len(by[h]),h))] # the most named first, in case the list must be cut
        for h in known[:MANY]:
            f=facts.get(h,[]);rows.append({'host':h,'capture':caps.get(h),'facts':f[-1] if f else None,'past':f[:-1],'complaints':by.get(h,[]),'internal':inside.get(h,[]),'review':answers.get(h),'watch':watches.get(h),'proofs':added.get(h,[]),'finds':seen.get(h,[])})
        t=rules.call('siteTable',{'sites':rows,'records':store.source_records(connectors.switched_off(store)),'watchlist':rules.listed(),'i4c':store.checks(),'settings':s,'weights':app.state.weights()[0],'mentions':ids,'apart':store.cuts('sites'),'settingsIs':settings_are()});t['more']=max(0,len(known)-MANY)
        with lock: made.update(key=k,table=t)
        return t
    app.state.site_table=table
    def one(host):
        p=next((p for p in table()['sites'] if p['host']==host),None)
        if not p: raise Problem(404,'not-found','KAVAL knows no site with this name.')
        return p
    app.state.site_profile=lambda host:next((p for p in table()['sites'] if p['host']==host),None)
    def gate(host):
        """What the notice gate needs to know about the officer's answer."""
        p=app.state.site_profile(host);r=p and p['review']
        return {'checked':p['checked'],'suggested':p['type']['label'] if p['type']['id'] else '','kind':(p['saidType'] or {}).get('label',''),'by':(r or {}).get('by',''),'answer':(r or {}).get('answer',''),'stale':(r or {}).get('stale',[])} if p and p['opened'] else None
    app.state.site_gate=gate
    def for_notice(host,ground):
        """Only facts go on a notice: no percentage, and nothing an officer rejected."""
        p=app.state.site_profile(host);a=p['about'];kind=(p['saidType'] or {}).get('label','');r=p['review'] or {}
        return {'kind':kind,'by':r.get('by',''),'at':r.get('at',''),'remarks':r.get('remarks',''),'words':rules.call('noticeWords',ground,kind),'flags':[f['label']+'. '+f['reason'] for f in sorted(p['flags'],key=lambda f:(f['said']!='confirmed',-f['weight'])) if f['state']=='yes' and f['said']!='rejected' and f['part']!='links'][:10],'payments':[*[u['id'] for u in p['payment']['upi']],*p['payment']['accounts'],*p['payment']['wallets']][:8],'registered':(p['age'] or {}).get('on',''),**{k:a.get(k,'') for k in('registrar','abuse','hosting','hostAbuse','country')},'ips':a.get('ips',[])[:3]}
    app.state.site_facts=for_notice
    SHORT=('host','url','title','at','id','real','practice','opened','live','shot','verdict','percent','count','checks','unknown','level','levelText','checked','saidType','action','watch','complaints')
    def watch_view(w): return w and {**{k:v for k,v in w.items() if k not in('byId','base','next')},'in':max(0,round(w['next']-time.time())) if w['state']=='on' else None}
    @app.get('/api/v1/sites')
    def all_sites(u=need('read')):
        t=table();w=store.watches();return {'sites':[{**{k:p[k] for k in SHORT},'watch':watch_view(w.get(p['host'])),'status':p['status'],'black':p['blacklist']['label'],'type':{k:p['type'][k] for k in('id','label','sure')},'mode':p['payment']['mode'],'hosting':p['about'].get('hosting') or '','days':(p['age'] or {}).get('days'),'visit':p['outcome'].get('phone',{}).get('label',''),'marks':{f['id']:('l' if f.get('light') else 'y') if f['state']=='yes' and f['said']!='rejected' else 'n' if f['state'] in('no','yes') else 'u' if f['state']=='unknown' else 'a' for f in p['flags']}} for p in t['sites']],'links':t['links'],'clusters':t['clusters'],'more':t['more'],'alerts':store.alerts()}
    @app.get('/api/v1/sites.{kind}')
    def export(kind:Literal['xlsx','csv'],host:str='',u=need('download')):
        t=table()['sites'];rows=[p for p in t if p['host'] in host.split(',')] if host else t;x=rules.call('siteRows',rows);body=notices.sites_book(x) if kind=='xlsx' else notices.results_csv(x)
        store.log('download',{'what':'websites','sites':len(rows),'digest':hashlib.sha256(body).hexdigest()},u);return Response(body,media_type='text/csv' if kind=='csv' else 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',headers={'Content-Disposition':f'attachment; filename="KAVAL-websites-{now()[:10]}.{kind}"'})
    # ---- Every change that was seen, by hand or on a timer ----
    def all_changes(hosts=()):
        add_missing_facts();warned={}
        for a in store.alerts(100000): warned.setdefault(a['host'],[]).append(a)
        return rules.call('changeRows',[{'host':h,'facts':f,'alerts':warned.get(h,[])} for h,f in store.facts().items() if len(f)>1 and (not hosts or h in hosts)])
    app.state.site_changes=all_changes
    @app.get('/api/v1/changes.{kind}')
    def export_changes(kind:Literal['xlsx','csv'],host:str='',u=need('download')):
        x=all_changes(host.split(',') if host else ());body=notices.changes_book(x) if kind=='xlsx' else notices.results_csv(x)
        store.log('download',{'what':'website changes','changes':len(x['rows']),'digest':hashlib.sha256(body).hexdigest()},u);return Response(body,media_type='text/csv' if kind=='csv' else 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',headers={'Content-Disposition':f'attachment; filename="KAVAL-website-changes-{now()[:10]}.{kind}"'})
    @app.get('/api/v1/sites/{host:path}')
    def site(host:str,u=need('read')): return view(host)
    def view(host):
        p=one(host);f=store.facts().get(host,[]);past=[]
        if len(f)>1: past=[{'at':b['at'],'id':b['id'],'timed':bool(b.get('timed')),'changes':c} for b,c in zip(f[1:],rules.call('changesOf',f))]
        return {**p,'watch':watch_view(store.watches().get(host)),'looks':[{'at':x['at'],'id':x['id'],'outcome':x['outcome'],'verdict':x['verdict'],'shot':x['shot']} for x in f],'history':past[::-1],'proofs':app.state.proofs('site',host),'alerts':[a for a in store.alerts() if a['host']==host],'choices':rules.call('riskChoices',settings()[0])['types']}
    app.state.site_view=view
    # ---- The officer's answer. The suggestion stays visible beside it. ----
    @app.post('/api/v1/sites/{host:path}/review')
    def review(host:str,d:Review,u=need('decide')):
        p=one(host);types={t['id'] for t in rules.call('riskChoices',settings()[0])['types']};remarks=d.remarks.strip();kind=p['type']['id'] if d.answer=='accepted' else 'genuine' if d.answer=='benign' else d.type if d.answer in('changed','examine') else ''
        if not p['opened']: raise Problem(422,'not-opened','Check this website first. Then decide.',['answer'])
        if d.answer=='accepted' and not kind: raise Problem(422,'invalid','KAVAL suggests no kind for this site. Choose one, or mark it as genuine.',['type'])
        if d.answer=='changed' and (kind not in types or kind=='genuine'): raise Problem(422,'invalid','Choose the kind of website from the list.',['type'])
        if kind and kind not in types: raise Problem(422,'invalid','Choose the kind of website from the list.',['type'])
        if d.answer!='accepted' and len(remarks)<3: raise Problem(422,'missing','Write a short remark that says why.',['remarks'])
        raised={f['id'] for f in p['flags'] if f['state']=='yes'}
        if set(d.flags)-raised: raise Problem(422,'invalid','Only a warning that KAVAL raised can be confirmed or rejected.',['flags'])
        seen={'percent':p['percent'],'level':p['levelText'],'count':p['count'],'checks':p['checks'],'suggested':p['type']['label'],'settings':p['settings']}
        try: store.review(host,{'answer':d.answer,'type':kind,'payment':d.payment,'remarks':remarks,'flags':d.flags,'capture':p['id'],'shot':p['shot'],'saw':seen},d.expectedVersion,{'answer':SAID[d.answer],'type':kind,'suggested':p['type']['id'],'flags':d.flags,'payment':d.payment,'remarks':remarks,'capture':p['id'],'percent':p['percent'],'settings':p['settings']['version'],**({'was':SAID[p['review']['answer']]+(', '+p['review']['type'] if p['review'].get('type') else '')} if p['review'] else {})},u)
        except Conflict: raise Problem(409,'changed','Someone else answered for this site. The page has been refreshed. Read it and answer again.')
        return site(host,u)
    # ---- Watching a site ----
    @app.post('/api/v1/sites/{host:path}/watch')
    def begin(host:str,d:Watch,u=need('lab')):
        try: url,name,practice=lab.parse(d.url)
        except lab.LabError as x: raise Problem(422,'not-allowed',str(x),['url'])
        if name!=host: raise Problem(422,'invalid','The address does not belong to this site.',['url'])
        p=one(host)
        if not p['opened']: raise Problem(422,'not-opened','Check this website once before you watch it.',['url'])
        if not practice and not d.yes: raise Problem(422,'needs-yes','This is a real website. Say yes to opening it again and again.',['yes'])
        if not practice and d.every<HOUR: raise Problem(422,'invalid','A real website is opened at most once an hour.',['every'])
        if sum(w['state']=='on' for h,w in store.watches().items() if h!=host)>=MOST: raise Problem(422,'too-many',f'KAVAL watches at most {MOST} sites at a time. Stop one first.')
        until=(datetime.now(timezone.utc)+timedelta(days=d.days)).isoformat(timespec='seconds').replace('+00:00','Z');store.watch(host,{'url':url,'practice':practice,'yes':practice or d.yes,'every':d.every,'until':until,'black':p['blacklist']['label'],'near':[l['host'] for l in p['links']]},time.time()+d.every*60,u);return site(host,u)
    @app.post('/api/v1/sites/{host:path}/unwatch')
    def end(host:str,u=need('lab')):
        try: store.unwatch(host,'Stopped by '+u['name'],u)
        except KeyError: raise Problem(404,'not-found','Nobody is watching this site.')
        return site(host,u)
    @app.post('/api/v1/alerts/{id}/seen')
    def seen(id:str,u=need('decide')):
        try: store.saw_alert(id,u)
        except KeyError: raise Problem(404,'not-found','That alert was not found.')
        return store.alerts()
    def look_again(host,w):
        """One timed look. The same visit, the same rules and the same door as a look by hand."""
        who=app.state.people.get(w['byId'])
        by={'id':w['byId'],'name':'Timed look for '+w['by']} # so that the officer sees these steps in their own history
        if not who or not who['active'] or 'lab' not in who['can']: store.unwatch(host,f'{w["by"]} can no longer check websites',by);return
        if time.time()>datetime.fromisoformat(w['until'].replace('Z','+00:00')).timestamp(): store.unwatch(host,'The agreed days are over',by);return
        later=time.time()+w['every']*60;facts=store.facts().get(host,[]);before=next((f for f in facts if f['id']==w.get('base')),None) or (facts[-1] if facts else None)
        try: c=lab.visit(w['url'],shots,online=w['yes'],weights=app.state.weights()[0],turn=store.looked(host),**app.state.hooks())
        except lab.LabError as x: store.watched(host,later,{'note':str(x)});return
        c['timed']=True;f=rules.call('factsOf',[c],settings()[0])[0];f['timed']=True;store.add_capture(c,by,f)
        if before and before['live'] and not c['live'] and not w.get('base'): store.watched(host,min(later,time.time()+(300 if not w['practice'] else 20)),{'base':before['id'],'note':'It did not answer. KAVAL tries once more before it warns you.'});return
        p=one(host);near=[l['host'] for l in p['links']];found=rules.call('siteChanges',before,f,{'was':w.get('black'),'now':p['blacklist']['label'],'related':[h for h in near if h not in w.get('near',[])]}) if before else [];big=[x for x in found if x['big']]
        if big: store.add_alert(host,found,c['id'],before['id'],by)
        store.watched(host,later,{'base':'','black':p['blacklist']['label'],'near':near,'note':f'{len(found)} thing{"" if len(found)==1 else "s"} changed' if found else 'Nothing changed'})
    def due():
        t=time.time();return [(h,w) for h,w in store.watches().items() if w['state']=='on' and w['next']<=t and h not in busy]
    def loop():
        if stop.wait(app.state.watch_pause): return
        while not stop.is_set():
            for host,w in due():
                if stop.is_set(): return
                busy.add(host)
                try: look_again(host,w)
                except Exception as x:
                    app.state.last_error=repr(x)
                    try: store.watched(host,time.time()+max(300,w['every']*60),{'note':'The timed look did not finish. KAVAL tries again later.'})
                    except Exception: pass # KAVAL is closing
                finally: busy.discard(host)
            stop.wait(2)
    app.state.watch_pause=15 # a moment to settle after KAVAL opens
    def start(): threading.Thread(target=loop,name='timed-looks',daemon=True).start()
    return start,stop.set
