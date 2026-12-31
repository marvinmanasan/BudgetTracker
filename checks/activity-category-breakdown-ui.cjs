const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
let slots=[],cursor=0;
const icons=[];
const mocks = {
 '../services/feedback':{withInteractionSound:action=>action},react:{useMemo:f=>f(),useState(initial){const i=cursor++;if(!(i in slots))slots[i]=initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];}},'../constants/type':{displayText:()=>({}),liftHeading:()=>({})},'react/jsx-runtime':jsx,'react-native':{Text:'Text',View:'View',Pressable:'Pressable'},'../types/wallet':{},'../lib/spending-statistics':load('src/lib/spending-statistics.ts'),'../lib/display-date':load('src/lib/display-date.ts'),'../lib/money':load('src/lib/money.ts'),'../hooks/use-current-date':{useCurrentDate:()=> '2026-12-02'},'../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{}}),useBulsaLook:()=>({colors:{}})},'../hooks/use-category-icons':{useCategoryIcons:()=>({symbolFor:name=>{icons.push(name);return {ios:'tag',android:'sell',web:'sell'};}})},'./bulsa-symbol':{BulsaSymbol:'Symbol'},'./bulsa-ui':{chipColors:()=>({ink:'hue'}),IconTile:'IconTile'},'./bulsa-form':{useUI:()=>({card:'card',row:'row',heading:'heading',caption:'caption',body:'body',error:'error'})}};
const moduleObject={exports:{}};
const code=ts.transpileModule(fs.readFileSync('src/components/activity-category-breakdown.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+code+'})')(name=>{assert(name in mocks,name);return mocks[name]},moduleObject,moduleObject.exports);
const render=(props)=>{cursor=0;return moduleObject.exports.ActivityCategoryBreakdown(props);};
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children)]:[];
const text=t=>nodes(t).filter(n=>n.type==='Text').map(n=>Array.isArray(n.props.children)?n.props.children.join(''):String(n.props.children)).join(' ');
const data={wallets:[],transfers:[],changes:[],transactions:[
 {id:'food',type:'expense',amountCentavos:124300,category:'Food',walletId:'cash',date:'2026-12-01'},
 {id:'transport',type:'expense',amountCentavos:24600,category:'Transport',walletId:'cash',date:'2026-12-02'},
 {id:'salary',type:'income',amountCentavos:80000,category:'Salary',walletId:'cash',date:'2026-12-02'},
 {id:'old',type:'expense',amountCentavos:99900,category:'Old',walletId:'cash',date:'2026-11-30'},
 {id:'bank',type:'expense',amountCentavos:50000,category:'Bills',walletId:'bank',date:'2026-12-02'},
]};
let tree=render({data,month:'',walletId:'cash'}),output=text(tree);
const toggle=t=>nodes(t).find(n=>n.type==='Pressable'&&n.props.accessibilityState&&'expanded' in n.props.accessibilityState);
assert(output.includes('Spending · December'),'Breakdown is visible by default with the month in its heading: '+output);
assert.equal(toggle(tree).props.accessibilityLabel,'Spending, December 2026','Unfiltered month defaults to current month');
assert.equal(toggle(tree).props.accessibilityState.expanded,true,'Breakdown starts expanded');
assert(output.includes('Food')&&output.includes('₱1,243.00'),'Monthly expense category and formatted amount render');
assert(output.includes('Transport')&&output.includes('₱246.00'),'Second category renders');
assert(!output.includes('Salary')&&!output.includes('Bills')&&!output.includes('Old'),'Income, other wallets and other months are excluded');
assert(!output.includes('Expenses only'),'Footer paragraph removed');
assert(icons.includes('Food')&&icons.includes('Transport'),'Rows use the category icon');
const pieces=t=>nodes(t).filter(n=>n.type==='View'&&n.props.style?.flexBasis===0).map(n=>n.props.style.flexGrow);
assert.deepEqual(pieces(tree),[124300/148900,24600/148900],'Each piece of the bar is as long as its share');
toggle(tree).props.onPress();tree=render({data,month:'',walletId:'cash'});output=text(tree);
assert.equal(toggle(tree).props.accessibilityState.expanded,false);assert(output.includes('Spending · December')&&!output.includes('Food'),'Collapsed card keeps only its heading');
toggle(tree).props.onPress();tree=render({data,month:'',walletId:'cash'});assert(text(tree).includes('Food'),'Card expands again');
tree=render({data,month:'2026-11'});output=text(tree);
assert(output.includes('Spending · November')&&output.includes('Old')&&!output.includes('Food'),'Applied Activity month controls the breakdown');
tree=render({data,month:'2025-11'});assert(text(tree).includes('Spending · November 2025'),'Other years keep the year');
tree=render({data:{...data,transactions:[]},month:'2026-12'});assert(text(tree).includes('No expenses in December 2026.'),'Empty month has a clear explanation: '+text(tree));
const pick=[],row=(t,name)=>nodes(t).find(n=>n.type==='Pressable'&&n.props.accessibilityLabel?.startsWith(name+','));
slots=[];const choose=(props={})=>render({data,month:'',walletId:'cash',onSelect:(...args)=>pick.push(args),...props});
assert.equal(row(choose(),'Food').props.accessibilityLabel,'Food, ₱1,243.00, 83% of spending','Rows say their share');
row(choose(),'Food').props.onPress();assert.deepEqual(pick.pop(),['Food','2026-12'],'Tapping a category picks it with the shown month');
assert.equal(row(choose({selected:'Food'}),'Food').props.accessibilityState.selected,true);
row(choose({selected:'Food'}),'Food').props.onPress();assert.deepEqual(pick.pop(),[undefined,'2026-12'],'Tapping it again clears it');
const many={...data,transactions:Array.from({length:8},(_,i)=>({id:'m'+i,type:'expense',amountCentavos:(8-i)*1000,category:'C'+i,walletId:'cash',date:'2026-12-02'}))};
const shownRows=t=>nodes(t).filter(n=>n.type==='Pressable'&&/^C\d,/.test(n.props.accessibilityLabel??'')).length;
assert.equal(shownRows(choose({data:many})),5,'Long months start with the five largest');
assert.equal(pieces(choose({data:many})).length,6,'The other categories are one last piece');assert(Math.abs(pieces(choose({data:many})).reduce((a,b)=>a+b)-1)<1e-9,'The bar is whole');
assert(row(choose({data:many,selected:'C7'}),'C7'),'A chosen small category stays visible');
nodes(choose({data:many})).filter(n=>n.type==='Pressable').at(-1).props.onPress();assert.equal(shownRows(choose({data:many})),8,'Show all lists the rest');
// Activity's Summary hands over its own totals: a plain heading, always open.
slots=[];pick.length=0;const summary={totalCentavos:1000,categories:[{category:'Food',amountCentavos:1000}],name:'in this week'};
tree=render({data,period:summary,onSelect:(...args)=>pick.push(args)});assert(text(tree).includes('Spending by category')&&!toggle(tree)&&!text(tree).includes('Transport'));
row(tree,'Food').props.onPress();assert.equal(pick.pop()[0],'Food');
assert(text(render({data,period:{totalCentavos:0,categories:[],name:'in this week'}})).includes('No expenses in this week.'));
console.log('Activity category breakdown UI passed: default expanded, collapse toggle, month and wallet scope, expense-only totals, icons, one bar of shares and empty state.');
