import {describe,it,expect} from 'vitest';
import {applyAction as ap,completed} from './logic';
const base=()=>({boardSize:3,players:{0:{id:'a',color:'red'},1:{id:'b',color:'blue'}},turn:0,status:'playing',scores:{0:0,1:0},totals:{0:0,1:0,d:0}});
const play=(r,l)=>l.reduce((s,[k,p])=>ap(s,{t:'move',key:k},p),r);
describe('logic',()=>{
  it('کامل‌کردن خانه نوبت اضافه می‌دهد',()=>{const r=play(base(),[['h0_0',0],['h1_0',1],['v0_0',0],['v0_1',1]]);expect(r.boxes['0_0']).toBe(1);expect(r.turn).toBe(1);expect(r.scores[1]).toBe(1)});
  it('یک خط می‌تواند دو خانه را کامل کند',()=>{const l={h0_0:0,v0_0:0,v0_1:0,h2_0:0,v1_0:0,v1_1:0};expect(completed(l,'h1_0',3)).toHaveLength(2)});
  it('خط تکراری و نوبت اشتباه رد می‌شود',()=>{const r=play(base(),[['h0_0',0]]);expect(ap(r,{t:'move',key:'h0_0'},1)).toBeUndefined();expect(ap(r,{t:'move',key:'h1_0'},0)).toBeUndefined()});
});
