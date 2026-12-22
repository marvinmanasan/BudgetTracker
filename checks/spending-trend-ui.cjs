const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();
const {spendingBuckets,spendingStatistics}=load('src/lib/spending-statistics.ts'),{percentLabel}=load('src/lib/money.ts');

// Buckets: every date of the period belongs to exactly one column, and columns add up to the period total.
let id=0;const spend=(date,amountCentavos,type='expense',category='Food')=>({id:'t'+(++id),type,amountCentavos,category,walletId:'cash',date});
const data={wallets:[],transfers:[],changes:[],transactions:[
 spend('2026-11-30',99900),spend('2026-12-01',10000),spend('2026-12-06',2500),spend('2026-12-07',30000),spend('2026-12-31',500),spend('2026-12-07',700000,'income','Salary'),spend('2026-01-15',1200),
]};
assert.deepEqual(spendingBuckets(data,'2026-12-07','day'),[],'A day has no smaller step');
const week=spendingBuckets(data,'2026-12-09','week');
assert.deepEqual(week.map(b=>b.start),['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12','2026-12-13'],'A week is seven days from Monday');
assert.equal(week[0].amountCentavos,30000,'Income never counts as spending');
const month=spendingBuckets(data,'2026-12-09','month');
assert.deepEqual(month.map(b=>[b.start,b.end,b.amountCentavos]),[['2026-12-01','2026-12-06',12500],['2026-12-07','2026-12-13',30000],['2026-12-14','2026-12-20',0],['2026-12-21','2026-12-27',0],['2026-12-28','2026-12-31',500]],'Month weeks are cut at the edges of the month');
const year=spendingBuckets(data,'2026-12-09','year');
assert.equal(year.length,12);assert.deepEqual([year[0],year[11]],[{start:'2026-01-01',end:'2026-01-31',amountCentavos:1200},{start:'2026-12-01',end:'2026-12-31',amountCentavos:43000}]);
for(const period of ['week','month','year'])for(const anchor of ['2026-12-09','2024-02-29','2026-02-01'])assert.equal(spendingBuckets(data,anchor,period).reduce((sum,b)=>sum+b.amountCentavos,0),spendingStatistics(data,anchor,period).totalCentavos,`${period} columns add up to the Expenses card`);
assert.equal(spendingBuckets({...data,transactions:[]},'9999-12-31','year').length,12,'The last supported year ends safely');

assert.deepEqual([percentLabel(8774,10000),percentLabel(9999,10000),percentLabel(10000,10000),percentLabel(12000,10000),percentLabel(1,100000),percentLabel(0,100),percentLabel(5,0)],['87%','99%','100%','120%','<1%','0%',''],'Shares round down and never claim 100% early');
assert.throws(()=>percentLabel(-1,100));

// Chart: opens on the highest column, a tap picks another, the link opens the shown one.
let slots=[],cursor=0,opened=[];
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
const mocks={react:{useState(initial){const i=cursor++;if(!(i in slots))slots[i]=initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];}},'react/jsx-runtime':jsx,'react-native':{Text:'Text',View:'View',Pressable:'Pressable'},
 '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{accent:'accent',outline:'outline'}})},'../hooks/use-responsive':{useResponsive:()=>({contentWidth:342,fontScale:1})},'../lib/money':load('src/lib/money.ts'),
 '../services/feedback':{withInteractionSound:action=>action},'./budget-period-card':{briefRange:(start,end)=>start===end?start:`${start}–${end}`},'./motion-views':{ChartColumn:'ChartColumn'},'./monthly-limit-notice':{TextLink:'TextLink'}};
const result={exports:{}};const code=ts.transpileModule(fs.readFileSync('src/components/spending-trend.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+code+'})')(name=>{assert(name in mocks,name);return mocks[name];},result,result.exports);
const render=props=>{cursor=0;return result.exports.SpendingTrend({today:'2026-12-09',onOpen:(...args)=>opened.push(args),...props});};
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children)]:[];
const text=t=>nodes(t).filter(n=>n.type==='Text').map(n=>[n.props.children].flat().join('')).join(' ');
const columns=t=>nodes(t).filter(n=>n.type==='Pressable'),bars=t=>nodes(t).filter(n=>n.type==='ChartColumn');
let tree=render({buckets:month,period:'month'});
assert(text(tree).includes('Highest week · 2026-12-07–2026-12-13')&&text(tree).includes('₱300.00'),text(tree));
assert.equal(columns(tree).length,5);assert.deepEqual(bars(tree).map(b=>b.props.height),[37,88,0,0,4],'Heights are proportional; a tiny amount stays visible and zero draws nothing');
assert.deepEqual(columns(tree).map(c=>c.props.accessibilityState.selected),[false,true,false,false,false]);
assert(columns(tree)[1].props.accessibilityLabel.endsWith('₱300.00, current'),'Each column says its dates, amount and whether it is now');
columns(tree)[0].props.onPress();tree=render({buckets:month,period:'month'});
assert(text(tree).includes('₱125.00')&&!text(tree).includes('Highest'),'A tap shows that column');
assert.deepEqual(bars(tree).map(b=>b.props.style.backgroundColor),['accent','outline','outline','outline','outline'],'Only the shown column has the accent');
nodes(tree).find(n=>n.type==='TextLink').props.onPress();assert.deepEqual(opened,[['week','2026-12-01']],'Open week opens the shown week');
tree=render({buckets:year,period:'year'});assert(text(tree).includes('Highest month · Nov 2026'),'A choice from another period falls back to the highest');
assert.equal(render({buckets:spendingBuckets({...data,transactions:[]},'2026-12-09','month'),period:'month'}),null,'Nothing spent needs no chart');

console.log('Spending trend passed: complete buckets, totals that match, shares, highest and chosen columns, open link and empty state.');
