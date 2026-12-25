"""People, passwords, sign-in and what each role may do. Everything stays on this computer."""
import hashlib,hmac,json,re,secrets,threading,time,unicodedata
from pathlib import Path
PRACTICE=json.loads((Path(__file__).resolve().parents[1]/'practice-people.json').read_text(encoding='utf8'))
# What each role may do. Nobody can approve their own paper, whatever the role.
ROLES={
 'officer':('Officer','Reads complaints, decides, checks sites and prepares papers.',{'read','decide','lab','i4c','source','settle','notice','package','money','download','case'}),
 'supervisor':('Supervisor','Does what an officer does, and approves papers made by others.',{'read','decide','lab','i4c','source','settle','settle-serious','notice','package','money','download','case','approve','history','tune'}),
 'auditor':('Auditor','Reads everything and checks the history. Changes nothing.',{'read','download','history'}),
 'admin':('Administrator','Adds people and switches connections. Cannot open a case, decide or approve.',{'read','history','people','switch','tune'})}
RANKS=['Sub-Inspector','Inspector','Deputy Superintendent','Superintendent','Deputy Inspector General','Inspector General','Additional Director General','Director General']
IDLE,LONGEST,TRIES,WAIT=30*60,12*60*60,5,60  # after half an hour without work the screen locks, and after 12 hours everyone signs in again
LOCKS=(5,10,15,30,60)
class PeopleError(ValueError):
    def __init__(self,message,fields=()): super().__init__(message);self.fields=list(fields)
def hashed(password,salt): return hashlib.scrypt(unicodedata.normalize('NFKC',password).encode(),salt=bytes.fromhex(salt),n=2**14,r=8,p=5,dklen=32).hex()
def _token(t): return hashlib.sha256(t.encode()).hexdigest()
def check_new_password(password,username=''):
    if len(password)<10: raise PeopleError('Use a password of 10 letters or more. A short sentence is easy to remember.',['password'])
    if len(password)>200: raise PeopleError('That password is too long.',['password'])
    if username and username.lower() in password.lower() or len(set(password.lower()))<5: raise PeopleError('That password is too easy to guess.',['password'])
class People:
    def __init__(self,store): self.store=store;self.wrong={};self.lock=threading.Lock();self.nobody=hashed('nobody','00'*16)
    def _row(self,sql,*a):
        with self.store.lock: r=self.store.db.execute(sql,a).fetchone()
        return dict(r) if r else None
    def public(self,p): return {'id':p['id'],'username':p['username'],'name':p['name'],'role':p['role'],'roleName':ROLES[p['role']][0],'rank':p['rank'],'active':bool(p['active']),'practice':bool(p['practice']),'mustChange':bool(p['must_change']),'can':sorted(ROLES[p['role']][2])}
    def empty(self): return not self._row('SELECT 1 FROM people LIMIT 1')
    def practising(self): return bool(self._row('SELECT 1 FROM people WHERE practice=1 LIMIT 1'))
    def all(self):
        with self.store.lock: return [self.public(dict(r)) for r in self.store.db.execute('SELECT * FROM people ORDER BY role,name')]
    def get(self,id):
        p=self._row('SELECT * FROM people WHERE id=?',id);return p and self.public(p)
    def add(self,name,username,role,rank,password,by,practice=False,must=True,ready=None):
        name,username=' '.join(name.split()),username.strip().lower()
        if not 2<=len(name)<=80: raise PeopleError('Type the name.',['name'])
        if not re.fullmatch(r'[a-z0-9][a-z0-9._-]{1,30}',username): raise PeopleError('Use 2 to 31 small letters or numbers for the sign-in name.',['username'])
        if role not in ROLES: raise PeopleError('Choose a role.',['role'])
        if rank and rank not in RANKS: raise PeopleError('Choose a rank from the list.',['rank'])
        if role=='supervisor' and not rank: raise PeopleError('A supervisor needs a rank, because some approvals depend on it.',['rank'])
        if self._row('SELECT 1 FROM people WHERE username=? COLLATE NOCASE',username): raise PeopleError('That sign-in name is taken.',['username'])
        check_new_password(password,username);salt,h=ready or self._lock(password);id='P-'+secrets.token_hex(4)
        with self.store.change() as db:
            at=self.store._event('person added',{'person':id,'name':name,'role':role,'rank':rank},by or {'id':id,'name':name})
            db.execute('INSERT INTO people VALUES(?,?,?,?,?,?,?,1,?,?,?)',(id,username,name,role,rank,salt,h,int(practice),int(must),at))
        return self.get(id)
    def _lock(self,password): salt=secrets.token_hex(16);return salt,hashed(password,salt)
    def set_up_practice(self):
        first=None;ready=self._lock(PRACTICE['password'])  # one public password, so working it out once is enough
        for p in PRACTICE['people']: x=self.add(p['name'],p['username'],p['role'],p['rank'],PRACTICE['password'],first,practice=True,must=False,ready=ready);first=first or x
    def _right(self,username,password):
        """The same answer for a wrong name and a wrong password, and a wait after five wrong tries."""
        name=username.strip().lower()[:60];t=time.time()
        with self.lock:
            n,until=self.wrong.get(name,(0,0))
            if until>t: raise PeopleError(f'Too many wrong tries. Wait {int(until-t)+1} seconds and try again.')
        p=self._row('SELECT * FROM people WHERE username=? COLLATE NOCASE',name);good=hmac.compare_digest(hashed(password[:200],p['salt'] if p else '00'*16),p['hash'] if p else self.nobody)
        if not p or not good or not p['active']:
            with self.lock:
                n=self.wrong.get(name,(0,0))[0]+1;stop=n>=TRIES
                if len(self.wrong)>500: self.wrong.clear()
                self.wrong[name]=(0 if stop else n,t+WAIT if stop else 0)
            # A name that does not exist is not written down, because people sometimes type a password there.
            self.store.log('sign-in refused',{'person':p['id'] if p else '','locked':stop},{'id':p['id'],'name':p['name']} if p else {'id':'','name':'Unknown name'})
            raise PeopleError('That name and password do not match.' if not stop else f'Too many wrong tries. Wait {WAIT} seconds and try again.')
        with self.lock: self.wrong.pop(name,None)
        return p
    def sign_in(self,username,password):
        p=self._right(username,password);t=time.time()
        token=secrets.token_urlsafe(32)
        with self.store.change() as db:
            db.execute('DELETE FROM sessions WHERE created<?',(t-LONGEST,));db.execute('INSERT INTO sessions(token,person,created,seen) VALUES(?,?,?,?)',(_token(token),p['id'],t,t));self.store._event('sign-in',{'person':p['id']},p)
        return token,self.public(p)
    def who(self,token):
        if not token: return None
        t=time.time();s,p=self._session(token)
        if not p or self._shut(s,p): return None
        if t-s['seen']>30:
            with self.store.change() as db: db.execute('UPDATE sessions SET seen=? WHERE token=?',(t,s['token']))
        return p
    def _session(self,token):
        s=self._row('SELECT * FROM sessions WHERE token=?',_token(token)) if token else None
        if not s or time.time()-s['created']>LONGEST: return None,None
        p=self.get(s['person']);return (s,p) if p and p['active'] else (None,None)
    def idle(self): return int(self.store.setting('lock-minutes') or IDLE//60)*60
    def lock_after(self,minutes,by):
        if minutes not in LOCKS: raise PeopleError('Choose one of the times from the list.',['minutes'])
        self.store.setting('lock-minutes',str(minutes),by,{'minutes':minutes},'lock time changed')
    def _shut(self,s,p):
        """Nobody worked here for a while: the screen locks, and only the same person's password opens it."""
        if not s['locked'] and time.time()-s['seen']>self.idle(): self.lock_screen(s['token'],p,True,'nobody worked here')
        return bool(self._row('SELECT locked FROM sessions WHERE token=?',s['token'])['locked'])
    def lock_screen(self,token,p,known=False,why='by hand'):
        with self.store.change() as db:
            if db.execute('UPDATE sessions SET locked=1 WHERE token=? AND locked=0',(token if known else _token(token),)).rowcount: self.store._event('screen locked',{'person':p['id'],'why':why},p)
    def locked(self,token):
        """Whose locked screen this is, or nobody."""
        s,p=self._session(token);return p if p and self._shut(s,p) else None
    def unlock(self,token,password):
        p=self.locked(token)
        if not p: raise PeopleError('This screen is not locked. Sign in.')
        self._right(p['username'],password)
        with self.store.change() as db: db.execute('UPDATE sessions SET locked=0,seen=? WHERE token=?',(time.time(),_token(token)));self.store._event('screen unlocked',{'person':p['id']},p)
        return p
    def sign_out(self,token,p):
        with self.store.change() as db: db.execute('DELETE FROM sessions WHERE token=?',(_token(token),));self.store._event('sign-out',{'person':p['id']},p)
    def change_password(self,p,old,new,token):
        r=self._row('SELECT * FROM people WHERE id=?',p['id'])
        if r['practice']: raise PeopleError('Practice people keep the practice password.')
        if not hmac.compare_digest(hashed(old[:200],r['salt']),r['hash']): raise PeopleError('The old password is not right.',['old'])
        if old==new: raise PeopleError('Choose a password that is different from the old one.',['password'])
        check_new_password(new,r['username']);salt=secrets.token_hex(16);h=hashed(new,salt)
        with self.store.change() as db: db.execute('UPDATE people SET salt=?,hash=?,must_change=0 WHERE id=?',(salt,h,p['id']));db.execute('DELETE FROM sessions WHERE person=? AND token!=?',(p['id'],_token(token)));self.store._event('password changed',{'person':p['id']},p)
    def update(self,id,by,active=None,role=None,rank=None,reset=False):
        r=self._row('SELECT * FROM people WHERE id=?',id)
        if not r: raise KeyError(id)
        role,rank=role or r['role'],r['rank'] if rank is None else rank;active=r['active'] if active is None else int(active)
        if role not in ROLES or rank and rank not in RANKS or role=='supervisor' and not rank: raise PeopleError('Choose a role and a rank from the list.',['role','rank'])
        if id==by['id'] and (not active or role!=r['role']): raise PeopleError('You cannot switch off or change your own account. Ask another administrator.')
        if r['role']=='admin' and (not active or role!='admin') and not self._row("SELECT 1 FROM people WHERE role='admin' AND active=1 AND id!=? LIMIT 1",id): raise PeopleError('This is the last administrator, so it must stay.')
        if reset and r['practice']: raise PeopleError('Practice people keep the practice password.')
        temp='-'.join(secrets.choice('kavi mani thena poru vizhi nila kural malar pani veni'.split())+str(secrets.randbelow(90)+10) for _ in range(4)) if reset else ''
        with self.store.change() as db:
            db.execute('UPDATE people SET active=?,role=?,rank=? WHERE id=?',(active,role,rank,id))
            if reset: salt=secrets.token_hex(16);db.execute('UPDATE people SET salt=?,hash=?,must_change=1 WHERE id=?',(salt,hashed(temp,salt),id))
            if reset or not active or role!=r['role']: db.execute('DELETE FROM sessions WHERE person=?',(id,))
            self.store._event('person changed',{'person':id,'name':r['name'],'role':role,'rank':rank,'active':bool(active),'newPassword':bool(reset)},by)
        return {**self.get(id),**({'temporary':temp} if reset else {})}
