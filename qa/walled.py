"""Runs KAVAL inside a wall: any attempt to reach another computer, or even to look up its name, is written down and stopped."""
import os,runpy,sys
HOME={'127.0.0.1','::1','localhost','0.0.0.0',''}
def number(host):
    """Turning a bare number into itself asks nobody."""
    return ':' in host or host.replace('.','').isdigit()
def guard(event,args):
    if event in ('socket.connect','socket.sendto','socket.getaddrinfo','socket.gethostbyname','urllib.Request'):
        host=args[0].split('/')[2].split(':')[0] if event=='urllib.Request' else args[0] if event.startswith('socket.get') else args[1][0] if isinstance(args[1],tuple) else ''
        host=host.decode() if isinstance(host,bytes) else host or ''
        if host not in HOME and not host.startswith('127.') and not (event=='socket.getaddrinfo' and number(host)): print(f'WALL stopped {event} to {host}',flush=True);raise OSError('stopped by the offline test')
sys.addaudithook(guard)
if __name__=='__main__':
    if '--prove' in sys.argv:
        import urllib.request
        try: urllib.request.urlopen('http://example.com',timeout=3);print('the wall is broken');sys.exit(1)
        except OSError as x: print('the wall holds:',x);sys.exit(0)
    print('WALL up',flush=True);sys.path.insert(0,os.getcwd());runpy.run_module('core.service',run_name='__main__')
