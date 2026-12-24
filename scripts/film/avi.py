"""Joins JPEG pictures and a WAV file into one AVI that Windows can read. avi.py out.avi fps sound.wav pictures..."""
import struct,wave
def write(out,fps,jpegs,wav,w,h):
    a=wave.open(wav);ch,sw,rate=a.getnchannels(),a.getsampwidth(),a.getframerate();per=ch*sw;n=len(jpegs);index=[]
    f=open(out,'wb');u=lambda *x:struct.pack('<'+'I'*len(x),*x)
    def chunk(t,d): return t+u(len(d))+d+(b'\0' if len(d)%2 else b'')
    total=a.getnframes()
    avih=u(1000000//fps,0,0,0x110,n,0,2,1<<20,w,h,0,0,0,0)
    vh=b'vidsMJPG'+u(0)+struct.pack('<HH',0,0)+u(0,1,fps,0,n,1<<20,0xffffffff,0)+struct.pack('<4h',0,0,w,h)
    vf=u(40,w,h)+struct.pack('<HH',1,24)+b'MJPG'+u(w*h*3,0,0,0,0)
    ah=b'auds'+u(0,0)+struct.pack('<HH',0,0)+u(0,per,rate*per,0,total,rate*per,0xffffffff,per)+struct.pack('<4h',0,0,0,0)
    af=struct.pack('<HHIIHH',1,ch,rate,rate*per,per,sw*8)
    lst=lambda t,d:b'LIST'+u(len(d)+4)+t+d
    hdrl=lst(b'hdrl',chunk(b'avih',avih)+lst(b'strl',chunk(b'strh',vh)+chunk(b'strf',vf))+lst(b'strl',chunk(b'strh',ah)+chunk(b'strf',af)))
    f.write(b'RIFF'+u(0)+b'AVI '+hdrl);at=f.tell();f.write(b'LIST'+u(0)+b'movi');base=f.tell()-4
    def put(t,d): index.append((t,0x10,f.tell()-base,len(d)));f.write(chunk(t,d))
    done=0
    for i,j in enumerate(jpegs):
        want=min(total,round((i+1)*rate/fps));put(b'01wb',a.readframes(want-done)) if want>done else None;done=max(done,want)
        put(b'00dc',j if isinstance(j,bytes) else open(j,'rb').read())
    end=f.tell();f.write(b'idx1'+u(len(index)*16)+b''.join(t+u(a_,b_,c_) for t,a_,b_,c_ in index));size=f.tell()
    f.seek(4);f.write(u(size-8));f.seek(at+4);f.write(u(end-at-8));f.close();return size
if __name__=='__main__':
    import sys,glob
    from PIL import Image
    fs=sorted(glob.glob(sys.argv[4]));w,h=Image.open(fs[0]).size;print(write(sys.argv[1],int(sys.argv[2]),fs,sys.argv[3],w,h)/1e6,'MB',len(fs),'pictures',w,h)
