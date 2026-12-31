const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
// Only MonthStepper keeps hook state, so each function component call restarts the hook cursor.
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...(typeof t.type==='function'?nodes((cursor=0,t.type(t.props))):nodes(t.props?.children))]:[];
let slots=[],cursor=0;
const icon=name=>({ios:name,android:name,web:name});
const mocks = {
 '../services/feedback':{withInteractionSound:action=>action},'./bulsa-symbol':{BulsaSymbol:'Symbol'},'./flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'react/jsx-runtime':jsx,react:{useState(initial){const i=cursor++;if(!(i in slots))slots[i]=initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];}},'react-native':{Text:'Text',View:'View',Pressable:'Pressable'},
 '../constants/type':require('./load-typescript.cjs').createLoader()('src/constants/type.ts'),
 '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{}}),useBulsaLook:()=>({colors:{}})},'../hooks/use-category-icons':{useCategoryIcons:()=>({symbolFor:name=>icon('cat-'+name)})},
 '../hooks/use-responsive':{useResponsive:()=>({fontScale:1})},'../lib/display-date':load('src/lib/display-date.ts'),'../hooks/use-current-date':{useCurrentDate:()=>'2026-12-10'},
 './bulsa-ui':{Chip:'Chip',ChipGrid:'ChipGrid',walletIcon:name=>icon('wallet-'+name),Icons:new Proxy({},{get:(_,name)=>icon(String(name))})}};
const mod={exports:{}};
const compiled=ts.transpileModule(fs.readFileSync('src/components/activity-filters.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+compiled+'})')(name=>{assert(name in mocks,`Unexpected import ${name}`);return mocks[name]},mod,mod.exports);
let filters={},changes=0,month='',cleared=0,payments=[];
const render=()=>{cursor=0;return mod.exports.ActivityFilterPanel({filters,month,monthError:'',expenseCategories:['Food'],incomeSources:['Salary'],payments,onChange:next=>{filters=next;changes++;},onMonth:value=>{month=value;},onClear(){cleared++;}});};
const chip=(t,label)=>nodes(t).find(n=>n.type==='Chip'&&n.props.label===label);
const hasText=(t,text)=>nodes(t).some(n=>n.type==='Text'&&n.props.children===text);
let tree=render();
assert(hasText(tree,'Filters'),'Sheet title');
assert(hasText(tree,'Category or Source'),'All records explain that category and source names are combined');
assert(chip(tree,'All').props.selected,'All types is selected by default');
assert(chip(tree,'All').props.stacked,'Type chips are stacked with icons');
assert.equal(chip(tree,'Food').props.icon.ios,'cat-Food','Category chips use the category icon');
assert(chip(tree,'Starting Balance')&&chip(tree,'Adjustment'),'Every record type stays filterable');
let expenseType=chip(tree,'Expense'); expenseType.props.onPress();
tree=render();
assert(chip(tree,'Expense').props.selected);
assert(hasText(tree,'Expense Category'),'Expense filter has a specific category label');
assert(chip(tree,'Food'));
assert(!chip(tree,'Salary'),'Expense filter does not show income sources');
chip(tree,'Food').props.onPress();
tree=render(); assert.equal(filters.category,'Food');assert(chip(tree,'Food').props.selected);
chip(tree,'Income').props.onPress();
tree=render();
assert.equal(filters.category,undefined,'Changing record type clears a category that does not belong to the new type');
assert(hasText(tree,'Income Source'));
assert(chip(tree,'Salary'));
assert(!chip(tree,'Food'));
chip(tree,'Transfer').props.onPress();
tree=render();
assert(!nodes(tree).some(n=>n.type==='Text'&&String(n.props.children).includes('Category')),'Non-transaction record types do not show irrelevant category filters');
assert(changes>=4);
// Month stepper and All months chip.
assert(hasText(tree,'All months')&&chip(tree,'All months').props.selected,'All months is the default');
const press=(t,label)=>nodes(t).find(n=>n.type==='Pressable'&&n.props.accessibilityLabel===label).props.onPress();
press(tree,'Next month');assert.equal(month,'2027-01','Stepper starts from the current month');tree=render();
assert(hasText(tree,'January 2027')&&!chip(tree,'All months').props.selected);
press(tree,'Previous month');assert.equal(month,'2026-12');tree=render();
chip(tree,'All months').props.onPress();assert.equal(month,'');tree=render();
press(tree,'Choose month, All months');tree=render();press(tree,'Previous year');tree=render();chip(tree,'Mar').props.onPress();assert.equal(month,'2025-03','Month grid jumps to any month');
// Clear all and payment methods.
tree=render();nodes(tree).find(n=>n.type==='Pressable'&&nodes(n.props.children).some(c=>c.props?.children==='Clear all')).props.onPress();assert.equal(cleared,1);
assert(!hasText(tree,'Payment method'),'Payment filter hidden when every record is Not specified');
payments=['Cash','Not specified'];tree=render();assert(hasText(tree,'Payment method'));assert.equal(chip(tree,'Cash').props.icon.ios,'wallet-Cash','Payment chips use the wallet icon');chip(tree,'Cash').props.onPress();assert.equal(filters.payment,'Cash');
console.log('Activity category filter UI checks passed.');
