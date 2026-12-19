// منطق خالص بازی (بدون وابستگی به React/Firebase). خطوط: h{r}_{c} افقی، v{r}_{c} عمودی. بازیکن‌ها: slot 0 و 1
export const SIZES={4:'کوچک',5:'متوسط',6:'بزرگ',8:'خیلی بزرگ',10:'عظیم'};
export const COLORS={red:'#FF4D5E',blue:'#4D9DFF',yellow:'#FFD166',green:'#34D399'};
export const CN={red:'قرمز',blue:'آبی',yellow:'زرد',green:'سبز'};
export const key=(t,r,c)=>`${t}${r}_${c}`;
export const parse=k=>[k[0],...k.slice(1).split('_').map(Number)];
export const allKeys=n=>{const a=[];for(let r=0;r<n;r++)for(let c=0;c<n-1;c++)a.push(key('h',r,c));for(let r=0;r<n-1;r++)for(let c=0;c<n;c++)a.push(key('v',r,c));return a};
const sides=(r,c)=>[key('h',r,c),key('h',r+1,c),key('v',r,c),key('v',r,c+1)];
// خانه‌هایی که با کشیدن خط k کامل می‌شوند
export const completed=(lines,k,n)=>{const[t,r,c]=parse(k);return(t==='h'?[[r-1,c],[r,c]]:[[r,c-1],[r,c]]).filter(([a,b])=>a>=0&&b>=0&&a<n-1&&b<n-1&&sides(a,b).every(s=>s===k||lines[s]!=null))};
export const joinError=(room,p)=>{const ps=[0,1].map(i=>room.players?.[i]).filter(Boolean);if(ps.some(x=>x.id===p.id))return null;if(ps.length>=2)return'full';if(ps.some(x=>x.color===p.color))return'color';return null};
const finish=(room,w)=>{const t={0:0,1:0,d:0,...room.totals};w===-1?t.d++:t[w]++;return{...room,status:'finished',winner:w,totals:t}};
// بازگشت undefined یعنی عمل نامعتبر است (برای abort در تراکنش)
export function applyAction(room,a,slot){
  if(!room)return room;
  const n=room.boardSize;
  if(a.t==='join'){
    if(joinError(room,a.player))return;
    if(room.players?.[1]||room.players?.[0]?.id===a.player.id)return room;
    return{...room,players:{...room.players,1:a.player},status:'playing',turn:0};
  }
  if(!room.players?.[1])return;
  if(a.t==='reset'){const round=(room.round||0)+1;return{...room,round,turn:round%2,scores:{0:0,1:0},lines:null,boxes:null,winner:null,status:'playing'}}
  if(room.status!=='playing')return;
  if(a.t==='resign')return finish(room,1-slot);
  if(a.t==='move'){
    if(room.turn!==slot||room.lines?.[a.key]!=null||!allKeys(n).includes(a.key))return;
    const lines={...room.lines,[a.key]:slot},boxes={...room.boxes},done=completed(room.lines||{},a.key,n);
    done.forEach(([r,c])=>{boxes[`${r}_${c}`]=slot});
    const s0=room.scores?.[0]??0,s1=room.scores?.[1]??0;
    const scores={0:s0+(slot===0?done.length:0),1:s1+(slot===1?done.length:0)};
    const next={...room,lines,boxes,scores,turn:done.length?slot:1-slot}; // دو خانه هم‌زمان = فقط یک نوبت اضافه
    return Object.keys(lines).length===allKeys(n).length?finish(next,scores[0]===scores[1]?-1:scores[0]>scores[1]?0:1):next;
  }
}
