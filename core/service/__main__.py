import json,os,socket,sys,threading,time,urllib.request,webbrowser
def busy(port):
    """Tries to take the port and gives it back. Knocking on a closed port instead makes Windows wait two seconds."""
    with socket.socket() as s:
        if hasattr(socket,'SO_EXCLUSIVEADDRUSE'): s.setsockopt(socket.SOL_SOCKET,socket.SO_EXCLUSIVEADDRUSE,1)
        try: s.bind(('127.0.0.1',port));return False
        except OSError: return True
def answers(port):
    with socket.socket() as s: s.settimeout(.2);return s.connect_ex(('127.0.0.1',port))==0
def is_kaval(port):
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(f'http://127.0.0.1:{port}/api/v1/health',timeout=3) as r: return json.loads(r.read(2000)).get('mode')=='local app'
    except (OSError,ValueError,AttributeError): return False
def main():
    import uvicorn
    from .app import ROOT,create
    first=int(os.environ.get('KAVAL_PORT','8765'));show='--no-browser' not in sys.argv;demo='--demo' in sys.argv
    for port in range(first,first+10):
        if not busy(port): break
        if is_kaval(port) and not demo:
            print(f'KAVAL is already running at http://127.0.0.1:{port}/')
            if show: webbrowser.open(f'http://127.0.0.1:{port}/')
            return
    else: sys.exit('KAVAL could not find a free place to run. Restart the computer and try again.')
    url=f'http://127.0.0.1:{port}/'
    if demo:
        from .demo import fill,fresh_folder
        folder=fresh_folder(os.environ.get('KAVAL_DATA') or ROOT/'data/demo');print('\n  Preparing a fresh demo. This takes a few seconds.',flush=True)
    app=create(folder if demo else os.environ.get('KAVAL_DATA') or ROOT/'data')
    def ready():
        for _ in range(150):
            if answers(port) and is_kaval(port): break
            time.sleep(.05)
        if demo:
            try: fill(url.rstrip('/'));print('  The demo is ready. Your own work was not touched.',flush=True)
            except Exception as x: print('  The demo could not be filled:',x,'\n  You can still use KAVAL and load the practice files by hand.',flush=True)
        if show: webbrowser.open(url)
    print(f'\n  KAVAL is running at {url}\n  Keep this window open. Close it to stop KAVAL.\n',flush=True)
    threading.Thread(target=ready,daemon=True).start()
    uvicorn.run(app,host='127.0.0.1',port=port,log_level='warning')
if __name__=='__main__': main()
