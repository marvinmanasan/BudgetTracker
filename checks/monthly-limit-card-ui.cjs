const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
let slots=[],cursor=0,writes=[],deletions=[],limitSaves=[],limitSaveFailure='',saveError='',saved=true,dark=false,toasts=[],guard=null;
const preferences={displayName:'',appearance:'light',onboardingComplete:true,showMonthlyLimitOnExpense:false};
let colors={accent:'#8A533A',track:'#EADFD5',selected:'#E9CDB1',switchThumb:'#FFFFFF',muted:'#685A53'};
const theme={get preferences(){return preferences;},get saving(){return false;},save:async patch=>{writes.push(patch);if(saved)Object.assign(preferences,patch);return saved;}};
const react={useCallback:f=>f,useEffect:f=>f(),useMemo:f=>f(),useRef:value=>({current:value}),useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],next=>slots[i]=typeof next==='function'?next(slots[i]):next];}};
const jsx={jsx:(type,props,key)=>({type,props,key}),jsxs:(type,props,key)=>({type,props,key})};
const ledgerData={wallets:[],transactions:[],transfers:[],changes:[]};
const mocks = {
 '../services/feedback':{withInteractionSound:action=>action},
 'react':react,'./bulsa-symbol':{BulsaSymbol:'Symbol'},'./flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'./stitches':{SewnBar:'SewnBar'},'react/jsx-runtime':jsx,'expo-symbols':{SymbolView:'Symbol'},
 'react-native':{Text:'Text',View:'View',Pressable:'Pressable',ScrollView:'Scroll',TextInput:'TextInput',Switch:'Switch',AccessibilityInfo:{announceForAccessibility(){}},Alert:{alert(){}},BackHandler:{addEventListener:()=>({remove(){}})},Keyboard:{isVisible:()=>false,dismiss(){} }},
 'expo-router':{useCanGoBack:()=>true,useRouter:()=>({back(){},replace(){},push(){},canGoBack:()=>true}),useFocusEffect(){}},
 '../hooks/use-safe-router':{useSafeRouter:()=>({back(){},replace(){},push(){},goToTab(){},canGoBack:()=>true})},'../hooks/use-discard-guard':{useDiscardGuard:()=>({discardPopup:null,allowLeave(){}})},'./saved-toast':{showSavedMessage(){}},
 './header-delete-button':{HeaderDeleteButton:'DeleteButton'},'./bulsa-screen':{BulsaScreen:'Screen'},'./bulsa-form':{BackButton:'Back',Field:'Field',ReadState:'ReadState',useUI:()=>({})},'./bulsa-button':{BulsaButton:'Button'},
 '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({...theme,dark,colors}),useBulsaLook:()=>({...theme,dark,colors})},'../hooks/use-ledger':{useLedger:()=>({data:ledgerData,loading:false,error:'',reload:async()=>{}}),useSaveAction:()=>({busy:false,error:saveError,clearError:()=>{saveError='';},run:async work=>{try{await work();saveError='';return true;}catch(cause){saveError=cause.message;return false;}}})},
 '../storage/budgets':{setMonthlyLimit:async (...args)=>{limitSaves.push(args);if(limitSaveFailure)throw new Error(limitSaveFailure);},deleteMonthlyLimit:async (...args)=>deletions.push(args)},'../lib/form-money':{parseBalance:value=>value===''?null:Number(value)*100,newRecordId:()=> 'entry-test'},
 '../lib/ledger':{monthlyTotals:()=>({expenseCentavos:0,incomeCentavos:0})},'../lib/display-date':{monthName:()=> 'December 2026',displayDate:()=> '12-01-2026',parseDisplayDate:()=> '2026-12-01'},'../lib/money':{formatCentavos:value=>`₱${(value/100).toFixed(2)}`,parseAmountToCentavos:()=>null},
 '../lib/validation':{localDate:()=> '2026-12-01'},'../lib/expense-wallets':{expenseWalletChoices:()=>[],expenseAvailable:()=>0},'../storage/transactions':{saveTransaction:async()=>{},updateTransaction:async()=>{}},'../hooks/ledger-store':{showSavedLedger(){}},
 '../lib/editing':{centavosInput:value=>String(value),transactionDraft:()=>({}),editedTransaction:()=>({}),editPreview:()=>({}),balanceEffectsSignature:()=>''},
 './budget-calendar':{BudgetCalendar:'Calendar'},'./centered-popup':{CenteredPopup:'Popup'},'./category-picker':{CategoryPicker:'Categories'},'./money-review':{MoneyReview:'Money'},'../hooks/daily-store':{billsResource:{refreshIfStale(){}}},'../lib/bills':{nextBillDate:()=>'2026-12-23'},'../lib/day-names':{monthDay:v=>v,shortDay:v=>v},'../hooks/use-current-date':{useCurrentDate:()=>'2026-12-01'},'./bill-row':{BillTile:'BillTile'},'./overview-parts':{HueTile:'HueTile'},'./expense-limit-preview':{ExpenseLimitPreview:'LimitNotice',ExpenseLimitReviewRow:'LimitRow'},'./monthly-limit-notice':{SoftButton:'SoftButton'},
 './bulsa-ui':{Chip:'Chip',AmountCard:'AmountCard',DateChip:'DateChip',IconTile:'IconTile',InfoHint:'Hint',SegmentedControl:'Segments',Icons:new Proxy({},{get:(_,k)=>({ios:String(k),android:String(k),web:String(k)})}),friendlyDate:v=>v},'../lib/category-icons':{categorySymbol:()=>({ios:'tag',android:'sell',web:'sell'})},
 '../components/bulsa-screen':{BulsaScreen:'Screen'},'../components/bulsa-button':{BulsaButton:'Button'},'../components/bulsa-form':{BackButton:'Back',Field:'Field',ReadState:'ReadState',useUI:()=>({})},
 '../components/category-picker':{CategoryPicker:'Categories'},'../components/monthly-limit-notice':{MonthlyLimitNotice:'LimitNotice'},'../components/money-review':{MoneyReview:'Money'},
};
// Monthly limit form: one confirmation popup, Saved message, guarded router and the discard guard.
Object.assign(mocks,{'../hooks/limit-warnings':{shownAfter:(shown,keys)=>keys,warningAfter:()=>null},'./confirm-popup':{ConfirmPopup:'ConfirmPopup'},'./saved-toast':{showSavedMessage:text=>toasts.push(text)},
 '../hooks/use-safe-router':{useSafeRouter:()=>({back(){},replace(){},push(){}})},'../hooks/use-discard-guard':{useDiscardGuard:(dirty,options)=>{guard={dirty,options};return{discardPopup:null,allowLeave(){}};}}});
function component(path,name){const module={exports:{}};const code=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;vm.runInThisContext('(function(require,module,exports){'+code+'})')(id=>{assert(id in mocks,`Missing module mock: ${id}`);return mocks[id];},module,module.exports);return (...args)=>{cursor=0;return module.exports[name](...args);};}
const nodes=tree=>Array.isArray(tree)?tree.flatMap(nodes):tree&&typeof tree==='object'?[tree,...nodes(tree.props?.children),...nodes(tree.props?.footer)]:[];
const monthlyForm=component('src/components/monthly-limit-form.tsx','MonthlyLimitForm');
let tree=monthlyForm({month:'2026-12',initial:null,sourceError:'',sourceLoading:false,retry(){}});
const setting=nodes(tree).find(node=>node.type==='Switch');
assert(!nodes(tree.props.header).some(node=>node.props?.accessibilityLabel==='Delete spending limit'),'No delete control before a limit exists');
assert(setting,'Monthly Spending Limit screen has a visible show/hide switch');
assert.equal(setting.props.value,false,'The card is hidden by default');
assert.equal(setting.props.accessibilityRole,'switch');
assert.equal(setting.props.accessibilityLabel,'Show on expense form');
assert.deepEqual(setting.props.trackColor,{false:colors.track,true:colors.accent});
 assert(nodes(tree).some(node=>node.type==='Text'&&String(node.props.children).toLowerCase().includes('limit for its date')),'The helper copy makes the app-wide scope obvious from a month-specific screen');
(async()=>{
 const entry=component('src/components/entry-form.tsx','EntryFields');
 const ledger={data:ledgerData,balances:{wallets:[]},loading:false,error:'',reload:async()=>{}};
 slots=[];cursor=0;
 let form=entry({ledger,start:{type:'expense'}});
 assert(!nodes(form).some(node=>node.type==='LimitNotice'),'Expense form omits the card by default');
 // The switch is part of the form: toggling saves nothing; Save writes it together with the limit.
 {const props={month:'2026-12',initial:null,sourceError:'',sourceLoading:false,retry(){}};
  slots=[];let draft=monthlyForm(props);assert.equal(guard.dirty,false,'An untouched form leaves without asking');
  nodes(draft).find(node=>node.type==='Switch').props.onValueChange(true);
  assert.deepEqual(writes,[],'Toggling alone saves nothing');
  draft=monthlyForm(props);assert.equal(nodes(draft).find(node=>node.type==='Switch').props.value,true,'The switch shows the unsaved choice');
  assert.equal(guard.dirty,true,'A changed switch counts as a change for the discard guard');
  nodes(draft).find(node=>node.type==='AmountCard').props.onChangeText('25');draft=monthlyForm(props);
  nodes(draft).find(node=>node.props?.title==='Save Limit').props.onPress();await new Promise(r=>setImmediate(r));
  assert.deepEqual(writes,[{showMonthlyLimitOnExpense:true}],'Save writes the switch');
  assert.deepEqual(limitSaves,[['2026-12',2500,null]],'and the limit, together');
  assert.equal(toasts.at(-1),'Monthly limit saved.');limitSaves=[];}
 preferences.showMonthlyLimitOnExpense=true;slots=[];cursor=0;form=entry({ledger,start:{type:'expense'}});
 assert(nodes(form).some(node=>node.type==='LimitNotice'),'Expense form shows the card when enabled');
 slots=[];cursor=0;form=entry({ledger,start:{type:'income'}});
 assert(!nodes(form).some(node=>node.type==='LimitNotice'),'Income form remains free of the expense limit card');
 slots=[];dark=true;colors={accent:'#D8AD8D',track:'#685348',selected:'#49382E',switchThumb:'#F8F1E9',muted:'#D6C6B9'};tree=monthlyForm({month:'2026-12',initial:0,sourceError:'',sourceLoading:false,retry(){}});
 const darkSetting=nodes(tree).find(node=>node.type==='Switch');
 assert.deepEqual(darkSetting.props.trackColor,{false:colors.track,true:colors.accent},'Switch colors use shared semantic tokens in dark mode too');
 assert.equal(darkSetting.props.thumbColor,colors.switchThumb,'Dark mode thumb uses the shared switch token');
 saved=false;const oldValue=preferences.showMonthlyLimitOnExpense;darkSetting.props.onValueChange(false);
 tree=monthlyForm({month:'2026-12',initial:0,sourceError:'',sourceLoading:false,retry(){}});
 nodes(tree).find(node=>node.props?.title==='Save Limit').props.onPress();await new Promise(r=>setImmediate(r));
 assert.equal(preferences.showMonthlyLimitOnExpense,oldValue,'Failed preference writes do not change the saved switch value');
 assert.deepEqual(limitSaves,[],'A failed switch save saves nothing else either');
 tree=monthlyForm({month:'2026-12',initial:0,sourceError:'',sourceLoading:false,retry(){}});
 assert(nodes(tree).some(node=>node.type==='Text'&&node.props.accessibilityLiveRegion==='polite'&&String(node.props.children).includes('Nothing was saved')),'A failed switch save gives accessible feedback and says nothing was saved');
 const deleteAction=nodes(tree.props.header).find(node=>node.props?.accessibilityLabel==='Delete spending limit');
 assert(deleteAction);
 deleteAction.props.onPress();
 assert.deepEqual(deletions, []);
 tree=monthlyForm({month:'2026-12',initial:0,sourceError:'',sourceLoading:false,retry(){}});
 const confirm=nodes(tree).find(node=>node.type==='ConfirmPopup');
 assert(confirm,'Delete asks in the shared confirmation popup, not a full-screen step');
 assert.deepEqual([confirm.props.confirmLabel,confirm.props.keepLabel],['Delete Limit','Keep Limit']);
 assert(confirm.props.message.includes('also removes any category limits'));
 assert.equal(confirm.props.error,'','Opening the popup clears an older save error');
 confirm.props.onConfirm();await new Promise(r=>setImmediate(r));
 assert.deepEqual(deletions,[['2026-12',0]],'Confirm can delete a zero limit');
 assert.equal(toasts.at(-1),'Monthly limit deleted.');
 await checkSaveLock();
 checkExpensePreview();
 console.log('Monthly limit visibility UI checks passed: default hidden, accessible all-months switch saved with the form, expense-only card, both theme tokens and failed-save preservation. Native rendering not covered.');
})().catch(error=>{console.error(error);process.exitCode=1;});

async function checkSaveLock() {
  const flush = () => new Promise(resolve => setImmediate(resolve));
  const props = initial => ({ month: '2026-12', initial, sourceError: '', sourceLoading: false, retry() {} });
  const pressSave = async tree => { nodes(tree.props.footer).find(node => node.props?.title === 'Save Limit').props.onPress(); await flush(); };
  // A new limit (no limit when the form opened) saves with expected null.
  slots = []; limitSaves = [];
  let tree = monthlyForm(props(null));
  nodes(tree).find(node => node.type === 'AmountCard').props.onChangeText('25');
  tree = monthlyForm(props(null));
  await pressSave(tree);
  assert.deepEqual(limitSaves, [['2026-12', 2500, null]], 'A new limit saves with expected null');
  // An existing limit saves with the value the form loaded.
  slots = []; limitSaves = [];
  tree = monthlyForm(props(5000));
  await pressSave(tree);
  assert.deepEqual(limitSaves, [['2026-12', 500000, 5000]], 'Saving passes the limit the form loaded');
  // A focus refresh that changes `initial` must not move the lock to the new value under a stale draft.
  slots = []; limitSaves = [];
  monthlyForm(props(5000));
  tree = monthlyForm(props(7000));
  await pressSave(tree);
  assert.deepEqual(limitSaves, [['2026-12', 500000, 5000]], 'The lock keeps the value the draft started from, not a refreshed one');
  // The storage rejection reaches the user through the existing save error.
  slots = []; limitSaves = []; limitSaveFailure = 'This limit changed. Reopen it before saving.';
  tree = monthlyForm(props(5000));
  await pressSave(tree);
  tree = monthlyForm(props(5000));
  assert(nodes(tree).some(node => node.type === 'Text' && node.props.children === limitSaveFailure), 'A stale save shows the changed-limit error on the form');
  limitSaveFailure = ''; saveError = ''; slots = [];
  console.log('Monthly limit save lock UI checks passed: expected value from the loaded limit, null for a new limit, stable across refresh, error shown.');
}

function checkExpensePreview() {
  const load = require('./load-typescript.cjs').createLoader();
  const trip = { id: 'trip', title: 'Trip', startDate: '2026-12-05', endDate: '2026-12-06', limitCentavos: 10000 };
  const original = { type: 'expense', date: trip.startDate, amountCentavos: 3000 };
  let customReadError = '';
  mocks['../hooks/use-budget-periods'] = { useBudgetPeriods: () => ({ periods: [trip], loading: false, error: customReadError }) };
  mocks['../hooks/use-monthly-limit'] = { useMonthlyLimit: () => ({ loading: false, error: '', value: 50000 }) };
  for (const name of ['budget-periods', 'money', 'ledger', 'display-date']) mocks['../lib/' + name] = load('src/lib/' + name + '.ts');
  mocks['../hooks/use-spending-limits'] = { useSpendingLimits: () => ({ rules: [], loading: false, error: '' }) };
  mocks['../lib/spending-limits'] = load('src/lib/spending-limits.ts');
  const renderPreview = component('src/components/expense-limit-preview.tsx', 'ExpenseLimitPreview');
  const expenseData = { ...ledgerData, transactions: [original] };
  const previewText = (date, amount) => {
    slots = [];
    return nodes(renderPreview({ date, amount, data: expenseData, original })).find(node => node.type === 'Text')?.props.children;
  };
  assert.match(previewText(trip.endDate, 4000), /60\.00 Left to Spend after this expense/);
  assert.match(previewText(trip.startDate, null), /70\.00 Left to Spend/);
  assert.match(previewText('2026-12-07', 4000), /460\.00 Left to Spend after this expense/);
  slots = [];
  const bar = nodes(renderPreview({ date: trip.endDate, amount: 4000, data: expenseData, original })).find(node => node.type === 'SewnBar');
  assert.deepEqual([bar.props.value, bar.props.whole], [4000, 10000], 'The sewn bar shows the share of the limit used after this expense');
  const renderReviewRow = component('src/components/expense-limit-preview.tsx', 'ExpenseLimitReviewRow');
  slots = [];
  const row = renderReviewRow({ date: trip.endDate, amount: 4000, data: expenseData, original, renderRow: (label, before, after) => ({ label, before, after }) });
  assert.deepEqual(row.props.children, { label: 'Trip', before: '₱100.00', after: '₱60.00 left' }, 'Review shows the limit room before → after, without the edited expense counted twice');
  slots = [];
  assert.deepEqual(renderReviewRow({ date: trip.endDate, amount: 12000, data: expenseData, renderRow: (label, before, after) => ({ label, before, after }) }).props.children, { label: 'Trip', before: '₱70.00', after: '₱50.00 over' }, 'An expense past the limit reads as over');
  customReadError = 'Could not load custom plans';
  assert.equal(previewText(trip.endDate, 4000), undefined);
  console.log('Expense limit preview checks passed: inclusive custom dates, edit replacement, monthly fallback and silent read failure.');
}
