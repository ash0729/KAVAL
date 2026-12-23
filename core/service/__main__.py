import json,os,socket,sys,threading,urllib.request,webbrowser
def busy(port):
    with socket.socket() as s: s.settimeout(1);return s.connect_ex(('127.0.0.1',port))==0
def is_kaval(port):
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(f'http://127.0.0.1:{port}/api/v1/health',timeout=3) as r: return json.loads(r.read(2000)).get('mode')=='local app'
    except (OSError,ValueError,AttributeError): return False
def main():
    import uvicorn
    from .app import ROOT,create
    first=int(os.environ.get('KAVAL_PORT','8765'));show='--no-browser' not in sys.argv
    for port in range(first,first+10):
        if not busy(port): break
        if is_kaval(port):
            print(f'KAVAL is already running at http://127.0.0.1:{port}/')
            if show: webbrowser.open(f'http://127.0.0.1:{port}/')
            return
    else: sys.exit('KAVAL could not find a free place to run. Restart the computer and try again.')
    url=f'http://127.0.0.1:{port}/'
    app=create(os.environ.get('KAVAL_DATA') or ROOT/'data')
    if show: threading.Timer(1.2,webbrowser.open,[url]).start()
    print(f'\n  KAVAL is running at {url}\n  Keep this window open. Close it to stop KAVAL.\n',flush=True)
    uvicorn.run(app,host='127.0.0.1',port=port,log_level='warning')
if __name__=='__main__': main()
