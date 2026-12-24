const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createLoader}=require('./load-typescript.cjs');

async function main(){
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'bulsa-cash-migration-'));
 const connections=[];
 const newLoader=()=>createLoader({'expo-sqlite':{openDatabaseAsync:async name=>{
  const db=new DatabaseSync(path.join(folder,name));connections.push(db);
  return {execAsync:async sql=>db.exec(sql),runAsync:async(sql,...args)=>db.prepare(sql).run(...args),getAllAsync:async(sql,...args)=>db.prepare(sql).all(...args),getFirstAsync:async(sql,...args)=>db.prepare(sql).get(...args)??null,closeAsync:async()=>{db.close();connections.splice(connections.indexOf(db),1)},withTransactionAsync:async fn=>{db.exec('BEGIN');try{await fn();db.exec('COMMIT')}catch(error){db.exec('ROLLBACK');throw error}}};
 }}});
 let load=newLoader();
 try{
  const fixture=new DatabaseSync(path.join(folder,'legacy.db'));
  fixture.exec(`PRAGMA foreign_keys=ON;
   CREATE TABLE wallets(id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL,nameKey TEXT NOT NULL UNIQUE,included INTEGER NOT NULL,hidden INTEGER NOT NULL,createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
   CREATE TABLE transactions(id TEXT PRIMARY KEY NOT NULL,type TEXT NOT NULL,amountCentavos INTEGER NOT NULL,category TEXT NOT NULL,date TEXT NOT NULL,paymentMethod TEXT NOT NULL,note TEXT,walletId TEXT REFERENCES wallets(id) ON DELETE RESTRICT);
   CREATE TABLE balance_changes(id TEXT PRIMARY KEY NOT NULL,walletId TEXT NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT,kind TEXT NOT NULL,deltaCentavos INTEGER NOT NULL,date TEXT NOT NULL,reason TEXT NOT NULL,targetCentavos INTEGER,createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
   CREATE TABLE transfers(id TEXT PRIMARY KEY NOT NULL,fromWalletId TEXT NOT NULL REFERENCES wallets(id),toWalletId TEXT NOT NULL REFERENCES wallets(id),amountCentavos INTEGER NOT NULL,date TEXT NOT NULL,note TEXT NOT NULL,createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
   CREATE TABLE activity_order(sequence INTEGER PRIMARY KEY AUTOINCREMENT,recordType TEXT NOT NULL,recordId TEXT NOT NULL,UNIQUE(recordType,recordId));
   CREATE TABLE savings_goals(id TEXT PRIMARY KEY NOT NULL,title TEXT NOT NULL,targetCentavos INTEGER NOT NULL,deadline TEXT);
   CREATE TABLE savings_contributions(id TEXT PRIMARY KEY NOT NULL,goalId TEXT NOT NULL REFERENCES savings_goals(id),amountCentavos INTEGER NOT NULL,date TEXT NOT NULL,note TEXT NOT NULL);
   INSERT INTO wallets(id,name,nameKey,included,hidden) VALUES('wallet-cash','Cash','cash',1,0);
   INSERT INTO balance_changes(id,walletId,kind,deltaCentavos,date,reason,targetCentavos) VALUES('opening-wallet-cash','wallet-cash','opening',50000,'2026-11-01','Starting balance',NULL);
   INSERT INTO transactions(id,type,amountCentavos,category,date,paymentMethod,note,walletId) VALUES
    ('unassigned-expense','expense',4000,'Food','2026-11-02','Cash','Keep this note',NULL),
    ('unassigned-income','income',9000,'Allowance','2026-11-03','Not specified',NULL,NULL),
    ('cash-expense','expense',7000,'Bills','2026-11-04','Cash','Already assigned','wallet-cash');
   INSERT INTO activity_order(recordType,recordId) VALUES('transaction','unassigned-expense'),('transaction','unassigned-income'),('transaction','cash-expense');
   PRAGMA user_version=7;`);
  fixture.close();
  const database=load('src/storage/database.ts');
  const db=await database.openDatabase('legacy.db');
  const rows=await db.getAllAsync('SELECT id,type,amountCentavos,category,date,paymentMethod,note,walletId FROM transactions ORDER BY id');
  assert(rows.every(row=>row.walletId==='wallet-cash'),'All null wallet references move to Cash');
  assert.deepEqual(rows.map(row=>[row.id,row.amountCentavos,row.date,row.note]),[
   ['cash-expense',7000,'2026-11-04','Already assigned'],
   ['unassigned-expense',4000,'2026-11-02','Keep this note'],
   ['unassigned-income',9000,'2026-11-03',null],
  ],'Migration retains record IDs, amounts, dates and notes');
  assert.equal((await db.getFirstAsync('PRAGMA user_version')).user_version, 16,'Migration marker advances atomically');
  assert.equal((await db.getAllAsync('PRAGMA foreign_key_check')).length,0,'Migration preserves valid references');
  const activity=await db.getAllAsync('SELECT recordType,recordId FROM activity_order ORDER BY sequence');
  assert.equal(activity.length,3,'Activity ordering remains intact');
  const ledger=await load('src/storage/wallets.ts').getLedger('legacy.db');
  const balances=load('src/lib/ledger.ts').deriveBalances(ledger);
  assert.equal(balances.wallets.find(wallet=>wallet.id==='wallet-cash').balanceCentavos,48000,'Migrated history contributes to Cash exactly once');
  assert.equal(balances.totalCentavos,48000,'Included Cash retains the prior combined Total Budget');
  await db.closeAsync();
  load=newLoader();
  const reopened=await load('src/storage/database.ts').openDatabase('legacy.db');
  assert.equal((await reopened.getAllAsync("SELECT id FROM balance_changes WHERE kind='opening'")).length,1,'Rerunning startup does not duplicate Cash starting balances');
  await assert.rejects(load('src/storage/transactions.ts').saveTransaction({id:'no-wallet',type:'income',amountCentavos:1,category:'Pay',date:'2026-11-05',paymentMethod:'Cash'},'legacy.db'),/wallet/i,'New records cannot return to the removed unassigned ledger');
  await load('src/storage/transactions.ts').restoreTransaction({id:'legacy-undo',type:'expense',amountCentavos:100,category:'Food',date:'2026-11-05',paymentMethod:'Cash',walletId:null},'legacy.db');
  const restored=await reopened.getFirstAsync('SELECT walletId FROM transactions WHERE id=?','legacy-undo');
  assert.equal(restored.walletId,'wallet-cash','An in-memory pre-migration Undo snapshot is safely restored into Cash');
  const source=fs.readFileSync('src/components/entry-form.tsx','utf8');
  assert(!source.includes('>General<')&&!source.includes("setWalletId(null)"),'Entry form no longer offers a General wallet');
  console.log('General-to-Cash migration passed: legacy assignment, ledger totals, preserved history/order, one-time marker and no new unassigned entries.');
 }finally{for(const db of [...connections])try{db.close()}catch{};fs.rmSync(folder,{recursive:true,force:true})}
}
main().catch(error=>{console.error(error);process.exitCode=1});
