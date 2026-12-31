const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {createLoader}=require('./load-typescript.cjs'),load=createLoader();
let limit={value:300000,loading:false,error:'',reload:async()=>{}};
let colors={accent:'#8A533A',warning:'#984F40',track:'#EADFD5'};
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
const mocks = {
 '../services/feedback':{withInteractionSound:action=>action},'./motion-views':{SegmentHighlight:'SegmentHighlight'},react:{useState:initial=>[typeof initial==='function'?initial():initial,()=>{}]},'./flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'../constants/type':require('./load-typescript.cjs').createLoader()('src/constants/type.ts'),'./limit-amount':{LimitAmount:'LimitAmount',LIMIT_CARD:{}},'../constants/shape':load('src/constants/shape.ts'),'./stitches':{SewnBar:'SewnBar'},'react/jsx-runtime':jsx,'react-native':{Text:'Text',View:'View',Pressable:'Pressable'},'../hooks/use-safe-router':{useSafeRouter:()=>({push(){}})},'../hooks/use-monthly-limit':{useMonthlyLimit:()=>limit},'../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors}),useBulsaLook:()=>({colors})},'../lib/money':load('src/lib/money.ts'),'../lib/display-date':load('src/lib/display-date.ts'),'../hooks/use-current-date':{useCurrentDate:()=> '2026-12-02'},'./bulsa-button':{BulsaButton:'Button'},'./bulsa-symbol':{BulsaSymbol:'Icon'},'../hooks/use-responsive':{useResponsive:()=>({width:390,fontScale:1,compact:false,screenPadding:24,contentWidth:342})},'./bulsa-ui':{Chip:'Chip',Icons:{}},'./bulsa-form':{useUI:()=>({card:'card',caption:'caption',heading:'heading',body:'body',error:'error'}),ReadState:'ReadState'}};
const componentModule={exports:{}};
const code=ts.transpileModule(fs.readFileSync('src/components/monthly-limit-notice.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+code+'})')(name=>{assert(name in mocks,`Missing mock ${name}`);return mocks[name]},componentModule,componentModule.exports);
const nodes=tree=>Array.isArray(tree)?tree.flatMap(nodes):tree&&typeof tree==='object'?[tree,...nodes(tree.props?.children)]:[];
const render=spent=>nodes(componentModule.exports.MonthlyLimitNotice({month:'2026-12',spent,compact:true}));
const progress=(spent,limit)=>nodes(componentModule.exports.SpendingProgress({spent,limit}));
let tree=render(250000);
assert(tree.some(node=>node.type===componentModule.exports.SpendingProgress),'Monthly card includes its progress component');
const bar=(spent,limit)=>progress(spent,limit).find(node=>node.type==='SewnBar').props;
// The sewn bar draws and says the percentage itself (checks/stitches.cjs): the last stitch only at 100%, and "over" past it.
assert.deepEqual([bar(250000,300000).value,bar(250000,300000).whole],[250000,300000],'The bar gets the real spending and limit');
assert.equal(bar(400000,300000).overColor,colors.warning,'Over-limit progress uses the warning color');
assert(!/₱|\d/.test(bar(250000,300000).label+(bar(250000,300000).valueText??'')),'The bar never says an amount: Overview keeps it while money is hidden');
limit={...limit,value:0};assert(render(1).some(node=>node.type===componentModule.exports.SpendingProgress),'A zero limit still shows its bar');
limit={...limit,value:null};assert(!render(100).some(node=>node.type===componentModule.exports.SpendingProgress),'No-limit state does not display a misleading bar');
colors={progress:'#D9A62E',warning:'#F0B2A3',track:'#685348'};
assert.deepEqual([bar(150000,300000).color,bar(150000,300000).trackColor],[colors.progress,colors.track],'The bar follows the current theme');
console.log('Monthly limit progress UI checks passed: sewn bar with the real values, no amounts in its label, zero limit, no-limit state, over-limit warning and theme colors.');
