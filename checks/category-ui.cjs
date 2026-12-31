const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
let state = { resolved:'2026-11', plan:{limitCentavos:null,allocations:[],signature:'[null,[]]'}, loading:false,error:'',reload:async()=>{} };
const jsx = {jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
const mocks = {
 'react/jsx-runtime':jsx, 'react-native':{Text:'Text'},
 'expo-router':{useLocalSearchParams:()=>({month:'2026-11'})},
 '../hooks/use-safe-router':{useSafeRouter:()=>({push(){}})},
 '../components/bulsa-screen':{BulsaScreen:'Screen'}, '../components/bulsa-button':{BulsaButton:'Button'},
 '../components/bulsa-form':{BackButton:'Back',ReadState:'ReadState',useUI:()=>({})},
 '../components/screen-top':{ScreenTop:'Top'},'../components/category-limit-form':{CategoryLimitForm:'Editor'},
 '../hooks/use-category-plan':{useCategoryPlan:()=>state}, '../lib/validation':{localDate:()=> '2026-11-12'},
};
const result={exports:{}};
const code=ts.transpileModule(fs.readFileSync('src/app/category-limits.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+code+'})')(name=>mocks[name]??require(name),result,result.exports);
const screen=result.exports.default;
assert.notEqual(screen().type,'Editor','Do not freeze a missing limit inside the draft editor');
state={...state,plan:{limitCentavos:10000,allocations:[],signature:'[10000,[]]'}};
assert.equal(screen().type,'Editor','Returning from monthly setup opens category editor');
state={...state,loading:true};assert.equal(screen().type,'Editor','Focus refresh keeps existing draft mounted');
state={...state,loading:false,error:'Read failed'};assert.equal(screen().type,'Editor','Retry keeps existing draft mounted');
assert.equal(screen().props.sourceError,'Read failed');
console.log('Category route checks passed: no-limit setup return and draft-preserving refresh/error. Native rendering not covered.');
async function categorySaveChecks(){
 let refs=null,refCursor=0,slots=[],cursor=0,writes=[],back=0,backPress=null,refreshes=0,toasts=[],guard=null,ledgerFailure='',reloads=0;
 const nativeMocks={
  '../hooks/use-responsive':{useResponsive:()=>({width:390,fontScale:1,compact:false,screenPadding:24,contentWidth:342})},'./flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'react/jsx-runtime':jsx,
  react:{useState(x){const i=cursor++;if(!(i in slots))slots[i]=typeof x==='function'?x():x;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useRef(x){if(!refs)return{current:x};const i=refCursor++;return refs[i]??={current:x};},useEffect(){},useCallback:f=>f,useMemo:f=>f()},
  'react-native':{Text:'Text',View:'View',Pressable:'Pressable',BackHandler:{addEventListener:(_,handler)=>{backPress=handler;return{remove(){}};}}},
  'expo-router':{useFocusEffect(fn){fn();}},
  '../hooks/use-safe-router':{useSafeRouter:()=>({back(){back++;},push(){}})},
  '../hooks/use-discard-guard':{useDiscardGuard:(dirty,options)=>{guard={dirty,options};return{discardPopup:dirty?'DiscardPopup':null,allowLeave(){}};}},
  './saved-toast':{showSavedMessage:text=>toasts.push(text)},
  '../storage/choices':{getChoices:async()=>[]},
  '../storage/categories':{saveCategoryAllocations:async(...args)=>writes.push(args)},
  '../hooks/use-ledger':{useLedger:()=>ledgerFailure?{data:null,error:ledgerFailure,reload:async()=>{reloads++;}}:({error:'',data:{transactions:[{type:'expense',category:'Old Place',amountCentavos:500,date:'2026-11-05'},{type:'expense',category:'Food',amountCentavos:2500,date:'2026-11-06'},{type:'expense',category:'Food',amountCentavos:999,date:'2026-10-31'}]}}),useSaveAction:()=>({busy:false,error:'',clearError(){},run:async fn=>{await fn();return true;}})},
  '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{}}),useBulsaLook:()=>({colors:{}})},
  '../hooks/use-category-icons':{useCategoryIcons:()=>({symbolFor:()=>({ios:'tag',android:'sell',web:'sell'})})},
  './bulsa-screen':{BulsaScreen:'Screen'},'./bulsa-button':{BulsaButton:'Button'},'./bulsa-form':{BackButton:'Back',Field:'Field',useUI:()=>({})},
  './stitches':{SewnBar:'SewnBar'},'./bulsa-ui':{AmountCard:'AmountCard',Chip:'Chip',ChipGrid:'ChipGrid',IconTile:'IconTile',Icons:{}},
  './undo-notice':{UndoBar:'UndoBar'},'../services/feedback':{feedback(){}},
  './monthly-limit-notice':{SoftButton:'SoftButton',SpendingProgress:'Progress'},
 };
 const load=require('./load-typescript.cjs').createLoader();
 nativeMocks['../constants/shape']=load('src/constants/shape.ts');nativeMocks['./screen-top']={ScreenTop:'Top'};
 for(const lib of ['choices','editing','form-money','money','display-date'])nativeMocks['../lib/'+lib]=load('src/lib/'+lib+'.ts');
 const m={exports:{}};
 const compiled=ts.transpileModule(fs.readFileSync('src/components/category-limit-form.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 vm.runInThisContext('(function(require,module,exports){'+compiled+'})')(n=>{assert(n in nativeMocks,n);return nativeMocks[n]},m,m.exports);
 const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.header),...nodes(t.props?.children),...nodes(t.props?.footer)]:[];
 // Add is a small button in the header.
 const button=(t,title)=>nodes(t).find(n=>(n.type==='Button'||n.type==='Chip'&&n.props.label==='Add')&&(n.props.title===title||n.props.accessibilityLabel===title));
 const chip=(t,label)=>nodes(t).find(n=>n.type==='Chip'&&(n.props.label===label||n.props.accessibilityLabel===label));
 const text=t=>Array.isArray(t)?t.map(text).join(''):t&&typeof t==='object'?text(t.props?.children):typeof t==='string'||typeof t==='number'?String(t):'';
 // useState order: opened plan, category, amount, custom choices (slot 3), ...
 slots[3]=['Travel'];
 function render(allocations=[]){cursor=0;refCursor=0;return m.exports.CategoryLimitForm({month:'2026-11',initial:{limitCentavos:10000,allocations,signature:'original'},sourceError:'',sourceLoading:false,retry:async()=>{refreshes++;}});}
 let t=render();
 // The add sheet (category chips + Limit + Save) stays closed until asked for.
 assert(!nodes(t).some(n=>n.type==='ChipGrid'),'Sheet stays closed until asked for');
 assert(text(t).includes('November 2026 limit given to categories')&&text(t).includes('of ₱100.00')&&nodes(t).some(n=>n.type==='RealMoney'&&Number(n.props.centavos)===0),'The total of the category limits against the whole limit');
 assert.equal(guard.dirty,false,'Nothing typed: leaving does not ask');
 button(t,'Add Category Limit').props.onPress();t=render();
 assert.equal(guard.dirty,false,'An untouched sheet does not ask either');
 const groups=tree=>nodes(tree).filter(n=>n.props?.accessibilityRole==='radiogroup').map(n=>n.props.accessibilityLabel);
 assert.deepEqual(groups(t),['Category Limit Categories','Your Custom Categories','Previously Used Categories']);
 assert(nodes(nodes(t).find(n=>n.type==='ChipGrid')).filter(n=>n.type==='Chip').every(n=>n.props.stacked&&n.props.icon),'Category chips show their icons in the equal-width grid');
 assert(chip(t,'Old Place'),'Historical expense labels remain available');
 assert(!chip(t,'Everything Else'),'Computed Everything Else is not selectable');
 assert(nodes(t).find(n=>n.type==='SoftButton')?.props.expanded,'While the sheet is open, Add category limit is the secondary toggle');
 assert.equal(button(t,'Save Category Limit').props.title,'Save','The sheet Save is the one primary action');
 chip(t,'Food').props.onPress();t=render();
 assert.equal(guard.dirty,true,'A picked category in the open sheet asks before leaving');
 assert(JSON.stringify(t).includes('DiscardPopup'),'The screen renders the discard popup');
 assert.equal(backPress(),true,'Hardware Back is handled while the editor is open');t=render();
 assert(!nodes(t).some(n=>n.type==='ChipGrid')&&button(t,'Add Category Limit'),'Hardware Back closes the inline editor first');
 assert.equal(writes.length,0,'Closing the editor with Back does not save');
 assert.equal(backPress(),false,'With the editor closed, hardware Back leaves the screen');
 button(t,'Add Category Limit').props.onPress();t=render();
 assert.equal(chip(t,'Food').props.selected,false,'Back cleared the draft category');
 chip(t,'Food').props.onPress();t=render();
 assert.equal(chip(t,'Food').props.selected,true,'Selected category is shown on its chip');
 assert.equal(chip(t,'Transport').props.selected,false);
 nodes(t).find(n=>n.type==='AmountCard'&&n.props.label==='Limit').props.onChangeText('60');button(render(),'Save Category Limit').props.onPress();
 await new Promise(r=>setImmediate(r));
 assert.deepEqual(writes[0],['2026-11',[{category:'Food',limitCentavos:6000}],'bulsa.db','original']);
 assert.equal(back,0,'Saving stays on Category limits (leaving is by Back only)');
 assert.equal(refreshes,1,'Saving reads the plan again so the screen refreshes in place');
 assert.deepEqual(toasts.splice(0),['Category limit saved.']);
 t=render();assert(!nodes(t).some(n=>n.type==='ChipGrid')&&button(t,'Add Category Limit'),'Saving closes the sheet');
 assert.equal(guard.dirty,false,'After a save nothing is left to discard');
 slots=[];slots[3]=['Travel'];t=render([{category:'Food',limitCentavos:7000}]);
 assert(text(t).includes('of ₱100.00')&&nodes(t).some(n=>n.type==='RealMoney'&&Number(n.props.centavos)===7000));
 const bar=nodes(t).find(n=>n.type==='Progress');
 assert.deepEqual([bar.props.spent,bar.props.limit],[2500,7000],'Each row bar counts only this month');
 assert(chip(t,'Add limit for Old Place'),'A category spent on without a limit offers Add limit');
 assert(!chip(t,'Add limit for Food'),'Limited categories do not');
 chip(t,'Add limit for Old Place').props.onPress();t=render([{category:'Food',limitCentavos:7000}]);
 assert.equal(chip(t,'Old Place').props.selected,true,'Add limit opens the sheet with that category picked');
 chip(t,'Transport').props.onPress();t=render([{category:'Food',limitCentavos:7000}]);nodes(t).find(n=>n.type==='AmountCard').props.onChangeText('31');button(render(),'Save Category Limit').props.onPress();
 await new Promise(r=>setImmediate(r));assert.equal(writes.length,1,'Over-allocation creates no write');
 assert(nodes(render()).some(n=>n.type==='Text'&&n.props.children==='Category limits cannot exceed the monthly limit.'));
 nodes(render()).find(n=>n.type==='AmountCard').props.onChangeText('30');
 assert(!text(render()).includes('Category limits cannot exceed'),'A corrected amount clears the old message');button(render(),'Save Category Limit').props.onPress();
 await new Promise(r=>setImmediate(r));
 assert.deepEqual(writes[1][1],[{category:'Food',limitCentavos:7000},{category:'Transport',limitCentavos:3000}],'A total equal to the monthly limit saves');
 slots=[];slots[3]=['Travel'];t=render([{category:'Food',limitCentavos:7000}]);
 chip(t,'Remove limit for Food').props.onPress();await new Promise(r=>setImmediate(r));
 assert.deepEqual(writes[2],['2026-11',[],'bulsa.db','original'],'Remove saves without that category');
 assert.equal(back,0,'Removing stays on Category limits');
 const undo=(rows=[])=>nodes(render(rows)).find(n=>n.type==='UndoBar');
 assert.equal(undo().props.message,'Food limit removed · ₱70.00','Undo names the limit');
 // Undo adds the limit back to the rows of now, so a limit saved in between stays.
 undo([{category:'Bills',limitCentavos:1000}]).props.onUndo();await new Promise(r=>setImmediate(r));
 assert.deepEqual(writes[3][1],[{category:'Bills',limitCentavos:1000},{category:'Food',limitCentavos:7000}]);
 assert(!undo(),'After Undo the bar closes');assert.equal(toasts.at(-1),'Category limit restored.');
 const two=[{category:'Bills',limitCentavos:1000},{category:'Food',limitCentavos:7000}];
 chip(render(two),'Remove limit for Bills').props.onPress();await new Promise(r=>setImmediate(r));
 chip(render([two[1]]),'Remove limit for Food').props.onPress();await new Promise(r=>setImmediate(r));
 undo().props.onUndo();await new Promise(r=>setImmediate(r));
 assert.equal(undo([two[1]]).props.message,'Bills limit removed · ₱10.00','Two removals can both be undone');
 undo([two[1]]).props.onDismiss();assert(!undo([two[1]]));
 // Opening the sheet brings it into view: its top first, then the amount once a category is picked.
 slots=[];slots[3]=['Travel'];const moves=[];refs=[];
 button(render(),'Add Category Limit').props.onPress();t=render();
 t.props.scrollRef.current={scrollTo:({y})=>moves.push(y),scrollToEnd:()=>moves.push('end')};
 const sheet=()=>nodes(render()).find(n=>n.props?.onLayout);
 sheet().props.onLayout({nativeEvent:{layout:{y:300}}});assert.deepEqual(moves,[288]);
 sheet().props.onLayout({nativeEvent:{layout:{y:320}}});assert.deepEqual(moves,[288],'Later size changes do not move the screen');
 chip(render(),'Food').props.onPress();assert.deepEqual(moves,[288,'end'],'Picking a category shows the amount');
 refs=null;slots=[];slots[3]=['Travel'];
 // Records that could not be read are never shown as ₱0.00 spent.
 ledgerFailure='Could not read your records.';t=render([{category:'Food',limitCentavos:7000}]);
 assert(!text(t).includes('₱0.00 of ₱70.00')&&!nodes(t).some(n=>n.type==='Progress'),'No false spending without records');
 assert(text(t).includes(ledgerFailure));button(t,'Refresh Spending').props.onPress();assert.equal(reloads,1);ledgerFailure='';
 // With the sheet closed, the screen shows the latest plan (for example, after its refresh).
 t=render([{category:'Bills',limitCentavos:1000}]);assert(chip(t,'Remove limit for Bills')&&!chip(t,'Remove limit for Food'),'A refreshed plan replaces the rows in place');
 // An open sheet keeps the plan it opened on, so its save is still checked against what the user saw.
 slots=[];slots[3]=['Travel'];
 const renderPlan=signature=>{cursor=0;return m.exports.CategoryLimitForm({month:'2026-11',initial:{limitCentavos:10000,allocations:[],signature},sourceError:'',sourceLoading:false,retry:async()=>{}});};
 button(renderPlan('first'),'Add Category Limit').props.onPress();chip(renderPlan('changed'),'Food').props.onPress();
 nodes(renderPlan('changed')).find(n=>n.type==='AmountCard').props.onChangeText('10');button(renderPlan('changed'),'Save Category Limit').props.onPress();
 await new Promise(r=>setImmediate(r));
 assert.equal(writes.at(-1)[3],'first','An open sheet saves against the plan it opened on');
 console.log('Category editor passed: one-action save, signature retained, over-allocation rejected before writing, row bars and Add limit.');
}
categorySaveChecks().catch(e=>{console.error(e);process.exitCode=1;});
