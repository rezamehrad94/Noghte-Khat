import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {getAuth,signInAnonymously} from 'firebase/auth';
import {ref,onValue,get,set,runTransaction,onDisconnect,serverTimestamp} from 'firebase/database';
import {app,db} from './firebase';
import {SIZES,COLORS,CN,allKeys,key,parse,applyAction,joinError} from './logic';

const BASE=import.meta.env.BASE_URL,LS='dab-session',fa=n=>Number(n).toLocaleString('fa-IR');
const load=()=>{try{return JSON.parse(localStorage.getItem(LS))}catch{return null}};
const genCode=()=>{const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';return[...crypto.getRandomValues(new Uint8Array(4))].map(b=>a[b%a.length]).join('')};
const TH='dab-theme',STYLES={nocturne:'نوکتورن',terra:'ترا',velvet:'ولوت'};
const loadTh=()=>{try{const t=JSON.parse(localStorage.getItem(TH));if(STYLES[t.style]&&(t.mode==='dark'||t.mode==='light'))return t}catch{}return{style:'nocturne',mode:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}};
const loadLocal=()=>{try{return JSON.parse(localStorage.getItem('dab-local'))}catch{return null}};
const nm=(r,i)=>r.players?.[i]?.name||`بازیکن ${i?'۲':'۱'}`;
const col=(r,i)=>COLORS[r.players?.[i]?.color]||'#888';
const B=({v='',className='',...p})=><button {...p} className={`btn ${v==='pri'?'btn-pri':v==='ghost'?'btn-ghost':''} ${className}`}/>;
const Shell=({title,children})=><div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 p-5 text-center">{title&&<h1 className="text-2xl font-bold">{title}</h1>}{children}</div>;
const Modal=({close,children})=><div className="fixed inset-0 z-20 grid place-items-center dim p-4" onClick={close}><div className="card w-full max-w-sm p-5" onClick={e=>e.stopPropagation()}>{children}</div></div>;
const Colors=({v,set})=><div className="flex justify-center gap-3">{Object.entries(COLORS).map(([k,h])=><button key={k} aria-label={CN[k]} aria-pressed={v===k} onClick={()=>set(k)} className="h-11 w-11 rounded-full" style={{background:h,boxShadow:v===k?`0 0 0 2px var(--bg),0 0 0 4px ${h}`:'none'}}/>)}</div>;
const Sizes=({v,set})=><div className="flex flex-wrap justify-center gap-2">{Object.entries(SIZES).map(([k,l])=><B key={k} aria-pressed={+k===v} onClick={()=>set(+k)}>{l} <span dir="ltr">{fa(k)}×{fa(k)}</span></B>)}</div>;

const Rules=()=><div className="text-sm leading-7"><h2 className="mb-2 text-lg font-bold">راهنما و قوانین</h2><ul className="list-disc space-y-1 ps-5 text-mute">
<li>به نوبت بین دو نقطهٔ کنار هم خط افقی یا عمودی بکشید. خط مورب و خط تکراری مجاز نیست.</li>
<li>خطی که ضلع چهارم یک خانه باشد، آن خانه را برای شما برمی‌دارد و یک امتیاز می‌دهد.</li>
<li>با کامل‌کردن خانه یک نوبت اضافه می‌گیرید. اگر یک خط دو خانه را کامل کند، هر دو مال شما است ولی فقط یک نوبت اضافه می‌گیرید.</li>
<li>بازی با کشیده‌شدن همهٔ خطوط تمام می‌شود و خانهٔ بیشتر یعنی برد. تعداد برابر یعنی مساوی.</li>
<li>در صفحه‌های بزرگ با دو انگشت بزرگ‌نمایی و با کشیدن جابه‌جا کنید.</li></ul></div>;
const Totals=({room})=><div><h2 className="mb-3 text-lg font-bold">جدول امتیاز کل</h2><table className="w-full text-center text-sm"><thead className="text-mute"><tr><th className="text-start">بازیکن</th><th>برد</th><th>باخت</th><th>مساوی</th></tr></thead><tbody>
{[0,1].map(i=><tr key={i}><td className="pc py-2 text-start" style={{'--pc':col(room,i)}}>{nm(room,i)}</td><td>{fa(room.totals?.[i]??0)}</td><td>{fa(room.totals?.[1-i]??0)}</td><td>{fa(room.totals?.d??0)}</td></tr>)}</tbody></table></div>;

const ThemePicker=({th,set})=><div className="space-y-3"><h2 className="text-lg font-bold">ظاهر برنامه</h2>
  <div className="grid grid-cols-3 gap-2">{Object.entries(STYLES).map(([k,l])=><button key={k} aria-pressed={th.style===k} onClick={()=>set({...th,style:k})} data-style={k} data-theme={th.mode} className="sw card p-3 text-xs"><span className="mb-2 flex justify-center gap-1">{['--t1','--t2','--primary'].map(v=><i key={v} className="h-3 w-3 rounded-full" style={{background:`var(${v})`}}/>)}</span><span style={{color:'var(--text)'}}>{l}</span></button>)}</div>
  <div className="grid grid-cols-2 gap-2">{[['dark','تیره'],['light','روشن']].map(([m,l])=><B key={m} aria-pressed={th.mode===m} onClick={()=>set({...th,mode:m})}>{l}</B>)}</div></div>;

function Board({n,lines,boxes,room,me,canPlay,onPick}){
  const S=48,P=24,W=(n-1)*S+2*P,ks=useMemo(()=>allKeys(n),[n]);
  const [v,setV]=useState({k:1,x:0,y:0}),[hv,setHv]=useState(null);
  const el=useRef(),ptr=useRef(new Map()),st=useRef({moved:false,sx:0,sy:0});
  const pc=i=>COLORS[room.players?.[i]?.color]||'#888';
  const svgPt=(cx,cy)=>{const p=el.current.createSVGPoint();p.x=cx;p.y=cy;return p.matrixTransform(el.current.getScreenCTM().inverse())};
  const clamp=(k,x,y)=>({k,x:Math.min(0,Math.max(W*(1-k),x)),y:Math.min(0,Math.max(W*(1-k),y))});
  const near=(cx,cy)=>{ // نزدیک‌ترین خط آزاد؛ فقط در فاصلهٔ ۰٫۳ گام از خط
    const q=svgPt(cx,cy),x=((q.x-v.x)/v.k-P)/S,y=((q.y-v.y)/v.k-P)/S,c=[];
    const r=Math.round(y),i=Math.floor(x);if(r>=0&&r<n&&i>=0&&i<n-1)c.push([Math.abs(y-r),key('h',r,i)]);
    const j=Math.floor(y),q2=Math.round(x);if(j>=0&&j<n-1&&q2>=0&&q2<n)c.push([Math.abs(x-q2),key('v',j,q2)]);
    const b=c.sort((a,b)=>a[0]-b[0])[0];return b&&b[0]<.3&&lines[b[1]]==null?b[1]:null};
  const zoom=(cx,cy,f)=>{const q=svgPt(cx,cy),k=Math.min(6,Math.max(1,v.k*f));setV(clamp(k,q.x-(q.x-v.x)*k/v.k,q.y-(q.y-v.y)*k/v.k))};
  const down=e=>{const m=ptr.current;m.set(e.pointerId,[e.clientX,e.clientY]);e.currentTarget.setPointerCapture(e.pointerId);
    if(m.size===1){st.current={moved:false,sx:e.clientX,sy:e.clientY};if(canPlay)setHv(near(e.clientX,e.clientY))}else{st.current.moved=true;setHv(null)}};
  const move=e=>{const m=ptr.current,o=m.get(e.pointerId);
    if(!o){if(canPlay&&e.pointerType==='mouse')setHv(near(e.clientX,e.clientY));return}
    const c=[e.clientX,e.clientY];
    if(m.size===2){const p=[...m].find(([id])=>id!==e.pointerId)[1];zoom((c[0]+p[0])/2,(c[1]+p[1])/2,Math.hypot(c[0]-p[0],c[1]-p[1])/Math.hypot(o[0]-p[0],o[1]-p[1]))}
    else if(st.current.moved||Math.hypot(c[0]-st.current.sx,c[1]-st.current.sy)>8){st.current.moved=true;setHv(null);const u=W/el.current.getBoundingClientRect().width;setV(clamp(v.k,v.x+(c[0]-o[0])*u,v.y+(c[1]-o[1])*u))}
    else if(canPlay)setHv(near(c[0],c[1]));
    m.set(e.pointerId,c)};
  const up=e=>{const m=ptr.current,had=m.size;m.delete(e.pointerId);if(had===1&&!st.current.moved&&canPlay){const k=near(e.clientX,e.clientY);if(k)onPick(k)}setHv(null)};
  const pos=k=>{const[t,r,c]=parse(k),x=P+c*S,y=P+r*S;return t==='h'?[x,y,x+S,y]:[x,y,x,y+S]};
  return <svg ref={el} dir="ltr" viewBox={`0 0 ${W} ${W}`} className="board w-full select-none" style={{touchAction:'none'}}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={e=>{ptr.current.delete(e.pointerId);setHv(null)}} onPointerLeave={()=>setHv(null)} onWheel={e=>zoom(e.clientX,e.clientY,e.deltaY<0?1.15:.87)}>
    <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`}>
      {Object.entries(boxes).map(([k,s])=>{const[r,c]=k.split('_').map(Number);return <rect key={k} className="box-in" x={P+c*S+3} y={P+r*S+3} width={S-6} height={S-6} rx="6" fill={pc(s)} fillOpacity=".3"/>})}
      {ks.map(k=>{const[x1,y1,x2,y2]=pos(k),s=lines[k],h=k===hv;return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} strokeLinecap="round" strokeWidth={s!=null||h?8:4} strokeOpacity={h?.6:s!=null?1:.35} className={s!=null?'ln':''} stroke={s!=null?pc(s):h?pc(me):undefined} style={s==null&&!h?{stroke:'var(--muted)'}:undefined}/>})}
      {Array.from({length:n*n},(_,i)=><circle key={i} cx={P+(i%n)*S} cy={P+Math.floor(i/n)*S} r="6.5" style={{fill:'var(--text)'}}/>)}
    </g></svg>;
}

function Game({room,me,act,leave,setModal,offline:off}){
  const n=room.boardSize,opp=1-me,fin=room.status==='finished',myTurn=room.turn===me&&!fin,sc=i=>room.scores?.[i]??0;
  const [peek,setPeek]=useState(false);
  useEffect(()=>setPeek(false),[room.round,room.status]);
  const ask=(title,text,run)=>setModal({kind:'confirm',title,text,run});
  const w=room.winner;
  return <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-3 p-3">
    <div className="grid grid-cols-2 gap-2">{[0,1].map(i=><div key={i} className="card pcard p-3" data-active={room.turn===i&&!fin} style={{'--pc':col(room,i)}}>
      <div className="flex items-center gap-2 text-sm"><i className="h-3 w-3 rounded-full" style={{background:col(room,i)}}/>{nm(room,i)}{i===me&&!off&&<span className="text-mute">(شما)</span>}</div>
      <div className="pc text-3xl font-bold">{fa(sc(i))}</div></div>)}</div>
    <div className="flex items-center justify-between text-sm"><b className={myTurn?'pc':'text-mute'} style={{'--pc':col(room,me)}}>{fin?'پایان دست':off?`نوبت ${nm(room,room.turn)}`:myTurn?'نوبت شماست':'نوبت حریف است'}</b><span className="text-mute">{SIZES[n]}، <span dir="ltr">{fa(n)}×{fa(n)}</span> نقطه</span></div>
    {room.players?.[opp]?.online===false&&<div className="warn rounded-xl p-2 text-center text-sm">حریف قطع شد</div>}
    <div className={myTurn||fin?'':'opacity-60'}><Board n={n} lines={room.lines||{}} boxes={room.boxes||{}} room={room} me={me} canPlay={myTurn} onPick={k=>act({t:'move',key:k})}/></div>
    <div className="mt-auto grid grid-cols-3 gap-2 pb-2">
      <B disabled={fin} onClick={()=>ask('انصراف','با انصراف این دست را می‌بازید.',()=>act({t:'resign'}))}>انصراف</B>
      <B onClick={()=>ask('شروع دوباره','صفحه خالی و امتیازهای این دست صفر می‌شود.',()=>act({t:'reset'}))}>شروع دوباره</B>
      <B onClick={()=>ask('خروج از اتاق','از این اتاق خارج می‌شوید.',()=>leave(null,true))}>{off?'خروج از بازی':'خروج از اتاق'}</B>
      <B onClick={()=>setModal({kind:'totals'})}>جدول امتیاز</B><B onClick={()=>setModal({kind:'rules'})}>راهنما</B><B onClick={()=>setModal({kind:'theme'})}>ظاهر</B></div>
    {fin&&!peek&&<div className="fixed inset-0 z-10 grid place-items-center scrim p-5"><div className="w-full max-w-sm space-y-4 text-center">
      <h2 className={`${w>=0?'pc':''} text-3xl font-bold`} style={{'--pc':w>=0?col(room,w):undefined}}>{w===-1?'مساوی شد':w===me&&!off?'شما بردید':`${nm(room,w)} برد`}</h2>
      <div className="grid grid-cols-2 gap-2">{[0,1].map(i=><div key={i} className="card p-4"><div className="pc" style={{'--pc':col(room,i)}}>{nm(room,i)}</div><div className="text-4xl font-bold">{fa(sc(i))}</div><div className="text-xs text-mute">خانه</div></div>)}</div>
      <B className="w-full" v="pri" onClick={()=>act({t:'reset'})}>دست بعد</B>
      <div className="grid grid-cols-3 gap-2"><B onClick={()=>setModal({kind:'totals'})}>جدول امتیاز</B><B onClick={()=>setPeek(true)}>دیدن صفحه</B><B onClick={()=>leave(null,true)}>خروج</B></div></div></div>}
  </div>;
}

function Setup({mode,code,setCode,enter,back,ready}){
  const [name,setName]=useState(''),[color,setColor]=useState(mode==='create'?'red':'blue'),[size,setSize]=useState(5);
  return <Shell title={mode==='create'?'ساخت بازی':'ورود به اتاق'}>
    {mode==='join'&&<input dir="ltr" maxLength={5} value={code} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="A7K2" className="field text-2xl tracking-[.3em]"/>}
    <input maxLength={16} value={name} onChange={e=>setName(e.target.value)} placeholder="نام شما (اختیاری)" className="field"/>
    <div className="space-y-2"><div className="text-sm text-mute">رنگ شما</div><Colors v={color} set={setColor}/></div>
    {mode==='create'?<div className="space-y-2"><div className="text-sm text-mute">اندازهٔ صفحه</div><Sizes v={size} set={setSize}/></div>:<p className="text-sm text-mute">اندازهٔ صفحه را سازندهٔ بازی تعیین می‌کند.</p>}
    <B v="pri" disabled={!ready||(mode==='join'&&code.length<4)} onClick={()=>enter({name,color,size})}>{mode==='create'?'ساخت اتاق':'ورود'}</B>
    <B onClick={back}>بازگشت</B></Shell>;
}

function LocalSetup({start,back,flash}){
  const [n,setN]=useState(['','']),[c,setC]=useState(['red','blue']),[size,setSize]=useState(5);
  const go=()=>c[0]===c[1]?flash('این رنگ انتخاب شده است'):start({names:n.map(x=>x.trim()),colors:c,size});
  return <Shell title="بازی آفلاین">
    <p className="text-sm text-mute">دو نفر روی همین گوشی به نوبت بازی می‌کنند.</p>
    {[0,1].map(i=><div key={i} className="space-y-2"><input maxLength={16} value={n[i]} onChange={e=>setN(n.map((x,j)=>j===i?e.target.value:x))} placeholder={`نام بازیکن ${i?'۲':'۱'} (اختیاری)`} className="field w-full"/><Colors v={c[i]} set={v=>setC(c.map((x,j)=>j===i?v:x))}/></div>)}
    <div className="space-y-2"><div className="text-sm text-mute">اندازهٔ صفحه</div><Sizes v={size} set={setSize}/></div>
    <B v="pri" onClick={go}>شروع بازی</B><B onClick={back}>بازگشت</B></Shell>;
}

function Waiting({room,id,flash,leave}){
  const link=`${location.origin}${BASE}room/${id}`;
  const copy=async t=>{try{await navigator.clipboard.writeText(t);flash('کپی شد')}catch{flash('کپی نشد')}};
  return <Shell><div className="text-sm text-mute">کد اتاق</div><div dir="ltr" className="text-6xl font-bold tracking-[.2em]">{id}</div>
    <div className="flex justify-center gap-2"><B onClick={()=>copy(id)}>کپی کد</B><B onClick={()=>copy(link)}>کپی لینک دعوت</B></div>
    <div className="space-y-2"><div className="text-sm text-mute">اندازهٔ صفحه</div><Sizes v={room.boardSize} set={s=>set(ref(db,`rooms/${id}/boardSize`),s)}/></div>
    <p className="animate-pulse text-mute">منتظر حریف…</p><B onClick={()=>leave(null,true)}>خروج از اتاق</B></Shell>;
}

export default function App(){
  const [uid,setUid]=useState(),[sess,setSess]=useState(load),[screen,setScreen]=useState('home'),[mode,setMode]=useState('create'),
    [code,setCode]=useState(''),[room,setRoom]=useState(),[toast,setToast]=useState(),[modal,setModal]=useState();
  const flash=m=>{setToast(m);setTimeout(()=>setToast(),2400)};
  const [th,setTh]=useState(loadTh),[local,setLocal]=useState(loadLocal);
  const startLocal=({names,colors,size})=>{const mk=i=>({id:'l'+i,name:names[i],color:colors[i]});setLocal({players:{0:mk(0),1:mk(1)},boardSize:size,turn:0,scores:{0:0,1:0},totals:{0:0,1:0,d:0},round:0,status:'playing'});setScreen('local')};
  const actLocal=a=>setLocal(r=>applyAction(r,a,r.turn)||r);
  const leaveLocal=()=>{localStorage.removeItem('dab-local');setLocal(null);setScreen('home')};
  useEffect(()=>{if(local)localStorage.setItem('dab-local',JSON.stringify(local))},[local]);
  useLayoutEffect(()=>{const d=document.documentElement;d.dataset.style=th.style;d.dataset.theme=th.mode;localStorage.setItem(TH,JSON.stringify(th));document.querySelector('meta[name=theme-color]')?.setAttribute('content',getComputedStyle(d).getPropertyValue('--bg').trim())},[th]);
  function leave(msg,notify){
    if(notify&&sess)set(ref(db,`rooms/${sess.roomId}/players/${sess.slot}/online`),false).catch(()=>{});
    localStorage.removeItem(LS);setSess(null);setRoom();setScreen('home');history.pushState(null,'',BASE);if(msg)flash(msg);
  }
  useEffect(()=>{
    signInAnonymously(getAuth(app)).then(c=>setUid(c.user.uid)).catch(()=>flash('اتصال برقرار نشد'));
    const m=location.pathname.match(/\/room\/([A-Za-z0-9]{4,5})/);
    if(m&&sess?.roomId!==m[1].toUpperCase()){setCode(m[1].toUpperCase());setMode('join');setScreen('setup')}
    else if(sess){setScreen('game');history.replaceState(null,'',BASE+'room/'+sess.roomId)}
    else if(local)setScreen('local');
  },[]);
  useEffect(()=>{ // همگام‌سازی realtime و وضعیت آنلاین
    if(!sess||!uid)return;
    const off=onValue(ref(db,'rooms/'+sess.roomId),s=>s.exists()?setRoom(s.val()):leave('این اتاق دیگر وجود ندارد'));
    const pr=ref(db,`rooms/${sess.roomId}/players/${sess.slot}/online`);
    const offc=onValue(ref(db,'.info/connected'),s=>{if(s.val()){onDisconnect(pr).set(false);set(pr,true).catch(()=>{})}});
    return()=>{off();offc()};
  },[sess?.roomId,uid]);
  const act=a=>runTransaction(ref(db,'rooms/'+sess.roomId),cur=>applyAction(cur,a,sess.slot)).catch(()=>flash('ارسال نشد. اتصال را بررسی کنید'));
  async function enter({name,color,size}){
    const player={id:uid,name:name.trim(),color,online:true};
    try{
      let id,slot;
      if(mode==='create'){
        for(let i=0;i<5;i++){id=genCode();if(!(await get(ref(db,'rooms/'+id))).exists())break}
        await set(ref(db,'rooms/'+id),{players:{0:player},boardSize:size,turn:0,scores:{0:0,1:0},totals:{0:0,1:0,d:0},round:0,status:'waiting',createdAt:serverTimestamp()});
        slot=0;
      }else{
        id=code.toUpperCase();const r=ref(db,'rooms/'+id),s=await get(r);
        if(!s.exists())return flash('اتاقی با این کد پیدا نشد');
        const er=joinError(s.val(),player);
        if(er)return flash(er==='full'?'این اتاق کامل است':'این رنگ انتخاب شده است');
        const res=await runTransaction(r,cur=>applyAction(cur,{t:'join',player}));
        slot=[0,1].find(i=>res.snapshot.val()?.players?.[i]?.id===uid);
        if(slot==null)return flash('این اتاق کامل است');
      }
      const ns={roomId:id,slot};localStorage.setItem(LS,JSON.stringify(ns));setSess(ns);setScreen('game');history.pushState(null,'',BASE+'room/'+id);
    }catch{flash('خطا در اتصال. دوباره تلاش کنید')}
  }
  const me=sess?.slot;
  return <>
    {screen==='home'&&<Shell>
      <div className="hero card p-6"><svg viewBox="0 0 100 100" className="mx-auto h-28 w-28">{[0,1,2].flatMap(r=>[0,1,2].map(c=><circle key={`${r}${c}`} cx={20+c*30} cy={20+r*30} r="4.5" style={{fill:'var(--text)'}}/>))}
        <path d="M20 20H50V50" stroke={COLORS.red} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M50 50H80V80" stroke={COLORS.blue} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none"/></svg><h1 className="text-4xl font-bold">نقطه و خط</h1><hr className="tk"/><p className="text-mute">بازی دونفره، آنلاین یا روی یک گوشی</p></div>
      <div className="tiles">
        <button className="tile tile-1" onClick={()=>{setMode('create');setScreen('setup')}}>ساخت بازی<small>آنلاین، هر نفر روی گوشی خودش</small></button>
        <button className="tile tile-2" onClick={()=>{setMode('join');setScreen('setup')}}>ورود با کد<small>اتاق دوستت</small></button>
        <button className="tile tile-3" onClick={()=>setScreen('lsetup')}>بازی آفلاین<small>یک گوشی، دو نفر</small></button>
        <button className="tile tile-4" onClick={()=>setModal({kind:'theme'})}>ظاهر</button>
        <button className="tile tile-5" onClick={()=>setModal({kind:'rules'})}>راهنما</button></div></Shell>}
    {screen==='setup'&&<Setup mode={mode} code={code} setCode={setCode} enter={enter} ready={!!uid} back={()=>{setScreen(sess?'game':'home');history.pushState(null,'',sess?BASE+'room/'+sess.roomId:BASE)}}/>}
    {screen==='game'&&(!room?<Shell><p className="animate-pulse text-mute">در حال اتصال…</p></Shell>:room.status==='waiting'?<Waiting room={room} id={sess.roomId} flash={flash} leave={leave}/>:<Game room={room} me={me} act={act} leave={leave} setModal={setModal}/>)}
    {screen==='lsetup'&&<LocalSetup start={startLocal} back={()=>setScreen('home')} flash={flash}/>}
    {screen==='local'&&local&&<Game room={local} me={local.turn} act={actLocal} leave={leaveLocal} setModal={setModal} offline/>}
    {modal&&<Modal close={()=>setModal()}>{modal.kind==='rules'?<Rules/>:modal.kind==='totals'?<Totals room={screen==='local'&&local?local:room}/>:modal.kind==='theme'?<ThemePicker th={th} set={setTh}/>:<><h2 className="mb-2 text-lg font-bold">{modal.title}</h2><p className="mb-4 text-sm text-mute">{modal.text}</p>
      <div className="flex gap-2"><B className="flex-1" v="pri" onClick={()=>{modal.run();setModal()}}>تأیید</B><B className="flex-1" onClick={()=>setModal()}>بازگشت</B></div></>}</Modal>}
    {toast&&<div className="fixed inset-x-0 bottom-6 z-30 mx-auto w-fit rounded-xl bg-ink px-4 py-2 text-sm text-bg">{toast}</div>}
  </>;
}
