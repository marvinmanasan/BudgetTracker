const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();const {deriveBalances}=load('src/lib/ledger.ts');
let slots=[],cursor=0,routes=[],written=[],loading=false,readError='';
let ledger={wallets:[{id:'mari',name:'MariBank',included:true,hidden:false},{id:'go',name:'GoTyme',included:true,hidden:false}],transactions:[],transfers:[],changes:[{id:'open-mari',walletId:'mari',kind:'opening',deltaCentavos:100000,date:'2026-11-13',reason:'Starting balance',targetCentavos:null}]};
const jsx={jsx:(type,props,key)=>({type,props,key}),jsxs:(type,props,key)=>({type,props,key})};
const mocks={'../hooks/use-responsive':{useResponsive:()=>({width:390,fontScale:1,compact:false,screenPadding:24,contentWidth:342})},'../lib/responsive':require('./load-typescript.cjs').createLoader()('src/lib/responsive.ts'),react:{useMemo(fn,deps){const i=cursor++,previous=slots[i];if(previous&&deps.every((v,j)=>Object.is(v,previous.deps[j])))return previous.value;const value=fn();slots[i]={deps,value};return value;},useRef:value=>({current:value}),useCallback:f=>f,useEffect:f=>f(),useState(x){let i=cursor++;if(!(i in slots))slots[i]=typeof x==='function'?x():x;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];}},'react/jsx-runtime':jsx,'react-native':{Text:'Text',View:'View',Pressable:'WalletRow',Keyboard:{dismiss(){}},BackHandler:{addEventListener:()=>({remove(){}})}},'expo-router':{useRouter:()=>({push:r=>routes.push(r),replace:r=>routes.push(r)}),useFocusEffect(){}},'../components/centered-popup':{CenteredPopup:'Popup'},'../components/bulsa-screen':{BulsaScreen:'Screen'},'../components/bulsa-button':{BulsaButton:'Button'},'../components/budget-calendar':{BudgetCalendar:'Calendar'},'../components/bulsa-form':{BackButton:'Back',Field:'Field',ReadState:'Read',useUI:()=>({})},'../components/money-review':{MoneyReview:'Money'},'../hooks/use-bulsa-theme':{useBulsaTheme:()=>({preferences:{showMonthlyLimitOnExpense:false},colors:{track:'#777',accent:'#aaa'}})},'../hooks/use-ledger':{useLedger:()=>({data:ledger,balances:deriveBalances(ledger),loading,error:readError,reload:async()=>{}}),useSaveAction:()=>({busy:false,error:'',run:async f=>{await f();return true;}})},'../storage/wallets':{recordTransfer:async r=>written.push(r)}};
for(const n of ['transfers','form-money','money','display-date','validation'])mocks['../lib/'+n]=load('src/lib/'+n+'.ts');
const m={exports:{}};const c=ts.transpileModule(fs.readFileSync('src/app/transfer.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;vm.runInThisContext('(function(require,module,exports){'+c+'})')(n=>{assert(n in mocks,n);return mocks[n]},m,m.exports);
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children),...nodes(t.props?.footer)]:[];const render=()=>{cursor=0;return m.exports.default();};const button=(t,title)=>nodes(t).find(n=>(n.type==='Button'&&n.props.title===title)||(n.type==='WalletRow'&&n.props.accessibilityLabel===title));const field=(t,label)=>nodes(t).find(n=>n.type==='Field'&&n.props.label===label);
const entrySource = fs.readFileSync('src/components/entry-form.tsx', 'utf8');
const entryMocks = {
  ...mocks,
  './budget-calendar':{BudgetCalendar:'Calendar'},'./bulsa-form': mocks['../components/bulsa-form'],
  './bulsa-screen': mocks['../components/bulsa-screen'],
  './bulsa-button': mocks['../components/bulsa-button'],
  './category-picker': { CategoryPicker: 'Category' },
  './expense-limit-preview': { ExpenseLimitPreview: 'Limit' },
  './centered-popup': mocks['../components/centered-popup'],
  './money-review': mocks['../components/money-review'],
  '../storage/transactions': { saveTransaction: async row => written.push(row) },
};
for (const name of ['expense-wallets', 'editing', 'ledger']) entryMocks['../lib/'+name] = load('src/lib/'+name+'.ts');
entryMocks['../lib/validation']={...load('src/lib/validation.ts'),localDate:()=> '2026-11-13'};
let monthlyScans=0;
const realMonthlyTotals=entryMocks['../lib/ledger'].monthlyTotals;
entryMocks['../lib/ledger']={...entryMocks['../lib/ledger'],monthlyTotals(...args){monthlyScans++;return realMonthlyTotals(...args);}};
const entryModule = { exports: {} };
const compiled = ts.transpileModule(entrySource, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+compiled+'})')(name => entryMocks[name], entryModule, entryModule.exports);
async function checkIncomeSetup() {
  slots = []; written = [];
  ledger = { wallets: [{ id:'cash', name:'Cash', included:true, hidden:false }], changes:[], transactions:[], transfers:[] };
  function form() {
    cursor = 0;
    return entryModule.exports.EntryFields({initialType:'income',ledger:entryMocks['../hooks/use-ledger'].useLedger()});
  }
  monthlyScans=0;
  let tree = form();
  const radios=nodes(tree).filter(n=>n.props?.accessibilityRole==='radio');
  assert(nodes(radios.find(n=>n.props.accessibilityState.checked)).some(n=>n.type==='Text'&&JSON.stringify(n.props.children).includes('✓')),'Selected entry type needs a persistent visual check in dark and light mode');
  assert(!nodes(radios.find(n=>!n.props.accessibilityState.checked)).some(n=>n.type==='Text'&&JSON.stringify(n.props.children).includes('✓')));
  field(tree,'Amount (PHP)').props.onChangeText('200.50');
  field(tree,'Date (MM-DD-YYYY)').props.onChangeText('11-13-2026');
  nodes(tree).find(n => n.type === 'Category').props.onChange('Bonus');
  assert(!button(tree,'More Details · Optional'),'Optional note does not require opening an unnecessary details section');
  assert(!button(tree,'Fewer Details'),'Entry form has no details disclosure control');
  field(tree,'Note · Optional').props.onChangeText('My Note');
  field(form(),'Date (MM-DD-YYYY)').props.onChangeText('12-01-2026');form();
  field(form(),'Date (MM-DD-YYYY)').props.onChangeText('11-13-2026');form();
  assert.equal(monthlyScans,0,'Income entry never calculates spending limits');

  button(form(),'Wallet: Cash  ›').props.onPress();
  tree = form();
  const unconfiguredCash = nodes(tree).find(n => n.props?.accessibilityRole === 'radio' && nodes(n).some(t => t.type === 'Text' && String(t.props.children).includes('Income starts at ₱0.00')));
  assert(unconfiguredCash,'Income wallet picker explains that unconfigured wallet starts at zero');
  unconfiguredCash.props.onPress();
  tree = form();
  assert(button(tree,'Wallet: Cash  ›'));
  assert.equal(written.length,0);
  assert.equal(field(tree,'Amount (PHP)').props.value,'200.50');
  assert.equal(field(tree,'Note · Optional').props.value,'My Note');
  button(tree,'Review Income').props.onPress();
  tree = form();
  assert.equal(written.length,0,'Reviewing income does not save early');
  assert(button(tree,'Confirm Income'));
  button(tree,'Confirm Income').props.onPress();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(written.length,1);
  assert.deepEqual([written[0].walletId,written[0].amountCentavos,written[0].date,written[0].category,written[0].note],
    ['cash',20050,'2026-11-13','Bonus','My Note']);
  slots = []; written = [];
  ledger = {...ledger,changes:[{id:'open-cash',walletId:'cash',kind:'opening',deltaCentavos:5000,date:'2026-11-13',reason:'Starting balance',targetCentavos:null}]};
  const expense = () => { cursor=0; return entryModule.exports.EntryFields({ledger:entryMocks['../hooks/use-ledger'].useLedger(),initialType:'expense'}); };
  field(expense(),'Amount (PHP)').props.onChangeText('10.25');
  button(expense(),'Review Expense').props.onPress();
  let reviewed = expense();
  assert.equal(written.length,0,'Review never writes an expense');
  assert(button(reviewed,'Confirm Expense'));
  button(reviewed,'Keep Editing').props.onPress();
  assert.equal(field(expense(),'Amount (PHP)').props.value,'10.25');
  button(expense(),'Review Expense').props.onPress();
  button(expense(),'Confirm Expense').props.onPress();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(written.length,1,'Confirm writes exactly one expense');
  assert.equal(written[0].amountCentavos,1025);
  console.log('Income without a starting balance passed with wallet selection, review confirmation, draft retention and one save.');
}
(async()=>{
 ledger={...ledger,wallets:[...ledger.wallets].reverse()};
 let t=render();assert(field(t,'Amount (PHP)'),'One configured source must not block the whole transfer form');
 field(t,'Amount (PHP)').props.onChangeText('250');button(t,'From: Choose Wallet').props.onPress();t=render();assert.equal(nodes(t).find(n=>n.type==='WalletRow').props.accessibilityLabel,'Set Up GoTyme','Transfer retains wallet order even when the first wallet needs setup');button(t,'MariBank').props.onPress();t=render();button(t,'To: Choose Wallet').props.onPress();t=render();
 assert.equal(t.key,'to','Picker remounts its scroll view independently of the form');assert(nodes(t).filter(n=>n.type==='Text'&&String(n.props.children).includes('If it was empty')).length<=1,'Setup explanation is not repeated per wallet');assert(!button(t,'MariBank'),'Destination excludes its own source');button(t,'Set Up GoTyme').props.onPress();assert.deepEqual(routes.at(-1),{pathname:'/wallets/[id]',params:{id:'go'}});assert.equal(written.length,0,'Opening setup never fabricates a transfer or balance');
 ledger={...ledger,changes:[...ledger.changes,{id:'open-go',walletId:'go',kind:'opening',deltaCentavos:0,date:'2026-11-13',reason:'Starting balance',targetCentavos:null}]};t=render();assert.equal(button(t,'GoTyme').props.disabled,false,'A zero-balance destination can receive money');button(t,'GoTyme').props.onPress();t=render();assert.equal(field(t,'Amount (PHP)').props.value,'250','Wallet setup return retains draft amount');button(t,'Review Transfer').props.onPress();t=render();const copy=nodes(t).filter(n=>n.type==='Text').map(n=>[].concat(n.props.children).join('')).join(' ');
  assert(copy.includes('₱250.00') && copy.includes('Total from MariBank') && copy.includes('Total Budget'));
  const transitions=nodes(t).filter(n=>n.type?.name==='AmountTransition').map(n=>[n.props.before,n.props.after]);
  assert.deepEqual(transitions,[[100000,75000],[0,25000],[100000,100000]],'Review aligns the exact source, destination and Total Budget before/after values');
 assert(!copy.includes('General'),'Named-wallet transfer review omits General');
 const popup=nodes(t).find(n=>n.type==='Popup');
 assert(nodes(popup.props.footer).some(n=>n.type==='Button'&&n.props.title==='Confirm Transfer'),'Confirmation is fixed outside scrolling details');
 assert.equal(written.length,0,'Review must not save');
 button(t,'Keep Editing').props.onPress();t=render();button(t,'From: MariBank').props.onPress();t=render();assert(!button(t,'GoTyme'),'Source picker excludes selected destination');loading=true;t=render();assert(nodes(t).some(n=>n.type==='Read'));assert(!button(t,'MariBank'),'Loading picker cannot offer stale wallets');loading=false;
 slots=[];t=render();button(t,'From: Choose Wallet').props.onPress();t=render();assert.equal(button(t,'GoTyme').props.disabled,true,'Zero balance cannot fund a transfer');t.props.header.props.onPress();t=render();button(t,'To: Choose Wallet').props.onPress();t=render();assert.equal(button(t,'GoTyme').props.disabled,false,'Zero balance can receive a transfer');
 await checkIncomeSetup();
 console.log('Transfer setup UI passed: one configured source, inline setup navigation, zero destination, retained draft, MariBank250→GoTyme exact review, no premature write, distinct wallets and loading guard.');
})().catch(e=>{console.error(e);process.exitCode=1});
