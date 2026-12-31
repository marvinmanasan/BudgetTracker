// Spending limit form (2026-12 redesign, docs/changes.md): one edit screen (amount, how it repeats
// or custom dates, optional category limits) and a Review screen. Existing limits open on Review,
// Edit links open the edit screen and Review returns; Back from such an edit returns silently when
// nothing changed, and asks "Discard Changes?" (Keep Editing / Discard Changes) when it did.
// Save still writes the same draft and validates everything.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();
let slots=[],cursor=0,writes=[],backs=0,dismissed=[],hardware,rules=[],actionError='',toasts=[],guard=null,leaves=0,preferenceWrites=[],deletes=[];
const preferences={showMonthlyLimitOnExpense:false};
const react={useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useCallback:f=>f};
let params={},renames=new Map(),saved;
const mocks = {
 '../services/feedback':{withInteractionSound:action=>action},react,'react/jsx-runtime':{jsx:(type,props)=>type?.standIn?type(props):({type,props}),jsxs:(type,props)=>type?.standIn?type(props):({type,props})},'../components/screen-top':{ScreenTop:Object.assign(p=>({type:'Top',props:{disabled:p.disabled,children:[{type:'Back',props:{onPress:p.onBack,disabled:p.disabled,title:p.backLabel}},{type:'Text',props:{children:p.title}},p.children]}}),{standIn:true})},
 '../components/bulsa-switch':{BulsaSwitch:'Switch'}, 'react-native':{useWindowDimensions:()=>({width:390,height:900,fontScale:1}),Text:'Text',View:'View',Pressable:'Pressable',BackHandler:{addEventListener:(name,f)=>{hardware=f;return{remove(){}};}}},
 'expo-router':{useCanGoBack:()=>true,useLocalSearchParams:()=>params,useRouter:()=>({back:()=>backs++,replace:()=>backs++,dismissTo:x=>dismissed.push(x)}),useFocusEffect:f=>f()},
 '../components/confirm-popup':{ConfirmPopup:'ConfirmPopup'},'../components/saved-toast':{showSavedMessage:text=>toasts.push(text)},
 '../hooks/use-discard-guard':{useDiscardGuard:(dirty,options)=>{guard={dirty,options};return{discardPopup:dirty?'DiscardPopup':null,allowLeave(){leaves++;}};}},
 '../components/bulsa-screen':{BulsaScreen:'Screen'},'../components/bulsa-form':{useUI:()=>({}),BackButton:'Back',Field:'Field',ReadState:'ReadState'},
 '../components/bulsa-button':{BulsaButton:'Button'},'../components/category-picker':{CategoryPicker:'Categories'},
 '../components/bulsa-symbol':{BulsaSymbol:'Icon'},
 '../components/bulsa-ui':{AmountCard:'AmountCard',Chip:'Chip',DateChip:'DateChip',IconTile:'IconTile',InfoHint:'InfoHint',SegmentedControl:'SegmentedControl',Icons:new Proxy({},{get:(_,k)=>({ios:String(k),android:String(k),web:String(k)})})},
 '../components/header-delete-button':{HeaderDeleteButton:'DeleteButton'},'../components/centered-popup':{CenteredPopup:'Popup'},
 '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{},preferences,saving:false,save:async patch=>{preferenceWrites.push(patch);Object.assign(preferences,patch);return true;}}),useBulsaLook:()=>({colors:{},preferences,saving:false,save:async patch=>{preferenceWrites.push(patch);Object.assign(preferences,patch);return true;}})},
 '../hooks/use-category-icons':{useCategoryIcons:()=>({renames,symbolFor:()=>({ios:'tag',android:'sell',web:'sell'})})},
 '../hooks/use-spending-limits':{useSpendingLimits:()=>({rules,loading:false,error:'',reload(){}})},
 '../hooks/use-ledger':{useSaveAction:()=>({busy:false,error:actionError,clearError:()=>{actionError='';},run:async work=>{actionError='';try{await work();return true;}catch(cause){actionError=cause.message;return false;}}})},
 '../hooks/use-current-date':{useCurrentDate:()=> '2026-12-08'},
 '../storage/spending-limits':{limitReplacedBy:async()=>saved,saveSpendingLimit:async(...x)=>writes.push(x),deleteSpendingLimit:async(...x)=>deletes.push(x)},
};
for(const file of ['editing','display-date','form-money','money','spending-limits'])mocks['../lib/'+file]=load('src/lib/'+file+'.ts');
const m={exports:{}};
const js=ts.transpileModule(fs.readFileSync('src/app/spending-limit.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+js+'})')(name=>{assert(name in mocks,name);return mocks[name]},m,m.exports);
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children),...nodes(t.props?.footer)]:[];
const text=t=>Array.isArray(t)?t.map(text).join(''):t&&typeof t==='object'?text(t.props?.header)+text(t.props?.children):typeof t==='string'?t:'';
const button=(t,title)=>nodes(t).find(n=>n.type==='Button'&&n.props.title===title);
const chip=(t,label)=>nodes(t).find(n=>n.type==='Chip'&&n.props.label===label);
// Inputs: AmountCard "Limit" / "Category limit", DateChip "Start date" / "End date" (onChange).
const field=(t,label)=>{const n=nodes(t).find(n=>(n.type==='AmountCard'||n.type==='DateChip')&&n.props.label===label);return n&&{...n,props:{...n.props,onChangeText:n.props.onChangeText??n.props.onChange}};};
const repeats=t=>nodes(t).find(n=>n.type==='SegmentedControl');
const review=(t,label)=>nodes(t).find(n=>n.props?.label===label&&n.props.onEdit);
const byLabel=(t,label)=>nodes(t).find(n=>n.props?.accessibilityLabel===label);
const popup=t=>nodes(t).find(n=>n.type==='Popup');
let form;const render=()=>{cursor=0;return form.type(form.props);};
const start=()=>{slots=[];form=m.exports.default();return render();};
const back=tree=>nodes(tree.props.header).find(n=>n.type==='Back').props.onPress();
const ISSUE='Category limits must fit within your spending limit.';
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 let tree=start();
 assert(text(tree).includes('New limit'));assert(field(tree,'Limit'));
 assert.equal(guard.dirty,false,'An untouched new limit leaves without asking');
 assert(!field(tree,'Category limit'),'Category limits stay behind their add chip');
 assert(button(tree,'Add category'));
 assert.equal(repeats(tree).props.value,'Monthly');
 assert.deepEqual(repeats(tree).props.options.map(o=>o.label),['Daily','Weekly','Monthly','Custom'],'Repeats offers all four');
 assert(text(tree).includes('Starts today · Dec 8'));
 button(tree,'Review').props.onPress();tree=render();
 assert(text(tree).includes('Enter a spending limit of zero or more.'),'Amount is checked before Review');
 assert(!button(tree,'Save Limit'));
 field(tree,'Limit').props.onChangeText('2500');tree=render();
 assert.equal(guard.dirty,true,'A typed limit asks "Discard changes?" before leaving the screen');
 repeats(tree).props.onChange('Weekly');tree=render();
 button(tree,'Review').props.onPress();tree=render();
 assert(button(tree,'Save Limit'),'Review has one save button');
 assert(text(tree).includes('Review limit'));
 assert(text(review(tree,'Amount').props.value).includes('₱2,500.00'));
 assert(review(tree,'Repeats').props.value.startsWith('Weekly · starts Dec 8'));
 assert.equal(review(tree,'Categories').props.value,'None');
 back(tree);tree=render();assert.equal(field(tree,'Limit').props.value,'2500','Header Back on a new-limit review returns to the edit screen');
 assert.equal(repeats(tree).props.value,'Weekly');
 assert.equal(backs,0,'Stepping back does not leave the screen');
 button(tree,'Add category').props.onPress();tree=render();
 const picker=()=>nodes(render()).find(n=>n.type==='Categories');
 assert(picker()&&field(render(),'Category limit'),'Add category reveals the category chips and amount');
 picker().props.onBusyChange(true);tree=render();
 assert.equal(hardware(),true);tree=render();assert(text(tree).includes('New limit'),'Cannot leave while a new category is still saving');
 assert.equal(button(tree,'Review').props.disabled,true,'Review waits for a category save');
 picker().props.onBusyChange(false);tree=render();
 button(tree,'Review').props.onPress();tree=render();
 review(tree,'Amount').props.onEdit();tree=render();
 field(tree,'Limit').props.onChangeText('3000');tree=render();
 button(tree,'Review').props.onPress();tree=render();
 assert(review(tree,'Amount').props.value.includes('₱3,000.00'),'Editing from Review returns with Review');
 // Unchanged edit from Review: Back returns to Review silently.
 review(tree,'Amount').props.onEdit();tree=render();
 assert.equal(hardware(),true);tree=render();
 assert(!popup(tree)&&review(tree,'Amount').props.value.includes('₱3,000.00'),'Back from an unchanged edit returns to Review without asking');
 review(tree,'Amount').props.onEdit();tree=render();
 field(tree,'Limit').props.onChangeText('9999');tree=render();field(tree,'Limit').props.onChangeText('3000');tree=render();
 back(tree);tree=render();
 assert(!popup(tree)&&review(tree,'Amount'),'An edit changed back to the snapshot counts as unchanged');
 // Changed edit from Review: Back asks first.
 review(tree,'Amount').props.onEdit();tree=render();
 field(tree,'Limit').props.onChangeText('9999');tree=render();
 assert.equal(hardware(),true);tree=render();
 assert(popup(tree)&&popup(tree).props.plain,'Back from a changed edit started on Review shows the plain Discard Changes popup');
 assert(text(popup(tree)).includes('Discard Changes?'));
 assert.equal(field(tree,'Limit').props.value,'9999','The popup keeps the edit screen behind it');
 assert(!button(tree,'Keep Editing').props.secondary&&!button(tree,'Keep Editing').props.destructive,'Keep Editing is the primary choice');
 assert(button(tree,'Discard Changes').props.destructive,'Discard Changes is destructive');
 assert.equal(hardware(),true);tree=render();
 assert(!popup(tree)&&field(tree,'Limit').props.value==='9999','Hardware Back closes the popup first and keeps the edit');
 back(tree);tree=render();assert(popup(tree),'Header Back also asks');
 button(tree,'Keep Editing').props.onPress();tree=render();
 assert(!popup(tree)&&field(tree,'Limit').props.value==='9999'&&!review(tree,'Amount'),'Keep Editing closes the popup and keeps the edits');
 assert.equal(hardware(),true);tree=render();
 button(tree,'Discard Changes').props.onPress();tree=render();
 assert(!popup(tree),'Discard closes the popup');
 assert(review(tree,'Amount').props.value.includes('₱3,000.00'),'Discard restores the snapshot and returns to Review');
 assert.equal(review(tree,'Repeats').props.value.startsWith('Weekly'),true);
 assert.equal(backs,0,'Discarding stays inside the form');
 assert.equal(hardware(),true,'Hardware Back from a new-limit review goes to the edit screen');tree=render();
 assert(text(tree).includes('New limit'));
 button(tree,'Review').props.onPress();tree=render();
 await button(tree,'Save Limit').props.onPress();await tick();
 assert.equal(writes.length,1);
 assert.equal(writes[0][0].cadence,'Weekly');assert.equal(writes[0][0].limitCentavos,300000);assert.equal(writes[0][0].allocations,'[]');
 assert.equal(writes[0][0].startDate,'2026-12-08');assert.equal(writes[0][0].endDate,null);
 assert.deepEqual(dismissed,['/budgets']);
 assert.equal(leaves,1,'A successful save allows leaving first');assert.deepEqual(toasts.splice(0),['Spending limit saved.']);
 assert.equal(writes[0][3],null,'Nothing to replace: storage refuses if that changed');
 // Replacing a limit from the same day asks before anything is written.
 saved={id:'old',cadence:'Monthly',limitCentavos:100000,startDate:'2026-12-01',endDate:null,allocations:'[]'};
 const ask=()=>nodes(render()).find(n=>n.type==='ConfirmPopup');
 tree=start();field(tree,'Limit').props.onChangeText('900');tree=render();button(tree,'Review').props.onPress();
 await nodes(render()).find(n=>n.type==='Switch').props.onValueChange(true);
 button(render(),'Save Limit').props.onPress();await tick();
 assert.equal(ask().props.title,'Replace your current limit?');assert(ask().props.message.includes('Monthly · ₱1,000.00, started Dec 1'),'The popup names the limit that goes');
 assert.deepEqual([writes.length,preferenceWrites.length,dismissed.length],[1,0,1],'Nothing is saved before the answer');
 assert.equal(hardware(),true);assert(!ask()&&button(render(),'Save Limit'),'Back keeps the current limit and the review');
 button(render(),'Save Limit').props.onPress();await tick();ask().props.onKeep();assert(!ask());assert.equal(writes.length,1);
 button(render(),'Save Limit').props.onPress();await tick();ask().props.onConfirm();await tick();
 assert.equal(writes.length,2);assert.equal(writes[1][3],'old','The agreed limit is passed to storage');
 saved=undefined;writes.pop();preferenceWrites.length=0;preferences.showMonthlyLimitOnExpense=false;dismissed.pop();toasts.length=0;leaves=1;
 // Custom dates: Start today, End defaults to the end of this month (user decision, 2026-12).
 // Budgets has no button of its own for these: New limit, then Custom, gives the same form and the same saved limit.
 params={};tree=start();repeats(tree).props.onChange('Custom');tree=render();
 assert.equal(repeats(tree).props.value,'Custom');
 assert.equal(field(tree,'Start date').props.value,'12-08-2026');
 assert.equal(field(tree,'End date').props.value,'12-31-2026','End defaults to the end of the current month');
 field(tree,'Limit').props.onChangeText('500');field(tree,'End date').props.onChangeText('12-07-2026');tree=render();
 button(tree,'Review').props.onPress();tree=render();
 assert(text(tree).includes('Choose an end date on or after the start date.'),'End before start never reaches Review');
 assert(!button(tree,'Save Limit'));
 field(tree,'End date').props.onChangeText('02-30-2027');tree=render();button(tree,'Review').props.onPress();tree=render();
 assert(text(tree).includes('doesn’t exist'),'An impossible date never reaches Review');
 field(tree,'End date').props.onChangeText('12-08-2026');tree=render();button(tree,'Review').props.onPress();tree=render();
 assert.equal(review(tree,'Repeats').props.value,'Custom · Dec 8 – Dec 8','A one-day range is allowed');
 await button(tree,'Save Limit').props.onPress();await tick();
 assert.deepEqual([writes[1][0].cadence,writes[1][0].startDate,writes[1][0].endDate,writes[1][0].limitCentavos],['Custom','2026-12-08','2026-12-08',50000]);
 rules=[{id:'r1',cadence:'Monthly',limitCentavos:100000,startDate:'2026-12-01',endDate:null,allocations:'[]'}];params={id:'r1'};
 tree=start();
 assert(button(tree,'Save Limit'),'Existing limits open on Review');
 assert(nodes(tree).some(n=>n.type==='InfoHint'&&n.props.text==="Doesn't move wallet money"),'Review keeps one short hint');
 const toggle=()=>nodes(render()).find(n=>n.type==='Switch'&&n.props.accessibilityLabel==='Show on expense form');
 assert(toggle());assert.equal(guard.dirty,false,'An unchanged saved limit leaves without asking');
 // The switch is part of the form: it saves with Save, and counts as a change until then.
 toggle().props.onValueChange(true);
 assert.deepEqual(preferenceWrites,[],'Toggling alone saves nothing');assert.equal(toggle().props.value,true);assert.equal(guard.dirty,true,'A changed switch asks before leaving');
 const trash=nodes(tree.props.header).find(n=>n.props?.accessibilityLabel==='Delete spending limit');
 assert(trash);trash.props.onPress();tree=render();
 const confirm=nodes(tree).find(n=>n.type==='ConfirmPopup');
 assert.equal(confirm.props.title,'Delete spending limit?');assert.deepEqual([confirm.props.confirmLabel,confirm.props.keepLabel],['Delete Limit','Keep Limit'],'One confirmation style');
 assert.equal(hardware(),true,'Hardware Back closes the delete popup first');assert(!nodes(render()).some(n=>n.type==='ConfirmPopup'));
 assert.equal(deletes.length,0,'Keeping the limit deletes nothing');
 await button(render(),'Save Limit').props.onPress();await tick();
 assert.deepEqual(preferenceWrites,[{showMonthlyLimitOnExpense:true}],'Save writes the switch with the limit');
 assert.equal(writes.at(-1)[1].id,'r1','and the limit, together');assert.equal(toasts.at(-1),'Spending limit saved.');toasts.length=0;
 preferences.showMonthlyLimitOnExpense=false;tree=start();dismissed.length=0;
 nodes(tree.props.header).find(n=>n.props?.accessibilityLabel==='Delete spending limit').props.onPress();
 nodes(render()).find(n=>n.type==='ConfirmPopup').props.onConfirm();await tick();
 assert.equal(deletes.length,1,'Delete Limit deletes');
 assert.deepEqual(dismissed,['/budgets'],'Delete leaves the same way as Save');assert.deepEqual(toasts.splice(0),['Spending limit deleted.']);
 tree=start();
 assert.equal(hardware(),false,'Back from an existing limit review leaves the screen');
 writes.length=0;
 rules=[];params={};actionError='';tree=start();
 field(tree,'Limit').props.onChangeText('500');tree=render();button(tree,'Add category').props.onPress();tree=render();
 picker().props.onChange('Food');tree=render();field(tree,'Category limit').props.onChangeText('500.01');tree=render();
 button(tree,'Add Category Limit').props.onPress();tree=render();
 assert(text(tree).includes(ISSUE),'Reject a cap one centavo above the overall limit');
 assert.equal(field(tree,'Category limit').props.value,'500.01','Keep the invalid cap available for correction');
 actionError=ISSUE;tree=render();
 field(tree,'Category limit').props.onChangeText('500.00');tree=render();
 assert(!text(tree).includes(ISSUE),'Clear a stale category error when the draft changes');
 button(tree,'Add Category Limit').props.onPress();tree=render();assert(!text(tree).includes(ISSUE));
 assert(byLabel(tree,'Remove limit for Food'),'An added cap shows as a row with an × to remove it');
 button(tree,'Review').props.onPress();tree=render();await button(tree,'Save Limit').props.onPress();await tick();
 assert.equal(writes.length,1,'A cap equal to the overall limit saves');
 assert.equal(writes[0][0].allocations,'[{"category":"Food","limitCentavos":50000}]');
 tree=start();field(tree,'Limit').props.onChangeText('500');tree=render();button(tree,'Add category').props.onPress();tree=render();
 picker().props.onChange('Food');tree=render();field(tree,'Category limit').props.onChangeText('300');tree=render();button(tree,'Add Category Limit').props.onPress();tree=render();
 button(tree,'Add category').props.onPress();tree=render();
 picker().props.onChange('Travel');tree=render();field(tree,'Category limit').props.onChangeText('200.01');tree=render();button(tree,'Add Category Limit').props.onPress();tree=render();
 assert(text(tree).includes(ISSUE),'Catch a two-cap total that exceeds the limit by one centavo');
 field(tree,'Category limit').props.onChangeText('200');tree=render();button(tree,'Add Category Limit').props.onPress();tree=render();assert(!text(tree).includes(ISSUE));
 byLabel(tree,'Remove limit for Travel').props.onPress();tree=render();
 assert(!byLabel(tree,'Remove limit for Travel')&&byLabel(tree,'Remove limit for Food'),'× removes only that row');
 // A picked category and amount count on Review even without Add; half a draft is caught.
 button(tree,'Add category').props.onPress();tree=render();picker().props.onChange('Bills');tree=render();
 button(tree,'Review').props.onPress();tree=render();
 assert(text(tree).includes('Choose a category and enter its limit.'),'A category without an amount never reaches Review');
 field(tree,'Category limit').props.onChangeText('100');tree=render();button(tree,'Review').props.onPress();tree=render();
 assert.equal(review(tree,'Categories').props.value,'Food · ₱300.00\nBills · ₱100.00');
 rules=[{id:'saved',cadence:'Monthly',limitCentavos:50000,startDate:'2026-12-01',endDate:null,allocations:'[{"category":"Food","limitCentavos":40000}]'}];params={id:'saved'};tree=start();
 review(tree,'Amount').props.onEdit();tree=render();field(tree,'Limit').props.onChangeText('399.99');tree=render();button(tree,'Review').props.onPress();tree=render();
 assert(text(tree).includes(ISSUE),'Recheck saved caps after lowering the overall amount');
 assert(byLabel(tree,'Edit limit for Food'),'Show the correction on the edit screen, next to the category rows');
 byLabel(tree,'Edit limit for Food').props.onPress();tree=render();
 field(tree,'Category limit').props.onChangeText('399.99');tree=render();button(tree,'Add Category Limit').props.onPress();tree=render();
 assert(!text(tree).includes(ISSUE));
 button(tree,'Review').props.onPress();tree=render();await button(tree,'Save Limit').props.onPress();await tick();
 assert.equal(writes.length,2,'A corrected existing draft saves');
 assert.equal(writes[1][0].limitCentavos,39999);
 assert.equal(writes[1][0].allocations,'[{"category":"Food","limitCentavos":39999}]');
 tree=start();
 review(tree,'Categories').props.onEdit();tree=render();
 button(tree,'Add category').props.onPress();tree=render();
 picker().props.onChange('Travel');tree=render();
 field(tree,'Category limit').props.onChangeText('50');tree=render();
 back(tree);tree=render();
 assert.equal(review(tree,'Categories').props.value,'Food · ₱400.00','Back returns to the reviewed caps');
 // Changing a category row or the cadence counts as a change; Discard restores both.
 review(tree,'Categories').props.onEdit();tree=render();
 byLabel(tree,'Remove limit for Food').props.onPress();tree=render();
 repeats(tree).props.onChange('Daily');tree=render();
 back(tree);tree=render();
 assert(popup(tree),'Removing a category row asks before discarding');
 button(tree,'Discard Changes').props.onPress();tree=render();
 assert.equal(review(tree,'Categories').props.value,'Food · ₱400.00','Discard restores the category rows');
 assert(review(tree,'Repeats').props.value.startsWith('Monthly'),'Discard restores the cadence');
 await button(tree,'Save Limit').props.onPress();await tick();
 assert.equal(writes.length,3,'The reviewed plan saves');
 assert.equal(writes[2][0].allocations,rules[0].allocations,'Save writes only the caps shown in Review');
 // Budgets › Category limits opens an existing limit straight on its categories; Back shows Review.
 params={id:'saved',edit:'categories'};tree=start();
 assert(byLabel(tree,'Edit limit for Food')&&!button(tree,'Save Limit'),'edit=categories opens the category rows');
 assert.equal(hardware(),true);tree=render();
 assert(button(tree,'Save Limit'),'Back from there shows Review, not Budgets');
 assert.equal(review(tree,'Categories').props.value,'Food · ₱400.00');
 // The category picker can rename a category while the form is open: storage renames the saved limit,
 // and the draft must follow, or saving would bring back a name that new spending no longer uses.
 rules=[{id:'saved',cadence:'Monthly',limitCentavos:50000,startDate:'2026-12-01',endDate:null,allocations:'[{"category":"Snacks","limitCentavos":10000}]'}];params={id:'saved'};tree=start();
 review(tree,'Categories').props.onEdit();tree=render();
 renames=new Map([['Snacks','Treats']]);
 rules=[{...rules[0],allocations:'[{"category":"Treats","limitCentavos":10000}]'}];form=m.exports.default();tree=render();
 assert(byLabel(tree,'Edit limit for Treats')&&!byLabel(tree,'Edit limit for Snacks'),'A renamed category shows its new name in the draft');
 assert.equal(guard.dirty,false,'The rename is already saved, so it is not an unsaved change');
 back(tree);tree=render();assert(!popup(tree),'Back after only a rename does not ask');
 assert.equal(review(tree,'Categories').props.value,'Treats · ₱100.00');
 await button(tree,'Save Limit').props.onPress();await tick();
 assert.equal(writes.at(-1)[0].allocations,'[{"category":"Treats","limitCentavos":10000}]','Save keeps the new name');
 // A finished limit keeps the name it had.
 rules=[{id:'ended',cadence:'Monthly',limitCentavos:50000,startDate:'2026-10-01',endDate:'2026-10-31',allocations:'[{"category":"Snacks","limitCentavos":10000}]'}];params={id:'ended'};tree=start();
 assert.equal(review(tree,'Categories').props.value,'Snacks · ₱100.00');renames=new Map();
 // A new limit with the running limit's timeline replaces it from the start of that window, so the form says so.
 rules=[{id:'r1',cadence:'Monthly',limitCentavos:100000,startDate:'2026-11-10',endDate:null,allocations:'[]'}];params={};tree=start();
 assert(text(tree).includes('Starts Dec 1'),'A new Monthly limit counts from Dec 1, like storage saves it');
 field(tree,'Limit').props.onChangeText('10');tree=render();button(tree,'Review').props.onPress();tree=render();
 assert.equal(review(tree,'Repeats').props.value,'Monthly · started Dec 1');
 back(tree);tree=render();repeats(tree).props.onChange('Weekly');tree=render();
 assert(text(tree).includes('Starts today · Dec 8'),'Another timeline starts today');
 console.log('Spending limit form passed: amount check, repeats and custom dates, category caps, review edits, Back and unchanged save.');
})().catch(e=>{console.error(e);process.exitCode=1;});
