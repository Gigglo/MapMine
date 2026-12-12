"""Original 120 bpm score and synced gestures for Next Street."""
from pathlib import Path
import wave
import numpy as np

sr = 44100
tape = np.zeros((50 * sr, 2))
rng = np.random.default_rng(91)
def clock(d):
    return np.arange(round(sr*d))/sr

def place(start, sound, amp=1., pan=0.):
    i=round(start*sr)
    sound=sound[:len(tape)-i]
    tape[i:i+len(sound)] += sound[:,None]*amp*np.sqrt([[.5-pan*.5,.5+pan*.5]])

def tone(pitch, d=1., bell=0.3, a=.012, decay=2.6):
    t=clock(d)
    p=t*2*np.pi*440*2**((pitch-69)/12)
    s=np.sin(p+bell*np.sin(p*2.002)*np.exp(-6*t))
    s+=.21*np.sin(2*p+.01*np.sin(24*t))+.08*np.sin(3*p)
    return s*np.exp(-decay*t)*np.minimum(1,t/a)*np.minimum(1,(d-t)/min(.18,d*.35))

def noise(d,n=1):
    return np.convolve(rng.normal(size=len(clock(d))),np.ones(n)/np.sqrt(n),"same")

def chime(at,note,v=.09):
    y=tone(note,1.6,1.25,.004,3.8)
    for j in range(3):
        place(at+j*.375,y,v*.33**j,.4*(-1)**j)

t=clock(.5)
kick=np.sin(2*np.pi*(49*t+2.28*(1-np.exp(-40*t))))*np.exp(-10*t)*np.minimum(t/.003,1)
t=clock(.24)
snap=(noise(.24,3)*.8+np.sin(2*np.pi*173*t)*.25)*np.exp(-24*t)*np.minimum(t/.002,1)
t=clock(.095)
hat=np.diff(noise(.095),prepend=0)*np.exp(-72*t)
chords=[(38,[57,60,64,65]), (34,[53,57,60,62]), (41,[57,60,64,67]), (36,[55,59,62,64])]
for bar in range(25):
    at=bar*2
    bass,notes=chords[(bar if bar<16 else bar+1)%4]
    if at>=46:
        bass,notes=41,[53,57,60,64,67]
    for j,note in enumerate(notes):
        start=at+j*.035
        place(start,tone(note,2.45,.42,.065,1.35),.097,j*.35-.6)
        place(start+.014,tone(note+.08,2.35,.12,.15,1.45),.068,.6-j*.31)
    if bar==24: continue
    if bar in (0,1,5,15,16,23):
        place(at+.1,tone(bass,1.7,.3,.05,1.9),.235)
        continue
    for j in (0,.75,1.5):
        place(at+j,tone(bass+12*(j==.75),.5,.42,.014,3.3),.254)
    for j in (0,1):
        place(at+j,kick,.42)
        place(at+j+.5,snap,.136)
    for j in range(8):
        place(at+j*.25,hat,.026 if j%2 else .01,(-1)**j*.33)
    if bar>=6:
        for j,k in enumerate(([0,2,1,3] if bar%2 else [1,3,2,0])):
            chime(at+[.25,.875,1.25,1.75][j],notes[k]+(12 if bar<16 else 19),.058 if bar<16 else .049)

for i,at in enumerate([3.35,6,9.5,12,17,21,25,28.5,31,34,38,42,46.5]):
    d=.72 if at!=31 else 1.6
    t=clock(d)
    swell=(noise(d,29)*.9+noise(d,6)*.23)*np.sin(np.pi*t/d)**3
    place(at-d*.56,swell,.078,(-1)**i*.55)
    place(at,kick,.22)
for at,n in [(3.65,72),(4.9,77),(9.5,81),(10.22,84),(13.8,77),(18.2,76),(22.95,79),(25.5,77),(31.6,69),(34.35,77),(36.55,81),(40.5,79),(44.3,84),(46.75,77),(47.0,81),(47.5,84)]:
    chime(at,n,.116)
for at,d in [(34.38,1.25),(38.3,1.48)]:
    for j in range(int(d*15)):
        place(at+j/15,noise(.04,9)*np.exp(-135*clock(.04)),.07,rng.uniform(-.6,.6))
t=clock(50)
tape*=np.minimum(1,t/.035)[:,None]*np.minimum(1,(50-t)/1.45)[:,None]
tape=np.tanh(tape*1.94)
out=Path(__file__).resolve().parents[1]/"public/audio/next-film.wav"
with wave.open(str(out),"wb") as f:
    f.setparams((2,2,sr,0,"NONE",""))
    f.writeframes((tape*30200).astype("<i2").tobytes())

