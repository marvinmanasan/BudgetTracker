const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {createLoader}=require('./load-typescript.cjs');
const load=createLoader();
const ledger={wallets:[{id:'cash',name:'Cash',included:true,hidden:false}],transactions:[{id:'general-income',type:'income',amountCentavos:5000,category:'Allowance',date:'2026-11-01',paymentMethod:'Cash',walletId:null}],transfers:[],changes:[{id:'opening',walletId:'cash',kind:'opening',deltaCentavos:100000,date:'2026-11-01',reason:'',targetCentavos:null}]};
const daily={noSpendDays:[{date:'2026-11-02',createdAt:'2026-11-02T00:00:00.000Z'}],patches:[],refreshes:0};
const slots=[];let cursor=0,pending=null,commits=0,toasts=[],nav=[],history=true,limitState={value:null,loading:false,error:'',reload:async()=>{}};
const react={useCallback:fn=>fn,useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value;}];}};
const jsx={jsx:(type,props,key)=>({type,props,key}),jsxs:(type,props,key)=>({type,props,key})};
const fade={duration(){return this},reduceMotion(){return this}};
const common = {
 '../services/feedback':{withInteractionSound:action=>action},
 '../components/centered-popup':{CenteredPopup:'Popup'},
 'react-native-reanimated':{default:{View:'AnimatedView'},FadeIn:fade,ReduceMotion:{System:'system'}},
 '../components/bulsa-switch':{BulsaSwitch:'Switch'},'react':react,'../components/flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'./flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'../constants/type':require('./load-typescript.cjs').createLoader()('src/constants/type.ts'),'./limit-amount':{LimitAmount:'LimitAmount',LIMIT_CARD:{}},'./stitches':{SewnBar:'SewnBar'},'../hooks/daily-store':{noSpendResource:{get:()=>({data:daily.noSpendDays}),refresh:async()=>{daily.refreshes++;}},patchesResource:{get:()=>({data:daily.patches}),refresh:async()=>{}}},'react/jsx-runtime':jsx,'react-native':{Text:'Text',View:'View',Pressable:'Pressable',BackHandler:{addEventListener:()=>({remove(){}})}},
 'expo-router':{useRouter:()=>({push(){},replace(){},back(){}}),useFocusEffect(){}},
 '../hooks/use-safe-router':{useSafeRouter:()=>({push:r=>nav.push(['push',r]),replace:r=>nav.push(['replace',r]),goToTab:r=>nav.push(['tab',r]),back:()=>nav.push(['back']),canGoBack:()=>history})},
 '../components/saved-toast':{showSavedMessage:text=>toasts.push(text)},
 '../components/bulsa-screen':{BulsaScreen:'Screen'},'../components/bulsa-button':{BulsaButton:'Button'},'./bulsa-button':{BulsaButton:'Button'},
 '../components/screen-top':{ScreenTop:({title,onBack,disabled})=>[{type:'Back',props:{onPress:onBack,disabled}},{type:'Text',props:{children:title}}]},'../constants/shape':{SHAPE:{},CARD_PADDING:18},
 '../components/bulsa-form':{BackButton:'Back',Field:'Field',ReadState:'ReadState',useUI:()=>({})},'./bulsa-form':{useUI:()=>({})},
 '../components/money-review':{MoneyReview:'MoneyReview'},'../components/bulsa-symbol':{BulsaSymbol:'Icon'},
 '../components/bulsa-ui':{Chip:'Chip',ChipGrid:'ChipGrid',IconTile:'IconTile',Icons:{},walletIdIcon:()=>({})},'../components/undo-notice':{UndoNotice:'UndoNotice'},
 '../hooks/use-ledger':{useLedger:()=>({data:ledger,loading:false,error:'',reload:async()=>{}}),useSaveAction:()=>({busy:false,error:'',run:async work=>{try{return await work()!==false;}catch{return false;}}})},
 '../hooks/shared-store':{refreshAllSharedData:async()=>{}},'../hooks/use-transaction-undo':{useTransactionUndo:()=>({busy:false,record:pending,snapshot:()=>({busy:false,record:pending})})},
 '../hooks/use-monthly-limit':{useMonthlyLimit:()=>limitState},
 '../lib/selective-reset':load('src/lib/selective-reset.ts'),
 '../storage/selective-reset':{applyReset:async()=>{commits++;}},
 '../lib/money':load('src/lib/money.ts'),'../lib/display-date':load('src/lib/display-date.ts'),
 '../hooks/use-current-date':{useCurrentDate:()=> '2026-11-20'},'./motion-views':{SegmentHighlight:'SegmentHighlight'},'../constants/bulsa':{LightColors:{}},'./bulsa-symbol':{BulsaSymbol:'Icon'},'../hooks/use-responsive':{useResponsive:()=>({width:390,fontScale:1,compact:false,screenPadding:24,contentWidth:342})},'./bulsa-ui':{Chip:'Chip',Icons:{}}, '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{}}),useBulsaLook:()=>({colors:{}})},
};
function component(path){const module={exports:{}};const code=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;vm.runInThisContext('(function(require,module,exports){'+code+'})')(name=>common[name]??require(name),module,module.exports);return module.exports;}
function nodes(tree){if(!tree)return[];if(Array.isArray(tree))return tree.flatMap(nodes);if(typeof tree!=='object')return[];return[tree,...nodes(tree.props?.children)];}
const notice=component('src/components/monthly-limit-notice.tsx').MonthlyLimitNotice;
limitState={...limitState,value:1000,error:''};let tree=notice({month:'2026-11',spent:100,compact:true});
const homeLink=t=>nodes(t).find(n=>n.props?.title==='Budgets'&&n.props.accessibilityLabel?.endsWith('Open Budgets.'));const compactLink=homeLink(tree);assert(compactLink,'Home limit has one compact, accessible Budgets link');assert(compactLink.props.accessibilityLabel.includes('₱9.00'));
limitState={...limitState,value:null};tree=notice({month:'2026-11',spent:100,compact:true});assert(!homeLink(tree).props.accessibilityLabel.toLowerCase().includes('remaining'),'Unset limit never calculates remaining');
const screen=component('src/app/reset-data.tsx').default;
const render=()=>{cursor=0;return screen();};
const all=t=>[...nodes(t),...nodes(t?.props?.footer),...nodes(nodes(t).find(n=>n.type==='Popup')?.props.footer)];
const button=(tree,title)=>all(tree).find(n=>n.type==='Button'&&n.props.title===title);
const chip=(tree,label)=>all(tree).find(n=>n.type==='Chip'&&n.props.label===label);
const kindChips=tree=>all(tree).filter(n=>typeof n.type==='function'&&n.type.name==='CheckChip');
tree=render();assert(!button(tree,'Delete Selected Records'));assert(!chip(tree,'General'),'General is removed from reset scopes');
button(tree,'Manage Wallet Balances').props.onPress();assert.deepEqual(nav,[['tab','/wallets']],'Manage Wallet Balances returns to the Wallets tab without a second tab bar');nav=[];
// The message shows beside the pinned button, where the tap was, and goes away with the next choice.
const says=(part,text)=>nodes(part).some(n=>n.type==='Text'&&n.props.children===text&&n.props.accessibilityLiveRegion==='polite');
button(tree,'Preview Selection').props.onPress();tree=render();assert(says(tree.props.footer,'Choose a wallet or All Wallets.'),'A refused preview explains itself in the footer');
chip(tree,'All Wallets').props.onPress();tree=render();assert(!says(tree.props.footer,'Choose a wallet or All Wallets.'));
button(tree,'Preview Selection').props.onPress();tree=render();assert(nodes(tree.props.footer).some(n=>n.type==='Text'));
kindChips(tree)[0].props.onPress();tree=render();assert(!nodes(tree.props.footer).some(n=>n.type==='Text'),'Choosing a record type clears the message');kindChips(tree)[0].props.onPress();tree=render();
assert.equal(chip(tree,'All Wallets').props.selected,true,'Selected reset scope must be announced');
assert.equal(chip(tree,'One Wallet').props.selected,false);
chip(tree,'All Wallets').props.onPress();tree=render();
assert.equal(kindChips(tree).length+nodes(tree).filter(n=>n.type==='Switch').length,0,'Tapping selected scope clears it');
chip(tree,'All Wallets').props.onPress();tree=render();
assert.equal(kindChips(tree).length,4,'All wallets allow each record type to be selected');
assert.equal(nodes(tree).filter(n=>n.type==='Switch').length,1,'Starting balances keep their own switch');
const income=kindChips(tree).find(n=>n.props.accessibilityLabel==='Remove income');assert.equal(income.props.selected,false);
income.props.onPress();tree=render();assert.equal(kindChips(tree).find(n=>n.props.accessibilityLabel==='Remove income').props.selected,true,'Record types toggle on');
assert(nodes(tree).find(n=>n.type==='Switch').props.disabled,'Starting balances need every record type');
button(tree,'Preview Selection').props.onPress();tree=render();
const popup=nodes(tree).find(n=>n.type==='Popup');assert(popup,'Preview opens the confirmation popup');assert.equal(popup.props.plain,true);
assert(nodes(tree).some(n=>n.type==='Text'&&n.props.children==='Confirm Selected Reset'));
assert(!nodes(tree).some(n=>n.type==='Field'),'No typed RESET step');
assert.equal(commits,0,'Opening the confirmation deletes nothing');
assert.equal(button(tree,'Delete Selected Records').props.destructive,true,'Delete is the destructive action');
assert(button(tree,'Keep Records').props.secondary);
button(tree,'Keep Records').props.onPress();tree=render();
assert(!nodes(tree).some(n=>n.type==='Popup'),'Keep Records closes the confirmation');assert.equal(commits,0,'Keep Records deletes nothing');
button(tree,'Preview Selection').props.onPress();tree=render();
(async()=>{
 pending={id:'old-undo'};button(tree,'Delete Selected Records').props.onPress();await new Promise(r=>setImmediate(r));assert.equal(commits,0,'late pending Undo blocks reset');
 assert.deepEqual(toasts,[],'A blocked reset shows no success message');assert.deepEqual(nav,[],'A blocked reset stays on screen');
 pending=null;tree=render();button(tree,'Delete Selected Records').props.onPress();await new Promise(r=>setImmediate(r));assert.equal(commits,1,'Only the destructive tap deletes');
 assert.deepEqual(toasts,['Selected records removed. Other records and wallet names were kept.'],'Reset result shows on the screen the user returns to');
 assert.deepEqual(nav,[['back']],'Reset goes back to Settings instead of replacing it with Activity');
 // Opened directly with no screen behind it: go to Overview instead of a Back that does nothing.
 history=false;nav=[];tree=render();button(tree,'Delete Selected Records').props.onPress();await new Promise(r=>setImmediate(r));assert.equal(commits,2);assert.deepEqual(nav,[['replace','/']]);
 // Only a full reset removes no-spend days and patches, and the review counts them before anything is deleted.
 const counts=()=>nodes(render()).filter(n=>/^(No-Spend Days|Patches): /.test(n.props?.accessibilityLabel??'')).map(n=>n.props.accessibilityLabel);
 const says2=text=>nodes(render()).some(n=>n.type==='Text'&&JSON.stringify(n.props.children??'').includes(text));
 assert.deepEqual(counts(),[],'A reset of income only lists no daily records');assert(says2('no-spend days, patches'),'It says that they stay');
 button(render(),'Keep Records').props.onPress();
 for(const kind of ['expenses','transfers','adjustments'])kindChips(render()).find(n=>n.props.accessibilityLabel==='Remove '+kind).props.onPress();
 nodes(render()).find(n=>n.type==='Switch').props.onValueChange(true);
 assert(says2('it also removes your no-spend days and patches'),'The switch says what a full reset includes');
 button(render(),'Preview Selection').props.onPress();
 assert.deepEqual(counts(),['No-Spend Days: 1','Patches: 0'],'A full reset lists the daily records');assert(says2('no-spend days and patches are removed too'));
 button(render(),'Keep Records').props.onPress();
 daily.patches=null;button(render(),'Preview Selection').props.onPress();tree=render();
 assert(!nodes(tree).some(n=>n.type==='Popup')&&daily.refreshes>0,'A full reset waits until the daily records are read');
 console.log('Budget/reset UI checks passed: blocked links, daily records in a full reset, no default deletion, confirmation popup, Keep Records and pending Undo. Native rendering not covered.');
})().catch(e=>{console.error(e);process.exitCode=1;});
