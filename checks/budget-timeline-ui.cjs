const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();
// Amounts drawn by MoneyText count as text here.
const element=(type,props,key)=>type?.standIn?type(props):type==='RealMoney'||type==='ReviewAmount'||type==='MoneyText'?{type:'Text',props:{children:(props.sign??'')+require('./load-typescript.cjs').createLoader()('src/lib/money.ts').formatCentavos(props.centavos)},key}:{type,props,key};
const jsx={jsx:element,jsxs:element};
let slots=[],cursor=0,params={},pushes=[],writes=[],backs=0,toasts=[];
let today='2026-11-20';
const period={id:'p',title:'Payday',startDate:'2026-11-16',endDate:'2026-11-30',limitCentavos:300000};
const ledger={wallets:[],changes:[],transfers:[],transactions:[{id:'e',type:'expense',date:'2026-11-20',amountCentavos:85000}]};
let periodState={loaded:true,periods:[period],loading:false,error:'',reload:async()=>{}};
const mocks = {
 '../services/feedback':{withInteractionSound:action=>action, interactionSound() {}},
 '../constants/type':require('./load-typescript.cjs').createLoader()('src/constants/type.ts'),
 '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{},preferences:{}}),useBulsaLook:()=>({colors:{},preferences:{}})},
 '../components/budget-calendar':{BudgetCalendar:'Calendar'},
 '../components/centered-popup':{CenteredPopup:'Popup'},
 '../hooks/use-current-date':{useCurrentDate:()=>today},
 '../hooks/use-safe-router':{useSafeRouter:()=>({push:x=>pushes.push(x)})},
 '../components/screen-top':{ScreenTop:Object.assign(p=>({type:'Top',props:{disabled:p.disabled,children:[{type:'Back',props:{onPress:p.onBack,disabled:p.disabled,title:p.backLabel}},{type:'Text',props:{children:p.title}},p.children]}}),{standIn:true})},
 '../constants/shape':load('src/constants/shape.ts'),
 '../components/saved-toast':{showSavedMessage:text=>toasts.push(text)},
 react:{useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useCallback:f=>f,useMemo:f=>f(),memo:f=>f,useRef:v=>({current:v})},
 '../hooks/use-responsive':{useResponsive:()=>({width:390,fontScale:1,compact:false,screenPadding:24,contentWidth:342})},'../components/flow-parts':{Divider:'Divider'},'./flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'./stitches':{SewnBar:'SewnBar'},'react/jsx-runtime':jsx,'react-native':{StyleSheet:{create:styles=>styles},Text:'Text',View:'View',Pressable:'Pressable',BackHandler:{addEventListener:()=>({remove(){}})}},
 'expo-router':{useLocalSearchParams:()=>params,useRouter:()=>({push:x=>pushes.push(x),replace:x=>pushes.push(x),setParams:x=>params={...params,...x},back:()=>backs++}),useCanGoBack:()=>true,useFocusEffect(){}},
 '../hooks/use-budget-periods':{useBudgetPeriods:()=>periodState},
 '../hooks/use-ledger':{useLedger:()=>({data:ledger,loading:false,error:'',reload(){}}),useSaveAction:()=>({busy:false,error:'',clearError(){},run:async f=>{await f();return true;}})},
 '../storage/budget-periods':{saveBudgetPeriod:async(...x)=>writes.push(x)},
 '../lib/budget-periods':load('src/lib/budget-periods.ts'),
 '../lib/validation':{localDate:()=> '2026-11-20'},
 '../lib/display-date':load('src/lib/display-date.ts'),
 '../lib/money':load('src/lib/money.ts'),
 '../lib/form-money':{parseBalance:load('src/lib/form-money.ts').parseBalance,newRecordId:()=> 'new'},
 '../lib/editing':load('src/lib/editing.ts'),
};
for(const prefix of ['./','../components/']){
 mocks[prefix+'bulsa-form']={useUI:()=>({}),ReadState:'ReadState',BackButton:'Back',Field:'Field'};
 mocks[prefix+'bulsa-button']={BulsaButton:'Button'};
 mocks[prefix+'bulsa-screen']={BulsaScreen:'Screen'};
 mocks[prefix+'budget-period-card']={BudgetPeriodCard:'Period'};
 mocks[prefix+'monthly-limit-notice']={MonthlyLimitNotice:'Monthly',SpendingProgress:'Progress',SoftButton:'SoftButton',TextLink:'TextLink'};
 mocks[prefix+'bulsa-symbol']={BulsaSymbol:'Icon'};
 mocks[prefix+'bulsa-ui']={Chip:'Chip',ListRow:'ListRow',InfoHint:'InfoHint',AmountCard:'AmountCard',DateChip:'DateChip',IconTile:'IconTile',Icons:{}};
 mocks[prefix+'header-delete-button']={HeaderDeleteButton:'HeaderDelete'};
 mocks[prefix+'centered-popup']={CenteredPopup:'Popup'};
}
function read(file){const m={exports:{}};const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;vm.runInThisContext('(function(require,module,exports){'+js+'})')(k=>{if(!(k in mocks))throw Error(k);return mocks[k]},m,m.exports);return m.exports;}
// Same-file helper components (LimitUse) and the limit card's amount are expanded so their text is checked too.
const expand=t=>t&&typeof t==='object'&&!Array.isArray(t)&&typeof t.type==='function'&&['LimitUse','LimitAmount','NoLimit','LimitError'].includes(t.type.name)?expand(t.type(t.props)):t;
const nodes=t=>{const e=expand(t);return Array.isArray(t)?t.flatMap(nodes):e!==t?[t,...nodes(e)]:t&&typeof t==='object'?[t,...nodes(t.props?.children),...nodes(t.props?.footer)]:[];};
const text=t=>{t=expand(t);return Array.isArray(t)?t.map(text).join(''):t&&typeof t==='object'?text(t.props?.children):typeof t==='string'?t:'';};
const button=(tree,title)=>nodes(tree).find(n=>n.props?.title===title||n.props?.label===title);
mocks['../hooks/use-spending-limits']={useSpendingLimits:()=>({rules:[],loading:false,error:''})};
mocks['../lib/spending-limits']=load('src/lib/spending-limits.ts');
mocks['./manage-row']={ManageRow:'ManageRow',ManageIcons:{}};
mocks['./spending-limits-panel']={SpendingLimitsPanel:'Panel',SpendingLimitCard:'RuleCard'};
let monthlyLimit={value:200000,loading:false,error:'',reload:async()=>{}},moneyHidden=false;
mocks['../hooks/use-monthly-limit']={useMonthlyLimit:()=>monthlyLimit};
mocks['../hooks/money-privacy']={useMoneyHidden:()=>moneyHidden,HIDDEN_AMOUNT:'₱••••',HIDDEN_LABEL:'Amounts hidden',amountText:(value,hidden)=>hidden?'₱••••':mocks['../lib/money'].formatCentavos(value)};
mocks['../lib/ledger']=load('src/lib/ledger.ts');
mocks['./money-text']={MoneyText:'MoneyText'};
mocks['./overview-parts']={cardLook:()=>({}),EndLink:'EndLink',useAmountFont:()=>({}),useCounted:()=>({waiting:null,playing:null})};
mocks['./money-text']={...mocks['./money-text'],fitAmount:()=>1,moneyParts:()=>({whole:'',cents:''})};mocks['../lib/responsive']=load('src/lib/responsive.ts');
mocks['./limit-amount']=read('src/components/limit-amount.tsx');
const card=read('src/components/budget-period-card.tsx').BudgetPeriodCard;
mocks['./budget-period-card']={...read('src/components/budget-period-card.tsx'),BudgetPeriodCard:'Period'};
// The Overview card of the limit in use: a plan of your own dates here, or the month.
const preview=read('src/components/spending-plan-preview.tsx').SpendingPlanPreview;
const overview=()=>preview({data:ledger}),pill=tree=>nodes(tree).find(n=>n.type==='Text'&&typeof n.props?.children==='string'&&n.props.children.includes(' · '))?.props.children;
assert.equal(pill(overview()),'Payday · Nov 16–30');
assert(text(overview()).includes('₱2,150.00left to spend')&&text(overview()).includes('₱850.00 spent of ₱3,000.00'),'Overview and Budgets show the same range total');
nodes(overview()).find(n=>n.type==='EndLink'&&n.props.title==='Budgets').props.onPress();
assert.deepEqual(pushes.pop(),{pathname:'/budgets',params:{period:'auto'}},'The Overview link asks for the plan of the day');
moneyHidden=true;assert(text(overview()).includes('₱850.00 spent of ₱3,000.00'),'The hide switch leaves limits alone');moneyHidden=false;
const movedExpense={...ledger,transactions:[{...ledger.transactions[0],date:'2026-12-01'}]};
assert(text(card({period,data:movedExpense})).includes('₱3,000.00'),'Moving an expense outside the range updates remaining money');
assert(text(card({period,data:ledger})).includes('₱2,150.00left in this plan'));
assert(text(card({period,data:ledger})).includes('Payday · Nov 16–30'),'The plan card shows its name and short dates');
button(card({period,data:ledger}),'Edit').props.onPress();
assert.deepEqual(pushes.pop(),{pathname:'/budget-period',params:{period:'p'}},'Edit opens the plan editor');
assert(text(card({period:{...period,limitCentavos:85000},data:ledger})).includes('You have reached your spending limit'));
assert(text(card({period:{...period,limitCentavos:80000},data:ledger})).includes('₱50.00over your limit'));
today='2026-11-15';
assert(text(card({period,data:ledger})).includes('Upcoming · 11-16-2026'));
assert(text(card({period,data:ledger})).includes('Spending Limit'));
assert(!text(card({period,data:ledger})).includes('left in this spending plan'));
assert.equal(pill(overview()),'Monthly · Nov 1–30');
today='2026-12-01';
assert(text(card({period,data:ledger})).includes('Ended ·'));
assert(text(card({period,data:ledger})).includes('You spent ₱2,150.00 less than planned'));
assert(text(card({period:{...period,limitCentavos:85000},data:ledger})).includes('You spent exactly your limit'));
assert(text(card({period:{...period,limitCentavos:80000},data:ledger})).includes('You spent ₱50.00 over your limit'));
assert(text(card({period:{...period,limitCentavos:0},data:{...ledger,transactions:[]}})).includes('You spent exactly your limit'));
assert(text(card({period:{...period,limitCentavos:0},data:ledger})).includes('You spent ₱850.00 over your limit'));
assert.equal(pill(overview()),'Monthly · Dec 1–31');
today='2026-11-20';
assert(text(card({period:{...period,limitCentavos:0},data:{...ledger,transactions:[]}})).includes('You have reached your spending limit'));
assert(text(card({period:{...period,limitCentavos:0},data:ledger})).includes('₱850.00over your limit'));

periodState={...periodState,periods:[]};assert.equal(pill(overview()),'Monthly · Nov 1–30');
periodState={...periodState,error:'Read failed'};assert.equal(overview().type,'ReadState');
periodState={loaded:true,periods:[period],loading:false,error:'',reload:async()=>{}};
const plans=read('src/components/budget-plans.tsx').BudgetPlans;
// BudgetPlans hands the status card and its Manage rows to the panel as slot props.
const view=t=>[t.props.status,t.props.manage(false)];
const renderPlans=()=>{cursor=0;return view(plans({data:ledger,monthly:'monthly content'}));};
let tree=renderPlans();
assert(nodes(tree).some(n=>n.type==='Period'));
button(tree,'Spending plans').props.onPress();
tree=renderPlans();
button(tree,'Monthly plan').props.onPress();
tree=renderPlans();assert(text(tree).includes('monthly content'));

button(tree,'Spending plans').props.onPress();
tree=renderPlans();
assert.equal(nodes(tree).find(n=>n.type==='Popup').props.plain,true,'Spending plans is a plain list popup');
assert(nodes(tree).find(n=>n.type==='Popup').props.footer.props.title==='Close','The plans popup closes from its footer');
assert.equal(button(tree,'Monthly plan').props.selected,true,'The month is marked as the plan in view');
const savedPlan=nodes(tree).find(n=>n.props?.title==='Payday'&&n.props.subtitle?.startsWith('11-16-2026 – 11-30-2026 ·'));
assert.equal(savedPlan.props.selected,false);
savedPlan.props.onPress();
tree=renderPlans();
assert(nodes(tree).some(n=>n.type==='Period'));
assert(!button(tree,'Monthly plan'),'Selecting a plan closes the list');
periodState={...periodState,periods:[]};
assert(!button(renderPlans(),'Spending plans'));
periodState={...periodState,periods:[period]};
button(tree,'Spending plans').props.onPress();
tree=renderPlans();
// A plan deleted elsewhere (or a stale `period` param) shows today's plan, without a "plan is gone" note.
params={period:'deleted-plan'};tree=renderPlans();
assert(nodes(tree).some(n=>n.type==='Period'),'A missing plan falls back to the plan for today');
assert(!text(tree).includes('gone'),'No "This plan is gone" note after a delete');
// Opened from Overview, then left open past the plan's last day: Budgets returns to the month by itself.
params={period:'auto'};assert(nodes(renderPlans()).some(n=>n.type==='Period'));
today='2026-12-01';assert(text(renderPlans()).includes('monthly content'));today='2026-11-20';
params={};const route=read('src/app/budget-period.tsx').default;
// Only Edit (with a plan) opens the plan editor; there is no new-plan editor left.
assert(text(route()).includes('no longer available'),'Without a plan the editor shows the unavailable message');
params={period:'p'};let form=route();slots=[];cursor=0;
let newTree=form.type(form.props);
assert(!button(newTree,'Use a Monthly Plan'),'The plan editor must not offer a shortcut that discards a draft');
params={period:'p'};form=route();slots=[];
const render=()=>{cursor=0;return form.type(form.props);};
periodState={...periodState,loading:true};
assert.equal(route().type,form.type,'A source refresh must keep the existing draft form mounted');
periodState={...periodState,loading:false,error:'Read failed'};
assert.equal(route().type,form.type,'A failed source refresh must keep the existing draft form mounted');
periodState={...periodState,error:''};

tree=render();
const field=(tree,label)=>nodes(tree).find(n=>n.props?.label===label);
field(tree,'Start Date').props.onChange('02-30-2026');
tree=render();button(tree,'Review Spending Plan').props.onPress();tree=render();
assert(field(tree,'Start Date').props.issue.includes('doesn’t exist'));
field(tree,'Start Date').props.onChange('11-16-2026');
field(tree,'End Date').props.onChange('11-15-2026');
tree=render();button(tree,'Review Spending Plan').props.onPress();tree=render();
assert.equal(field(tree,'End Date').props.issue,'Choose 11-16-2026 or later.');
field(tree,'End Date').props.onChange('11-30-2026');
tree=render();
const originalProps=form.props;
form={...form,props:{...form.props,periods:[period,{...period,id:'other',title:'Trip',startDate:'2026-11-25',endDate:'2026-11-26'}]}};
button(tree,'Review Spending Plan').props.onPress();
tree=render();
// Re-prepare with the refreshed source so overlap checking uses the latest plans.
button(tree,'Change Details').props.onPress();tree=render();
button(tree,'Review Spending Plan').props.onPress();tree=render();
assert(field(tree,'End Date').props.issue.includes('Trip (11-25-2026 – 11-26-2026)'));
assert.equal(field(tree,'Plan Name').props.value,'Payday');
assert.equal(field(tree,'Spending Limit (PHP)').props.value,'3000.00');
form={...form,props:originalProps};
for(const endDate of ['11-16-2026','12-01-2026']){
 field(tree,'End Date').props.onChange(endDate);
 tree=render();button(tree,'Review Spending Plan').props.onPress();tree=render();
 assert(button(tree,'Save Spending Plan'),'Valid one-day and cross-month ranges reach review');
 button(tree,'Change Details').props.onPress();tree=render();
}
field(tree,'End Date').props.onChange('11-30-2026');tree=render();
field(tree,'Spending Limit (PHP)').props.onChangeText('800');
tree=render();button(tree,'Review Spending Plan').props.onPress();tree=render();
assert(text(tree).includes('₱50.00 over your limit'));
assert(text(tree).includes('11-16-2026 – 11-30-2026'));
assert(text(tree).includes('₱850.00 already spent during these dates'));
assert.equal(writes.length,0);
button(tree,'Change Details').props.onPress();tree=render();
assert.equal(field(tree,'Spending Limit (PHP)').props.value,'800');
assert.equal(field(tree,'Plan Name').props.value,'Payday');
assert.equal(field(tree,'Start Date').props.value,'11-16-2026');
assert.equal(field(tree,'End Date').props.value,'11-30-2026');
button(tree,'Cancel').props.onPress();
assert.equal(writes.length,0,'Cancel must not save the draft');
assert.equal(period.limitCentavos,300000,'Editing must preserve the original until Save');
backs=0;
for(const [amount,expected] of [
 ['850','You have reached your spending limit'],
 ['0','₱850.00 over your limit'],
 ['3000','₱2,150.00 left in this spending plan'],
]){
 field(tree,'Spending Limit (PHP)').props.onChangeText(amount);
 tree=render();button(tree,'Review Spending Plan').props.onPress();tree=render();
 assert(text(tree).includes(expected));
 button(tree,'Change Details').props.onPress();tree=render();
}
today='2026-12-01';
button(tree,'Review Spending Plan').props.onPress();tree=render();
assert(text(tree).includes('You spent ₱2,150.00 less than planned'));
today='2026-11-20';
tree=render();
button(tree,'Save Spending Plan').props.onPress();
setImmediate(()=>{
 assert.deepEqual(writes[0],[period,period]);assert.equal(backs,1);assert.deepEqual(toasts,['Plan saved.'],'A saved plan goes back with a short Saved message');
 const deadline=read('src/components/savings-deadline.tsx').SavingsDeadline;
 assert(text(deadline({deadline:'2026-11-19',remaining:100})).includes('Target date passed · Nov 19, 2026'));
 assert(text(deadline({deadline:'2026-11-20',remaining:100})).includes('Target date today'));
 assert(text(deadline({deadline:'2026-11-19',remaining:0})).includes('Goal reached'));
 assert.equal(text(deadline({deadline:'2027-03-01',remaining:100})),'Target Mar 1, 2027');
 assert.equal(deadline({remaining:100}),null);
 console.log('Timeline UI checks passed: shared totals, active/fallback/error, plan selection, review/save and deadline status.');
});
let calendar='2026-11-20',listener,timerCallback,cleanup,latest,removed=false;
let keyboardDismissed=0,chosenDate='';
mocks['react-native'].Keyboard={dismiss:()=>keyboardDismissed++};
mocks['@expo/ui/community/datetime-picker']={DateTimePicker:'NativeDatePicker'};
mocks['../hooks/use-bulsa-theme']={useBulsaTheme:()=>({dark:false,colors:{},preferences:{}}),useBulsaLook:()=>({dark:false,colors:{},preferences:{}})};
const calendarComponent=read('src/components/budget-calendar.android.tsx').BudgetCalendar;
const calendarProps={label:'Choose Start Date',value:'11-16-2026',disabled:false,onChange:value=>{chosenDate=value;}};
slots=[];
const renderCalendar=()=>{cursor=0;return calendarComponent(calendarProps);};
let calendarTree=renderCalendar();
nodes(calendarTree).find(n=>n.props?.accessibilityLabel==='Choose Start Date').props.onPress();
calendarTree=renderCalendar();
let nativePicker=nodes(calendarTree).find(n=>n.type==='NativeDatePicker');
assert.equal(nativePicker.props.value.getDate(),16);
nativePicker.props.onDismiss();
assert.equal(chosenDate,'','Cancel leaves the typed date intact');
assert(!nodes(renderCalendar()).some(n=>n.type==='NativeDatePicker'));
nodes(renderCalendar()).find(n=>n.props?.accessibilityLabel==='Choose Start Date').props.onPress();
nativePicker=nodes(renderCalendar()).find(n=>n.type==='NativeDatePicker');
const leapDay=new Date(2028,1,29,12);
nativePicker.props.onValueChange({},leapDay);
assert.equal(chosenDate,'02-29-2028','Selected calendar days use local date parts');
assert.equal(keyboardDismissed,2);
assert(!nodes(renderCalendar()).some(n=>n.type==='NativeDatePicker'));
const dateMocks={
 react:{useState:()=>[calendar,value=>{latest=value;}],useEffect:fn=>{cleanup=fn();}},
 'react-native':{AppState:{addEventListener:(_,fn)=>{listener=fn;return{remove(){removed=true;}};}}},
 '../lib/validation':{localDate:()=>calendar},
};
const hookModule={exports:{}};
const hookCode=ts.transpileModule(fs.readFileSync('src/hooks/use-current-date.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
vm.runInThisContext('(function(require,module,exports,setTimeout,clearTimeout){'+hookCode+'})')(k=>dateMocks[k],hookModule,hookModule.exports,(fn,ms)=>{assert(ms>0&&ms<=90000000);timerCallback=fn;return 1;},()=>{});
assert.equal(hookModule.exports.useCurrentDate(),'2026-11-20');
calendar='2026-11-21';timerCallback();assert.equal(latest,calendar,'Foreground midnight updates date');
calendar='2026-11-23';listener('active');assert.equal(latest,calendar,'Resume updates date after multiple days');
cleanup();assert(removed);
console.log('Calendar rollover checks passed: foreground midnight, app resume and subscription cleanup.');
