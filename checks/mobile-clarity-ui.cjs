const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();
let slots=[],cursor=0,writes=[],back=0;
const react={useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],next=>slots[i]=typeof next==='function'?next(slots[i]):next];},useCallback:f=>f,useMemo:f=>f(),memo:f=>f};
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
const data={wallets:[{id:'cash',name:'Cash',included:true,hidden:false}],transactions:[],transfers:[],changes:[{id:'opening',walletId:'cash',kind:'opening',deltaCentavos:50000,date:'2026-11-01',reason:'',targetCentavos:null}]};
const mocks={'../constants/raised': require('./load-typescript.cjs').createLoader()('src/constants/raised.ts'),'../constants/shape': require('./load-typescript.cjs').createLoader()('src/constants/shape.ts'),'../services/feedback':{withInteractionSound:action=>action,typingSound() {}},'../hooks/use-responsive':{useResponsive:()=>({width:390,fontScale:1,compact:false,screenPadding:24,contentWidth:342})},'../lib/responsive':require('./load-typescript.cjs').createLoader()('src/lib/responsive.ts'),react,'../components/flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'react/jsx-runtime':jsx,'react-native':{Text:'Text',View:'View',ScrollView:'Scroll',Pressable:'Pressable',useWindowDimensions:()=>({width:390,fontScale:1}),BackHandler:{addEventListener:()=>({remove(){}})}},'expo-router':{useRouter:()=>({back(){back++},push(){}}),useFocusEffect(){}},'../hooks/use-current-date':{useCurrentDate:()=> '2026-11-27'},'../hooks/use-ledger':{useLedger:()=>({data,balances:load('src/lib/ledger.ts').deriveBalances(data),loading:false,error:''}),useSaveAction:()=>({busy:false,error:'',clearError(){},run:async f=>{await f();return true;}})},'../storage/total-budget':{setTotalBudget:async(...args)=>writes.push(args)}};
for(const prefix of ['./','../components/']){
 mocks[prefix+'bulsa-screen']={BulsaScreen:'Screen'};mocks[prefix+'bulsa-button']={BulsaButton:'Button'};mocks[prefix+'bulsa-form']={useUI:()=>({}),BackButton:'Back',Field:'Field'};mocks[prefix+'centered-popup']={CenteredPopup:'Popup'};mocks[prefix+'money-review']={MoneyReview:'Money'};
}
for(const name of ['total-budget','money','form-money','validation','display-date','spending-statistics'])mocks['../lib/'+name]=load('src/lib/'+name+'.ts');
function component(path,name){const m={exports:{}};const code=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;vm.runInThisContext('(function(require,module,exports){'+code+'})')(n=>{assert(n in mocks,n);return mocks[n]},m,m.exports);return (...args)=>{cursor=0;return m.exports[name](...args)}}
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children),...nodes(t.props?.footer)]:[];
const button=(t,title)=>nodes(t).find(n=>(n.type==='Button'&&n.props.title===title)||n.props.accessibilityLabel===title);
// edit-total-budget (redesign): segmented modes, AmountCard, wallet cards, reason chips.
mocks['react-native'].TextInput='TextInput';mocks['../components/bulsa-symbol']={BulsaSymbol:'Symbol'};
mocks['../components/screen-top']={ScreenTop:'ScreenTop'};
mocks['../components/bulsa-ui']={walletIdIcon:id=>({ios:id,android:id,web:id}),AmountCard:'AmountCard',Chip:'Chip',ChipGrid:'ChipGrid',IconTile:'IconTile',InfoHint:'InfoHint',SegmentedControl:'SegmentedControl',Icons:new Proxy({},{get:(_,k)=>({ios:String(k),android:String(k),web:String(k)})})};
mocks['../hooks/use-bulsa-theme']={useBulsaTheme:()=>({colors:new Proxy({},{get:(_,k)=>String(k)})}),useBulsaLook:()=>({colors:new Proxy({},{get:(_,k)=>String(k)})})};
// Guarded router over the expo-router mock; goToTab returns to the existing tab bar. Saved message and discard guard are recorded.
let tabSwitches=[],toasts=[],leaves=0;
mocks['../hooks/use-safe-router']={useSafeRouter:()=>({...mocks['expo-router'].useRouter(),goToTab:href=>tabSwitches.push(href)})};
mocks['../components/saved-toast']={showSavedMessage:text=>toasts.push(text)};
mocks['../hooks/use-discard-guard']={useDiscardGuard:()=>({discardPopup:null,allowLeave:()=>leaves++})};
const amountOf=t=>nodes(t).find(n=>n.type==='AmountCard');
const setMode=(t,mode)=>nodes(t).find(n=>n.type==='SegmentedControl').props.onChange(mode);
const edit=component('src/app/edit-total-budget.tsx','default');
let history=true,replacements=[],saveSucceeds=true;
const originalRouter=mocks['expo-router'].useRouter;
mocks['expo-router'].useRouter=()=>({...originalRouter(),canGoBack:()=>history,replace:path=>replacements.push(path)});
mocks['../hooks/use-ledger'].useSaveAction=()=>({busy:false,error:'',clearError(){},run:async work=>{if(!saveSucceeds)return false;await work();return true;}});
(async()=>{
 for(const [mode,label,input,expected] of [['add','Amount to add','200',70000],['subtract','Amount to subtract','200',30000],['exact','New total','0',0]]){
  slots=[];setMode(edit(),mode);assert.equal(amountOf(edit()).props.label,label);amountOf(edit()).props.onChangeText(input);
  assert.equal(button(edit(),'Cash').props.accessibilityState.checked,true,'The only eligible wallet is picked automatically');assert(JSON.stringify(edit()).includes('Picked for you'));
  button(edit(),'Review Change').props.onPress();let t=edit();const money=nodes(t).find(n=>n.type==='Money');assert.equal(money.props.after.totalCentavos,expected);const before=writes.length;button(t,'Keep Editing').props.onPress();assert.equal(writes.length,before);assert.equal(amountOf(edit()).props.value,input);button(edit(),'Review Change').props.onPress();await button(edit(),'Confirm').props.onPress();assert.equal(writes.at(-1)[0].targetCentavos,expected);assert.equal(writes.at(-1)[0].walletId,'cash');assert.equal(writes.at(-1)[0].reason,'Recount');assert.equal(writes.at(-1)[1],JSON.stringify(data));
 }
 await new Promise(resolve=>setImmediate(resolve));
 for(const hasHistory of [false,true]){
  slots=[];history=hasHistory;replacements=[];tabSwitches=[];toasts=[];
  amountOf(edit()).props.onChangeText('50');button(edit(),'Review Change').props.onPress();
  const priorBack=back,priorLeaves=leaves;await button(edit(),'Confirm').props.onPress();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(back,priorBack+(hasHistory?1:0));assert.deepEqual(tabSwitches,hasHistory?[]:['/wallets'],'A cold-entry save must have a usable destination');
  assert.deepEqual(replacements,[],'A save never replaces the screen with a second tab bar');assert.deepEqual(toasts,['Total Budget updated.']);assert.equal(leaves,priorLeaves+1,'A saved change leaves without the discard question');
  assert(!button(edit(),'Confirm'),'Successful review cannot be confirmed again');
 }
 slots=[];saveSucceeds=false;replacements=[];tabSwitches=[];toasts=[];
 amountOf(edit()).props.onChangeText('50');button(edit(),'Review Change').props.onPress();
 const beforeFailed=writes.length,backBeforeFailure=back;await button(edit(),'Confirm').props.onPress();await new Promise(resolve=>setImmediate(resolve));
 assert(button(edit(),'Confirm'),'Failed save keeps its review');assert.equal(writes.length,beforeFailed);assert.equal(back,backBeforeFailure);assert.deepEqual(replacements,[]);assert.deepEqual(tabSwitches,[]);assert.deepEqual(toasts,[],'A failed save shows no saved message');
 saveSucceeds=true;
 slots=[];
 mocks['./money-text']={MoneyText:'Money'};mocks['./overview-parts']={cardLook:()=>({}),HueTile:'HueTile',useAmountFont:()=>({})};mocks['react-native'].StyleSheet={create:styles=>styles};mocks['../hooks/use-bulsa-theme']={useBulsaTheme:()=>({colors:{accent:'#8A533A',onAccent:'#fff',soft:'#F2E4D4',text:'#382D29'}}),useBulsaLook:()=>({colors:{accent:'#8A533A',onAccent:'#fff',soft:'#F2E4D4',text:'#382D29'}})};
 mocks['./bulsa-symbol']={BulsaSymbol:'Symbol'};mocks['./bulsa-ui']=mocks['../components/bulsa-ui'];
 mocks['./activity-category-breakdown']={ActivityCategoryBreakdown:'CategoryBreakdown'};
 const stats=component('src/components/period-summary.tsx','PeriodSummary');
 const summaryData={...data,transactions:[
  {id:'cash-expense',type:'expense',amountCentavos:100,category:'Food',walletId:'cash',date:'2026-11-27'},
  {id:'other-expense',type:'expense',amountCentavos:200,category:'Transport',walletId:'bank',date:'2026-11-27'},
  {id:'cash-income',type:'income',amountCentavos:50,category:'Salary',walletId:'cash',date:'2026-11-27'},
 ]};
 let shownPeriod={period:'month',chosen:null};const listed=[];
 const render=()=>stats({data:summaryData,value:shownPeriod,onChange:next=>{shownPeriod=next;},onCategory:(...args)=>listed.push(args)});
 const text=t=>nodes(t).filter(n=>n.type==='Text').map(n=>JSON.stringify(n.props.children)).join(' ');
 const pick=value=>nodes(render()).find(n=>n.type==='SegmentedControl').props.onChange(value);
 assert(text(render()).includes('This Month'),'The month is the default period, as drawn');
 const totals=nodes(render()).filter(n=>n.props?.label==='Income'||n.props?.label==='Expenses');
 assert.deepEqual(totals.map(n=>[n.props.label,n.props.centavos]),[['Expenses',300],['Income',50]],'Expenses on the left, income on the right');
 assert(!nodes(stats({data:summaryData,value:shownPeriod,onChange(){}})).some(n=>n.type==='CategoryBreakdown'),'On Overview only the totals, without the categories');
 assert(!button(render(),'View All Statistics'));{const card=nodes(render()).find(n=>n.type==='CategoryBreakdown');assert.deepEqual([card.props.period.totalCentavos,card.props.period.categories.length],[300,2],'The categories are of the same dates as the totals');card.props.onSelect('Food');assert.deepEqual(listed.pop(),['Food','2026-11-01','2026-11-30']);}
 const period=()=>nodes(render()).find(n=>n.type==='SegmentedControl');assert.equal(period().props.label,'Period');assert.deepEqual(period().props.options.map(o=>o.label),['Day','Week','Month','Year']);assert.equal(period().props.value,'month');pick('day');assert(text(render()).includes('Today'));assert(text(render()).includes('Nov 27, 2026'));{const next=button(render(),'Next Day');assert.equal(next.props.disabled,next.props.accessibilityState.disabled,'Next arrow exposes its disabled state');}period().props.onChange('week');assert.equal(period().props.value,'week');assert(text(render()).includes('Nov 23–29, 2026'));button(render(),'Previous Week').props.onPress();assert(text(render()).includes('Nov 16–22, 2026'));assert(text(render()).includes('Weekly Summary'));button(render(),'Back to Today').props.onPress();assert(text(render()).includes('Nov 23–29, 2026'));button(render(),'Previous Week').props.onPress();period().props.onChange('year');assert(text(render()).includes('Jan 1 – Dec 31, 2026'),'Changing the period returns to the current range');
 const home=fs.readFileSync('src/app/(tabs)/index.tsx','utf8'),greeting=fs.readFileSync('src/components/overview-greeting.tsx','utf8');
 const order=['<OverviewPocket','<OverviewActions','<BillReminder','<QuickAddSection','<SpendingPlanPreview','<OverviewTotals','<OverviewThread'].map(part=>home.indexOf(part));
 assert(order.every((at,index)=>at>0&&(index===0||at>order[index-1])),'Overview keeps the order of the plan: daily things first');
 assert(!/<(PeriodSummary|OverviewSavings|OverviewBills)/.test(home),'Savings and the list of bills live in Budgets');
 assert(!/OverviewShortcuts|PaydayLowCard/.test(home),'Sahod, alkansya, patches and the month wrap live in Budgets and Activity');
 assert(home.includes('overviewBills !== false')&&home.includes('overviewThread !== false'),'The bill reminder and the thread show until they are turned off');
 assert(!home.includes('View Wallets'),'Home does not repeat the View Wallets link');
 assert(home.includes('accessibilityLabel="Settings"')&&home.includes("router.push('/settings')"),'Settings icon button opens Settings');
 assert(greeting.includes('Welcome to Bulsa')&&greeting.includes('A little room for what matters.'),'Original greeting copy stays');
 assert(!home.includes('useRouter'),'Overview pushes are double-tap guarded');
 assert(home.includes("router.navigate('/wallets')")&&!home.includes("router.push('/wallets')"),'Set Up Wallets switches to the Wallets tab instead of stacking it');
 slots=[];
 const picker=component('src/components/month-picker.tsx','MonthPicker');
 const months=()=>picker({value:'2026-11',onChange(){}});
 nodes(months()).find(n=>n.props?.accessibilityLabel?.startsWith('Choose Month')).props.onPress();
 assert.equal(button(months(),'November').props.selected,true,'Selected month exposes selection state');
 assert.equal(button(months(),'December').props.selected,false);
 console.log('Clarity UI passed: reviewed add/subtract/exact payloads, cancel retention, default monthly statistics, period navigation and accessible month selection.');
})().catch(e=>{console.error(e);process.exitCode=1});
