const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {createLoader}=require('./load-typescript.cjs'),load=createLoader();
let state={data:{wallets:[],transactions:[],transfers:[],changes:[]},loading:false,error:'',reload:async()=>{}};
let today='2026-11-12';
// Amounts drawn by MoneyText count as text here.
const element=(type,props,key)=>type==='RealMoney'||type==='ReviewAmount'?{type:'Text',props:{children:(props.sign??'')+require('./load-typescript.cjs').createLoader()('src/lib/money.ts').formatCentavos(props.centavos)},key}:{type,props,key};
const jsx={jsx:element,jsxs:element};
const mocks={react:{useState:initial=>[typeof initial==='function'?initial():initial,()=>{}]},'@/components/budget-patches':{BudgetPatches:'BudgetPatches'},'react/jsx-runtime':jsx,'react-native':{Text:'Text',View:'View'},'expo-router':{router:{push(){}}},
 '@/components/bulsa-screen':{BulsaScreen:'Screen'},'@/components/bulsa-button':{BulsaButton:'Button'},'@/components/bulsa-form':{Field:'Field',ReadState:'ReadState',useUI:()=>({})},
 '@/components/category-budget-panel':{CategoryBudgetPanel:'CategoryPanel'},'@/components/period-summary':{PeriodSummary:'PeriodSummary'},'@/components/budget-rows':{AlkansyaTile:'Savings',BillsTile:'Bills',SahodTile:'Sahod',WarningsManageRow:'Warnings'},'@/components/monthly-limit-history':{MonthlyLimitHistory:'History'},'@/components/monthly-limit-notice':{MonthlyLimitNotice:'Limit'},
 '@/components/manage-row':{LimitsSection:'LimitsSection',TileGrid:'TileGrid'},
 '@/hooks/use-ledger':{useLedger:()=>state},'@/lib/ledger':load('src/lib/ledger.ts'),'@/constants/type':load('src/constants/type.ts'),'@/hooks/use-bulsa-theme':{useBulsaLook:()=>({colors:{}})},'@/hooks/use-current-date':{useCurrentDate:()=>today},'@/lib/display-date':load('src/lib/display-date.ts'),'@/lib/activity':load('src/lib/activity.ts'),
};
mocks['@/components/month-picker'] = {MonthPicker:'MonthPicker'};
mocks['@/components/budget-plans']={BudgetPlans:'BudgetPlans'};
const result={exports:{}};const code=ts.transpileModule(fs.readFileSync('src/app/(tabs)/budgets.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+code+'})')(name=>mocks[name]??require(name),result,result.exports);
// Budgets passes cards through slot props (monthly, picker, rows, tiles, categories(tile)), so walk those too.
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children),...nodes(t.props?.monthly),...nodes(t.props?.picker),...nodes(t.props?.rows),...nodes(t.props?.tiles),...nodes(t.props?.above),...nodes(t.props?.monthCategories),...nodes(t.props?.footer),...nodes(typeof t.props?.categories==='function'?t.props.categories(true):t.props?.categories)]:[];
const render=()=>nodes(result.exports.default());
assert(render().some(n=>n.type==='CategoryPanel'));
assert.equal(render().find(n=>n.type==='CategoryPanel').props.tile,true,'Category limits are a tile unless an active limit takes it');
assert(render().some(n=>n.type==='Sahod')&&render().some(n=>n.type==='Bills'),'Until sahod and Bills are in Budgets');
assert(render().some(n=>n.type==='Limit'&&n.props.picker?.type==='MonthPicker'),'The month line holds the month picker');
const shownMonth=()=>render().find(n=>n.type==='Limit').props.month;assert.equal(shownMonth(),'2026-11');
today='2026-12-01';assert.equal(shownMonth(),'2026-12','Budgets follows into a new month while open');today='2026-11-12';
state={...state,error:'Read failed'};assert(!render().some(n=>n.type==='CategoryPanel'),'Do not show category spending as current when source ledger refresh failed');assert(render().some(n=>n.type==='ReadState'&&n.props.error==='Read failed'));
assert(render().some(n=>n.type==='Savings')&&render().some(n=>n.type==='Bills')&&render().some(n=>n.type==='History'),'A failed ledger read keeps Bills, Alkansya and History reachable');
// User choice (2026-12-09): a refresh keeps the current screen so open rows stay open.
state={...state,error:'',loading:true};assert(render().some(n=>n.type==='CategoryPanel'),'A refresh keeps the current Budgets content');
const loadedData=state.data;state={...state,data:null};assert(render().some(n=>n.type==='ReadState'&&n.props.loading),'First read still shows Reading');state={...state,data:loadedData,loading:false};
console.log('Budgets boundary checks passed: source loading/errors do not show stale category spending as current. Native rendering not covered.');
const pushes=[];
let limitState={value:null,loading:false,error:'',reload:async()=>{}};
const componentMocks={'../services/feedback':{withInteractionSound:action=>action,interactionSound() {}},
 react:{useState:initial=>[typeof initial==='function'?initial():initial,()=>{}]},
 'react/jsx-runtime':jsx,
 'react-native':{Text:'Text',View:'View',Pressable:'Pressable',useWindowDimensions:()=>({width:390,fontScale:1})},
 'expo-router':{useRouter:()=>({push:route=>pushes.push(route)})},
 '../hooks/use-safe-router':{useSafeRouter:()=>({push:route=>pushes.push(route)})},
 '../hooks/use-monthly-limit':{useMonthlyLimit:()=>limitState},
 '../hooks/use-current-date':{useCurrentDate:()=> '2026-11-15'},
 '../constants/type':require('./load-typescript.cjs').createLoader()('src/constants/type.ts'),
 '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{accent:'#8A533A',warning:'#984F40',track:'#EADFD5'}}),useBulsaLook:()=>({colors:{accent:'#8A533A',warning:'#984F40',track:'#EADFD5'}})},
 '../lib/choices':load('src/lib/choices.ts'),'../lib/money':load('src/lib/money.ts'),
 '../lib/display-date':load('src/lib/display-date.ts'),
 '../lib/validation':{localDate:()=> '2026-11-15'},
 './bulsa-button':{BulsaButton:'Button'},
 './bulsa-form':{useUI:()=>({}),ReadState:'ReadState'},
 './bulsa-symbol':{BulsaSymbol:'Icon'},
 '../hooks/use-responsive':{useResponsive:()=>({width:390,fontScale:1,compact:false,screenPadding:24,contentWidth:342})},'./bulsa-ui':{Chip:'Chip',ListRow:'ListRow',IconTile:'IconTile',Icons:{}},
 './flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'./stitches':{SewnBar:'SewnBar'},
 './motion-views':{SegmentHighlight:'SegmentHighlight'},
 './centered-popup':{CenteredPopup:'Popup'},'./limit-amount':{LimitAmount:'LimitAmount',LIMIT_CARD:{}},'../constants/shape':load('src/constants/shape.ts'),
 '../hooks/use-category-icons':{useCategoryIcons:()=>({})},
};
function module(path){
 const result={exports:{}};
 const output=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 vm.runInThisContext('(function(require,module,exports){'+output+'})')(key=>componentMocks[key]??require(key),result,result.exports);
 return result.exports;
}
function component(path,name,props){return module(path)[name](props);}
function texts(tree){
 if(Array.isArray(tree)) return tree.map(texts).join('');
 if(tree?.type?.name==='SpentLine') return texts(tree.type(tree.props)); // the shared line under a bar
 if(tree?.type==='LimitAmount') return load('src/lib/money.ts').formatCentavos(Math.abs(tree.props.remaining))+tree.props.words;
 if(tree&&typeof tree==='object') return texts(tree.props?.children);
 return typeof tree==='string'||typeof tree==='number'?String(tree):'';
}
const notice=props=>component('src/components/monthly-limit-notice.tsx','MonthlyLimitNotice',{month:'2026-12',spent:180000,...props});
// Edit stands at the end of the amount's line (see limit-amount-ui).
const chip=(tree,label)=>{const all=nodes(tree),own=all.find(n=>n.type==='Chip'&&n.props.label===label),action=all.find(n=>n.type==='LimitAmount')?.props.action;return own??(action?.label===label?{props:action}:undefined);};
assert(texts(notice()).includes('₱1,800.00 spent'));
assert(texts(notice()).includes('No monthly limit'));
chip(notice(),'Set').props.onPress();
assert.deepEqual(pushes.pop(),{pathname:'/monthly-limit',params:{month:'2026-12'}},'Set opens the Monthly Limit screen for that month, like Edit');
assert.equal(chip(notice(),'Set').props.kind,'add','No limit yet: the month line offers one add chip');
for(const [value,spent,expected] of [[500000,180000,'₱3,200.00left to spend'],[0,0,'₱0.00at your limit'],[0,100,'₱1.00over limit'],[500000,500000,'₱0.00at your limit']]){
 limitState={...limitState,value};
 assert(texts(notice({spent})).includes(expected));
 assert(texts(notice({spent})).includes(`spent of ${load('src/lib/money.ts').formatCentavos(value)}`),'The month line shows spent of the limit');
}
{const kit=module('src/components/monthly-limit-notice.tsx'),height=tree=>[tree.props.style({pressed:false})].flat()[0].minHeight;
 assert(height(kit.SoftButton({title:'Edit',onPress(){}}))>=48&&height(kit.TextLink({title:'Budgets',onPress(){}}))>=48,'Small Budgets controls keep a 48 dp target');}
chip(notice(),'Edit').props.onPress();
assert.deepEqual(pushes.pop(),{pathname:'/monthly-limit',params:{month:'2026-12'}});
limitState={...limitState,loading:true};
assert(!texts(notice()).includes('Over Limit'));
assert(!nodes(notice()).some(n=>n.type==='Button'||n.type==='Chip'));
limitState={...limitState,loading:false,error:'Read failed'};
assert(texts(notice()).includes('Read failed'));
assert(!texts(notice()).includes('spent of'));
assert(nodes(notice()).some(n=>n.type==='Button'&&n.props.title==='Try Again'));
limitState={value:500000,loading:false,error:'',reload:async()=>{}};
{const home=notice({compact:true});assert(nodes(home).some(n=>n.props?.accessibilityLabel==='₱3,200.00 Left to Spend'),'Overview monthly card announces what is left');assert(texts(home).includes('₱3,200.00left to spend'));assert(texts(home).includes('₱1,800.00 spent of ₱5,000.00'));}
assert(chip(notice({hideSetup:true}),'Edit'),'hideSetup only hides first-time setup');
limitState={...limitState,value:null};assert(!nodes(notice({hideSetup:true})).some(n=>n.type==='Button'||n.type==='Chip'),'No second setup action when hidden');
limitState={...limitState,value:500000};
const picker=(value,compact=true,allowAll=false)=>component('src/components/month-picker.tsx','MonthPicker',{value,compact,allowAll,onChange:value=>pushes.push(value)});
assert(!nodes(picker('2026-11')).some(n=>n.props?.accessibilityLabel==='Back to This Month'));
const december=picker('2026-12');
assert(nodes(december).some(n=>n.props?.accessibilityLabel==='Choose Month, December 2026'));
nodes(december).find(n=>n.props?.accessibilityLabel==='Previous Month').props.onPress();
assert.equal(pushes.pop(),'2026-11');
nodes(december).find(n=>n.props?.accessibilityLabel==='Back to This Month').props.onPress();
assert.equal(pushes.pop(),'2026-11');
assert(nodes(picker('',false,true)).some(n=>n.props?.title==='All Months'));
console.log('Batch 1 summary and month navigation checks passed.');
let historySlots=[],historyCursor=0;
const slotReact={
 useState(initial){const i=historyCursor++;if(!(i in historySlots))historySlots[i]=typeof initial==='function'?initial():initial;return [historySlots[i],v=>historySlots[i]=typeof v==='function'?v(historySlots[i]):v];},
 useRef:value=>({current:value}),useCallback:fn=>fn,
};
componentMocks.react=slotReact;
componentMocks['expo-router'].useFocusEffect=()=>{};
// History reads the shared, preloaded copy of saved monthly limits.
let historyState={data:[],loaded:true,loading:false,error:'',reload:async()=>{}};
componentMocks['../hooks/shared-data']={useSharedResource:()=>historyState};
componentMocks['../hooks/use-monthly-limit']={...componentMocks['../hooks/use-monthly-limit'],monthlyLimitsResource:{}};
componentMocks['./manage-row']={ManageRow:'ManageRow',ManageIcons:{},ManageCard:'ManageCard',LimitsSection:'LimitsSection',TileGrid:'TileGrid',FeatureTile:'FeatureTile',DoorRow:'DoorRow'};
const history=()=>{historyCursor=0;return component('src/components/monthly-limit-history.tsx','MonthlyLimitHistory',{});};
historySlots=[false];historyState={...historyState,data:[]};
assert.equal(history(),null,'Empty history has no competing action');
historySlots=[false];historyState={...historyState,data:[{month:'2026-10',limitCentavos:10000}]};
let h=history();
const historyRow=nodes(h).find(n=>n.type==='ManageRow'&&n.props.title==='History');
assert.equal(historyRow.props.value,'1 month');
assert(!nodes(h).some(n=>n.props?.accessibilityLabel==='Edit October 2026'),'Saved months stay hidden until the row is opened');
historyRow.props.onPress();
h=history();
assert.equal(nodes(h).find(n=>n.type==='Popup').props.plain,true,'History is a white list popup');
assert.equal(nodes(h).find(n=>n.type==='Popup').props.footer.props.title,'Close');
nodes(h).find(n=>n.props?.accessibilityLabel==='Edit October 2026').props.onPress();
assert.deepEqual(pushes.pop(),{pathname:'/monthly-limit',params:{month:'2026-10'}});
assert.equal(historySlots[0],false,'Opening a month closes the popup first');
// The shared hook reports a failed quiet refresh separately (staleError), so saved months stay listed.
assert.equal(nodes(history()).some(n=>n.type==='ManageRow'&&n.props.title==='History'),true,'A refresh keeps the History row');
historySlots=[false];historyState={data:null,loaded:false,loading:false,error:'History read failed',reload:async()=>{}};
assert.equal(history().type,'ReadState','A failed first read shows Try Again');
componentMocks.react={useState:initial=>[typeof initial==='function'?initial():initial,()=>{}]};
componentMocks['../hooks/use-bulsa-theme']={useBulsaTheme:()=>({colors:{}}),useBulsaLook:()=>({colors:{}})};
componentMocks['./savings-deadline']={SavingsDeadline:'Deadline'};
let savings={data:{goals:[],contributions:[]},loading:false,error:'',reload:async()=>{}};
componentMocks['../hooks/use-savings']={useSavings:()=>savings};
componentMocks['../lib/savings-summary']=load('src/lib/savings-summary.ts');
componentMocks['./savings-progress']={SavingsProgress:'SavingsProgress'};
{let hidden=false;componentMocks['react-native']={...componentMocks['react-native'],StyleSheet:{create:styles=>styles}};Object.assign(componentMocks,{'../constants/type':load('src/constants/type.ts'),'../hooks/money-privacy':{HIDDEN_AMOUNT:'₱••••',HIDDEN_LABEL:'Amounts hidden',useMoneyHidden:()=>hidden},'../hooks/use-bills':{useBills:()=>({view:billsNow})},'../hooks/use-payday':{perDayPesos:centavos=>'₱'+centavos/100,usePayday:()=>sahod},'../lib/alkansya':load('src/lib/alkansya.ts'),'../lib/limit-warnings':load('src/lib/limit-warnings.ts'),'../lib/day-names':load('src/lib/day-names.ts'),'../lib/overview':load('src/lib/overview.ts'),'./overview-parts':{DailyIcons:{}}});
 let billsNow=null,sahod={plan:null,loaded:true,view:null};const row=()=>component('src/components/budget-rows.tsx','BillsTile',{}).props,due=[{}];
 assert.equal(row().value,'');billsNow={count:0};assert.equal(row().value,'Add your first');billsNow={count:2,overdue:[],before:due,beforeCentavos:158000,done:[]};assert.deepEqual([row().value,row().warning],['₱1,580 due',false]);billsNow={...billsNow,sahod:'2026-12-15'};assert.equal(row().value,'₱1,580 before sahod');billsNow={...billsNow,sahod:null};
 hidden=true;assert.equal(row().value,'₱1,580 due','The hide switch leaves bills alone');hidden=false;assert.deepEqual([{...billsNow,overdue:due}].map(view=>(billsNow=view,[row().value,row().warning])),[['1 overdue',true]]);
 billsNow={count:2,overdue:[],before:[],done:due};assert.equal(row().value,'All paid');billsNow={...billsNow,done:[]};assert.equal(row().value,'None due');row().onPress();assert.equal(pushes.pop(),'/bills');
 const card=()=>component('src/components/budget-rows.tsx','SahodTile',{}).props,until={state:'counting',days:9,payday:'2026-12-31',countText:'9 days until sahod',showFirst:false,perDayCentavos:13600};
 assert.deepEqual([card().title,card().value],['Until sahod','Set your payday']);card().onPress();assert.equal(pushes.pop(),'/payday-setup');
 sahod={plan:{},loaded:true,view:{waiting:false,until}};assert.equal(card().value,'₱136 a day');card().onPress();assert.equal(pushes.pop(),'/payday');
 sahod.view.until={...until,showFirst:true,perDayCentavos:3800};assert.deepEqual([card().value,card().warning],['Petsa de peligro, ₱38 a day',true]);
 sahod.view={waiting:true,until:{...until,state:'today'}};assert.equal(card().value,'Sahod today. Add it');
 sahod.view={waiting:false,until:{...until,state:'past',countText:'Payday has passed'}};assert.equal(card().value,'Payday has passed');card().onPress();assert.equal(pushes.pop(),'/payday-setup');
 sahod={plan:null,loaded:false,view:null};assert.equal(card().value,'','Nothing is claimed before the payday is read');}
componentMocks['./monthly-limit-notice']={TextLink:'TextLink'};
// Budgets shows Savings as one tile that opens setup or the Savings screen.
const savingsLink=()=>component('src/components/budget-rows.tsx','AlkansyaTile',{});
let link=savingsLink();assert.equal(link.type,'FeatureTile');assert.equal(link.props.value,'Start saving');link.props.onPress();assert.equal(pushes.pop(),'/savings');
savings.data.goals=[{id:'main',title:'Trip',targetCentavos:10000,createdAt:'2026-11-01'}];
link=savingsLink();assert.equal(link.props.title,'Alkansya');assert.equal(link.props.value,'0% full');link.props.onPress();assert.equal(pushes.pop(),'/savings');
savings.error='Read failed';assert.equal(savingsLink().props.value,'Could not load. Try again');{let read=0;savings.reload=async()=>{read++;};savingsLink().props.onPress();assert.deepEqual([read,pushes.length],[1,0],'A tap reads savings again');}
componentMocks.react.useMemo=fn=>fn();
let categoryState={plan:{limitCentavos:10000,allocations:[]},loading:false,error:'',reload:async()=>{},resolved:'2026-12'};
componentMocks['../hooks/use-category-plan']={useCategoryPlan:()=>categoryState};
componentMocks['../lib/category-budgets']=load('src/lib/category-budgets.ts');
let categoryData={transactions:[],wallets:[],changes:[],transfers:[]};
const categoryRow=props=>nodes(component('src/components/category-budget-panel.tsx','CategoryBudgetPanel',{data:categoryData,month:'2026-12',...props})).find(n=>n.type==='ManageRow');
let row=categoryRow();
assert.equal(row.props.title,'Monthly category limits');assert.equal(row.props.value,'Not set');
row.props.onPress();
assert.deepEqual(pushes.pop(),{pathname:'/category-limits',params:{month:'2026-12'}});
const categoryTile=()=>component('src/components/category-budget-panel.tsx','CategoryBudgetPanel',{data:categoryData,month:'2026-12',tile:true});
assert.deepEqual([categoryTile().type,categoryTile().props.title,categoryTile().props.value],['FeatureTile','Category limits','Not set']);
categoryState.plan.allocations=[{category:'Food',limitCentavos:6000}];
assert.equal(categoryRow().props.value,'1 set');
categoryData={...categoryData,transactions:[{id:'e',type:'expense',category:'Food',amountCentavos:6001,date:'2026-12-03'}]};
assert.equal(categoryRow().props.value,'1 over limit','One centavo over a category limit is flagged');
assert.equal(categoryRow().props.warning,true);
categoryData={...categoryData,transactions:[]};
categoryState.error='Read failed';assert.equal(categoryRow().props.value,'Could not load');
categoryState.error='';categoryState.plan={...categoryState.plan,limitCentavos:null};
assert.equal(component('src/components/category-budget-panel.tsx','CategoryBudgetPanel',{data:categoryData,month:'2026-12'}),null,'No monthly limit: no category row');
assert.equal(categoryTile().props.value,'Set a limit first','The tile stays, and says what to do');categoryTile().props.onPress();assert.deepEqual(pushes.pop(),{pathname:'/category-limits',params:{month:'2026-12'}});
categoryState.plan={...categoryState.plan,limitCentavos:10000};
console.log('Batch 2 passed: history popup/error, category row destinations and summaries, Savings destinations.');

let categoryScans=0;
const realCategorySummary=componentMocks['../lib/category-budgets'].categoryBudgetSummary;
componentMocks['../lib/category-budgets']={categoryBudgetSummary(...args){categoryScans++;return realCategorySummary(...args);}};
categoryState.error='';categoryState.loading=true;categoryState.resolved='2026-11';categoryRow();assert.equal(categoryScans,0,'Do not calculate hidden stale category results while loading a month');
assert(!categoryRow(),'A new month shows a busy placeholder, never the old month');
categoryState.loading=false;categoryState.resolved='2026-12';categoryRow();assert.equal(categoryScans,1,'Loaded category results still calculate');

componentMocks['../hooks/use-bulsa-theme']={useBulsaTheme:()=>({colors:{accent:'#8A533A'}}),useBulsaLook:()=>({colors:{accent:'#8A533A'}})};
console.log('Budgets redesign rows passed: savings and category summaries, summaries stay current.');

// Spending limits: one row (list in a popup), New limit always beside the heading.
let ruleState={rules:[],loaded:true,loading:false,error:'',reload(){}};
historySlots=[];componentMocks.react={...slotReact};
componentMocks['../hooks/use-spending-limits']={useSpendingLimits:()=>ruleState};
componentMocks['../hooks/use-current-date']={useCurrentDate:()=> '2026-12-08'};
componentMocks['../hooks/use-category-icons']={useCategoryIcons:()=>({symbolFor:()=>({ios:'tag',android:'sell',web:'sell'})})};
componentMocks['../lib/budget-periods']=load('src/lib/budget-periods.ts');
componentMocks['../lib/spending-limits']=load('src/lib/spending-limits.ts');
const {SpentLine}=module('src/components/monthly-limit-notice.tsx');
componentMocks['./monthly-limit-notice']={SoftButton:'SoftButton',SpendingProgress:'Progress',SpentLine};
componentMocks['./overview-parts']={EndLink:'EndLink'};
componentMocks['./budget-period-card']=module('src/components/budget-period-card.tsx');
const panelModule=module('src/components/spending-limits-panel.tsx');
const ledgerData={transactions:[],wallets:[],changes:[],transfers:[]};
let manageCalls=[];
const panel=(periods=[],data=ledgerData)=>{historyCursor=0;return nodes(panelModule.SpendingLimitsPanel({data,periods,status:'status',tiles:'tiles',monthCategories:'month categories',manage:active=>{manageCalls.push(active);return 'manage';},rows:'rows'}));};
const limitsRow=periods=>panel(periods).find(n=>n.type==='ManageRow'&&n.props.title==='Saved limits');
const newLimit=tree=>tree.find(n=>n.type==='LimitsSection').props.link;
assert.equal(limitsRow().props.value,'None yet');
limitsRow().props.onPress();assert.equal(pushes.pop(),'/spending-limit','No saved limits: the row starts a new one');
assert.equal(newLimit(panel()).props.accessibilityLabel,'New Spending Limit');newLimit(panel()).props.onPress();assert.equal(pushes.pop(),'/spending-limit');
// Custom dates start here too, with or without older plans (the form itself: spending-limit-steps-ui).
newLimit(panel([{id:'plan',title:'Trip',startDate:'2026-12-01',endDate:'2026-12-31',limitCentavos:1000}])).props.onPress();assert.equal(pushes.pop(),'/spending-limit');
ruleState={...ruleState,rules:[{id:'old',cadence:'Custom',limitCentavos:1000,startDate:'2026-11-01',endDate:'2026-11-02',allocations:'[]'}]};
assert.equal(limitsRow().props.value,'1 saved');
assert(!panel().some(n=>n.type==='Popup'),'Saved limits stay in their popup until asked for');
limitsRow().props.onPress();
const limitsPopup=panel().find(n=>n.type==='Popup');assert.equal(limitsPopup.props.plain,true,'Spending limits is a white list popup');assert.equal(limitsPopup.props.footer.props.title,'Close');
const saved=panel().find(n=>n.props?.accessibilityLabel==='Edit Custom limit from 11-01-2026');
assert.equal(saved.props.subtitle,'11-01-2026 – 11-02-2026','Each limit shows its dates under its name');
assert(saved,'Saved limits are listed in the popup');
saved.props.onPress();
assert.deepEqual(pushes.pop(),{pathname:'/spending-limit',params:{id:'old'}});
assert(!panel().some(n=>n.type==='Popup'),'Opening a limit closes the popup first');
assert(!panel().some(n=>n.type==='FeatureTile'),'No active limit: the month keeps the Category limits tile');
assert.equal(manageCalls.at(-1),false,'Without an active limit the month row keeps the plain title');
// An active limit takes the status card and its own Category limits row.
ruleState={...ruleState,rules:[{id:'week',cadence:'Weekly',limitCentavos:50000,startDate:'2026-12-01',endDate:null,allocations:'[]'}]};
let tree=panel();
assert.equal(tree.find(n=>n.type==='ManageRow'&&n.props.title==='Saved limits').props.value,'Weekly, active');
assert(tree.some(n=>n.type===panelModule.SpendingLimitCard),'The active limit is the status card');
assert.equal(manageCalls.at(-1),true,'With an active limit the month row is renamed');
const ruleCategories=tree.find(n=>n.type==='FeatureTile'&&n.props.title==='Category limits');
assert.equal(ruleCategories.props.value,'Not set');
ruleCategories.props.onPress();
assert.deepEqual(pushes.pop(),{pathname:'/spending-limit',params:{id:'week',edit:'categories'}},'No caps yet: open the limit on its categories');
ruleState={...ruleState,rules:[{...ruleState.rules[0],allocations:'[{"category":"Food","limitCentavos":20000}]'}]};
const spentData={...ledgerData,transactions:[{id:'f',type:'expense',category:'Food',amountCentavos:12000,date:'2026-12-08'},{id:'g',type:'expense',category:'Food',amountCentavos:500,date:'2026-11-30'}]};
tree=panel([],spentData);
tree.find(n=>n.type==='FeatureTile'&&n.props.title==='Category limits').props.onPress();
tree=panel([],spentData);
const foodBar=tree.find(n=>n.type==='Popup');assert(foodBar,'Caps open in a popup with their bars');
const rule=nodes(foodBar.props.children).find(n=>n.props?.allocations);
{const half=Math.floor(Number.MAX_SAFE_INTEGER*0.6),huge=['2026-12-07','2026-12-08'].map((date,i)=>({id:'h'+i,type:'expense',category:'Food',amountCentavos:half,date}));
 assert(texts(rule.type({...rule.props,data:{...ledgerData,transactions:huge}})).includes('Could not calculate spending.'),'Spending past the safe range shows a message instead of a crash');}
const bars=nodes(rule.type(rule.props)).filter(n=>n.type==='Progress');
assert.deepEqual(bars.map(b=>[b.props.spent,b.props.limit]),[[12000,20000]],'Only this week counts toward a category cap');
nodes(foodBar.props.footer).find(n=>n.props?.title==='Edit Category Limits').props.onPress();
assert.deepEqual(pushes.pop(),{pathname:'/spending-limit',params:{id:'week',edit:'categories'}});
historySlots=[];
// Status card: remaining, warning when over, spent of, and Edit.
const card=props=>nodes(panelModule.SpendingLimitCard({data:spentData,period:{id:'week',title:'Weekly',startDate:'2026-12-07',endDate:'2026-12-13',limitCentavos:10000},rule:ruleState.rules[0],...props}));
let amount=card().find(n=>n.type==='LimitAmount');
assert.equal(amount.props.remaining,-2000);assert.equal(amount.props.words,'over limit');assert.equal(amount.props.spoken,'₱20.00 Over Limit');
assert.deepEqual([card().find(n=>n.type==='Progress').props.spent,card().find(n=>n.type==='Progress').props.limit],[12000,10000]);
assert(texts(card()).includes('₱120.00 spent of ₱100.00'));
assert(texts(card()).includes('Weekly · Dec 7–13'));
assert.equal(amount.props.action.accessibilityLabel,'Edit Limit');amount.props.action.onPress();
assert.deepEqual(pushes.pop(),{pathname:'/spending-limit',params:{id:'week'}});
ruleState={...ruleState,loading:true};assert(limitsRow(),'Refreshing limits keeps the row on screen');
ruleState={...ruleState,loaded:false};assert(!limitsRow(),'Before the first read the panel shows Reading instead');
{historyCursor=0;const raw=panelModule.SpendingLimitsPanel({data:ledgerData,periods:[],status:'status',tiles:'tiles',manage:()=>'manage',rows:'rows'});assert(JSON.stringify(raw).includes('"rows"')&&JSON.stringify(raw).includes('"tiles"'),'A limits read never hides the tiles and History');}
ruleState={...ruleState,loaded:true,loading:false};
// Same-month refresh keeps the monthly figures; a new month shows Reading.
componentMocks.react={useState:initial=>[typeof initial==='function'?initial():initial,()=>{}]};
componentMocks['../hooks/use-bulsa-theme']={useBulsaTheme:()=>({colors:{}}),useBulsaLook:()=>({colors:{}})};
limitState={value:500000,loading:true,error:'',reload:async()=>{},resolvedMonth:'2026-12'};
assert(texts(notice({spent:0})).includes('₱5,000.00left to spend'),'Same-month refresh keeps figures');
limitState={...limitState,resolvedMonth:'2026-11'};
assert(texts(notice({spent:0})).includes('Reading monthly limit'),'Switching month shows Reading, never the old month');
console.log('Spending limits row passed: popup list, new limit, active card and its category caps.');
console.log('Refresh behavior passed: content and rows stay during refresh; first read, new month and errors still show Reading or the error.');
