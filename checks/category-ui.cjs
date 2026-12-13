const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
let state = { resolved:'2026-11', plan:{limitCentavos:null,allocations:[],signature:'[null,[]]'}, loading:false,error:'',reload:async()=>{} };
const jsx = {jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
const mocks = {
 'react/jsx-runtime':jsx, 'react-native':{Text:'Text'},
 'expo-router':{useLocalSearchParams:()=>({month:'2026-11'}),useRouter:()=>({push(){}})},
 '../components/bulsa-screen':{BulsaScreen:'Screen'}, '../components/bulsa-button':{BulsaButton:'Button'},
 '../components/bulsa-form':{BackButton:'Back',ReadState:'ReadState',useUI:()=>({})},
 '../components/category-limit-form':{CategoryLimitForm:'Editor'},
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
 let slots=[],cursor=0,writes=[],back=0,backPress=null;
 const nativeMocks={
  'react/jsx-runtime':jsx,
  react:{useState(x){const i=cursor++;if(!(i in slots))slots[i]=typeof x==='function'?x():x;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useRef:x=>({current:x}),useEffect(){},useCallback:f=>f,useMemo:f=>f()},
  'react-native':{Text:'Text',View:'View',Pressable:'Pressable',BackHandler:{addEventListener:(_,handler)=>{backPress=handler;return{remove(){}};}}},
  'expo-router':{useRouter:()=>({back(){back++;}}),useFocusEffect(fn){fn();}},
  '../storage/choices':{getChoices:async()=>[]},
  '../storage/categories':{saveCategoryAllocations:async(...args)=>writes.push(args)},
  '../hooks/use-ledger':{useLedger:()=>({data:{transactions:[{type:'expense',category:'Old Place',amountCentavos:500,date:'2026-11-05'},{type:'expense',category:'Food',amountCentavos:2500,date:'2026-11-06'},{type:'expense',category:'Food',amountCentavos:999,date:'2026-10-31'}]}}),useSaveAction:()=>({busy:false,error:'',run:async fn=>{await fn();return true;}})},
  '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{}})},
  '../hooks/use-category-icons':{useCategoryIcons:()=>({symbolFor:()=>({ios:'tag',android:'sell',web:'sell'})})},
  './bulsa-screen':{BulsaScreen:'Screen'},'./bulsa-button':{BulsaButton:'Button'},'./bulsa-form':{BackButton:'Back',Field:'Field',useUI:()=>({})},
  './bulsa-ui':{AmountCard:'AmountCard',Chip:'Chip',ChipGrid:'ChipGrid',IconTile:'IconTile',Icons:{}},
  './monthly-limit-notice':{SoftButton:'SoftButton',SpendingProgress:'Progress'},
 };
 const load=require('./load-typescript.cjs').createLoader();
 for(const lib of ['choices','editing','form-money','money','display-date'])nativeMocks['../lib/'+lib]=load('src/lib/'+lib+'.ts');
 const m={exports:{}};
 const compiled=ts.transpileModule(fs.readFileSync('src/components/category-limit-form.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 vm.runInThisContext('(function(require,module,exports){'+compiled+'})')(n=>{assert(n in nativeMocks,n);return nativeMocks[n]},m,m.exports);
 const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children),...nodes(t.props?.footer)]:[];
 const button=(t,title)=>nodes(t).find(n=>n.type==='Button'&&(n.props.title===title||n.props.accessibilityLabel===title));
 const chip=(t,label)=>nodes(t).find(n=>n.type==='Chip'&&(n.props.label===label||n.props.accessibilityLabel===label));
 const text=t=>Array.isArray(t)?t.map(text).join(''):t&&typeof t==='object'?text(t.props?.children):typeof t==='string'||typeof t==='number'?String(t):'';
 slots[4]=['Travel'];
 function render(allocations=[]){cursor=0;return m.exports.CategoryLimitForm({month:'2026-11',initial:{limitCentavos:10000,allocations,signature:'original'},sourceError:'',sourceLoading:false,retry(){}});}
 let t=render();
 // The add sheet (category chips + Limit + Save) stays closed until asked for.
 assert(!nodes(t).some(n=>n.type==='ChipGrid'),'Sheet stays closed until asked for');
 assert(text(t).includes('₱0.00 of ₱100.00 limit used by categories'));
 button(t,'Add Category Limit').props.onPress();t=render();
 const groups=tree=>nodes(tree).filter(n=>n.props?.accessibilityRole==='radiogroup').map(n=>n.props.accessibilityLabel);
 assert.deepEqual(groups(t),['Category Limit Categories','Your Custom Categories','Previously Used Categories']);
 assert(nodes(nodes(t).find(n=>n.type==='ChipGrid')).filter(n=>n.type==='Chip').every(n=>n.props.stacked&&n.props.icon),'Category chips show their icons in the equal-width grid');
 assert(chip(t,'Old Place'),'Historical expense labels remain available');
 assert(!chip(t,'Everything Else'),'Computed Everything Else is not selectable');
 assert(nodes(t).find(n=>n.type==='SoftButton')?.props.expanded,'While the sheet is open, Add category limit is the secondary toggle');
 assert.equal(button(t,'Save Category Limit').props.title,'Save','The sheet Save is the one primary action');
 chip(t,'Food').props.onPress();t=render();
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
 assert.equal(back,1,'One save persists and exits');
 slots=[];slots[4]=['Travel'];t=render([{category:'Food',limitCentavos:7000}]);
 assert(text(t).includes('₱70.00 of ₱100.00 limit used by categories'));
 const bar=nodes(t).find(n=>n.type==='Progress');
 assert.deepEqual([bar.props.spent,bar.props.limit],[2500,7000],'Each row bar counts only this month');
 assert(chip(t,'Add limit for Old Place'),'A category spent on without a limit offers Add limit');
 assert(!chip(t,'Add limit for Food'),'Limited categories do not');
 chip(t,'Add limit for Old Place').props.onPress();t=render([{category:'Food',limitCentavos:7000}]);
 assert.equal(chip(t,'Old Place').props.selected,true,'Add limit opens the sheet with that category picked');
 chip(t,'Transport').props.onPress();t=render([{category:'Food',limitCentavos:7000}]);nodes(t).find(n=>n.type==='AmountCard').props.onChangeText('31');button(render(),'Save Category Limit').props.onPress();
 await new Promise(r=>setImmediate(r));assert.equal(writes.length,1,'Over-allocation creates no write');
 assert(nodes(render()).some(n=>n.type==='Text'&&n.props.children==='Category limits cannot exceed the monthly limit.'));
 nodes(render()).find(n=>n.type==='AmountCard').props.onChangeText('30');button(render(),'Save Category Limit').props.onPress();
 await new Promise(r=>setImmediate(r));
 assert.deepEqual(writes[1][1],[{category:'Food',limitCentavos:7000},{category:'Transport',limitCentavos:3000}],'A total equal to the monthly limit saves');
 slots=[];slots[4]=['Travel'];t=render([{category:'Food',limitCentavos:7000}]);
 chip(t,'Remove limit for Food').props.onPress();await new Promise(r=>setImmediate(r));
 assert.deepEqual(writes[2],['2026-11',[],'bulsa.db','original'],'Remove saves without that category');
 console.log('Category editor passed: one-action save, signature retained, over-allocation rejected before writing, row bars and Add limit.');
}
categorySaveChecks().catch(e=>{console.error(e);process.exitCode=1;});
