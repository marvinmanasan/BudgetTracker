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
const balances=load('src/lib/ledger.ts').deriveBalances(ledger);
let slots=[],cursor=0,writes=[];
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
  '../hooks/use-ledger':{useLedger:()=>({data:ledger,balances,loading:false,error:'',reload(){}}),useSaveAction:()=>({busy:false,error:'',run:async work=>{await work();return true;}})},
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
  button(tree,'Set Exact Balance').props.onPress();tree=render();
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
