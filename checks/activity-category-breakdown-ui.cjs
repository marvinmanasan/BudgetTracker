const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
const mocks={react:{useMemo:f=>f()},'react/jsx-runtime':jsx,'react-native':{Text:'Text',View:'View'},'../types/wallet':{},'../lib/spending-statistics':load('src/lib/spending-statistics.ts'),'../lib/display-date':load('src/lib/display-date.ts'),'../lib/money':load('src/lib/money.ts'),'../hooks/use-current-date':{useCurrentDate:()=> '2026-12-02'},'./bulsa-form':{useUI:()=>({card:'card',row:'row',heading:'heading',caption:'caption',body:'body',error:'error'})}};
const moduleObject={exports:{}};
const code=ts.transpileModule(fs.readFileSync('src/components/activity-category-breakdown.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+code+'})')(name=>{assert(name in mocks,name);return mocks[name]},moduleObject,moduleObject.exports);
const render=(props)=>moduleObject.exports.ActivityCategoryBreakdown(props);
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
assert(output.includes('Spending by Category'),'Breakdown is visible by default');
assert(output.includes('December 2026'),'Unfiltered month defaults to current month');
assert(output.includes('Food')&&output.includes('₱1,243.00'),'Monthly expense category and formatted amount render');
assert(output.includes('Transport')&&output.includes('₱246.00'),'Second category renders');
assert(!output.includes('Salary')&&!output.includes('Bills')&&!output.includes('Old'),'Income, other wallets and other months are excluded');
assert(!nodes(tree).some(n=>n.type==='Button'),'Breakdown has no show/hide button');
tree=render({data,month:'2026-11'});output=text(tree);
assert(output.includes('November 2026')&&output.includes('Old')&&!output.includes('Food'),'Applied Activity month controls the breakdown');
tree=render({data:{...data,transactions:[]},month:'2026-12'});assert(text(tree).includes('No expenses in December 2026.'),'Empty month has a clear explanation: '+text(tree));
console.log('Activity category breakdown UI passed: default visibility, month and wallet scope, expense-only totals, empty state and no toggle.');
