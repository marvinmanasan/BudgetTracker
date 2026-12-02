const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
let slots=[],cursor=0,writes=[],saved=true,dark=false;
const preferences={displayName:'',appearance:'light',onboardingComplete:true,showMonthlyLimitOnExpense:false};
let colors={accent:'#8A533A',track:'#EADFD5',selected:'#E9CDB1',switchThumb:'#FFFFFF',muted:'#685A53'};
const theme={get preferences(){return preferences;},get saving(){return false;},save:async patch=>{writes.push(patch);if(saved)Object.assign(preferences,patch);return saved;}};
const react={useCallback:f=>f,useEffect:f=>f(),useMemo:f=>f(),useRef:value=>({current:value}),useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],next=>slots[i]=typeof next==='function'?next(slots[i]):next];}};
const jsx={jsx:(type,props,key)=>({type,props,key}),jsxs:(type,props,key)=>({type,props,key})};
const ledgerData={wallets:[],transactions:[],transfers:[],changes:[]};
const mocks={
 'react':react,'react/jsx-runtime':jsx,
 'react-native':{Text:'Text',View:'View',Pressable:'Pressable',ScrollView:'Scroll',TextInput:'TextInput',Switch:'Switch',AccessibilityInfo:{announceForAccessibility(){}},Alert:{alert(){}},BackHandler:{addEventListener:()=>({remove(){}})},Keyboard:{isVisible:()=>false,dismiss(){} }},
 'expo-router':{useCanGoBack:()=>true,useRouter:()=>({back(){},replace(){},push(){},canGoBack:()=>true}),useFocusEffect(){}},
 './bulsa-screen':{BulsaScreen:'Screen'},'./bulsa-form':{BackButton:'Back',Field:'Field',ReadState:'ReadState',useUI:()=>({})},'./bulsa-button':{BulsaButton:'Button'},
 '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({...theme,dark,colors})},'../hooks/use-ledger':{useLedger:()=>({data:ledgerData,loading:false,error:'',reload:async()=>{}}),useSaveAction:()=>({busy:false,error:'',run:async work=>{await work();return true;}})},
 '../storage/budgets':{setMonthlyLimit:async()=>{}},'../lib/editing':{centavosInput:value=>String(value)},'../lib/form-money':{parseBalance:value=>value===''?null:Number(value)*100,newRecordId:()=> 'entry-test'},
 '../lib/ledger':{monthlyTotals:()=>({expenseCentavos:0,incomeCentavos:0})},'../lib/display-date':{monthName:()=> 'December 2026',displayDate:()=> '12-01-2026',parseDisplayDate:()=> '2026-12-01'},'../lib/money':{formatCentavos:value=>`₱${(value/100).toFixed(2)}`,parseAmountToCentavos:()=>null},
 '../lib/validation':{localDate:()=> '2026-12-01'},'../lib/expense-wallets':{expenseWalletChoices:()=>[],expenseAvailable:()=>0},'../storage/transactions':{saveTransaction:async()=>{},updateTransaction:async()=>{}},
 '../lib/editing':{centavosInput:value=>String(value),transactionDraft:()=>({}),editedTransaction:()=>({}),editPreview:()=>({}),balanceEffectsSignature:()=>''},
 './budget-calendar':{BudgetCalendar:'Calendar'},'./centered-popup':{CenteredPopup:'Popup'},'./category-picker':{CategoryPicker:'Categories'},'./money-review':{MoneyReview:'Money'},'./monthly-limit-notice':{MonthlyLimitNotice:'LimitNotice'},
 '../components/bulsa-screen':{BulsaScreen:'Screen'},'../components/bulsa-button':{BulsaButton:'Button'},'../components/bulsa-form':{BackButton:'Back',Field:'Field',ReadState:'ReadState',useUI:()=>({})},
 '../components/category-picker':{CategoryPicker:'Categories'},'../components/monthly-limit-notice':{MonthlyLimitNotice:'LimitNotice'},'../components/money-review':{MoneyReview:'Money'},
 '../components/bulsa-form':{BackButton:'Back',Field:'Field',ReadState:'ReadState',useUI:()=>({})},'../components/bulsa-screen':{BulsaScreen:'Screen'},'../components/bulsa-button':{BulsaButton:'Button'},
};
function component(path,name){const module={exports:{}};const code=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;vm.runInThisContext('(function(require,module,exports){'+code+'})')(id=>{assert(id in mocks,`Missing module mock: ${id}`);return mocks[id];},module,module.exports);return (...args)=>{cursor=0;return module.exports[name](...args);};}
const nodes=tree=>Array.isArray(tree)?tree.flatMap(nodes):tree&&typeof tree==='object'?[tree,...nodes(tree.props?.children)]:[];
const monthlyForm=component('src/components/monthly-limit-form.tsx','MonthlyLimitForm');
let tree=monthlyForm({month:'2026-12',initial:null,sourceError:'',sourceLoading:false,retry(){}});
const setting=nodes(tree).find(node=>node.type==='Switch');
assert(setting,'Monthly Spending Limit screen has a visible show/hide switch');
assert.equal(setting.props.value,false,'The card is hidden by default');
assert.equal(setting.props.accessibilityRole,'switch');
assert.equal(setting.props.accessibilityLabel,'Show monthly limit on expense form');
assert.deepEqual(setting.props.trackColor,{false:colors.track,true:colors.accent});
 assert(nodes(tree).some(node=>node.type==='Text'&&String(node.props.children).toLowerCase().includes('every month')),'The helper copy makes the app-wide scope obvious from a month-specific screen');
(async()=>{
 const entry=component('src/components/entry-form.tsx','EntryFields');
 const ledger={data:ledgerData,balances:{wallets:[]},loading:false,error:'',reload:async()=>{}};
 slots=[];cursor=0;
 let form=entry({ledger,initialType:'expense'});
 assert(!nodes(form).some(node=>node.type==='LimitNotice'),'Expense form omits the card by default');
 await setting.props.onValueChange(true);
 assert.deepEqual(writes.at(-1),{showMonthlyLimitOnExpense:true},'Toggling saves just this preference, independently of the monthly limit amount');
 preferences.showMonthlyLimitOnExpense=true;slots=[];cursor=0;form=entry({ledger,initialType:'expense'});
 assert(nodes(form).some(node=>node.type==='LimitNotice'),'Expense form shows the card when enabled');
 slots=[];cursor=0;form=entry({ledger,initialType:'income'});
 assert(!nodes(form).some(node=>node.type==='LimitNotice'),'Income form remains free of the expense limit card');
 dark=true;colors={accent:'#D8AD8D',track:'#685348',selected:'#49382E',switchThumb:'#F8F1E9',muted:'#D6C6B9'};tree=monthlyForm({month:'2026-12',initial:0,sourceError:'',sourceLoading:false,retry(){}});
 const darkSetting=nodes(tree).find(node=>node.type==='Switch');
 assert.deepEqual(darkSetting.props.trackColor,{false:colors.track,true:colors.accent},'Switch colors use shared semantic tokens in dark mode too');
 assert.equal(darkSetting.props.thumbColor,colors.switchThumb,'Dark mode thumb uses the shared switch token');
 saved=false;const oldValue=preferences.showMonthlyLimitOnExpense;await darkSetting.props.onValueChange(false);
 assert.equal(preferences.showMonthlyLimitOnExpense,oldValue,'Failed preference writes do not change the saved switch value');
 tree=monthlyForm({month:'2026-12',initial:0,sourceError:'',sourceLoading:false,retry(){}});
 assert(nodes(tree).some(node=>node.type==='Text'&&node.props.accessibilityLiveRegion==='polite'&&String(node.props.children).includes('previous choice is still saved')),'A failed switch save gives scoped, accessible feedback and confirms the previous choice remains');
 console.log('Monthly limit visibility UI checks passed: default hidden, accessible all-months switch, independent save, expense-only card, both theme tokens and failed-save preservation. Native rendering not covered.');
})().catch(error=>{console.error(error);process.exitCode=1;});
