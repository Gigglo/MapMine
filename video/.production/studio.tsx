import {useEffect, useState, type ComponentProps} from "react";
import {AbsoluteFill, Audio, Composition, continueRender, delayRender, registerRoot, staticFile, useCurrentFrame} from "remotion";
import {Device, Screen} from "./next-street";
import {Logo, Credit} from "./components/Design";
import {ease, ramp, mix} from "./animations/motion";

type Mode = ComponentProps<typeof Screen>["mode"];
const out = (t:number,n=32) => 1-(1-ramp(t,0,n))**4;

function Phone({mode,t,x=960,y=540,z=1,angle=0,tilt=0,pitch=0,p=.65,shade=0}:{
  mode:Mode;t:number;x?:number;y?:number;z?:number;angle?:number;tilt?:number;pitch?:number;p?:number;shade?:number
}){
  const rotation = `perspective(2000px) rotateY(${tilt}deg) rotateX(${pitch}deg)`;
  return <div style={{position:"absolute", left:x-224,top:y-455,width:448,height:910,
    transform:`rotate(${angle}deg) scale(${z})`}}>
    <div style={{position:"absolute",inset:0,transform:rotation+" translateZ(-10px)",borderRadius:70,
      background:"linear-gradient(145deg,#777,#191a1c 42%,#eee 76%,#333)"}}/>
    <Device tilt={tilt} pitch={pitch}><Screen mode={mode} f={t} p={p}/></Device>
    <AbsoluteFill style={{transform:rotation,borderRadius:70,overflow:"hidden"}}>
      <AbsoluteFill style={{inset:4,width:440,height:902,borderRadius:66,background:"#020204",opacity:shade}}/>
      <AbsoluteFill style={{background:`linear-gradient(116deg,transparent 36%,rgba(255,255,255,.11) 48%,transparent 56%)`,
        transform:`translateX(${mix(-95,95,ramp(t,0,84))}%)`}}/>
    </AbsoluteFill>
  </div>;
}

const shots = [
  [120,"map","Every street.","Yours.",true],
  [240,"run","Every step.","Counted.",false],
  [345,"heat","See where","you linger.",true],
  [450,"spot","Save the","good spots.",false],
  [720,"profile","Make it","yours.",false],
  [840,"share","Share your","favourites.",true],
  [960,"rank","Race your","neighbours.",false],
] as const;

function Feature({index,f}:{index:number;f:number}){
  const [at,mode,a,b,left]=shots[index];
  const t=f-at, n=[120,105,105,105,120,120,135][index];
  const online=index>=4, light=index===0||index===3;
  const macro=mode==="run"||mode==="heat";
  const reveal=out(t,macro?46:34), end=ease(t,n-16,n+6);
  const drift=t/n, dir=left?1:-1;
  const x=left?1410:510;
  const scale=1.007+drift*.043+(macro?1.62:.32)*(1-reveal)+end*.09;
  const push=online?ease(t,23,62)*(1-ease(t,n-39,n-6)):0;
  const startY=mode==="run"?-95:mode==="heat"?740:630;
  const accent=online?"#c3baff":mode==="heat"?"#ff993d":light?"#77797e":"#a8acb3";
  return <AbsoluteFill style={{background:light?"linear-gradient(130deg,#fff,#e7e7e9)":`radial-gradient(ellipse 47% 75% at ${left?74:26}% 54%,${online?"#28253f":"#23252a"},#050506)`,
    color:light?"#101113":"#fafafa"}}>
    <Phone mode={mode} t={t} p={mode==="map"?mix(.16,.94,ease(t,-12,106)):mode==="run"?mix(.78,1,ease(t,0,85)):.68}
      x={mix(macro?960:x+dir*280,x,reveal)-dir*drift*35} y={mix(startY,540,reveal)+push*(mode==="profile"?-74:46)}
      z={scale+.235*push} angle={dir*mix(macro?14:8,-2*drift,reveal)}
      tilt={dir*(mix(-28,-8,reveal)+10*drift)} pitch={mix(9,-2,reveal)}/>
    <div style={{position:"absolute",left:left?142:887,top:online?343:383,fontWeight:590,fontSize:mode==="rank"?137:148,
      letterSpacing:"-.072em",lineHeight:1.025,whiteSpace:"nowrap",opacity:1-end}}>
      {online&&<div style={{fontSize:29,letterSpacing:"-.025em",fontWeight:490,color:accent,marginBottom:34}}>MapMine Online · Preview</div>}
      {[a,b].map((line,i)=>{
        const k=out(t-(macro?13:1)-i*6,27);
        return <div key={line} style={{opacity:k,color:i?accent:undefined,transform:`translateY(${42*(1-k)}px)`}}>{line}</div>
      })}
    </div>
    {!online&&<Credit light={!light}/>}
  </AbsoluteFill>;
}

function Studio(){
  const f=useCurrentFrame();
  const [handle]=useState(()=>delayRender("Studio type"));
  useEffect(()=>{
    new FontFace("Geist","url("+staticFile("brand/geist.woff2")+")",{weight:"100 900"}).load()
      .then(face=>{document.fonts.add(face);continueRender(handle)});
  },[handle]);
  const i=shots.filter(([at])=>f>=at).length-1;
  const open=ease(f,4,94), title=f>=630&&f<720, final=f>=1095;
  const t=final?f-1095:title?f-630:f-555;
  const accent=title?"#c5bcff":"#fff";
  return <AbsoluteFill style={{fontFamily:"Geist",background:"#020203",color:"white",overflow:"hidden"}}>
    {f<120?<AbsoluteFill style={{background:"radial-gradient(ellipse at 50% 70%,#24262d,black 72%)"}}>
      <div style={{position:"absolute",top:312,width:"100%",textAlign:"center",fontSize:373,fontWeight:620,letterSpacing:"-.08em",
        opacity:out(f-17,40),transform:`scale(${1.08-.09*open})`,background:"linear-gradient(#fff 22%,#757781 85%)",backgroundClip:"text",color:"transparent"}}>MapMine</div>
      <Phone mode="map" t={f} x={mix(1240,960,open)} y={mix(1340,666,open)} z={mix(2.44,1.02,open)}
        angle={mix(-39,0,open)} tilt={mix(-73,0,open)} pitch={mix(22,0,open)} p={.16} shade={1-ease(f,42,95)}/>
      {f>52&&<Credit/>}
    </AbsoluteFill>:f<555||(f>=720&&!final)?<Feature index={i} f={f}/>:<AbsoluteFill style={{justifyContent:"center",alignItems:"center",
      background:title?"radial-gradient(ellipse at 50% 130%,#302753,#050509 70%)":"#050506",
      opacity:out(t,20)*(1-ease(t,final?84:title?73:60,final?104:title?90:75)),transform:`scale(${.965+.055*out(t,95)})`}}>
      {final?<Logo size={147}/>:title?<div style={{fontSize:37,color:accent,fontWeight:500}}>Coming next</div>:null}
      <div style={{fontSize:final?142:155,letterSpacing:"-.073em",fontWeight:590,marginTop:final?16:0}}>
        {title?<>MapMine <span style={{color:accent}}>Online</span></>:final?"MapMine":"Your city. Your map."}
      </div>
      {final&&<div style={{fontSize:37,color:"#b3b4b9",letterSpacing:"-.025em",opacity:out(t-12)}}>Available on Android</div>}
    </AbsoluteFill>}
    <Audio src={staticFile("audio/studio.wav")}/>
  </AbsoluteFill>;
}
registerRoot(()=> <Composition id="Studio" component={Studio} durationInFrames={1200} fps={30} width={1920} height={1080}/>);

