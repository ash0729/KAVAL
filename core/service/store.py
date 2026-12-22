"""SQLite storage. Every change adds one event, and each event is chained to the one before by SHA-256."""
import hashlib,json,sqlite3,threading
from contextlib import contextmanager
from datetime import datetime,timezone
SCHEMA=1
TABLES="""
CREATE TABLE batches(id TEXT PRIMARY KEY,name TEXT NOT NULL,sheet TEXT NOT NULL,digest TEXT NOT NULL UNIQUE,created TEXT NOT NULL,warnings TEXT NOT NULL);
CREATE TABLE records(batch TEXT NOT NULL REFERENCES batches(id),id TEXT NOT NULL,position INTEGER NOT NULL,data TEXT NOT NULL,PRIMARY KEY(batch,id));
CREATE TABLE decisions(batch TEXT NOT NULL,id TEXT NOT NULL,state TEXT NOT NULL,reason TEXT NOT NULL,at TEXT NOT NULL,version INTEGER NOT NULL,PRIMARY KEY(batch,id),FOREIGN KEY(batch,id) REFERENCES records(batch,id));
CREATE TABLE captures(id TEXT PRIMARY KEY,url TEXT NOT NULL,host TEXT NOT NULL,at TEXT NOT NULL,data TEXT NOT NULL);
CREATE INDEX captures_host ON captures(host,at);
CREATE TABLE notices(ref TEXT PRIMARY KEY,code TEXT NOT NULL,at TEXT NOT NULL,data TEXT NOT NULL);
CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE events(n INTEGER PRIMARY KEY AUTOINCREMENT,at TEXT NOT NULL,kind TEXT NOT NULL,data TEXT NOT NULL,previous TEXT NOT NULL,hash TEXT NOT NULL);
"""
class Conflict(Exception):
    def __init__(self,current): self.current=current
def now(): return datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z')
def _hash(previous,at,kind,data): return hashlib.sha256('\n'.join([previous,at,kind,data]).encode()).hexdigest()
class Store:
    def __init__(self,path):
        self.db=sqlite3.connect(path,check_same_thread=False,isolation_level=None);self.db.row_factory=sqlite3.Row;self.lock=threading.RLock()
        self.db.execute('PRAGMA foreign_keys=ON');self.db.execute('PRAGMA journal_mode=WAL')
        v=self.db.execute('PRAGMA user_version').fetchone()[0]
        if v==0:
            self.db.executescript('BEGIN;'+TABLES+f'PRAGMA user_version={SCHEMA};COMMIT;')
        elif v!=SCHEMA: raise RuntimeError(f'This data file is version {v} and this app needs {SCHEMA}.')
    def close(self): self.db.close()
    @contextmanager
    def change(self):
        with self.lock:
            self.db.execute('BEGIN IMMEDIATE')
            try: yield self.db; self.db.execute('COMMIT')
            except BaseException: self.db.execute('ROLLBACK'); raise
    def _event(self,kind,data,at=None):
        at=at or now();text=json.dumps(data,ensure_ascii=False,sort_keys=True)
        last=self.db.execute('SELECT hash FROM events ORDER BY n DESC LIMIT 1').fetchone();previous=last['hash'] if last else '0'*64
        self.db.execute('INSERT INTO events(at,kind,data,previous,hash) VALUES(?,?,?,?,?)',(at,kind,text,previous,_hash(previous,at,kind,text)));return at
    def add_batch(self,name,sheet,digest,rows,warnings):
        with self.change() as db:
            old=db.execute('SELECT id FROM batches WHERE digest=?',(digest,)).fetchone()
            if old: return old['id'],False
            id='B-'+digest[:12];at=self._event('import',{'batch':id,'file':name,'sheet':sheet,'digest':digest,'records':len(rows)})
            db.execute('INSERT INTO batches VALUES(?,?,?,?,?,?)',(id,name,sheet,digest,at,json.dumps(warnings,ensure_ascii=False)))
            db.executemany('INSERT INTO records VALUES(?,?,?,?)',[(id,r['id'],i,json.dumps(r,ensure_ascii=False)) for i,r in enumerate(rows)])
            return id,True
    def batches(self):
        with self.lock: return [dict(r) for r in self.db.execute('SELECT b.id,b.name,b.sheet,b.created,(SELECT COUNT(*) FROM records r WHERE r.batch=b.id) records,(SELECT COUNT(*) FROM decisions d WHERE d.batch=b.id AND d.state!=\'Reopened\') decided FROM batches b ORDER BY b.created DESC')]
    def batch(self,id):
        with self.lock:
            b=self.db.execute('SELECT * FROM batches WHERE id=?',(id,)).fetchone()
            if not b: return None
            rows=[json.loads(r['data']) for r in self.db.execute('SELECT data FROM records WHERE batch=? ORDER BY position',(id,))]
            d={r['id']:{'state':r['state'],'reason':r['reason'],'at':r['at'],'version':r['version']} for r in self.db.execute('SELECT * FROM decisions WHERE batch=?',(id,))}
            return {'batchId':b['id'],'name':b['name'],'sheet':b['sheet'],'created':b['created'],'digest':b['digest'],'rows':rows,'decisions':d,'warnings':json.loads(b['warnings'])}
    def decide(self,batch,id,state,reason,expected):
        with self.change() as db:
            if not db.execute('SELECT 1 FROM records WHERE batch=? AND id=?',(batch,id)).fetchone(): raise KeyError(id)
            old=db.execute('SELECT * FROM decisions WHERE batch=? AND id=?',(batch,id)).fetchone();version=old['version'] if old else 0
            if version!=expected: raise Conflict(dict(old) if old else {'version':0})
            at=self._event('decision',{'batch':batch,'id':id,'state':state,'reason':reason,'version':version+1})
            db.execute('INSERT INTO decisions VALUES(?,?,?,?,?,?) ON CONFLICT(batch,id) DO UPDATE SET state=excluded.state,reason=excluded.reason,at=excluded.at,version=excluded.version',(batch,id,state,reason,at,version+1))
            return {'state':state,'reason':reason,'at':at,'version':version+1}
    def add_capture(self,c):
        with self.change() as db:
            self._event('site check',{'capture':c['id'],'url':c['url'],'result':c['result']['status'],'files':[v['sha256'] for v in c['views'].values() if v.get('sha256')]},c['at'])
            db.execute('INSERT INTO captures VALUES(?,?,?,?,?)',(c['id'],c['url'],c['host'],c['at'],json.dumps(c,ensure_ascii=False)))
    def captures(self,host=None):
        q,a=('SELECT data FROM captures WHERE host=? ORDER BY at DESC',(host,)) if host else ('SELECT data FROM captures ORDER BY at DESC LIMIT 50',())
        with self.lock: return [json.loads(r['data']) for r in self.db.execute(q,a)]
    def add_notice(self,ref,code,data):
        with self.change() as db:
            at=self._event('notice draft',{'ref':ref,'code':code,'url':data['url'],'complaint':data['id'],'fingerprint':data['fingerprint']})
            db.execute('INSERT INTO notices VALUES(?,?,?,?)',(ref,code,at,json.dumps(data,ensure_ascii=False)));return at
    def notice(self,ref):
        with self.lock: r=self.db.execute('SELECT * FROM notices WHERE ref=?',(ref,)).fetchone()
        return r and {**dict(r),'data':json.loads(r['data'])}
    def secret(self,make):
        with self.change() as db:
            db.execute('INSERT OR IGNORE INTO settings VALUES(?,?)',('notice-key',make()));return db.execute("SELECT value FROM settings WHERE key='notice-key'").fetchone()[0]
    def events(self,batch=None,id=None,limit=200):
        with self.lock: rows=[dict(r) for r in self.db.execute('SELECT * FROM events ORDER BY n DESC')]
        out=[{**r,'data':json.loads(r['data'])} for r in rows]
        if id: out=[e for e in out if e['data'].get('batch')==batch and e['data'].get('id')==id]
        return out[:limit]
    def check_history(self):
        previous='0'*64;n=0
        with self.lock: rows=list(self.db.execute('SELECT * FROM events ORDER BY n'))
        for r in rows:
            if r['previous']!=previous or _hash(previous,r['at'],r['kind'],r['data'])!=r['hash']: return {'ok':False,'checked':n,'brokenAt':r['n']}
            previous=r['hash'];n+=1
        return {'ok':True,'checked':n,'last':previous}
