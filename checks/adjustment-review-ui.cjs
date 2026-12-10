const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
const ui={title:'title',heading:'heading',body:'body',caption:'caption',error:'error',row:'row',card:'card',soft:'soft'};
const ledger={
  wallets:[
    {id:'cash',name:'Cash',included:true,hidden:false},
    {id:'bank',name:'Bank',included:true,hidden:false},
    {id:'excluded',name:'Excluded',included:false,hidden:false},
  ],
  transactions:[],transfers:[],
  changes:[
    {id:'open-cash',walletId:'cash',kind:'opening',deltaCentavos:50000,date:'2026-12-01',reason:'Starting balance',targetCentavos:null},
    {id:'open-bank',walletId:'bank',kind:'opening',deltaCentavos:100000,date:'2026-12-01',reason:'Starting balance',targetCentavos:null},
    {id:'open-excluded',walletId:'excluded',kind:'opening',deltaCentavos:20000,date:'2026-12-01',reason:'Starting balance',targetCentavos:null},
  ],
};
const deriveBalances=load('src/lib/ledger.ts').deriveBalances;
let balances=deriveBalances(ledger);
let slots=[],cursor=0,writes=[],saveError='',reloads=0;
const react={
  useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],value=>slots[i]=typeof value==='function'?value(slots[i]):value];},
  useCallback:fn=>fn,useMemo:fn=>fn(),
};
const read=(file,mocks)=>{const module={exports:{}};const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;vm.runInThisContext('(function(require,module,exports){'+js+'})')(name=>{assert(name in mocks,name);return mocks[name]},module,module.exports);return module.exports;};
const moneyReview=read('src/components/money-review.tsx',{
  'react/jsx-runtime':jsx,'react-native':{Text:'Text',View:'View'},
  '../lib/money':load('src/lib/money.ts'),'../lib/wallet-order':load('src/lib/wallet-order.ts'),
  '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({preferences:{walletOrder:[]}})},'./bulsa-form':{useUI:()=>ui},
}).MoneyReview;
const mocks={
  react,'react/jsx-runtime':jsx,'react-native':{Text:'Text',View:'View',BackHandler:{addEventListener:()=>({remove(){}})}},
  'expo-router':{useRouter:()=>({canGoBack:()=>false,back(){},replace(){}}),useFocusEffect:fn=>{fn();}},
  '../components/centered-popup':{CenteredPopup:'Popup'},'../components/bulsa-screen':{BulsaScreen:'Screen'},
  '../components/bulsa-button':{BulsaButton:'Button'},'../components/bulsa-form':{BackButton:'Back',Field:'Field',ReadState:'Read',useUI:()=>ui},
  '../components/money-review':{MoneyReview:moneyReview},
  '../hooks/use-ledger':{useLedger:()=>({data:ledger,balances,loading:false,error:'',reload(){reloads++;}}),useSaveAction:()=>({busy:false,error:saveError,clearError(){saveError='';},run:async work=>{await work();return true;}})},
  '../lib/total-budget':load('src/lib/total-budget.ts'),'../lib/form-money':load('src/lib/form-money.ts'),
  '../lib/money':load('src/lib/money.ts'),'../lib/validation':load('src/lib/validation.ts'),
  '../storage/total-budget':{setTotalBudget:async(...args)=>writes.push(args)},
};
const screen=read('src/app/edit-total-budget.tsx',mocks).default;
const nodes=value=>Array.isArray(value)?value.flatMap(nodes):value&&typeof value==='object'?[value,...nodes(value.props?.children)]:[];
const text=value=>Array.isArray(value)?value.map(text).join(''):value&&typeof value==='object'?text(value.props?.children):typeof value==='string'?value:'';
const button=(tree,title)=>nodes(tree).find(node=>node.type==='Button'&&node.props.title===title);
const field=(tree,label)=>nodes(tree).find(node=>node.type==='Field'&&node.props.label===label);
let tree;
const render=()=>{cursor=0;tree=screen();return tree;};
function prepare(target){
  slots=[];tree=render();
  button(tree,'Set Exact Total Budget').props.onPress();tree=render();
  button(tree,'Cash').props.onPress();tree=render();
  field(tree,'New Total Budget (PHP)').props.onChangeText(target);tree=render();
  field(tree,'Reason').props.onChangeText('Correcting the recorded balance.');tree=render();
  button(tree,'Review Change').props.onPress();return render();
}
function reviewDetails(tree){
  const element=nodes(tree).find(node=>node.type===moneyReview);
  assert(element,'The review renders the real money review component');
  return {props:element.props,tree:moneyReview(element.props)};
}

tree=prepare('1250.00');
let review=reviewDetails(tree);
assert.equal(review.props.after.totalCentavos,125000,'Review calculates the requested Total Budget');
assert.deepEqual(review.props.walletIds,['cash'],'Review changes only the selected included wallet');
assert.equal(review.props.after.wallets.find(wallet=>wallet.id==='cash').balanceCentavos,25000);
assert.equal(review.props.after.wallets.find(wallet=>wallet.id==='bank').balanceCentavos,100000);
assert.equal(review.props.after.wallets.find(wallet=>wallet.id==='excluded').balanceCentavos,20000);
assert(text(review.tree).includes('₱1,500.00 → ₱1,250.00'),'The review keeps the Total Budget before → after arrow');
assert(text(review.tree).includes('₱500.00 → ₱250.00'),'The review keeps the selected wallet before → after arrow');
assert(text(tree).includes('Adjustment Amount: -₱250.00'),'The signed change is labelled Adjustment Amount');
assert(text(review.tree).includes('₱1,250.00'));
assert(text(review.tree).includes('₱250.00'));

tree=prepare('900.00');
review=reviewDetails(tree);
assert.equal(review.props.after.wallets.find(wallet=>wallet.id==='cash').balanceCentavos,-10000);
assert(text(review.tree).includes('Cash would fall below zero after this adjustment.'),'Negative warning names the selected wallet');

tree=prepare('1500.00');
assert(text(tree).includes('Total Budget already matches. No adjustment will be recorded.'));
assert(!button(tree,'Confirm Adjustment'),'A no-op review has no save action');
assert.equal(writes.length,0,'A no-op review does not write a balance change');
console.log('Adjustment review passed: arrow layout kept, Adjustment Amount label, wallet-specific negative warning, excluded-wallet preservation and no-op behavior.');

function press(title) {
  const target=button(tree,title);
  assert(target,title);
  target.props.onPress();
  return render();
}
function enter(label,value) {
  field(tree,label).props.onChangeText(value);
  return render();
}

(async()=>{
  slots=[];render();
  assert(!button(tree,'Excluded'));
  press('Review Change');
  assert.match(field(tree,'Amount to Add (PHP)').props.issue,/above zero/);
  enter('Amount to Add (PHP)','50.10');
  assert.equal(field(tree,'Amount to Add (PHP)').props.issue,undefined);
  press('Cash');enter('Reason','QA recount');
  assert(!field(tree,'Amount for Cash (PHP)'),'One selected wallet takes the full change');
  press('Bank');
  enter('Amount for Cash (PHP)','20');
  enter('Amount for Bank (PHP)','30.10');
  press('Set Exact Total Budget');
  assert.equal(field(tree,'New Total Budget (PHP)').props.value,'');
  assert.equal(field(tree,'Amount for Cash (PHP)').props.value,'');
  assert.equal(field(tree,'Reason').props.value,'QA recount');
  assert.equal(button(tree,'Cash · Selected').props.selected,true);
  enter('New Total Budget (PHP)','1250.25');
  assert(text(tree).includes('Split ₱249.75 to subtract'));
  enter('Amount for Cash (PHP)','100');
  enter('Amount for Bank (PHP)','149.74');
  press('Review Change');
  assert(text(tree).includes('must add up to the full adjustment'));
  enter('Amount for Bank (PHP)','149.75');
  assert(!text(tree).includes('must add up to the full adjustment'));
  press('Review Change');
  const both=reviewDetails(tree);
  assert.equal(both.props.after.totalCentavos,125025);
  assert.deepEqual(both.props.walletIds,['cash','bank']);
  assert(text(both.tree).includes('₱500.00 → ₱400.00'));
  assert(text(both.tree).includes('₱1,000.00 → ₱850.25'));
  await button(tree,'Confirm Adjustment').props.onPress();
  assert.deepEqual(writes[0][0].splits,[{walletId:'cash',amountCentavos:10000},{walletId:'bank',amountCentavos:14975}]);
  assert.equal(writes[0][0].targetCentavos,125025);

  prepare('1250');
  saveError=mocks['../lib/total-budget'].staleTotalBudgetReview;
  render();
  const popup=nodes(tree).find(node=>node.type==='Popup');
  assert(button(popup,'Refresh and Review Again'));
  assert(!button(popup,'Confirm Adjustment'));
  press('Refresh and Review Again');
  assert.equal(reloads,1);
  assert(!nodes(tree).some(node=>node.type==='Popup'));
  assert.equal(field(tree,'New Total Budget (PHP)').props.value,'1250');
  assert(!button(tree,'Cash · Selected'),'Refresh requires choosing eligible wallets again');

  ledger.changes.push({id:'prior',walletId:'cash',kind:'adjustment',deltaCentavos:-51000,date:'2026-12-01',reason:'QA',targetCentavos:-1000});
  balances=deriveBalances(ledger);
  slots=[];render();press('Cash');enter('Amount to Add (PHP)','5');enter('Reason','QA');
  press('Review Change');
  assert(text(reviewDetails(tree).tree).includes('Cash would remain below zero'));
  console.log('Adjust flow passed: split fields, mode reset, field feedback, multi-wallet confirmation, stale recovery and negative wording.');
})().catch(cause=>{ console.error(cause); process.exitCode=1; });
