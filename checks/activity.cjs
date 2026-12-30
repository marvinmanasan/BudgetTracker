const assert = require('node:assert/strict');
process.env.TZ = 'Asia/Manila';
const { createLoader } = require('./load-typescript.cjs');
const { activitySections } = createLoader()('src/lib/activity.ts');
const ledger = {
  wallets: [{ id: 'cash', name: 'Cash', included: true, hidden: true }],
  transactions: [
    { id: 'same', type: 'expense', category: 'Old category', date: '2026-12-31', amountCentavos: 125, walletId: null, paymentMethod: 'Cash', note: 'Keep me', createdAt: '2026-12-31T08:15:00.000Z' },
    { id: 'older', type: 'expense', category: 'Food', date: '2026-12-31', amountCentavos: 50, walletId: 'cash', paymentMethod: 'Cash' },
    { id: 'income', type: 'income', category: 'Salary', date: '2027-01-01', amountCentavos: 500, walletId: 'cash', paymentMethod: 'Not specified' },
  ],
  transfers: [{ id: 'same', fromWalletId: 'cash', toWalletId: 'missing', date: '2027-01-01', amountCentavos: 200, note: '', createdAt: '2027-01-01 01:00:00' }],
  changes: [
    { id: 'zero', kind: 'opening', walletId: 'cash', date: '2026-12-31', deltaCentavos: 0, reason: '', targetCentavos: null },
    { id: 'adjust', kind: 'adjustment', walletId: 'cash', date: '2027-01-01', deltaCentavos: -50, reason: 'Recounted', targetCentavos: 0, createdAt: '2027-01-01 02:30:00' },
  ],
};
const original = JSON.stringify(ledger);
const sections = activitySections(ledger);
assert.deepEqual(sections.map(s => s.date), ['2027-01-01', '2026-12-31']);
const rows = sections.flatMap(s => s.data);
assert.equal(new Set(rows.map(r => r.key)).size, 6);
const expense = rows.find(r => r.key === 'transaction-same');
assert.equal(expense.amount, -125);
assert.match(expense.detail, /Cash/);
assert.equal(expense.title, 'Old category');
assert.equal(expense.timeLabel, 'Saved at 4:15 PM', 'Transaction timestamps are shown in the device local time');
assert(expense.fields.some(f => f.value === 'Keep me'));
assert.equal(rows.find(r => r.type === 'income').amount, 500);
assert.match(rows.find(r => r.type === 'transfer').detail, /Cash → Unknown Wallet/);
const adjustment = rows.find(r => r.type === 'adjustment');
assert(adjustment.fields.some(f => f.label === 'Adjustment Amount' && f.value === '-₱0.50'), 'Activity names the signed adjustment');
assert(adjustment.fields.some(f => f.label === 'Wallet Balance After Adjustment' && f.value === '₱0.00'), 'Activity names the resulting wallet balance');
assert(!adjustment.fields.some(f => f.label === 'Recorded Target'), 'Activity does not imply the saved wallet target was the overall budget');
assert.equal(rows.find(r => r.type === 'opening').amount, 0);
assert.equal(rows.find(r => r.key === 'transaction-older').timeLabel, 'Time not saved', 'Older transactions do not get an invented time');
assert.equal(rows.find(r => r.type === 'transfer').timeLabel, 'Saved at 9:00 AM', 'Transfer timestamps are readable in local time');
assert.equal(rows.find(r => r.type === 'adjustment').timeLabel, 'Saved at 10:30 AM', 'Balance activity timestamps are readable in local time');
assert.equal(activitySections(ledger, 'cash').flatMap(s => s.data).length, 5);
assert.equal(activitySections(ledger, 'missing').flatMap(s => s.data).length, 1);
assert.deepEqual(activitySections(ledger, 'unused'), []);
assert.deepEqual(activitySections({ wallets: [], transactions: [], changes: [], transfers: [] }), []);
assert.equal(JSON.stringify(ledger), original);
console.log('Activity checks passed: ISO grouping, stable keys, wallet filters, details and unchanged ledger.');

const { spendingSummary } = createLoader()('src/lib/activity.ts');
assert.deepEqual(spendingSummary(ledger,'2026-12'),{expenseCentavos:175,count:2});
assert.deepEqual(spendingSummary(ledger,'2027-01'),{expenseCentavos:0,count:0});
assert.equal(spendingSummary(ledger,'2026-12').expenseCentavos,175,'wallet inclusion/visibility never hides monthly spending');

const { activityRecord } = createLoader()('src/lib/activity.ts');
for (const row of rows) assert.deepEqual(activityRecord(ledger,row.key),row);
assert.equal(activityRecord(ledger,'missing-key'),undefined);
let formattedRecords=0;
const large={wallets:[],transfers:[],changes:[],transactions:Array.from({length:1000},(_,i)=>({id:String(i),type:'expense',amountCentavos:100,date:'2026-11-01',paymentMethod:'Cash',get category(){formattedRecords++;return 'Food';}}))};
assert.equal(activityRecord(large,'transaction-999').key,'transaction-999');
assert.equal(formattedRecords,1,'detail lookup formats one record, not the entire ledger');

formattedRecords=0;
activitySections(large).flatMap(section=>section.data).find(row=>row.key==='transaction-999');
assert.equal(formattedRecords,1000,'old whole-feed path formats every record');
console.log('Detail formatting work: old path 1000 records; targeted path 1 record.');

const {filterActivityList,filterActivitySections}=createLoader()('src/lib/activity.ts');
for(const wallet of [undefined,'cash','missing']){
  const cached=activitySections(ledger,wallet);
  const saved=JSON.stringify(cached);
  for(const filters of [{},{query:'salary'},{month:'2027-01',type:'expense'},{query:'recounted',type:'adjustment'},{payment:'Cash'},{category:'Old category'}]){
    assert.deepEqual(filterActivityList(cached,filters),filterActivitySections(ledger,{...filters,wallet}));
    assert.equal(JSON.stringify(cached),saved,'Searching must preserve the reusable list');
  }
}
// Typing more letters reuses each row's searchable text instead of building it again.
// (Copies of the records: rows stay with their record, and these were searched above.)
const typedList=activitySections({...ledger,transactions:ledger.transactions.map(row=>({...row}))});let fieldReads=0;
for(const row of typedList.flatMap(section=>section.data)){const fields=row.fields;Object.defineProperty(row,'fields',{get(){fieldReads++;return fields;}});}
const typedRows=typedList.flatMap(section=>section.data).length;
for(const query of ['s','sa','sal','missing'])filterActivityList(typedList,{query});
assert.equal(fieldReads,typedRows,'Each row is prepared for searching once');
assert.equal(filterActivityList(typedList,{query:'  '}),typedList,'With no filters the same list is shown');
const month = typedList[0].date.slice(0, 7);
const inMonth = filterActivityList(typedList, { month });
assert.deepEqual(inMonth, typedList.filter(day => day.date.startsWith(month)));
assert.equal(inMonth[0], typedList[0], 'Month-only filters reuse the original day and rows');
assert.deepEqual(filterActivityList(typedList, { month, type: 'expense' }).flatMap(day => day.data),
  typedList.flatMap(day => day.data).filter(row => row.date.startsWith(month) && row.type === 'expense'));
// Days from Summary: both ends count, together with the other filters.
const [day] = typedList.map(section => section.date).sort();
assert.deepEqual(filterActivityList(typedList, { from: day, to: day }), typedList.filter(section => section.date === day));
assert.equal(filterActivityList(typedList, { from: '0001-01-01', to: '9999-12-31' }).length, typedList.length);
assert.deepEqual(filterActivityList(typedList, { from: day, to: day, type: 'expense' }).flatMap(section => section.data), typedList.filter(section => section.date === day).flatMap(section => section.data).filter(row => row.type === 'expense'));
// Narrow, broaden and replace the query on the same list. Compare with a fresh search each time.
for (const query of ['s', 'sa', 'SAL', 'salary', 'salary z', 'salary zz', 'sal', 'cash', 'cash saved', ' ', 'food']) {
  for (const extra of [{}, { type: 'expense' }, { month: '2026-12' }, { payment: 'Cash' }]) {
    const filters = { query, ...extra };
    assert.deepEqual(filterActivityList(typedList, filters), filterActivityList([...typedList], filters));
  }
}
assert.equal(filterActivityList(typedList, { query: 'salary' }).length, 1);
assert.equal(filterActivityList(activitySections({ ...ledger, transactions: [] }), { query: 'salary' }).length, 0,
  'A ledger refresh cannot keep old matches');
const mixed = activitySections({ ...ledger, activityOrder: [
  { recordType: 'transaction', recordId: 'income', sequence: 8 },
  { recordType: 'transfer', recordId: 'same', sequence: 7 },
  { recordType: 'transaction', recordId: 'same', sequence: 9 },
] });
assert.deepEqual(mixed[0].data.slice(0, 2).map(row => row.key), ['transaction-income', 'transfer-same'],
  'A transaction ID cannot override the sequence of a transfer with the same ID');
let orderReads=0;
Object.defineProperty(large,'activityOrder',{get(){orderReads++;return [];}});
activityRecord(large,'transaction-999');
assert.equal(orderReads,0,'Single-record detail skips global ordering metadata');
console.log('Reusable Activity filters match ledger filtering across wallet scopes and preserve the cached list.');
