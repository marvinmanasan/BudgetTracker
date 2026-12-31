const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();
let slots=[],cursor=0,backs=0,hardware,busy=false,writes=0,saveWork=async()=>{},saveError='',toasts=[],params={period:'draft'};
// Only Edit opens the plan editor, so every form here edits a saved plan.
const saved={id:'draft',title:'Spending Plan',startDate:'2026-11-27',endDate:'2026-11-27',limitCentavos:0};
const react={useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useRef(v){const i=cursor++;if(!(i in slots))slots[i]={current:v};return slots[i];},useCallback:f=>f};
const mocks={react,'../components/flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'react/jsx-runtime':{jsx:(type,props)=>type?.standIn?type(props):({type,props}),jsxs:(type,props)=>type?.standIn?type(props):({type,props})},'../components/screen-top':{ScreenTop:Object.assign(p=>({type:'Top',props:{disabled:p.disabled,children:[{type:'Back',props:{onPress:p.onBack,disabled:p.disabled,title:p.backLabel}},{type:'Text',props:{children:p.title}},p.children]}}),{standIn:true})},
 'react-native':{Text:'Text',View:'View',BackHandler:{addEventListener:(name,f)=>{hardware=f;return{remove(){}}}}},
 'expo-router':{useCanGoBack:()=>true,useLocalSearchParams:()=>params,useRouter:()=>({back:()=>backs++,replace:()=>backs++}),useFocusEffect:f=>f()},
 '../components/bulsa-screen':{BulsaScreen:'Screen'},'../components/bulsa-form':{useUI:()=>({body:{color:'theme'}}),BackButton:'Back',Field:'Field',ReadState:'ReadState'},'../components/bulsa-button':{BulsaButton:'Button'},'../components/budget-calendar':{BudgetCalendar:'Calendar'},'../components/centered-popup':{CenteredPopup:'Popup'},'../components/bulsa-ui':{InfoHint:'InfoHint',AmountCard:'AmountCard',DateChip:'DateChip',IconTile:'IconTile',Icons:{}},'../components/header-delete-button':{HeaderDeleteButton:'HeaderDelete'},'../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{}}),useBulsaLook:()=>({colors:{}})},
 '../hooks/use-current-date':{useCurrentDate:()=> '2026-11-27'},'../hooks/use-budget-periods':{useBudgetPeriods:()=>({loaded:true,periods:[saved],loading:false,error:''})},'../components/saved-toast':{showSavedMessage:text=>toasts.push(text)},
 '../hooks/use-ledger':{useLedger:()=>({data:{transactions:[]},loading:false,error:''}),useSaveAction:()=>({busy,error:saveError,clearError(){saveError='';},run:async work=>{await saveWork();await work();return true;}})},
 '../storage/budget-periods':{saveBudgetPeriod:async()=>writes++,deleteBudgetPeriod:async()=>writes++},
};
for(const file of ['budget-periods','validation','display-date','money','form-money','editing'])mocks['../lib/'+file]=load('src/lib/'+file+'.ts');
const moduleResult={exports:{}};
const js=ts.transpileModule(fs.readFileSync('src/app/budget-period.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+js+'})')(name=>{assert(name in mocks,name);return mocks[name]},moduleResult,moduleResult.exports);
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children),...nodes(t.props?.footer),...nodes(t.props?.header)]:[];
const back=t=>nodes(t.props.header).find(n=>n.type==='Back');
const button=(t,title)=>nodes(t).find(n=>n.props?.title===title);
const field=(t,label)=>nodes(t).find(n=>n.props?.label===label);
let form;const render=()=>{cursor=0;return form.type(form.props)};
function start(original){slots=[];form=moduleResult.exports.default();if(original)form.props={...form.props,original};return render();}
(async()=>{
 let tree=start();assert.equal(typeof back(tree).props.onPress,'function','Header Back must share the guarded leave action');
 back(tree).props.onPress();assert.equal(backs,1,'Clean form exits directly');
 tree=start();field(tree,'Plan Name').props.onChangeText('QA draft');field(tree,'Spending Limit (PHP)').props.onChangeText('100');tree=render();
 assert.equal(field(tree,'Plan Name').props.maxLength,80);
 button(tree,'Review Spending Plan').props.onPress();tree=render();
 back(tree).props.onPress();tree=render();assert(field(tree,'Plan Name'),'Review Back returns to editing');assert.equal(field(tree,'Plan Name').props.value,'QA draft');assert.equal(backs,1);
 assert.equal(hardware(),true);tree=render();assert(button(tree,'Keep Editing'),'Dirty hardware Back asks before discarding');
 nodes(tree).find(n=>n.type==='Popup').props.onClose();tree=render();assert(!button(tree,'Discard Changes'),'Modal dismissal keeps the draft');
 assert.equal(field(tree,'Spending Limit (PHP)').props.value,'100');
 back(tree).props.onPress();tree=render();button(tree,'Keep Editing').props.onPress();tree=render();
 button(tree,'Cancel').props.onPress();tree=render();button(tree,'Discard Changes').props.onPress();assert.equal(backs,2);
 // A failed save must not show again on the next review or in the delete confirmation.
 const shown=t=>nodes(t).some(n=>n.type==='Text'&&n.props.children===saveError&&saveError);
 tree=start();button(tree,'Review Spending Plan').props.onPress();saveError='Another custom limit covers these dates.';tree=render();assert(shown(tree));
 button(tree,'Change Details').props.onPress();tree=render();assert(shown(tree),'The reason stays while going back to fix it');
 field(tree,'End Date').props.onChange('11-28-2026');assert.equal(saveError,'','A corrected date clears the old reason');
 saveError='Old failure';tree=render();nodes(tree).find(n=>n.type==='HeaderDelete').props.onPress();assert.equal(saveError,'','Delete opens without an old save error');hardware();
 params={period:'gone'};{const missing=nodes(moduleResult.exports.default()).find(n=>n.type==='Text'&&String(n.props.children).includes('no longer available'));assert.deepEqual(missing.props.style,{color:'theme'},'The unavailable message uses a theme color, readable in Dark');}params={period:'draft'};
 tree=start();field(tree,'Plan Name').props.onChangeText('x'.repeat(81));field(tree,'Spending Limit (PHP)').props.onChangeText('1');tree=render();button(tree,'Review Spending Plan').props.onPress();tree=render();assert(!button(tree,'Save Spending Plan'),'Overlong pasted draft cannot reach save');
 tree=start({id:'old',title:'Old plan',startDate:'2026-11-27',endDate:'2026-11-28',limitCentavos:100});
 params={};assert.equal(moduleResult.exports.default().type,'Screen','Without a plan there is no editor (no new-plan branch)');params={period:'draft'};
 tree=start({id:'old',title:'Old plan',startDate:'2026-11-27',endDate:'2026-11-28',limitCentavos:100});
nodes(tree).find(n=>n.type==='HeaderDelete'&&n.props.accessibilityLabel==='Delete Plan').props.onPress();tree=render();assert(button(tree,'Keep Plan'));assert.equal(button(tree,'Delete Plan').props.destructive,true);assert.equal(writes,0,'Opening the delete confirmation deletes nothing');
hardware();tree=render();assert(!button(tree,'Keep Plan'),'Back closes delete confirmation');assert(field(tree,'Plan Name'));assert.equal(writes,0);
{const before=backs;nodes(tree).find(n=>n.type==='HeaderDelete').props.onPress();tree=render();await button(tree,'Delete Plan').props.onPress();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(writes,1);assert.equal(backs,before+1,'Delete goes back to where Edit was tapped');assert.deepEqual(toasts.splice(0),['Plan deleted.'],'Delete shows a short message');writes=0;}
 tree=start();field(tree,'Spending Limit (PHP)').props.onChangeText('10');tree=render();button(tree,'Review Spending Plan').props.onPress();tree=render();hardware();tree=render();assert(field(tree,'Plan Name'),'Hardware Back also closes review');
 button(tree,'Review Spending Plan').props.onPress();tree=render();let release;saveWork=()=>new Promise(resolve=>release=resolve);
 const saving=button(tree,'Save Spending Plan').props.onPress();const before=backs;hardware();assert.equal(backs,before,'Synchronous write lock blocks Back before busy rerender');release();await saving;await new Promise(resolve=>setImmediate(resolve));assert.equal(writes,1);assert.deepEqual(toasts.splice(0),['Plan saved.'],'Save goes back with a short message');
 busy=true;tree=start();hardware();assert.equal(backs,before+1,'Busy form cannot leave');
 console.log('Plan navigation passed: clean/dirty Back, review retention, discard, delete Back, text limit and immediate save guard.');
})().catch(e=>{console.error(e);process.exitCode=1});
