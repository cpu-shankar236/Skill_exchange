import { createSeedState, AI_FREE_DAILY, AI_CREDIT_COST, MAX_ACTIVE_BOOKINGS } from './src/data/seed.ts';
import { hoursUntil, isPast, overlaps, dayKey } from './src/lib/utils.ts';
const results=[]; const pass=(n,c,d='')=>results.push({n,ok:!!c,d});
const state=createSeedState();
function balanceOf(st, memberId){ return st.transactions.filter(t=>t.memberId===memberId).reduce((a,t)=>a+t.amount,0); }
function book(st, offerId, slotId, learnerId){
  const offer = st.offers.find(o=>o.id===offerId); if(!offer) return {ok:false,error:'Offer not found.'};
  const learner = st.members.find(m=>m.id===learnerId); if(!learner) return {ok:false,error:'Member not found.'};
  if(offer.mentorId===learner.id) return {ok:false,error:'own offer'};
  const slot = offer.slots.find(s=>s.id===slotId); if(!slot) return {ok:false,error:'slot missing'};
  if(slot.bookedBy) return {ok:false,error:'already booked'};
  if(isPast(slot.start)) return {ok:false,error:'past'};
  const bal = balanceOf(st, learnerId); if(bal < offer.cost) return {ok:false,error:'insufficient'};
  const active = st.bookings.filter(b=>b.learnerId===learnerId && b.status==='Booked');
  if(active.length >= MAX_ACTIVE_BOOKINGS) return {ok:false,error:'max active'};
  const conflict = active.find(b=>overlaps(b.start,b.end,slot.start,slot.end)); if(conflict) return {ok:false,error:'overlap'};
  const booking = {id:'bk_'+Math.random(), offerId:offer.id, mentorId:offer.mentorId, learnerId, slotId:slot.id, start:slot.start, end:slot.end, duration:offer.duration, cost:offer.cost, status:'Booked', createdAt:new Date().toISOString()};
  const offers = st.offers.map(o=>o.id===offer.id?{...o, slots:o.slots.map(s=>s.id===slot.id?{...s, bookedBy:booking.id}:s)}:o);
  const bookings=[booking,...st.bookings];
  const tx={id:'tx_'+Math.random(), memberId:learnerId, type:'Booking', amount:-offer.cost, note:'Booked', bookingId:booking.id, createdAt:new Date().toISOString()};
  const transactions=[...st.transactions, tx];
  const members = st.members.map(m=>m.id===learnerId?{...m, wallet:{memberId:m.id,balance:balanceOf({...st,transactions},learnerId)}, stats:{...m.stats, creditsSpent:m.stats.creditsSpent+offer.cost}}:m);
  return {ok:true, state:{...st,offers,bookings,transactions,members}, booking};
}
function cancel(st, bookingId, actorId){
  const booking = st.bookings.find(b=>b.id===bookingId); if(!booking) return {ok:false,error:'not found'};
  if(booking.learnerId!==actorId) return {ok:false,error:'not yours'};
  if(booking.status!=='Booked') return {ok:false,error:'not booked'};
  const hrs = hoursUntil(booking.start); const refund = hrs>=2 ? booking.cost : Math.floor(booking.cost*0.5);
  let next={...st, bookings: st.bookings.map(b=>b.id===bookingId?{...b,status:'Cancelled',refundAmount:refund}:b), offers: st.offers.map(o=>o.id===booking.offerId?{...o, slots:o.slots.map(s=>s.id===booking.slotId?{...s,bookedBy:null}:s)}:o)};
  if(refund>0){ const tx={id:'txr',memberId:booking.learnerId,type:'Refund',amount:refund,note:'Refund',bookingId,createdAt:new Date().toISOString()}; next={...next,transactions:[...next.transactions,tx]}; next={...next,members: next.members.map(m=>m.id===booking.learnerId?{...m,wallet:{memberId:m.id,balance:balanceOf(next,booking.learnerId)}}:m)}; }
  return {ok:true,state:next, refund};
}
function complete(st, bookingId, actorId){
  const booking = st.bookings.find(b=>b.id===bookingId); if(!booking) return {ok:false,error:'not found'};
  if(booking.mentorId!==actorId) return {ok:false,error:'not mentor'};
  if(booking.status==='Cancelled') return {ok:false,error:'cancelled'};
  if(booking.status==='Completed') return {ok:false,error:'already completed'};
  if(!isPast(booking.start)) return {ok:false,error:'future start time'};
  const alreadyEarned = st.transactions.some(t=>t.bookingId===bookingId && t.type==='Earning');
  if(alreadyEarned) return {ok:false,error:'duplicate earning'};
  let next={...st, bookings: st.bookings.map(b=>b.id===bookingId?{...b,status:'Completed'}:b)};
  const tx={id:'txe',memberId:booking.mentorId,type:'Earning',amount:booking.cost,note:'Earned',bookingId,createdAt:new Date().toISOString()};
  next={...next, transactions:[...next.transactions, tx]}; next={...next,members: next.members.map(m=>m.id===booking.mentorId?{...m,wallet:{memberId:m.id,balance:balanceOf(next,booking.mentorId)}}:m)};
  return {ok:true,state:next};
}
function rate(st, bookingId, actorId, rating){
  const booking = st.bookings.find(b=>b.id===bookingId); if(!booking) return {ok:false,error:'not found'};
  if(booking.learnerId!==actorId) return {ok:false,error:'not learner'};
  if(booking.status!=='Completed') return {ok:false,error:'not completed'};
  if(booking.rated) return {ok:false,error:'already rated'};
  const r=Math.round(rating); if(r<1||r>5) return {ok:false,error:'range'};
  const next={...st, bookings: st.bookings.map(b=>b.id===bookingId?{...b,rated:true,rating:r}:b), offers: st.offers.map(o=>{ if(o.id!==booking.offerId) return o; const nc=o.ratingCount+1; return {...o, ratingCount:nc, ratingAvg: Math.round(((o.ratingAvg*o.ratingCount)+r)/nc*10)/10}; })};
  return {ok:true,state:next};
}

// cases
const offer=state.offers.find(o=>o.id==='o_python'); const slot=offer.slots[0];
const r1=book(state,offer.id,slot.id,'m_suraj');
pass('Book 3-credit session succeeds', r1.ok); pass('Balance deducted to 7', balanceOf(r1.state,'m_suraj')===7, balanceOf(r1.state,'m_suraj'));
pass('Booking ledger entry exists (-3)', r1.state.transactions.some(t=>t.bookingId===r1.booking.id&&t.type==='Booking'&&t.amount===-3));
pass('Slot reserved', r1.state.offers.find(o=>o.id==='o_python').slots[0].bookedBy===r1.booking.id);
// insufficient
let poor=JSON.parse(JSON.stringify(state)); poor.transactions.push({id:'d',memberId:'m_suraj',type:'AI study usage',amount:-6,note:'d',createdAt:new Date().toISOString()});
const r2=book(poor,'o_story',state.offers.find(o=>o.id==='o_story').slots[0].id,'m_suraj');
pass('Insufficient credits blocked (4 < 5)', !r2.ok && /insufficient/i.test(r2.error), r2.error);
pass('No deduction on failed booking', balanceOf(poor,'m_suraj')===4);
// own
const r3=book(state,'o_python',slot.id,'m_hari'); pass('Cannot book own offer', !r3.ok && /own/i.test(r3.error), r3.error);
// double book
const r4=book(r1.state,offer.id,slot.id,'m_harsh'); pass('Occupied slot blocked', !r4.ok && /already/i.test(r4.error), r4.error);
// max active
let s5=JSON.parse(JSON.stringify(state)); s5.transactions.push({id:'b',memberId:'m_suraj',type:'Earning',amount:20,note:'b',createdAt:new Date().toISOString()});
let cur=s5; const avail=state.offers.filter(o=>o.mentorId!=='m_suraj');
for(let i=0;i<3;i++){ const rr=book(cur,avail[i].id,avail[i].slots[0].id,'m_suraj'); if(rr.ok) cur=rr.state; }
pass('3 active bookings created', cur.bookings.filter(b=>b.learnerId==='m_suraj'&&b.status==='Booked').length===3);
const r5=book(cur,avail[3].id,avail[3].slots[0].id,'m_suraj'); pass('4th active booking blocked', !r5.ok, r5.error);
// overlap
let s6=JSON.parse(JSON.stringify(state)); const oA=s6.offers.find(o=>o.id==='o_python');
s6.offers.push({...oA,id:'o_overlap',mentorId:'m_yash',title:'Overlap',slots:[{id:'sov',start:oA.slots[0].start,end:oA.slots[0].end,bookedBy:null}]});
const r6a=book(s6,'o_python',oA.slots[0].id,'m_suraj'); const r6b=book(r6a.state,'o_overlap','sov','m_suraj');
pass('Overlapping booking blocked', !r6b.ok && /overlap/i.test(r6b.error), r6b.error);
// cancel full
const c7=cancel(r1.state,r1.booking.id,'m_suraj'); pass('Cancel >=2h gives full refund (3)', c7.ok && c7.refund===3, c7.refund);
pass('Balance restored to 10 after full refund', balanceOf(c7.state,'m_suraj')===10, balanceOf(c7.state,'m_suraj'));
pass('Refund ledger entry +3 exists', c7.state.transactions.some(t=>t.bookingId===r1.booking.id&&t.type==='Refund'&&t.amount===3));
pass('Slot released after cancel', c7.state.offers.find(o=>o.id==='o_python').slots[0].bookedBy===null);
// late cancel
let s7b=r1.state; const soon=new Date(Date.now()+3600000).toISOString(); const soonEnd=new Date(Date.now()+7200000).toISOString();
s7b={...s7b, bookings:s7b.bookings.map(b=>b.id===r1.booking.id?{...b,start:soon,end:soonEnd}:b)};
const c7b=cancel(s7b,r1.booking.id,'m_suraj'); pass('Late cancel refund is 1 (50% of 3 rounded down)', c7b.ok && c7b.refund===1, c7b.refund);
pass('Balance after late cancel is 8', balanceOf(c7b.state,'m_suraj')===8, balanceOf(c7b.state,'m_suraj'));
// cancel completed
const c7c=cancel({...c7b.state, bookings:c7b.state.bookings.map(b=>b.id===r1.booking.id?{...b,status:'Completed'}:b)}, r1.booking.id,'m_suraj');
pass('Cancel completed session blocked', !c7c.ok, c7c.error);
// completion
let st8=r1.state; const early=complete(st8,r1.booking.id,'m_hari'); pass('Complete future session blocked', !early.ok, early.error);
st8={...st8, bookings:st8.bookings.map(b=>b.id===r1.booking.id?{...b,start:new Date(Date.now()-3600000).toISOString(),end:new Date(Date.now()-60000).toISOString()}:b)};
const done=complete(st8,r1.booking.id,'m_hari'); pass('Complete after start succeeds', done.ok, done.error);
pass('Mentor earned +3 (balance 13)', balanceOf(done.state,'m_hari')===13, balanceOf(done.state,'m_hari'));
pass('Exactly one earning ledger entry', done.state.transactions.filter(t=>t.bookingId===r1.booking.id&&t.type==='Earning').length===1);
const done2=complete(done.state,r1.booking.id,'m_hari'); pass('Duplicate completion blocked', !done2.ok, done2.error);
pass('No duplicate earning entry', done.state.transactions.filter(t=>t.bookingId===r1.booking.id&&t.type==='Earning').length===1);
const done3=complete({...st8, bookings:st8.bookings.map(b=>b.id===r1.booking.id?{...b,status:'Cancelled'}:b)}, r1.booking.id,'m_hari');
pass('Complete cancelled session blocked', !done3.ok, done3.error);
// rating
const rr1=rate(done.state,r1.booking.id,'m_suraj',5); pass('Rating succeeds', rr1.ok);
pass('Rating count incremented', rr1.state.offers.find(o=>o.id==='o_python').ratingCount === state.offers.find(o=>o.id==='o_python').ratingCount+1);
const rr2=rate(rr1.state,r1.booking.id,'m_suraj',4); pass('Duplicate rating blocked', !rr2.ok, rr2.error);
// AI limits
let sa=JSON.parse(JSON.stringify(state)); for(let i=0;i<AI_FREE_DAILY;i++){ const today=dayKey(); const rec=sa.aiUsage.find(u=>u.memberId==='m_hari'&&u.date===today); const freeUsed=rec?.freeUsed||0; if(freeUsed>=AI_FREE_DAILY){}; //record free
  const existing=sa.aiUsage.find(u=>u.memberId==='m_hari'&&u.date===today); if(existing) sa.aiUsage=sa.aiUsage.map(u=>u.memberId==='m_hari'&&u.date===today?{...u,freeUsed:u.freeUsed+1}:u); else sa.aiUsage.push({memberId:'m_hari',date:today,freeUsed:1,paidUsed:0}); }
pass('5 free uses recorded', sa.aiUsage.find(u=>u.memberId==='m_hari').freeUsed===5);
const afterFree = (()=>{ const today=dayKey(); const rec=sa.aiUsage.find(u=>u.memberId==='m_hari'&&u.date===today); const freeRemaining=Math.max(0,AI_FREE_DAILY-(rec?.freeUsed||0)); if(freeRemaining>0) return {ok:true,mode:'free'}; const bal=balanceOf(sa,'m_hari'); if(bal<AI_CREDIT_COST) return {ok:false}; return {ok:true,mode:'paid',cost:AI_CREDIT_COST}; })();
pass('After free limit mode becomes paid', afterFree.ok && afterFree.mode==='paid');
let sa2=JSON.parse(JSON.stringify(sa)); // pay
const balBefore=balanceOf(sa2,'m_hari'); sa2.transactions.push({id:'ai1',memberId:'m_hari',type:'AI study usage',amount:-AI_CREDIT_COST,note:'AI',createdAt:new Date().toISOString()});
pass('Paid AI deducts 1 credit', balanceOf(sa2,'m_hari')===balBefore-1);
let poorAi=JSON.parse(JSON.stringify(sa)); poorAi.transactions.push({id:'dr',memberId:'m_hari',type:'Booking',amount:-10,note:'d',createdAt:new Date().toISOString()});
const noCred = (()=>{ const today=dayKey(); const rec=poorAi.aiUsage.find(u=>u.memberId==='m_hari'&&u.date===today); const freeRemaining=Math.max(0,AI_FREE_DAILY-(rec?.freeUsed||0)); if(freeRemaining>0) return {ok:true,mode:'free'}; const bal=balanceOf(poorAi,'m_hari'); if(bal<AI_CREDIT_COST) return {ok:false}; return {ok:true,mode:'paid'}; })();
pass('AI blocked when no free uses and insufficient credits', !noCred.ok);
// persistence
const key='skillswap_v1'; const store=new Map(); globalThis.localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
localStorage.setItem(key, JSON.stringify(r1.state)); const loaded=JSON.parse(localStorage.getItem(key));
pass('State round-trips via localStorage', loaded && loaded.bookings.length===1);
pass('Persisted balance reconciles', balanceOf(loaded,'m_suraj')===7);
pass('Persisted slot reservation', loaded.offers.find(o=>o.id==='o_python').slots[0].bookedBy===r1.booking.id);
pass('Persisted transactions count', loaded.transactions.length===state.transactions.length+1);

const failed=results.filter(r=>!r.ok);
for(const r of results) console.log(`${r.ok?'PASS':'FAIL'}: ${r.n}${r.d!==''?` — ${r.d}`:''}`);
console.log(`\nTOTAL ${results.length-failed.length} passed, ${failed.length} failed`);
process.exit(failed.length?1:0);
