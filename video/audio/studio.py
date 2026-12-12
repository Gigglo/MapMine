"""Forty-second original stereo cue at 120 bpm."""
from pathlib import Path
import wave
import numpy as np

rate = 48000
mix = np.zeros((rate*40, 2))
rng = np.random.default_rng(48)
def time(d):
    return np.arange(round(rate*d))/rate

def place(at, samples, level, pan=0):
    k = round(at*rate)
    x = samples[:len(mix)-k]
    mix[k:k+len(x)] += x[:,None]*level*np.sqrt([[1-pan,1+pan]])

def note(at, midi, duration, level, pan=0, soft=False):
    t = time(duration)
    p = 2*np.pi*440*2**((midi-69)/12)*t
    env = np.minimum(t/(.31 if soft else .007),1)*np.minimum((duration-t)/.29,1)
    y = np.sin(p+.32*np.sin(p*2.01)*np.exp(-8*t))+.24*np.sin(p*2.004)+.13*np.sin(p*.998)
    y *= env*np.exp(-t*(.65 if soft else 3.8))
    for delay,v in [(0,1),(.375,.19),(.75,.08)]:
        place(at+delay,y,level*v,pan if not delay else -pan)

for i,(start,chord) in enumerate([(0,[38,57,64,66]),(4,[35,54,62,69]),(8,[31,54,59,62]),
        (11.5,[33,52,59,61]),(15,[35,54,62,69]),(18.5,[38,57,64,66]),
        (21,[31,54,59,62]),(24,[35,54,62,69]),(28,[33,52,59,61]),(32,[31,54,59,62]),(36.5,[38,57,64,66])]):
    for j,key in enumerate(chord):
        note(start+j*.053,key,3.7,.24 if j==0 else .095,[0,-.55,.55,.22][j],True)
    for j,n in enumerate([3,2,1,2]):
        note(start+.375*j,chord[n]+12,1.65,.14-j*.017,(-1)**j*.37)
    t=time(.85)
    if start:
        air=np.convolve(rng.normal(size=len(t)),np.ones(42)/6.5,"same")*np.sin(t*np.pi/.85)**4
        place(start-.53,air,.045,(-1)**i*.52)
    t=time(.76)
    place(start,np.sin(2*np.pi*(49*t-1.9*np.exp(-54*t)))*np.exp(-7*t)*np.minimum(t/.004,1),.55)
for beat in range(8,73):
    if 37<=beat<48: continue
    t=time(.29)
    place(beat/2,np.sin(2*np.pi*(55*t-1.4*np.exp(-72*t)))*np.exp(-17*t),.17)
    t=time(.09)
    place(beat/2+.25,rng.normal(size=len(t))*np.exp(-98*t),.027,(-1)**beat*.42)
    if beat%2:
        place(beat/2,np.sin(2*np.pi*880*t)*np.exp(-85*t),.065)
for at in [17.45,26.56,30.56,34.32]:
    note(at,81,1,.11)
    note(at+.11,86,1,.09)
mix *= np.minimum(1,(40-time(40))/1.42)[:,None]
out=Path(__file__).resolve().parents[1]/"public/audio/studio.wav"
with wave.open(str(out),"wb") as wav:
    wav.setparams((2,2,rate,0,"NONE",""))
    wav.writeframes((np.tanh(mix*1.48)*31500).astype("<i2").tobytes())

