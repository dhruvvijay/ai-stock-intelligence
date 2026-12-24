// Uses a disposable migrated preview database running on loopback port 3102.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const base='http://127.0.0.1:3102/api/';
const writes={skip:process.env.TEST_DISPOSABLE_DB!=='yes'};
const password=randomUUID();
const email=randomUUID()+'@example.com';
function client(){
  let cookie='';
  return async function request(route,body,method=body?'POST':'GET',status=0){
    const res=await fetch(base+route,{method,headers:{cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
    if(status)assert.equal(res.status,status,route);
    else assert.ok(res.ok,route+' '+res.status);
    // Keep the old cookie on logout to verify server-side revocation.
    if(res.ok&&['register','login'].includes(body?.action)){
      const header=res.headers.getSetCookie().at(-1);
      assert.match(header,/HttpOnly/i);
      assert.match(header,/Secure/i);
      cookie=header.split(';')[0];
    }
    return res.json();
  }
}
const api=client(),other=client();
test('private routes reject requests without a session',async()=>{
  for(const path of ['portfolio','dashboard','alerts','bookmarks','account','watchlist','saved?kind=sip','chat','notifications','learn'])
    await api(path,null,'GET',401);
});
test('register two users and reject wrong passwords',writes,async()=>{
  await api('account',{action:'register',email,password,name:'Test A'});
  await other('account',{action:'register',email:randomUUID()+'@example.com',password,name:'Test B'});
  await client()('account',{action:'login',email,password:'incorrect-secret'},'POST',401);
  await client()('account',{action:'register',email:email.toUpperCase(),password,name:'Duplicate'},'POST',409);
  assert.equal((await api('account')).password,undefined);
  assert.equal((await api('portfolio')).holdings.length,0);
});
test('preview data routes', writes, async () => {
  for (const route of ['dashboard','stocks','stocks/RELIANCE','stocks/RELIANCE/history',
    'mutual-funds','search?q=TCS','learn','news','notifications','portfolio','watchlist','bookmarks']) {
    assert.ok(Object.keys(await api(route)).length, route);
  }
});

test('two different funds can be saved and repeat saves are idempotent', writes, async () => {
  const initial = (await api('bookmarks')).bookmarks;
  const funds = (await api('mutual-funds')).funds.filter(f=>!initial.some(b=>b.fund?.id===f.id)).slice(0,2);
  assert.equal(funds.length,2);
  const ids = new Set();
  try {
    for(const fund of funds) {
      const add = {action:'add',type:'fund',fundId:fund.id};
      const {bookmark} = await api('bookmarks',add);
      assert.ok(!initial.some(b=>b.id===bookmark.id));
      ids.add(bookmark.id);
      assert.equal((await api('bookmarks',add)).bookmark.id,bookmark.id);
    }
    assert.equal(ids.size,2);
    const saved = (await api('bookmarks?type=fund')).bookmarks;
    for (const id of ids) assert.ok(saved.some(b=>b.id===id));
  } finally {
    for(const bookmarkId of ids) await api('bookmarks',{action:'remove',bookmarkId});
  }
});
test('watchlist round trip', writes, async () => {
  const watchlistId=(await api('watchlist',{action:'create-list',name:'Preview QA'})).watchlist.id;
  const list=async ()=>(await api('watchlist')).watchlists.find(w=>w.id===watchlistId);
  try {
    await api('watchlist',{action:'add-stock',symbol:'TCS',watchlistId});
    assert.equal((await list()).items[0].stock.symbol,'TCS');
    await api('watchlist',{action:'remove-stock',symbol:'TCS',watchlistId});
    assert.equal((await list()).items.length,0);
  } finally {
    await api('watchlist',{action:'delete-list',watchlistId});
  }
  assert.equal(await list(),undefined);
});
test('weighted cost, sales, corrections, ownership and dashboard totals',writes,async()=>{
  const symbol='TCS';
  await api('portfolio',{symbol,quantity:-1,avgPrice:1},'POST',400);
  await api('portfolio',{symbol,quantity:2,avgPrice:100});
  await api('portfolio',{symbol,quantity:3,avgPrice:200});
  const {holdings:[{id,avgPrice}]}=await api('portfolio');
  assert.equal(avgPrice,160);
  await other('portfolio',{id,quantity:12},'PUT',404);
  await other('portfolio?id='+id,null,'DELETE',404);
  await api('portfolio',{action:'sell',symbol,quantity:6,avgPrice:250},'POST',400);
  assert.equal((await api('portfolio',{action:'sell',symbol,quantity:2,avgPrice:250})).realized,180);
  assert.equal((await api('dashboard')).portfolio.totalInvested,480);
  assert.equal((await other('dashboard')).portfolio.holdingsCount,0);
  assert.equal((await other('portfolio')).trades.length,0);
  await api('portfolio',{id,quantity:4},'PUT');
  assert.equal((await api('portfolio')).summary.totalInvested,640);
});
test('personal records cannot be read or changed by a second user',writes,async()=>{
  const watchlistId=(await api('watchlist')).watchlists[0].id;
  await other('watchlist',{action:'delete-list',watchlistId},'POST',404);
  await api('watchlist',{action:'add-stock',watchlistId,symbol:'TCS'});
  const {bookmark}=await api('bookmarks',{action:'add',type:'stock',stockSymbol:'TCS'});
  await other('bookmarks',{action:'remove',bookmarkId:bookmark.id});
  assert.equal((await api('bookmarks')).bookmarks.length,1);
  assert.equal((await other('bookmarks')).bookmarks.length,0);
  for(const kind of ['sip','risk','screen']){
    const {id}=await api('saved',{kind,label:'Private',payload:{score:20}});
    await other('saved?id='+id,null,'DELETE');
    assert.equal((await api('saved?kind='+kind)).length,1);
    assert.equal((await other('saved?kind='+kind)).length,0);
  }
  await api('alerts',{symbol:'TCS',target:1,direction:'above'});
  await api('alerts',{action:'check'});
  const alerts=(await api('alerts')).alerts;
  assert.ok(alerts[0].triggeredAt);
  assert.equal((await other('alerts')).alerts.length,0);
  const {notifications}=await api('notifications');
  assert.equal(notifications.length,1);
  await other('notifications',{action:'delete',notificationId:notifications[0].id});
  assert.equal((await api('notifications')).unreadCount,1);
  await api('chat',{message:'What is RSI?'});
  await other('chat',null,'DELETE');
  assert.equal((await api('chat')).messages.length,2);
  assert.equal((await other('chat')).messages.length,0);
  const course=(await api('learn')).modules.find(m=>m.lessonsCount);
  const lessonId=(await api('learn?moduleId='+course.id)).module.lessons[0].id;
  await api('learn',{action:'complete',lessonId,score:100});
  assert.equal((await api('learn?lessonId='+lessonId)).lesson.isCompleted,true);
  assert.equal((await other('learn?lessonId='+lessonId)).lesson.isCompleted,false);
});
test('profile and holdings persist across login, sessions revoked on password change',writes,async()=>{
  await api('account',{action:'preferences',data:{name:'Updated',theme:'light'}});
  await api('account',{action:'logout'});
  await api('portfolio',null,'GET',401);
  await api('account',{action:'login',email,password});
  assert.equal((await api('account')).name,'Updated');
  assert.equal((await other('account')).theme,'dark');
  assert.equal((await api('portfolio')).summary.totalInvested,640);
  const second=client();
  await second('account',{action:'login',email,password});
  const replacement=randomUUID();
  await api('account',{action:'password',current:password,password:replacement});
  await second('account',null,'GET',401);
  await api('account',null,'GET',401);
  await api('account',{action:'login',email,password:replacement});
});
test('quiz scoring ignores client scores and remains private',writes,async()=>{
  const {modules}=await api('learn');
  for(const course of modules){
    const quiz=(await api('learn?moduleId='+course.id)).module.lessons.find(l=>l.quizCount);
    if(!quiz)continue;
    const {lesson}=await api('learn?lessonId='+quiz.id);
    const answers=Object.fromEntries(lesson.quizQuestions.map(q=>[q.id,q.correctIndex]));
    await api('learn',{action:'complete',lessonId:quiz.id,score:100},'POST',400);
    await api('learn',{action:'complete',lessonId:quiz.id,answers,score:0});
    assert.equal((await api('learn?lessonId='+quiz.id)).lesson.score,100);
    assert.equal((await other('learn?lessonId='+quiz.id)).lesson.isCompleted,false);
    return;
  }
  assert.fail('No quizzes found');
});
test('local assistant reports the correct account and rejects cross-site requests',writes,async()=>{
  const response=await api('chat',{message:'Show my portfolio'});
  assert.match(response.message.content,/TCS/);
  const empty=await other('chat',{message:'Show my portfolio'});
  assert.doesNotMatch(empty.message.content,/TCS/);
  const blocked=await fetch(base+'account',{method:'POST',headers:{'Content-Type':'application/json','Sec-Fetch-Site':'cross-site'},body:'{"action":"logout"}'});
  assert.equal(blocked.status,403);
});

test('tab-only login needs a password and is revoked on sign-out',writes,async()=>{
  const credentials={email:randomUUID()+'@example.com',password:randomUUID()};
  const request=(body,token)=>fetch(base+'account',{
    method:body?'POST':'GET',
    headers:{'Content-Type':'application/json',...(token?{'X-StockAI-Session':token}:{})},
    body:body?JSON.stringify(body):undefined
  });
  const initial=await (await request({...credentials,name:'Tab test',action:'register'})).json();
  assert.ok(initial.id);
  assert.equal(initial.tabToken,undefined);
  assert.equal((await request({action:'login',tabOnly:true,email:credentials.email,password:randomUUID()})).status,401);
  const response=await request({...credentials,action:'login',tabOnly:true});
  const {tabToken,id}=await response.json();
  assert.equal(id,initial.id);
  assert.ok(tabToken);
  assert.equal(response.headers.get('set-cookie'),null);
  assert.equal((await (await request(null,tabToken)).json()).email,credentials.email);
  assert.equal((await request(null,randomUUID())).status,401);
  assert.equal((await request({action:'logout'},tabToken)).status,200);
  assert.equal((await request(null,tabToken)).status,401);
});

test('ledger imports are atomic, chronological and private',writes,async()=>{
 const header='day,instrument,action,units,price,fee\n';
 const buy='2024-01-01,NSE:TCS,buy,10,100,2\n';
 await api('ledger',{csv:header+buy+'2024-02-01,NSE:TCS,sell,11,150,1'},'POST',400);
 assert.deepEqual(await api('ledger'),[]);
 const result=await api('ledger',{csv:header+buy+'2024-02-01,NSE:TCS,sell,4,150,1'});
 assert.equal(result.count,2);
 const [entry]=await api('ledger');
 assert.deepEqual(await other('ledger'),[]);
 await other('ledger?id='+entry.id,null,'DELETE');
 await api('ledger?id='+entry.id,null,'DELETE',400);
 assert.equal((await api('ledger')).length,2);
 await client()('ledger',null,'GET',401);
 await client()('research?id=MF:120503',null,'GET',401);
});
test('private exports, password recovery, revocation and account deletion',writes,async()=>{
 const c=client(),email=randomUUID()+'@example.com',password=randomUUID();
 await c('account',{action:'register',email,password,name:'Recovery'});
 await c('identity',{action:'backup',password:randomUUID()},'POST',400);
 const {code}=await c('identity',{action:'backup',password});
 const data=await c('identity',{action:'export'});
 assert.equal(data.profile.email,email);
 assert.equal(data.entries.length,0);
 for(const secret of [code,password,'digest','sessions'])assert.ok(!JSON.stringify(data).includes(secret));
 const reset={email,password:randomUUID(),action:'reset',code};
 await client()('identity',{...reset,email:'unregistered@example.com'},'POST',400);
 await client()('identity',reset);
 await c('account',null,'GET',401);
 await client()('identity',reset,'POST',400);
 await c('account',{email,password:reset.password,action:'login'});
 await c('identity',{action:'delete',password:reset.password},'POST',400);
 await c('identity',{action:'delete',password:reset.password,code:'DELETE'});
 await c('account',null,'GET',401);
 await c('account',{email,password:reset.password,action:'login'},'POST',401);
 assert.equal((await api('ledger')).length,2);
});
