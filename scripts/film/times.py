import json,sys,wave,array,pathlib;sys.stdout.reconfigure(encoding='utf8')
d=pathlib.Path(sys.argv[1]);w={x['id']:x['words'] for x in json.loads((d/'voice/words.json').read_text(encoding='utf8'))};L=json.loads((d/'lines.json').read_text(encoding='utf8'));out=[];T=0
for l in L:
    f=wave.open(str(d/'voice'/(l['id']+'.wav')));r=f.getframerate();a=array.array('h',f.readframes(f.getnframes()));peak=max(map(abs,a));loud=[i for i in range(0,len(a),80) if abs(a[i])>250];s,e=loud[0]/r,loud[-1]/r;T+=e-s;out.append({'id':l['id'],'text':l['text'],'start':round(s,3),'end':round(e,3),'long':round(len(a)/r,3),'words':w[l['id']]});print(l['id'],r,f.getnchannels(),f'{s:.2f}-{e:.2f} of {len(a)/r:.2f}s peak {peak}',w[l['id']][:4])
(d/'times.json').write_text(json.dumps(out,ensure_ascii=False),encoding='utf8');print('speech',round(T,1),'s')
