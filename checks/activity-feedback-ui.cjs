const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();
let focusEffects=[],barSpace=0;
let slots=[],cursor=0,params={wallet:'cash'},routes=[],pending=null;
const data={wallets:[{id:'cash',name:'Cash',hidden:false,included:true}],changes:[],transfers:[],transactions:[
 {id:'one',type:'expense',amountCentavos:100,category:'Food',walletId:'cash',date:'2026-11-12',paymentMethod:'Not specified'},
 {id:'two',type:'income',amountCentavos:200,category:'Salary',walletId:'cash',date:'2026-10-12',paymentMethod:'Not specified'},
]};
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
const mocks={'../services/feedback':{withInteractionSound:action=>action,interactionSound() {},typingSound() {}},
 '@/components/centered-popup':{CenteredPopup:'Popup'},
 '@/components/money-review':{MoneyReview:'MoneyReview'},'@/lib/selected-deletion':load('src/lib/selected-deletion.ts'),'@/storage/selected-deletion':{deleteSelectedTransactions:async()=>{}},
 react:{createContext:value=>{const context={value};context.Provider=props=>{context.value=props.value;return props.children;};return context;},useContext:context=>context.value,useRef:()=>({current:null}),memo:component=>component,useDeferredValue:value=>value,useEffect(){},useCallback:fn=>fn,useMemo:fn=>fn(),useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];}},
 'expo-image':{Image:'Image'},'@/components/flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'react/jsx-runtime':jsx,'react-native':{BackHandler:{addEventListener:()=>({remove(){}})},Text:'Text',TextInput:'TextInput',View:'View',Pressable:'Pressable',SectionList:'List',ScrollView:'Scroll',StyleSheet:{create:styles=>styles,absoluteFill:{}},Modal:'Modal'},
 'expo-router':{useFocusEffect(fn){focusEffects.push(fn);},useLocalSearchParams:()=>params,useNavigation:()=>({setParams:p=>Object.assign(params,p)})},
 '@/hooks/use-safe-router':{useSafeRouter:()=>({push:r=>routes.push(r),back:()=>routes.push('back')})},
 '@/hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{}}),useBulsaLook:()=>({colors:{}})},'@/hooks/use-ledger':{useSaveAction:()=>({busy:false,error:'',run:async fn=>{await fn();return true;}}),useLedger:()=>({data,loading:false,error:'',reload(){}})},
 '@/hooks/use-transaction-undo':{useTransactionUndo:()=>({busy:false,record:pending,snapshot:()=>({busy:false,record:pending})})},
 '@/components/bulsa-screen':{BulsaScreen:'Screen'},'@/components/bulsa-button':{BulsaButton:'Button'},
 '@/components/bulsa-form':{BackButton:'Back',Field:'Field',ReadState:'ReadState',useUI:()=>({})},'@/components/activity-amount':{ActivityAmount:'Amount',activityAmountText:()=>''},
 '@/components/activity-filters':{ActivityFilterPanel:'Filters',ADJUSTMENT_ICON:{ios:'plusminus',android:'exposure',web:'exposure'},RECORD_TYPES:[{value:'expense',label:'Expense',icon:{}},{value:'income',label:'Income',icon:{}}]},
 '@/components/bulsa-ui':{SegmentedControl:'Segments',Chip:'Chip',IconTile:'IconTile',walletIcon:name=>({ios:'wallet-'+name,android:'wallet-'+name,web:'wallet-'+name}),Icons:new Proxy({},{get:(_,name)=>({ios:String(name),android:String(name),web:String(name)})})},'@/components/bulsa-symbol':{BulsaSymbol:'Symbol'},
 '@/hooks/use-category-icons':{useCategoryIcons:()=>({symbolFor:()=>({ios:'tag',android:'sell',web:'sell'})})},'@/hooks/use-responsive':{useResponsive:()=>({width:390,fontScale:1,compact:false,screenPadding:24,contentWidth:342})},'@/components/activity-category-breakdown':{ActivityCategoryBreakdown:'CategoryBreakdown'},'@/components/period-summary':{PeriodSummary:'SpendingSummary'},'@/components/undo-notice':{UndoNotice:'Undo'},
 '@/components/overview-parts':{cardLook:()=>({})},'@/constants/shape':load('src/constants/shape.ts'),'@/constants/type':load('src/constants/type.ts'),'@/hooks/use-tab-bar-space':{TAB_BAR_AIR:16,useTabBarSpace:()=>barSpace},
 '@/components/bottom-sheet':{SheetTop:'SheetTop'},'@/components/screen-top':{ScreenTop:'Back'},
 '@/lib/activity':load('src/lib/activity.ts'),'@/hooks/use-current-date':{useCurrentDate:()=>'2026-11-12'},'@/lib/responsive':load('src/lib/responsive.ts'),'@/lib/money':load('src/lib/money.ts'),'@/lib/display-date':load('src/lib/display-date.ts'),
};
mocks['@/components/activity-doors']={ActivityDoors:'ActivityDoors'};mocks['@/components/activity-calendar']={ActivityCalendar:'Calendar'};mocks['@/components/budget-period-card']={briefRange:(from,to)=>`${from} to ${to}`};
// The row asks for its neighbors by their short path; the mocks have one name for each.
const rowModule={exports:{}};
vm.runInThisContext('(function(require,module,exports){'+ts.transpileModule(fs.readFileSync('src/components/activity-row.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText+'})')(n=>mocks[n]??mocks[n.replace(/^\.\.\//,'@/').replace(/^\.\//,'@/components/')]??require(n),rowModule,rowModule.exports);
mocks['@/components/activity-row']=rowModule.exports;
const moduleObject={exports:{}};
// The Activity tab and the stacked Wallet Activity route both render the shared ActivityScreen.
const tabSource=fs.readFileSync('src/app/(tabs)/activity.tsx','utf8'),walletSource=fs.readFileSync('src/app/wallet-activity.tsx','utf8');
assert(tabSource.includes('<ActivityScreen />'),'The Activity tab renders the shared screen as a tab');
assert(walletSource.includes('<ActivityScreen standalone />'),'Wallet Activity is its own stacked screen, so Back returns to the wallet');
const code=ts.transpileModule(fs.readFileSync('src/components/activity-screen.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+code+'})')(n=>n.endsWith('.svg')?n:mocks[n]??require(n),moduleObject,moduleObject.exports);
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...(t.type?.name==='SearchField'?nodes(t.type(t.props)):[]),...nodes(t.props?.children),...nodes(t.props?.header),...nodes(t.props?.footer)]:[];
let standalone=false;
const render=()=>{focusEffects=[];cursor=0;const outer=moduleObject.exports.ActivityScreen({standalone}),content=outer.type(outer.props);return content.type(content.props);};
const find=(t,type)=>nodes(t).find(n=>n.type===type);
// Buttons are BulsaButton mocks, the screen's own ActionButton, or a round one beside Search (its label is all it has).
const button=(t,title)=>nodes(t).find(n=>(n.type==='Button'||n.type?.name==='ActionButton'||n.type?.name==='RoundTool')&&(title instanceof RegExp?title.test(n.props.title):n.props.title===title||(n.type?.name==='RoundTool'&&(n.props.label===title||n.props.label.startsWith(`${title}, `)))));
const header=t=>find(t,'List').props.ListHeaderComponent;
let tree=render();assert(!button(header(tree),"Reset Selected Data"), "Bulk reset belongs in Settings");assert(!find(header(tree),'CategoryBreakdown')&&!find(header(tree),'SpendingSummary')&&!find(header(tree),'ActivityDoors'),'The records come right under the search box; the totals have their own view');button(header(tree),'Filters').props.onPress();tree=render();assert.equal(find(tree,'Popup').props.dismissOnBackdropPress,true,'Filters opt in to outside dismissal');
assert.deepEqual(find(tree,'Filters').props.expenseCategories,['Food']);
assert.deepEqual(find(tree,'Filters').props.incomeSources,['Salary']);
assert.deepEqual(find(tree,'Filters').props.payments,['Not specified']);
find(tree,'Filters').props.onMonth('2026-10');tree=render();assert.equal(find(tree,'List').props.sections.length,2,'Draft month does not alter Activity');
assert.equal(find(tree,'SheetTop').props.title,'Filters');find(tree,'SheetTop').props.onClose();tree=render();assert.equal(find(tree,'Popup'),undefined);
button(header(tree),'Filters').props.onPress();tree=render();assert.equal(find(tree,'Filters').props.month,'','Cancel discards draft month');
find(tree,'Filters').props.onMonth('2026-10');tree=render();assert(button(tree,'Show 1 result'),'Show button counts the draft results live');button(tree,/^Show \d+ results?$/).props.onPress();tree=render();
assert.equal(find(tree,'List').props.sections.length,1);assert.equal(find(tree,'List').props.sections[0].date,'2026-10-12');
const chips=t=>nodes(header(t)).filter(n=>n.type==='Chip'&&n.props.trailingClose);
assert.deepEqual(chips(tree).map(c=>c.props.label),['Cash','October 2026'],'Applied wallet and month show as removable chips');
assert.equal(button(header(tree),'Filters').props.badge,2,'Filters badge counts active filters');
chips(tree)[1].props.onPress();tree=render();assert.equal(find(tree,'List').props.sections.length,2,'Chip × removes only that filter');assert.equal(params.wallet,'cash');
button(header(tree),'Filters').props.onPress();tree=render();find(tree,'Filters').props.onMonth('2026-10');tree=render();button(tree,/^Show \d+ results?$/).props.onPress();tree=render();
button(header(tree),'Filters').props.onPress();tree=render();button(tree,'Clear all').props.onPress();tree=render();assert.equal(params.wallet,'cash','Clear remains a draft until Apply');button(tree,/^Show \d+ results?$/).props.onPress();tree=render();assert.equal(params.wallet,undefined);
const list=find(tree,'List');
assert(button(header(tree),'Select'),'Visible Select makes the gesture discoverable');
const rowElement=list.props.renderItem({item:list.props.sections[0].data[0],index:0,section:list.props.sections[0]});
let row=rowElement.type(rowElement.props);
assert(find(row,'IconTile'),'Rows lead with an icon tile');assert(nodes(row).some(n=>n.type==='Text'&&[].concat(n.props.children).includes('Cash')),'Row detail shows the wallet');
assert.equal(find(row,'Pressable').props.accessibilityLabel.includes('Time not saved'),true,'The record time is included in its accessible row label when legacy data has no saved timestamp');
assert(nodes(row).some(node=>node.type==='Text'&&node.props.children==='Time not saved'),'Activity clearly marks historical transactions whose time was never saved');
assert(!nodes(row).some(n=>n.props?.accessibilityLabel?.startsWith('Edit ')),'No repeated per-row actions');
find(row,'Pressable').props.onLongPress();tree=render();
assert(nodes(tree).some(n=>n.type==='Text'&&[].concat(n.props.children).join('').includes('1 selected')));
assert(button(tree,'Edit'),'Edit shows when exactly one record is selected');assert(button(tree,'Delete 1'));assert(nodes(tree).find(n=>n.type==='Screen').props.footer,'Selection actions sit in the bottom bar');
const selectedText=t=>nodes(t).some(n=>n.type==='Text'&&[].concat(n.props.children).join('').includes(' selected'));
button(tree,'Edit').props.onPress();assert.deepEqual(routes.at(-1),{pathname:'/edit-entry',params:{id:'one'}},'Edit opens the editor for the selected record');
// One selected record uses the same delete review as many: Keep (or the phone Back) returns to the list with the selection kept.
let routeCount=routes.length;
button(tree,'Delete 1').props.onPress();tree=render();
assert.equal(routes.length,routeCount,'Deleting one selected record never opens the record screen');
assert(find(tree,'MoneyReview'),'One selected record shows the same balance review');
assert(nodes(tree).some(n=>n.type==='Text'&&n.props.children==='Delete 1 record?'),'The one-record review title is singular');
assert(nodes(tree).some(n=>n.type?.name==='ActionButton'&&n.props.title==='Delete Record'),'Confirm label: Delete Record');
button(tree,'Keep Record').props.onPress();tree=render();
assert.equal(find(tree,'Popup'),undefined,'Keep Record closes the review');
assert(selectedText(tree)&&button(tree,'Delete 1'),'Keep Record keeps select mode and the selection');
button(tree,'Delete 1').props.onPress();tree=render();find(tree,'Popup').props.onClose();tree=render();
assert.equal(find(tree,'Popup'),undefined,'Phone Back closes the review');
assert(selectedText(tree)&&button(tree,'Delete 1'),'Phone Back acts like Keep Record: the selection stays');
button(tree,'Select all').props.onPress();tree=render();
assert(!button(tree,'Edit'),'Multiple selected records cannot be edited together');
assert.equal(button(tree,'Delete 2').props.tone,'danger','Delete is destructive');
assert(!nodes(tree).some(n=>n.type==='Text'&&String(n.props.children).includes('Only expenses and income')),'Selection captions removed');
button(tree,'Delete 2').props.onPress();tree=render();assert(find(tree,'MoneyReview'),'Multiple deletion shows balance review');assert.equal(find(tree,'Popup').props.plain,true,'Delete review uses the plain popup');assert.equal(routes.filter(r=>r.params?.action==='delete').length,0);
assert(nodes(tree).some(n=>n.type?.name==='ActionButton'&&n.props.title==='Delete 2 Records'),'Confirm label: Delete 2 Records');assert(button(tree,'Keep Records'),'Way back label: Keep Records');
find(tree,'Popup').props.onClose();tree=render();assert.equal(find(tree,'Popup'),undefined,'Phone Back closes the deletion review');assert(selectedText(tree)&&button(tree,'Delete 2'),'Phone Back from the deletion review keeps select mode and both selected records');
button(tree,'Delete 2').props.onPress();tree=render();button(tree,'Keep Records').props.onPress();tree=render();assert(!find(tree,'Popup')&&button(tree,'Delete 2'),'Keep Records keeps the selection');
pending={id:'pending'};tree=render();assert.equal(button(tree,'Delete 2').props.disabled,true);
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
// A message never wipes what the user chose: search, wallet and month stay applied.
params.wallet='cash';tree=render();find(header(tree),'TextInput').props.onChangeText('Food');tree=render();
params.message='Transfer recorded.';tree=render();focusEffects.forEach(effect=>effect());tree=render();
assert(noticeText(tree,'Transfer recorded.'),'The message still shows');assert.equal(params.message,undefined,'The message shows once');
assert.equal(find(header(tree),'TextInput').props.value,'Food','A message keeps the search');assert.equal(params.wallet,'cash','A message keeps the wallet filter');
assert.equal(find(tree,'List').props.sections.length,1,'A message keeps the filtered list');
find(header(tree),'TextInput').props.onChangeText('');tree=render();
pending={id:'pending'};params.message='Transfer recorded.';tree=render();focusEffects.forEach(effect=>effect());
tree=render();assert(find(tree,'Undo'));assert(!noticeText(tree,'Transfer recorded.'));
assert.equal(find(tree,'List').props.contentContainerStyle.paddingBottom,96,'Before the snackbar is measured the list keeps the 96 fallback');
const undoWrap=()=>nodes(render()).find(n=>n.type==='View'&&n.props.onLayout&&find(n,'Undo'));
undoWrap().props.onLayout({nativeEvent:{layout:{height:0}}});tree=render();
assert.equal(find(tree,'List').props.contentContainerStyle.paddingBottom,96,'An empty layout does not shrink the padding');
undoWrap().props.onLayout({nativeEvent:{layout:{height:140}}});tree=render();
assert.equal(find(tree,'List').props.contentContainerStyle.paddingBottom,164,'A tall snackbar (large text) pads the list by its height + 24');
pending=null;tree=render();assert(!noticeText(tree,'Transfer recorded.'));
// The floating tab bar covers 108 (124 with its air): the last row of each view, and the undo message, stay above it.
barSpace=124;
{const tab=find(tree,'List').props,room=tab.ListFooterComponent().props.style.height;assert.equal(tab.contentContainerStyle.paddingBottom+room,124);
 const place=nodes(tree).find(n=>n.type?.name==='UndoPlace');assert.equal(place.type(place.props).props.style.bottom,120);assert.equal(place.type({...place.props,aboveButtons:true}).props.style.bottom,12,'The buttons of Select already stand above the bar');
 const page=nodes(tree).find(n=>n.type?.name==='ViewPage'),scroll=nodes(page.type({...page.props,visible:true})).find(n=>n.type==='Scroll');assert.equal(Object.assign({},...scroll.props.contentContainerStyle).paddingBottom,124);}
barSpace=0;
assert.equal(find(tree,'Screen').props.header,undefined,'The Activity tab has no Back header');
standalone=true;params.wallet='cash';tree=render();
assert.equal(find(tree,'Screen').props.header?.type,'Back','Wallet Activity shows a Back button');
assert.deepEqual(chips(tree).map(c=>c.props.label),['Cash'],'Wallet Activity preselects the wallet filter from the wallet param');
assert.equal(find(header(tree),'CategoryBreakdown').props.walletId,'cash','One wallet has no Summary, so its spending stays above its list');assert.equal(find(header(tree),'CategoryBreakdown').props.month,'','The breakdown follows the applied Activity month');
standalone=false;
// List, Summary and Calendar: a tab choice, and the list comes back as it was.
standalone=false;slots=[];params={};pending=null;tree=render();
const views=()=>find(header(tree),'Segments');
assert.deepEqual(views().props.options.map(option=>option.label),['List','Summary','Calendar']);
const listed=find(tree,'List').props.sections.length;
views().props.onChange('calendar');tree=render();
// Every view stays built, so a switch only changes which one is seen, touched and read out.
const page=type=>nodes(tree).find(n=>n.type?.name==='ViewPage'&&find(n,type)).props,box=nodes(tree).find(n=>n.type?.name==='ViewBox').type,listSeen=()=>nodes(tree).find(n=>n.type===box&&find(n,'List')).props.visible;
// A hidden view lets every touch through to the one that shows, and the screen reader skips it.
for(const visible of[true,false]){const {style,pointerEvents,importantForAccessibility}=box({visible,children:null}).props;assert.deepEqual([pointerEvents,importantForAccessibility,style.flat().some(s=>s&&s.opacity===0)],visible?['box-none','auto',false]:['none','no-hide-descendants',true]);}
assert.deepEqual([listSeen(),page('SpendingSummary').visible,page('Calendar').visible],[false,false,true],'The calendar stands alone');
assert.equal(find(tree,'List').props.sections.length,listed,'The rows are kept for the way back');
find(tree,'Calendar').props.onOpen('transaction-one');assert.deepEqual(routes.at(-1),{pathname:'/activity-record',params:{record:'transaction-one'}});
views().props.onChange('summary');tree=render();
const totals=()=>find(render(),'SpendingSummary').props;
assert(find(tree,'ActivityDoors'));assert.deepEqual([listSeen(),page('SpendingSummary').visible,page('Calendar').visible],[false,true,false]);assert.deepEqual(totals().value,{period:'month',chosen:null});
// A category of a whole month uses the month filter; other dates get their own chip. Going back keeps the dates.
totals().onCategory('Food','2026-11-01','2026-11-30');tree=render();
assert(listSeen(),'A tapped category opens the list');
assert.deepEqual(chips(tree).map(c=>c.props.label),['November 2026','Expense','Food']);
views().props.onChange('summary');totals().onChange({period:'week',chosen:'2026-11-10'});totals().onCategory('Food','2026-11-09','2026-11-15');tree=render();
assert.deepEqual(chips(tree).map(c=>c.props.label),['2026-11-09 to 2026-11-15','Expense','Food'],'The month of the last tap is gone');
assert(find(tree,'List').props.sections.every(section=>section.date>='2026-11-09'&&section.date<='2026-11-15'));
button(header(tree),'Filters').props.onPress();tree=render();find(tree,'Filters').props.onMonth('2026-10');tree=render();
assert.deepEqual([find(tree,'Filters').props.month,find(tree,'Filters').props.filters.from],['2026-10',undefined],'A month replaces the days');
views().props.onChange('summary');assert.equal(totals().value.period,'week');slots=[];tree=render();
views().props.onChange('list');tree=render();assert.equal(find(tree,'List').props.sections.length,listed);
standalone=true;slots=[];tree=render();assert(!views()&&!nodes(tree).some(n=>n.type?.name==='ViewPage'),'The activity of one wallet is only a list');standalone=false;
console.log('Activity feedback UI passed: staged filters, Cancel/Apply/Clear, wallet scope and guarded delete review. Native layout not covered.');
