// Spending limit form steps (docs/changes.md):
// new limits walk Amount → Timeline → Category Limits → Review, edits open on Review,
// Back moves between steps, and Save still writes the same draft.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();
let slots=[],cursor=0,writes=[],backs=0,dismissed=[],hardware,rules=[],actionError='';
const react={useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useCallback:f=>f};
let params={};
const mocks={react,'react/jsx-runtime':{jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})},
 'react-native':{Text:'Text',View:'View',Pressable:'Pressable',Switch:'Switch',Alert:{alert(){}},BackHandler:{addEventListener:(name,f)=>{hardware=f;return{remove(){}};}}},
 'expo-router':{useCanGoBack:()=>true,useLocalSearchParams:()=>params,useRouter:()=>({back:()=>backs++,replace:()=>backs++,dismissTo:x=>dismissed.push(x)}),useFocusEffect:f=>f()},
 '../components/bulsa-screen':{BulsaScreen:'Screen'},'../components/bulsa-form':{useUI:()=>({}),BackButton:'Back',Field:'Field',ReadState:'ReadState'},
 '../components/bulsa-button':{BulsaButton:'Button'},'../components/budget-calendar':{BudgetCalendar:'Calendar'},'../components/category-picker':{CategoryPicker:'Categories'},
 '../components/header-delete-button':{HeaderDeleteButton:'DeleteButton'},
 '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{},preferences:{showMonthlyLimitOnExpense:false},saving:false,save:async()=>true})},
 '../hooks/use-spending-limits':{useSpendingLimits:()=>({rules,loading:false,error:'',reload(){}})},
 '../hooks/use-ledger':{useSaveAction:()=>({busy:false,error:actionError,clearError:()=>{actionError='';},run:async work=>{actionError='';try{await work();return true;}catch(cause){actionError=cause.message;return false;}}})},
 '../hooks/use-current-date':{useCurrentDate:()=> '2026-12-08'},
 '../storage/spending-limits':{saveSpendingLimit:async(...x)=>writes.push(x),deleteSpendingLimit:async()=>{}},
};
for(const file of ['editing','display-date','form-money','money','spending-limits'])mocks['../lib/'+file]=load('src/lib/'+file+'.ts');
const m={exports:{}};
const js=ts.transpileModule(fs.readFileSync('src/app/spending-limit.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+js+'})')(name=>{assert(name in mocks,name);return mocks[name]},m,m.exports);
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children)]:[];
const text=t=>Array.isArray(t)?t.map(text).join(''):t&&typeof t==='object'?text(t.props?.children):typeof t==='string'?t:'';
const button=(t,title)=>nodes(t).find(n=>n.type==='Button'&&n.props.title===title);
const field=(t,label)=>nodes(t).find(n=>n.props?.label===label);
const review=(t,label)=>nodes(t).find(n=>n.props?.label===label&&n.props.onEdit);
let form;const render=()=>{cursor=0;return form.type(form.props);};
const start=()=>{slots=[];form=m.exports.default();return render();};
const back=tree=>nodes(tree.props.header).find(n=>n.type==='Back').props.onPress();
(async()=>{
 let tree=start();
 assert(text(tree).includes('Step 1 of 4'));assert(field(tree,'Spending Limit (PHP)'));
 assert(!field(tree,'Category Limit (PHP)'),'One question per step');
 button(tree,'Next').props.onPress();tree=render();
 assert(text(tree).includes('Enter a spending limit of zero or more.'),'Amount is checked before moving on');
 field(tree,'Spending Limit (PHP)').props.onChangeText('2500');tree=render();
 button(tree,'Next').props.onPress();tree=render();
 assert(text(tree).includes('Step 2 of 4'));assert(button(tree,'Weekly'));
 back(tree);tree=render();assert(field(tree,'Spending Limit (PHP)'),'Header Back returns to the previous step');
 assert.equal(backs,0,'Stepping back does not leave the screen');
 button(tree,'Next').props.onPress();tree=render();
 button(tree,'Weekly').props.onPress();tree=render();
 button(tree,'Next').props.onPress();tree=render();
 assert(text(tree).includes('Step 3 of 4'));
 const picker=()=>nodes(render()).find(n=>n.type==='Categories');
 picker().props.onBusyChange(true);tree=render();
 assert.equal(hardware(),true);tree=render();assert(text(tree).includes('Step 3 of 4'),'Cannot leave while a new category is still saving');
 picker().props.onBusyChange(false);tree=render();
 button(tree,'Skip for Now').props.onPress();tree=render();
 assert(button(tree,'Save Limit'),'Last step is a review with one save button');
 assert(text(review(tree,'Amount').props.value).includes('₱2,500.00'));
 assert(review(tree,'Timeline').props.value.startsWith('Repeats weekly'));
 assert.equal(review(tree,'Category Limits').props.value,'None');
 review(tree,'Amount').props.onEdit();tree=render();
 field(tree,'Spending Limit (PHP)').props.onChangeText('3000');tree=render();
 assert(button(tree,'Done'),'Editing from review returns with Done');
 button(tree,'Done').props.onPress();tree=render();
 assert(review(tree,'Amount').props.value.includes('₱3,000.00'));
 assert.equal(hardware(),true,'Hardware Back from a new-limit review goes to the previous step');tree=render();
 assert(text(tree).includes('Step 3 of 4'));
 button(tree,'Skip for Now').props.onPress();tree=render();
 await button(tree,'Save Limit').props.onPress();await new Promise(r=>setImmediate(r));
 assert.equal(writes.length,1);
 assert.equal(writes[0][0].cadence,'Weekly');assert.equal(writes[0][0].limitCentavos,300000);assert.equal(writes[0][0].allocations,'[]');
 assert.deepEqual(dismissed,['/budgets']);
 params={cadence:'Custom'};tree=start();
 field(tree,'Spending Limit (PHP)').props.onChangeText('500');tree=render();button(tree,'Next').props.onPress();tree=render();
 assert.equal(button(tree,'Custom Dates').props.selected,true,'New Plan opens with Custom Dates picked');
 assert(field(tree,'Start Date (MM-DD-YYYY)'),'Custom Dates shows the date fields');
 rules=[{id:'r1',cadence:'Monthly',limitCentavos:100000,startDate:'2026-12-01',endDate:null,allocations:'[]'}];params={id:'r1'};
 tree=start();
 assert(button(tree,'Save Limit'),'Existing limits open on review');
 assert(nodes(tree.props.header).some(n=>n.props?.accessibilityLabel==='Delete spending limit'));
 assert.equal(hardware(),false,'Back from an existing limit review leaves the screen');
 rules=[];params={};writes.length=0;actionError='';tree=start();
 field(tree,'Spending Limit (PHP)').props.onChangeText('500');tree=render();button(tree,'Next').props.onPress();tree=render();button(tree,'Next').props.onPress();tree=render();
 assert(text(tree).includes('Step 3 of 4'));
 const categoryPicker=()=>nodes(render()).find(n=>n.type==='Categories');
 categoryPicker().props.onChange('Food');tree=render();field(tree,'Category Limit (PHP)').props.onChangeText('500.01');tree=render();
 button(tree,'Add Category Limit').props.onPress();tree=render();
 assert(text(tree).includes('Category limits must fit within your spending limit.'),'Reject a cap one centavo above the overall limit in Category Limits');
 assert.equal(field(tree,'Category Limit (PHP)').props.value,'500.01','Keep the invalid cap available for correction');
 actionError='Category limits must fit within your spending limit.';tree=render();
 field(tree,'Category Limit (PHP)').props.onChangeText('500.00');tree=render();
 assert(!text(tree).includes('Category limits must fit within your spending limit.'),'Clear a stale category error when the draft changes');
 button(tree,'Add Category Limit').props.onPress();tree=render();assert(!text(tree).includes('Category limits must fit within your spending limit.'));
 button(tree,'Review').props.onPress();tree=render();await button(tree,'Save Limit').props.onPress();await new Promise(r=>setImmediate(r));
 assert.equal(writes.length,1,'A cap equal to the overall limit saves');
 assert.equal(writes[0][0].allocations,'[{"category":"Food","limitCentavos":50000}]');
 tree=start();field(tree,'Spending Limit (PHP)').props.onChangeText('500');tree=render();button(tree,'Next').props.onPress();tree=render();button(tree,'Next').props.onPress();tree=render();
 categoryPicker().props.onChange('Food');tree=render();field(tree,'Category Limit (PHP)').props.onChangeText('300');tree=render();button(tree,'Add Category Limit').props.onPress();tree=render();
 categoryPicker().props.onChange('Travel');tree=render();field(tree,'Category Limit (PHP)').props.onChangeText('200.01');tree=render();button(tree,'Add Category Limit').props.onPress();tree=render();
 assert(text(tree).includes('Category limits must fit within your spending limit.'),'Catch a two-cap total that exceeds the limit by one centavo');
 field(tree,'Category Limit (PHP)').props.onChangeText('200');tree=render();button(tree,'Add Category Limit').props.onPress();tree=render();assert(!text(tree).includes('Category limits must fit within your spending limit.'));
 rules=[{id:'saved',cadence:'Monthly',limitCentavos:50000,startDate:'2026-12-01',endDate:null,allocations:'[{"category":"Food","limitCentavos":40000}]'}];params={id:'saved'};tree=start();
 review(tree,'Amount').props.onEdit();tree=render();field(tree,'Spending Limit (PHP)').props.onChangeText('399.99');tree=render();button(tree,'Done').props.onPress();tree=render();
 assert(text(tree).includes('Category limits must fit within your spending limit.'),'Recheck saved caps after lowering the overall amount');
 assert(text(tree).includes('Step 3 of 4'),'Show the correction on the Category Limits step');
 const editFood=nodes(tree).find(n=>n.type==='Button'&&n.props.accessibilityLabel==='Edit limit for Food');editFood.props.onPress();tree=render();
 field(tree,'Category Limit (PHP)').props.onChangeText('399.99');tree=render();button(tree,'Add Category Limit').props.onPress();tree=render();
 assert(!text(tree).includes('Category limits must fit within your spending limit.'));
 button(tree,'Review').props.onPress();tree=render();await button(tree,'Save Limit').props.onPress();await new Promise(r=>setImmediate(r));
 assert.equal(writes.length,2,'A corrected existing draft saves');
 assert.equal(writes[1][0].limitCentavos,39999);
 assert.equal(writes[1][0].allocations,'[{"category":"Food","limitCentavos":39999}]');
 tree=start();
 review(tree,'Category Limits').props.onEdit();tree=render();
 categoryPicker().props.onChange('Travel');tree=render();
 field(tree,'Category Limit (PHP)').props.onChangeText('50');tree=render();
 back(tree);tree=render();
 assert.equal(review(tree,'Category Limits').props.value,'Food · ₱400.00','Back returns to the reviewed caps');
 await button(tree,'Save Limit').props.onPress();await new Promise(r=>setImmediate(r));
 assert.equal(writes.length,3,'The reviewed plan saves');
 assert.equal(writes[2][0].allocations,rules[0].allocations,'Save writes only the caps shown in Review');
 console.log('Spending limit steps passed: one step at a time, amount check, Back between steps, review edits and unchanged save.');
})().catch(e=>{console.error(e);process.exitCode=1;});
