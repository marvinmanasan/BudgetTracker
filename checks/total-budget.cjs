const assert=require('node:assert/strict');
const {createLoader}=require('./load-typescript.cjs');
const {totalBudgetPreview}=createLoader()('src/lib/total-budget.ts');
const data={wallets:[{id:'a',name:'GCash',included:true,hidden:true},{id:'b',name:'Maya',included:false,hidden:false}],transactions:[],transfers:[],changes:[{id:'a0',walletId:'a',kind:'opening',deltaCentavos:100000,date:'2026-11-01',reason:'',targetCentavos:null},{id:'b0',walletId:'b',kind:'opening',deltaCentavos:50000,date:'2026-11-01',reason:'',targetCentavos:null}]};
const copy=JSON.stringify(data);
const p=totalBudgetPreview(data,'a',150000);
assert.equal(p.deltaCentavos,50000);assert.equal(p.walletTargetCentavos,150000);assert.equal(p.after.totalCentavos,150000);assert.equal(p.after.generalCentavos,0);assert.equal(p.after.wallets.find(w=>w.id==='b').balanceCentavos,50000);
assert.equal(totalBudgetPreview(data,'a',0).walletTargetCentavos,0);
assert.equal(totalBudgetPreview(data,'a',-100).after.totalCentavos,-100);
assert.equal(totalBudgetPreview(data,'a',100000).deltaCentavos,0);
assert.throws(()=>totalBudgetPreview(data,'b',150000),/included/i);
assert.throws(()=>totalBudgetPreview(data,'missing',0));
assert.equal(JSON.stringify(data),copy);
console.log('Total Budget preview checks passed: included/hidden wallet, zero/negative, no-change, unchanged other money.');

const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
(async()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'bulsa-total-edit-'));const connections=[];let interruptAt=0;
 const load=createLoader({'expo-sqlite':{openDatabaseAsync:async name=>{
  const db=new DatabaseSync(path.join(folder,name));connections.push(db);
  return {execAsync:async sql=>db.exec(sql),getAllAsync:async(sql,...args)=>db.prepare(sql).all(...args),getFirstAsync:async(sql,...args)=>db.prepare(sql).get(...args),runAsync:async(sql,...args)=>{const r=db.prepare(sql).run(...args);if(interruptAt&&sql.includes('INSERT INTO balance_changes')&&--interruptAt===0)throw Error('write interrupted');return r;},closeAsync:async()=>db.close(),withTransactionAsync:async work=>{db.exec('BEGIN');try{await work();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}};
 }}});
 try{
  const wallets=load('src/storage/wallets.ts');const store=load('src/storage/total-budget.ts');const preview=load('src/lib/total-budget.ts').totalBudgetPreview;
  const name='total-test.db'; await wallets.setOpening('wallet-gcash',100000,name);await wallets.setWalletFlags('wallet-gcash',{hidden:true},name);
  let ledger=await wallets.getLedger(name);let p=preview(ledger,'wallet-gcash',150000);
  const input={id:'manual-total',walletId:'wallet-gcash',targetCentavos:150000,reason:'Correct amount',date:'2026-11-01'};
  await store.setTotalBudget(input,p.signature,name);
  let current=await wallets.getLedger(name);assert.equal(load('src/lib/ledger.ts').deriveBalances(current).totalCentavos,150000);assert.equal(current.transactions.length,0);assert.equal(current.changes.filter(c=>c.kind==='adjustment').length,1);
  await assert.rejects(store.setTotalBudget({...input,id:'stale'},p.signature,name),/changed/i);
  ledger=await wallets.getLedger(name);p=preview(ledger,'wallet-gcash',150000);await store.setTotalBudget({...input,id:'noop'},p.signature,name);assert.equal((await wallets.getLedger(name)).changes.length,2);
  p=preview(ledger,'wallet-gcash',0);interruptAt=1;await assert.rejects(store.setTotalBudget({...input,id:'interrupted',targetCentavos:0},p.signature,name));assert.equal(JSON.stringify(await wallets.getLedger(name)),JSON.stringify(ledger));
  await wallets.setWalletFlags('wallet-gcash',{included:false},name);await assert.rejects(store.setTotalBudget({...input,id:'changed-inclusion'},p.signature,name),/changed/i);
  const splitName='split-test.db';
  await wallets.setOpening('wallet-cash',50000,splitName);
  await wallets.setOpening('wallet-gcash',100000,splitName);
  await wallets.setWalletFlags('wallet-gcash',{hidden:true},splitName);
  ledger=await wallets.getLedger(splitName);
  const splits=[{walletId:'wallet-cash',amountCentavos:10000},{walletId:'wallet-gcash',amountCentavos:14975}];
  const splitInput={id:'split',targetCentavos:125025,splits,reason:'QA recount',date:'2026-12-10'};
  const splitPreview=preview(ledger,splits,splitInput.targetCentavos);
  assert.equal(splitPreview.after.totalCentavos,125025);
  assert.deepEqual(preview(ledger,splits,174975).adjustments.map(row=>row.targetCentavos),[60000,114975]);
  assert.throws(()=>preview(ledger,[splits[0],{...splits[1],amountCentavos:14974}],125025),/full adjustment/);
  assert.throws(()=>preview(ledger,[splits[0],{...splits[1],amountCentavos:14976}],125025),/full adjustment/);
  assert.throws(()=>preview(ledger,[splits[0],{...splits[1],walletId:'wallet-cash'}],125025),/once/);
  assert.throws(()=>preview(ledger,[splits[0],{...splits[1],amountCentavos:0}],125025),/above zero/);
  assert.throws(()=>preview(ledger,[splits[0],{...splits[1],walletId:'missing'}],125025),/included wallets/);
  await assert.rejects(store.setTotalBudget({...splitInput,targetCentavos:125026},splitPreview.signature,splitName),/full adjustment/);
  interruptAt=2;
  await assert.rejects(store.setTotalBudget(splitInput,splitPreview.signature,splitName),/write interrupted/);
  assert.deepEqual(await wallets.getLedger(splitName),ledger,'Failure after the second insert rolls back both rows');
  await store.setTotalBudget(splitInput,splitPreview.signature,splitName);
  await assert.rejects(store.setTotalBudget(splitInput,splitPreview.signature,splitName),/changed/i);
  current=await wallets.getLedger(splitName);
  assert.deepEqual(current.changes.filter(row=>row.kind==='adjustment').map(({id,walletId,deltaCentavos,targetCentavos})=>({id,walletId,deltaCentavos,targetCentavos})),[
    {id:'split:1',walletId:'wallet-cash',deltaCentavos:-10000,targetCentavos:40000},
    {id:'split:2',walletId:'wallet-gcash',deltaCentavos:-14975,targetCentavos:85025},
  ]);
  assert.deepEqual(load('src/lib/ledger.ts').deriveBalances(current),splitPreview.after);
  const zeroSplits=splits.map(split=>({...split,amountCentavos:0}));
  await store.setTotalBudget({...splitInput,id:'split-noop',targetCentavos:125025,splits:zeroSplits},JSON.stringify(current),splitName);
  assert.deepEqual(await wallets.getLedger(splitName),current);
  console.log('Split adjustments passed: exact amounts, hidden included wallet, signed deltas, validation, stale review and rollback after both writes.');
  console.log('Total Budget SQLite checks passed: hidden included correction, stale guard, no-change and atomic rollback.');
 }finally{for(const db of connections)db.close();fs.rmSync(folder,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
