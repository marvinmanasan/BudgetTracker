const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();
let focusEffects=[];
let slots=[],cursor=0,params={wallet:'cash'},routes=[],alertButtons=[],pending=null;
const data={wallets:[{id:'cash',name:'Cash',hidden:false,included:true}],changes:[],transfers:[],transactions:[
 {id:'one',type:'expense',amountCentavos:100,category:'Food',walletId:'cash',date:'2026-11-12',paymentMethod:'Not specified'},
 {id:'two',type:'income',amountCentavos:200,category:'Salary',walletId:'cash',date:'2026-10-12',paymentMethod:'Not specified'},
]};
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
const mocks={
 '@/components/centered-popup':{CenteredPopup:'Popup'},
 '@/components/money-review':{MoneyReview:'MoneyReview'},'@/lib/selected-deletion':load('src/lib/selected-deletion.ts'),'@/storage/selected-deletion':{deleteSelectedTransactions:async()=>{}},
 react:{useRef:()=>({current:null}),useCallback:fn=>fn,useMemo:fn=>fn(),useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];}},
 'expo-image':{Image:'Image'},'react/jsx-runtime':jsx,'react-native':{BackHandler:{addEventListener:()=>({remove(){}})},Text:'Text',TextInput:'TextInput',View:'View',Pressable:'Pressable',SectionList:'List',Modal:'Modal',Alert:{alert:(title,message,buttons)=>alertButtons=buttons}},
 'expo-router':{useFocusEffect(fn){focusEffects.push(fn);},useLocalSearchParams:()=>params,useNavigation:()=>({setParams:p=>Object.assign(params,p)}),useRouter:()=>({push:r=>routes.push(r)})},
 '@/hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{}})},'@/hooks/use-ledger':{useSaveAction:()=>({busy:false,error:'',run:async fn=>{await fn();return true;}}),useLedger:()=>({data,loading:false,error:'',reload(){}})},
 '@/hooks/use-transaction-undo':{useTransactionUndo:()=>({busy:false,record:pending,snapshot:()=>({busy:false,record:pending})})},
 '@/components/bulsa-screen':{BulsaScreen:'Screen'},'@/components/bulsa-button':{BulsaButton:'Button'},
 '@/components/bulsa-form':{BackButton:'Back',Field:'Field',ReadState:'ReadState',useUI:()=>({})},'@/components/activity-amount':{ActivityAmount:'Amount'},
 '@/components/activity-filters':{ActivityFilterPanel:'Filters',ADJUSTMENT_ICON:{ios:'plusminus',android:'exposure',web:'exposure'},RECORD_TYPES:[{value:'expense',label:'Expense',icon:{}},{value:'income',label:'Income',icon:{}}]},
 '@/components/bulsa-ui':{Chip:'Chip',IconTile:'IconTile',walletIcon:name=>({ios:'wallet-'+name,android:'wallet-'+name,web:'wallet-'+name}),Icons:new Proxy({},{get:(_,name)=>({ios:String(name),android:String(name),web:String(name)})})},'@/components/bulsa-symbol':{BulsaSymbol:'Symbol'},
 '@/hooks/use-category-icons':{useCategoryIcons:()=>({symbolFor:()=>({ios:'tag',android:'sell',web:'sell'})})},'@/hooks/use-responsive':{useResponsive:()=>({width:390,fontScale:1,compact:false,screenPadding:24,contentWidth:342})},'@/components/activity-category-breakdown':{ActivityCategoryBreakdown:'CategoryBreakdown'},'@/components/period-summary':{PeriodSummary:'SpendingSummary'},'@/components/undo-notice':{UndoNotice:'Undo'},
 '@/lib/activity':load('src/lib/activity.ts'),'@/lib/validation':{localDate:()=> '2026-11-12'},'@/lib/money':load('src/lib/money.ts'),'@/lib/display-date':load('src/lib/display-date.ts'),
};
const moduleObject={exports:{}};
const code=ts.transpileModule(fs.readFileSync('src/app/(tabs)/activity.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+code+'})')(n=>n.endsWith('.svg')?n:mocks[n]??require(n),moduleObject,moduleObject.exports);
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children),...nodes(t.props?.header),...nodes(t.props?.footer)]:[];
const render=()=>{focusEffects=[];cursor=0;return moduleObject.exports.default();};
const find=(t,type)=>nodes(t).find(n=>n.type===type);
// Buttons are BulsaButton mocks or the screen's own ActionButton (icon/badge buttons).
const button=(t,title)=>nodes(t).find(n=>(n.type==='Button'||n.type?.name==='ActionButton')&&(title instanceof RegExp?title.test(n.props.title):n.props.title===title));
const header=t=>find(t,'List').props.ListHeaderComponent;
let tree=render();assert(!button(header(tree),"Reset Selected Data"), "Bulk reset belongs in Settings");assert(find(header(tree),'CategoryBreakdown'),'Category breakdown is visible by default in Activity');assert.equal(find(header(tree),'CategoryBreakdown').props.walletId,'cash','The breakdown follows the selected wallet');assert.equal(find(header(tree),'CategoryBreakdown').props.month,'','The breakdown follows the applied Activity month');assert(!find(header(tree),'SpendingSummary'),'Home period controls are not duplicated in Activity');assert(fs.readFileSync('src/app/(tabs)/index.tsx','utf8').includes('PeriodSummary'),'Date and income/expense summary remain on Home');button(header(tree),'Filters').props.onPress();tree=render();assert.equal(find(tree,'Popup').props.dismissOnBackdropPress,true,'Filters opt in to outside dismissal');
find(tree,'Filters').props.onMonth('2026-10');tree=render();assert.equal(find(tree,'List').props.sections.length,2,'Draft month does not alter Activity');
find(tree,'Popup').props.onClose();tree=render();assert.equal(find(tree,'Popup'),undefined);
button(header(tree),'Filters').props.onPress();tree=render();assert.equal(find(tree,'Filters').props.month,'','Cancel discards draft month');
find(tree,'Filters').props.onMonth('2026-10');tree=render();assert(button(tree,'Show 1 result'),'Show button counts the draft results live');button(tree,/^Show \d+ results?$/).props.onPress();tree=render();
assert.equal(find(tree,'List').props.sections.length,1);assert.equal(find(tree,'List').props.sections[0].date,'2026-10-12');
const chips=t=>nodes(header(t)).filter(n=>n.type==='Chip'&&n.props.trailingClose);
assert.deepEqual(chips(tree).map(c=>c.props.label),['Cash','October 2026'],'Applied wallet and month show as removable chips');
assert.equal(button(header(tree),'Filters').props.badge,2,'Filters badge counts active filters');
chips(tree)[1].props.onPress();tree=render();assert.equal(find(tree,'List').props.sections.length,2,'Chip × removes only that filter');assert.equal(params.wallet,'cash');
button(header(tree),'Filters').props.onPress();tree=render();find(tree,'Filters').props.onMonth('2026-10');tree=render();button(tree,/^Show \d+ results?$/).props.onPress();tree=render();
button(header(tree),'Filters').props.onPress();tree=render();find(tree,'Filters').props.onClear();tree=render();assert.equal(params.wallet,'cash','Clear remains a draft until Apply');button(tree,/^Show \d+ results?$/).props.onPress();tree=render();assert.equal(params.wallet,undefined);
const list=find(tree,'List');
assert(button(header(tree),'Select'),'Visible Select makes the gesture discoverable');
let row=list.props.renderItem({item:list.props.sections[0].data[0],index:0,section:list.props.sections[0]});
assert(find(row,'IconTile'),'Rows lead with an icon tile');assert(nodes(row).some(n=>n.type==='Text'&&[].concat(n.props.children).includes('Cash')),'Row detail shows the wallet');
assert.equal(find(row,'Pressable').props.accessibilityLabel.includes('Time not saved'),true,'The record time is included in its accessible row label when legacy data has no saved timestamp');
assert(nodes(row).some(node=>node.type==='Text'&&node.props.children==='Time not saved'),'Activity clearly marks historical transactions whose time was never saved');
assert(!nodes(row).some(n=>n.props?.accessibilityLabel?.startsWith('Edit ')),'No repeated per-row actions');
find(row,'Pressable').props.onLongPress();tree=render();
assert(nodes(tree).some(n=>n.type==='Text'&&[].concat(n.props.children).join('').includes('1 selected')));
assert(button(tree,'Edit'),'Edit shows when exactly one record is selected');assert(button(tree,'Delete 1'));assert(nodes(tree).find(n=>n.type==='Screen').props.footer,'Selection actions sit in the bottom bar');
button(tree,'Select all').props.onPress();tree=render();
assert(!button(tree,'Edit'),'Multiple selected records cannot be edited together');
assert.equal(button(tree,'Delete 2').props.tone,'danger','Delete is destructive');
assert(!nodes(tree).some(n=>n.type==='Text'&&String(n.props.children).includes('Only expenses and income')),'Selection captions removed');
button(tree,'Delete 2').props.onPress();tree=render();assert(find(tree,'MoneyReview'),'Multiple deletion shows balance review');assert.equal(find(tree,'Popup').props.plain,true,'Delete review uses the plain popup');assert.equal(routes.filter(r=>r.params?.action==='delete').length,0);
find(tree,'Popup').props.onClose();tree=render();assert(button(header(tree),'Select'),'Back from deletion review clears selection');button(header(tree),'Select').props.onPress();tree=render();button(tree,'Select all').props.onPress();pending={id:'pending'};tree=render();assert.equal(button(tree,'Delete 2').props.disabled,true);
button(tree,'Done').props.onPress();tree=render();assert(button(header(tree),'Select'));
assert.equal(list.props.showsVerticalScrollIndicator,false);
const noticeText = (t,text) => nodes(header(t)).some(n=>n.type==='Text' && n.props.children===text);
pending=null;
params.message='Transfer recorded.';
tree=render();
const cleanups=focusEffects.map(effect=>effect());
tree=render();
assert.equal(params.message,undefined);
assert(noticeText(tree,'Transfer recorded.'));
cleanups.forEach(cleanup=>cleanup?.());
tree=render();assert(!noticeText(tree,'Transfer recorded.'));
params.message='Expense saved to Cash.';tree=render();focusEffects.forEach(effect=>effect());
tree=render();assert(noticeText(tree,'Expense saved to Cash.'));
find(header(tree),'TextInput').props.onChangeText('no matching amount');
tree=render();
assert(!noticeText(tree,'Expense saved to Cash.'));
assert.equal(find(tree,'List').props.sections.length,0);
assert(button(find(tree,'List').props.ListEmptyComponent,'Clear Filters'));
button(find(tree,'List').props.ListEmptyComponent,'Clear Filters').props.onPress();
pending={id:'pending'};params.message='Transfer recorded.';tree=render();focusEffects.forEach(effect=>effect());
tree=render();assert(find(tree,'Undo'));assert(!noticeText(tree,'Transfer recorded.'));
assert.equal(find(tree,'List').props.contentContainerStyle.paddingBottom,96,'Before the snackbar is measured the list keeps the 96 fallback');
const undoWrap=()=>nodes(render()).find(n=>n.type==='View'&&n.props.onLayout&&find(n,'Undo'));
undoWrap().props.onLayout({nativeEvent:{layout:{height:0}}});tree=render();
assert.equal(find(tree,'List').props.contentContainerStyle.paddingBottom,96,'An empty layout does not shrink the padding');
undoWrap().props.onLayout({nativeEvent:{layout:{height:140}}});tree=render();
assert.equal(find(tree,'List').props.contentContainerStyle.paddingBottom,164,'A tall snackbar (large text) pads the list by its height + 24');
pending=null;tree=render();assert(!noticeText(tree,'Transfer recorded.'));
console.log('Activity feedback UI passed: staged filters, Cancel/Apply/Clear, wallet scope and guarded delete review. Native layout not covered.');
