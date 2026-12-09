const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {createLoader}=require('./load-typescript.cjs'),load=createLoader();
let state={data:{wallets:[],transactions:[],transfers:[],changes:[]},loading:false,error:'',reload:async()=>{}};
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
const mocks={react:{useState:initial=>[typeof initial==='function'?initial():initial,()=>{}]},'react/jsx-runtime':jsx,'react-native':{Text:'Text',View:'View'},'expo-router':{router:{push(){}}},
 '@/components/bulsa-screen':{BulsaScreen:'Screen'},'@/components/bulsa-button':{BulsaButton:'Button'},'@/components/bulsa-form':{Field:'Field',ReadState:'ReadState',useUI:()=>({})},
 '@/components/category-budget-panel':{CategoryBudgetPanel:'CategoryPanel'},'@/components/period-summary':{PeriodSummary:'PeriodSummary'},'@/components/savings-preview':{SavingsPreview:'Savings'},'@/components/monthly-limit-history':{MonthlyLimitHistory:'History'},'@/components/monthly-limit-notice':{MonthlyLimitNotice:'Limit'},
 '@/hooks/use-ledger':{useLedger:()=>state},'@/lib/ledger':load('src/lib/ledger.ts'),'@/lib/validation':{localDate:()=> '2026-11-12'},'@/lib/display-date':load('src/lib/display-date.ts'),'@/lib/activity':load('src/lib/activity.ts'),
};
mocks['@/components/month-picker'] = {MonthPicker:'MonthPicker'};
mocks['@/components/budget-plans']={BudgetPlans:'BudgetPlans'};
const result={exports:{}};const code=ts.transpileModule(fs.readFileSync('src/app/(tabs)/budgets.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+code+'})')(name=>mocks[name]??require(name),result,result.exports);
// Budgets passes cards through slot props (monthly, categories), so walk those too.
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children),...nodes(t.props?.monthly),...nodes(t.props?.categories)]:[];
const render=()=>nodes(result.exports.default());
assert(render().some(n=>n.type==='CategoryPanel'));
state={...state,error:'Read failed'};assert(!render().some(n=>n.type==='CategoryPanel'),'Do not show category spending as current when source ledger refresh failed');assert(render().some(n=>n.type==='ReadState'&&n.props.error==='Read failed'));
// User choice (2026-12-09): a refresh keeps the current screen so open rows stay open.
state={...state,error:'',loading:true};assert(render().some(n=>n.type==='CategoryPanel'),'A refresh keeps the current Budgets content');
const loadedData=state.data;state={...state,data:null};assert(render().some(n=>n.type==='ReadState'&&n.props.loading),'First read still shows Reading');state={...state,data:loadedData,loading:false};
console.log('Budgets boundary checks passed: source loading/errors do not show stale category spending as current. Native rendering not covered.');
const pushes=[];
let limitState={value:null,loading:false,error:'',reload:async()=>{}};
const componentMocks={
 react:{useState:initial=>[typeof initial==='function'?initial():initial,()=>{}]},
 'react/jsx-runtime':jsx,
 'react-native':{Text:'Text',View:'View',Pressable:'Pressable'},
 'expo-router':{useRouter:()=>({push:route=>pushes.push(route)})},
 '../hooks/use-monthly-limit':{useMonthlyLimit:()=>limitState},
 '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{accent:'#8A533A',warning:'#984F40',track:'#EADFD5'}})},
 '../lib/money':load('src/lib/money.ts'),
 '../lib/display-date':load('src/lib/display-date.ts'),
 '../lib/validation':{localDate:()=> '2026-11-15'},
 './bulsa-button':{BulsaButton:'Button'},
 './bulsa-form':{useUI:()=>({}),ReadState:'ReadState'},
 './manage-row':{ManageRow:'ManageRow'},
};
function component(path,name,props){
 const module={exports:{}};
 const output=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 vm.runInThisContext('(function(require,module,exports){'+output+'})')(key=>componentMocks[key]??require(key),module,module.exports);
 return module.exports[name](props);
}
function texts(tree){
 if(Array.isArray(tree)) return tree.map(texts).join('');
 if(tree&&typeof tree==='object') return texts(tree.props?.children);
 return typeof tree==='string'||typeof tree==='number'?String(tree):'';
}
const notice=props=>component('src/components/monthly-limit-notice.tsx','MonthlyLimitNotice',{month:'2026-12',spent:180000,budgetSummary:true,...props});
assert(texts(notice()).includes('₱1,800.00 spent so far'));
assert(texts(notice()).includes('No monthly limit'));
nodes(notice()).find(n=>n.props?.title==='Set a spending limit').props.onPress();
assert.equal(pushes.pop(),'/spending-limit');
assert(nodes(notice()).some(n=>n.type==='Button'&&n.props.title==='Set a spending limit'&&!n.props.secondary));
for(const [value,spent,expected] of [[500000,180000,'₱3,200.00 left'],[0,0,'At Your Limit'],[0,100,'₱1.00 Over Limit'],[500000,500000,'At Your Limit']]){
 limitState={...limitState,value};
 assert(texts(notice({spent})).includes(expected));
}
nodes(notice()).find(n=>n.type==='Button').props.onPress();
assert.deepEqual(pushes.pop(),{pathname:'/monthly-limit',params:{month:'2026-12'}});
limitState={...limitState,loading:true};
assert(!texts(notice()).includes('Over Limit'));
assert(!nodes(notice()).some(n=>n.type==='Button'));
limitState={...limitState,loading:false,error:'Read failed'};
assert(texts(notice()).includes('Read failed'));
assert(!texts(notice()).includes('spent of'));
limitState={value:500000,loading:false,error:'',reload:async()=>{}};
assert(texts(notice({compact:true})).includes('Left to Spend'));
assert(nodes(notice({hideSetup:true})).some(n=>n.props?.title==='Edit Monthly Limit'),'hideSetup only hides first-time setup');
limitState={...limitState,value:null};assert(!nodes(notice({hideSetup:true})).some(n=>n.type==='Button'),'Nested monthly view has no second setup button');
limitState={...limitState,value:500000};
const picker=(value,compact=true,allowAll=false)=>component('src/components/month-picker.tsx','MonthPicker',{value,compact,allowAll,onChange:value=>pushes.push(value)});
assert(!nodes(picker('2026-11')).some(n=>n.props?.title==='Back to This Month'));
const december=picker('2026-12');
assert(nodes(december).some(n=>n.props?.accessibilityLabel==='Choose Month, December 2026'));
nodes(december).find(n=>n.props?.title==='Back to This Month').props.onPress();
assert.equal(pushes.pop(),'2026-11');
assert(nodes(picker('',false,true)).some(n=>n.props?.title==='All Months'));
console.log('Batch 1 summary and month navigation checks passed.');
let historySlots=[],historyCursor=0;
componentMocks.react={
 useState(initial){const i=historyCursor++;if(!(i in historySlots))historySlots[i]=typeof initial==='function'?initial():initial;return [historySlots[i],v=>historySlots[i]=typeof v==='function'?v(historySlots[i]):v];},
 useRef:value=>({current:value}),useCallback:fn=>fn,
};
componentMocks['expo-router'].useFocusEffect=()=>{};
componentMocks['../storage/budgets']={getMonthlyLimits:async()=>[]};
const history=()=>{historyCursor=0;return component('src/components/monthly-limit-history.tsx','MonthlyLimitHistory',{});};
historySlots=[false,[],false,''];
assert.equal(history(),null,'Empty history has no competing action');
historySlots=[false,[{month:'2026-10',limitCentavos:10000}],false,''];
let h=history();
assert(!texts(h).includes('October 2026'),'Saved rows stay collapsed initially');
nodes(h).find(n=>n.props?.title==='Monthly Limit History').props.onPress();
h=history();
nodes(h).find(n=>n.props?.title==='Edit October 2026').props.onPress();
assert.deepEqual(pushes.pop(),{pathname:'/monthly-limit',params:{month:'2026-10'}});
historySlots=[true,historySlots[1],false,'History read failed'];
assert.equal(history().type,'ReadState','Failed refresh hides stale history');
componentMocks['../hooks/use-bulsa-theme']={useBulsaTheme:()=>({colors:{}})};
componentMocks['./savings-deadline']={SavingsDeadline:'Deadline'};
let savings={data:{goals:[],contributions:[]},loading:false,error:'',reload:async()=>{}};
componentMocks['../hooks/use-savings']={useSavings:()=>savings};
componentMocks['../lib/savings-summary']=load('src/lib/savings-summary.ts');
componentMocks['./savings-progress']={SavingsProgress:'SavingsProgress'};
// Budgets shows Savings as one Manage row that opens setup or the Savings screen.
const savingsLink=()=>component('src/components/savings-preview.tsx','SavingsPreview',{row:true});
let link=savingsLink();assert.equal(link.props.summary,'Set a Goal');link.props.onPress();assert.equal(pushes.pop(),'/savings-goal');
savings.data.goals=[{id:'main',title:'Trip',targetCentavos:10000}];
link=savingsLink();assert.equal(link.props.title,'Savings Goals');link.props.onPress();assert.equal(pushes.pop(),'/savings');
savings.error='Read failed';assert.equal(savingsLink().type,'ReadState');
componentMocks.react.useMemo=fn=>fn();
let categoryState={plan:{limitCentavos:10000,allocations:[]},loading:false,error:'',reload:async()=>{}};
componentMocks['../hooks/use-category-plan']={useCategoryPlan:()=>categoryState};
componentMocks['../lib/category-budgets']=load('src/lib/category-budgets.ts');
componentMocks['./monthly-limit-notice']={SpendingProgress:'Progress'};
const panel=()=>component('src/components/category-budget-panel.tsx','CategoryBudgetPanel',{data:{transactions:[],wallets:[],changes:[],transfers:[]},month:'2026-12'});
let c=panel(),cn=nodes(c);
assert(cn.findIndex(n=>n.props?.title==='Set Category Limits')<cn.findIndex(n=>n.props?.children==='Everything Else'));
cn.find(n=>n.props?.title==='Set Category Limits').props.onPress();
assert.deepEqual(pushes.pop(),{pathname:'/category-limits',params:{month:'2026-12'}});
categoryState.plan.allocations=[{category:'Food',limitCentavos:6000}];
assert(nodes(panel()).some(n=>n.props?.title==='Edit Category Limits'));
categoryState.error='Read failed';assert(!nodes(panel()).some(n=>n.type==='Button'));
console.log('Batch 2 passed: history visibility/expansion/error, category action placement and Savings destinations.');

let categoryScans=0;
const realCategorySummary=componentMocks['../lib/category-budgets'].categoryBudgetSummary;
componentMocks['../lib/category-budgets']={categoryBudgetSummary(...args){categoryScans++;return realCategorySummary(...args);}};
categoryState.error='';categoryState.loading=true;panel();assert.equal(categoryScans,0,'Do not calculate hidden stale category results while loading a month');
categoryState.loading=false;panel();assert.equal(categoryScans,1,'Loaded category results still calculate');

// Budgets redesign (docs/changes.md): Manage rows keep every destination reachable.
savings.error='';savings.data.goals=[];
let savingsRow=component('src/components/savings-preview.tsx','SavingsPreview',{row:true});
assert.equal(savingsRow.props.title,'Savings Goals');assert.equal(savingsRow.props.summary,'Set a Goal');
savingsRow.props.onPress();assert.equal(pushes.pop(),'/savings-goal');
savings.data.goals=[{id:'main',title:'Trip',targetCentavos:10000}];
savingsRow=component('src/components/savings-preview.tsx','SavingsPreview',{row:true});
assert.equal(savingsRow.props.summary,'₱0.00 of ₱100.00');savingsRow.props.onPress();assert.equal(pushes.pop(),'/savings');
const collapsedPanel=()=>component('src/components/category-budget-panel.tsx','CategoryBudgetPanel',{data:{transactions:[],wallets:[],changes:[],transfers:[]},month:'2026-12',collapsedInitially:true});
const categoryRow=nodes(collapsedPanel()).find(n=>n.type==='ManageRow');
assert.equal(categoryRow.props.title,'Category Limits');assert.equal(categoryRow.props.summary,'1 Set');
assert(!nodes(collapsedPanel()).some(n=>n.props?.title==='Edit Category Limits'),'Collapsed category row hides its actions');
componentMocks['../hooks/use-bulsa-theme']={useBulsaTheme:()=>({colors:{accent:'#8A533A'}})};
const manageRow=props=>component('src/components/manage-row.tsx','ManageRow',{onPress(){},...props});
let row=manageRow({title:'Spending Plans',summary:'Monthly Plan',expanded:false,children:'hidden'});
const pressable=nodes(row).find(n=>n.type==='Pressable');
assert.equal(pressable.props.accessibilityLabel,'Spending Plans, Monthly Plan');
assert.equal(pressable.props.accessibilityState.expanded,false);
assert(!texts(row).includes('hidden'),'Collapsed rows do not render their content');
row=manageRow({title:'Savings Goals'});
assert(!('expanded' in nodes(row).find(n=>n.type==='Pressable').props.accessibilityState),'Navigation rows do not announce an expanded state');
assert(texts(manageRow({title:'History',expanded:true,children:'shown'})).includes('shown'));
console.log('Budgets redesign rows passed: savings and category summaries, collapsed content and row accessibility.');

// Spending Limits row starts open when saved limits exist, closed (but present) when none.
let ruleState={rules:[],loaded:true,loading:false,error:'',reload(){}};
componentMocks.react={useState:initial=>[typeof initial==='function'?initial():initial,()=>{}]};
componentMocks['../hooks/use-spending-limits']={useSpendingLimits:()=>ruleState};
componentMocks['../hooks/use-current-date']={useCurrentDate:()=> '2026-12-08'};
componentMocks['../lib/budget-periods']=load('src/lib/budget-periods.ts');
componentMocks['../lib/spending-limits']=load('src/lib/spending-limits.ts');
const limitsRow=(periods=[])=>nodes(component('src/components/spending-limits-panel.tsx','SpendingLimitsPanel',{data:{transactions:[],wallets:[],changes:[],transfers:[]},periods,status:()=> 'status',manage:null})).find(n=>n.type==='ManageRow'&&n.props.title==='Spending Limits');
assert.equal(limitsRow().props.expanded,false,'No saved limits: row stays closed');
ruleState={...ruleState,rules:[{id:'old',cadence:'Custom',limitCentavos:1000,startDate:'2026-11-01',endDate:'2026-11-02',allocations:'[]'}]};
assert.equal(limitsRow().props.expanded,true,'Saved limits: row opens by default');
assert(nodes(limitsRow()).some(n=>n.props?.title==='New Spending Limit'));
// QA 1.2.5: without older plans the Spending Plans row is hidden, so the Custom Dates shortcut sits in this row.
const customShortcut=nodes(limitsRow()).find(n=>n.props?.title==='New Plan for Custom Dates');
assert(customShortcut?.props.secondary,'No older plans: Spending Limits row offers a secondary Custom Dates shortcut');
customShortcut.props.onPress();
assert.deepEqual(pushes.pop(),{pathname:'/spending-limit',params:{cadence:'Custom'}},'The shortcut opens the limit steps with Custom Dates picked');
assert(!nodes(limitsRow([{id:'plan',title:'Trip',startDate:'2026-12-01',endDate:'2026-12-31',limitCentavos:1000}])).some(n=>n.props?.title==='New Plan for Custom Dates'),'With older plans the Spending Plans row keeps the only shortcut');
ruleState={...ruleState,loading:true};assert(limitsRow(),'Refreshing limits keeps the row on screen');
ruleState={...ruleState,loaded:false};assert(!limitsRow(),'Before the first read the panel shows Reading instead');
ruleState={...ruleState,loaded:true,loading:false};
// Same-month refresh keeps the monthly figures; a new month shows Reading.
limitState={value:500000,loading:true,error:'',reload:async()=>{},resolvedMonth:'2026-12'};
assert(texts(notice({spent:0})).includes('left in your monthly plan'),'Same-month refresh keeps figures');
limitState={...limitState,resolvedMonth:'2026-11'};
assert(texts(notice({spent:0})).includes('Reading monthly limit'),'Switching month shows Reading, never the old month');
console.log('Spending Limits row default passed: open with saved limits, closed without.');
console.log('Refresh behavior passed: content and rows stay during refresh; first read, new month and errors still show Reading or the error.');
