"""Where cases, their lines, questions and papers are kept. Uses the same database, the same lock and the same chained history as the rest of KAVAL."""
import json,secrets
from .store import Conflict
dump=lambda x:json.dumps(x,ensure_ascii=False)
class Cases:
    def __init__(self,store): self.store=store
    def _all(self,sql,*a):
        with self.store.lock: return [dict(r) for r in self.store.db.execute(sql,a)]
    def _case(self,r): return {**json.loads(r['data']),**{k:r[k] for k in ('id','number','folder','person','created','touched','version')}}
    def all(self,person=None): return [self._case(r) for r in self._all('SELECT * FROM cases'+(' WHERE person=?' if person else '')+' ORDER BY touched DESC',*([person] if person else []))]
    def get(self,id): r=self._all('SELECT * FROM cases WHERE id=?',id);return self._case(r[0]) if r else None
    def by(self,**k): (a,v),=k.items();r=self._all(f'SELECT * FROM cases WHERE {"number" if a=="number" else "folder"}=? COLLATE NOCASE',v);return self._case(r[0]) if r else None
    def add(self,number,folder,data,by):
        id='C-'+secrets.token_hex(4)
        with self.store.change() as db: at=self.store._event('case opened',{'case':number,'caseId':id,'folder':folder},by);db.execute('INSERT INTO cases VALUES(?,?,?,?,?,?,1,?)',(id,number,folder,by['id'],at,at,dump({**data,'owner':by['name']})))
        return self.get(id)
    def edit(self,c,data,expected,by):
        with self.store.change() as db:
            r=db.execute('SELECT version,data FROM cases WHERE id=?',(c['id'],)).fetchone()
            if r['version']!=expected: raise Conflict({'version':r['version']})
            at=self.store._event('case details changed',{'case':c['number'],'caseId':c['id'],'fields':sorted(k for k,v in data.items() if json.loads(r['data']).get(k)!=v)},by);db.execute('UPDATE cases SET data=?,version=version+1,touched=? WHERE id=?',(dump({**json.loads(r['data']),**data}),at,c['id']))
        return self.get(c['id'])
    def step(self,c,kind,data,by):
        """One line in the history, and the case moves to the top of the list."""
        with self.store.change() as db: at=self.store._event(kind,{'case':c['number'],'caseId':c['id'],**data},by);db.execute('UPDATE cases SET touched=? WHERE id=?',(at,c['id']));return at
    # ---- Files ----
    def files(self,case): return [{**json.loads(r['data']),'id':r['id'],'name':r['name'],'state':r['state']} for r in self._all('SELECT * FROM case_files WHERE case_id=? ORDER BY name COLLATE NOCASE',case)]
    def put_files(self,c,found,by,more):
        """found: [{name,size,sha,kind,state,why}]. A file that was read keeps its lines when it changes or goes away, and says so."""
        old={f['name']:f for f in self.files(c['id'])};fresh=changed=gone=0
        with self.store.change() as db:
            for f in found:
                o=old.pop(f['name'],None);x={k:f[k] for k in ('size','sha','kind','why')}
                if not o: fresh+=1;db.execute('INSERT INTO case_files VALUES(?,?,?,?,?)',('F-'+secrets.token_hex(5),c['id'],f['name'],f['state'],dump(x)));continue
                keep={k:v for k,v in o.items() if k not in ('id','name','state')}
                if o['state'] in ('read','changed','missing') and o.get('readSha'):
                    same=o['readSha']==f['sha'];changed+=not same and o['state']!='changed'
                    db.execute('UPDATE case_files SET state=?,data=? WHERE id=?',('read' if same else 'changed',dump({**keep,'sha':f['sha'],'size':f['size']}),o['id']))
                else: db.execute('UPDATE case_files SET state=?,data=? WHERE id=?',(f['state'],dump({**x,**({'kind':o['kind'],'said':o['said'],'why':''} if o.get('said') and o.get('sha')==f['sha'] else {})}),o['id']))
            for o in old.values():
                if o['state']!='missing': gone+=1
                keep={k:v for k,v in o.items() if k not in ('id','name','state')}
                if o.get('readSha'): db.execute('UPDATE case_files SET state=? WHERE id=?',('missing',o['id']))
                else: db.execute('DELETE FROM case_files WHERE id=?',(o['id'],))
            at=self.store._event('case folder scanned',{'case':c['number'],'caseId':c['id'],'files':len(found),'new':fresh,'changed':changed,'gone':gone,**({'more':True} if more else {})},by);db.execute('UPDATE cases SET touched=? WHERE id=?',(at,c['id']))
        return {'files':len(found),'new':fresh,'changed':changed,'gone':gone,'more':more}
    def set_kind(self,c,f,kind,by):
        with self.store.change() as db:
            # The lines were read as the old kind, so they go. The file waits until it is read again.
            at=self.store._event('case file kind changed',{'case':c['number'],'caseId':c['id'],'file':f['name'],'was':f['kind'],'kind':kind},by);keep={k:f[k] for k in ('size','sha') if k in f}
            db.execute('DELETE FROM case_lines WHERE file=?',(f['id'],));db.execute('UPDATE case_files SET state=?,data=? WHERE id=?',('waiting',dump({**keep,'kind':kind,'said':by['name'],'why':''}),f['id']));db.execute('UPDATE cases SET touched=? WHERE id=?',(at,c['id']))
    def failed(self,c,f,sha,why,by):
        with self.store.change() as db:
            self.store._event('case file not read',{'case':c['number'],'caseId':c['id'],'file':f['name'],'sha':sha,'reason':why},by);keep={k:v for k,v in f.items() if k not in ('id','name','state')}
            db.execute('DELETE FROM case_lines WHERE file=?',(f['id'],));db.execute('UPDATE case_files SET state=?,data=? WHERE id=?',('failed',dump({**{k:v for k,v in keep.items() if k not in ('readSha','read','records','rejected')},'why':why,'sha':sha}),f['id']))
    def save(self,c,f,sha,size,cells,got,warnings,by):
        """cells: {row: [text]} for every line. got: the answer of readRecords. All of it or nothing."""
        rec={r['row']:r for r in got['records']};bad={r['row']:r['why'] for r in got['rejected']}
        with self.store.change() as db:
            db.execute('DELETE FROM case_lines WHERE file=?',(f['id'],));db.executemany('INSERT INTO case_lines VALUES(?,?,?,?,?)',((f['id'],n,dump(v),dump(rec[n]) if n in rec else None,bad.get(n)) for n,v in cells.items()))
            at=self.store._event('case file read',{'case':c['number'],'caseId':c['id'],'file':f['name'],'sha':sha,'kind':got['kind'],'records':len(rec),'refused':len(bad)},by)
            db.execute('UPDATE case_files SET state=?,data=? WHERE id=?',('read',dump({'size':size,'sha':sha,'readSha':sha,'kind':got['kind'],'why':'','said':f.get('said',''),'readAt':at,'readBy':by['name'],'sheet':got.get('sheet',''),'records':len(rec),'rejected':len(bad),'read':got['read'],'warnings':warnings}),f['id']));db.execute('UPDATE cases SET touched=? WHERE id=?',(at,c['id']))
    def records(self,file):
        with self.store.lock: return [json.loads(r[0]) for r in self.store.db.execute('SELECT record FROM case_lines WHERE file=? AND record IS NOT NULL ORDER BY row',(file,))]
    def refused(self,file,most=200): return self._all('SELECT row,why,cells FROM case_lines WHERE file=? AND why IS NOT NULL ORDER BY row LIMIT ?',file,most)
    def around(self,file,row,wide=2):
        """The line itself, two before and two after, and the heading line, as they stand in the file."""
        a=self._all('SELECT row,cells,record IS NOT NULL ok,why FROM case_lines WHERE file=? AND row<=? ORDER BY row DESC LIMIT ?',file,row,wide+1)[::-1];b=self._all('SELECT row,cells,record IS NOT NULL ok,why FROM case_lines WHERE file=? AND row>? ORDER BY row LIMIT ?',file,row,wide)
        first=self._all('SELECT MIN(row) n FROM case_lines WHERE file=? AND (record IS NOT NULL OR why IS NOT NULL)',file)[0]['n'];head=self._all('SELECT row,cells FROM case_lines WHERE file=? AND row<? ORDER BY row DESC LIMIT 1',file,first or 0)
        line=lambda r:{'row':r['row'],'cells':json.loads(r['cells']),**({'why':r['why']} if r.get('why') else {})};return {'head':line(head[0]) if head else None,'lines':[line(r) for r in a+b if not head or r['row']!=head[0]['row']]}
    # ---- Questions ----
    def chat(self,case,most=200): return [{'id':r['n'],'at':r['at'],'person':r['person'],'question':r['question'],**json.loads(r['data'])} for r in self._all('SELECT * FROM (SELECT * FROM case_chat WHERE case_id=? ORDER BY n DESC LIMIT ?) ORDER BY n',case,most)]
    def said(self,c,q,answer,by):
        with self.store.change() as db:
            at=self.store._event('case question',{'case':c['number'],'caseId':c['id'],'about':answer['tool'] or 'not understood','lines':answer.get('n',0),'ai_button':bool(answer.get('aiTry')),**(answer.get('by') or {})},by);n=db.execute('INSERT INTO case_chat(case_id,at,person,question,data) VALUES(?,?,?,?,?)',(c['id'],at,by['name'],q,dump(answer))).lastrowid;db.execute('UPDATE cases SET touched=? WHERE id=?',(at,c['id']))
        return {'id':n,'at':at,'person':by['name'],'question':q,**answer}
    # ---- Papers ----
    def papers(self,case): return [{**json.loads(r['data']),'id':r['id'],'kind':r['kind'],'version':r['version'],'at':r['at']} for r in self._all('SELECT * FROM case_papers WHERE case_id=? ORDER BY at DESC',case)]
    def add_paper(self,c,kind,make,by):
        """make(version, id) writes the files and returns what to keep. A new version never replaces an old one."""
        with self.store.change() as db:
            v=(db.execute('SELECT MAX(version) FROM case_papers WHERE case_id=? AND kind=?',(c['id'],kind)).fetchone()[0] or 0)+1;id='D-'+secrets.token_hex(4);x=make(v,id)
            at=self.store._event('case paper',{'case':c['number'],'caseId':c['id'],'paper':x['title'],'version':v,'files':x['files'],'rules':x.get('rules','')},by);db.execute('INSERT INTO case_papers VALUES(?,?,?,?,?,?)',(id,c['id'],kind,v,at,dump({**x,'by':by['name']})));db.execute('UPDATE cases SET touched=? WHERE id=?',(at,c['id']))
        return next(p for p in self.papers(c['id']) if p['id']==id)
    def templates(self): return [{**json.loads(r['data']),'id':r['id'],'name':r['name'],'at':r['at']} for r in self._all('SELECT * FROM templates ORDER BY name')]
    def add_template(self,name,data,by):
        id='T-'+secrets.token_hex(4)
        with self.store.change() as db: at=self.store._event('template added',{'file':name,'sha':data['sha']},by);db.execute('INSERT INTO templates VALUES(?,?,?,?)',(id,name,at,dump({**data,'by':by['name']})))
        return next(t for t in self.templates() if t['id']==id)
