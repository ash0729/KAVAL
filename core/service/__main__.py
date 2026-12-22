import os,socket,sys,threading,webbrowser
from pathlib import Path
def main():
    import uvicorn
    from .app import ROOT,create
    port=int(os.environ.get('KAVAL_PORT','8765'));url=f'http://127.0.0.1:{port}/'
    with socket.socket() as s:
        if s.connect_ex(('127.0.0.1',port))==0:
            print('KAVAL is already running at',url)
            if '--no-browser' not in sys.argv: webbrowser.open(url)
            return
    app=create(os.environ.get('KAVAL_DATA') or ROOT/'data')
    if '--no-browser' not in sys.argv: threading.Timer(1.2,webbrowser.open,[url]).start()
    print(f'\n  KAVAL is running at {url}\n  Keep this window open. Close it to stop KAVAL.\n',flush=True)
    uvicorn.run(app,host='127.0.0.1',port=port,log_level='warning')
main()
