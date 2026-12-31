const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();
// Amounts drawn by MoneyText count as text here.
const element=(type,props,key)=>type==='RealMoney'||type==='ReviewAmount'?{type:'Text',props:{children:(props.sign??'')+require('./load-typescript.cjs').createLoader()('src/lib/money.ts').formatCentavos(props.centavos)},key}:{type,props,key};
const jsx={jsx:element,jsxs:element,Fragment:'Fragment'};
const ui={title:'title',heading:'heading',body:'body',caption:'caption',error:'error',row:'row',card:'card',soft:'soft'};
// Colors are their own token names so checks can assert which token a state uses.
const colors=new Proxy({},{get:(_,key)=>String(key)});
const bulsaUI={walletIdIcon:id=>({ios:id,android:id,web:id}),AmountCard:'AmountCard',ChangeAmounts:'ChangeAmounts',Chip:'Chip',ChipGrid:'ChipGrid',IconTile:'IconTile',InfoHint:'InfoHint',SegmentedControl:'SegmentedControl',
  Icons:new Proxy({},{get:(_,key)=>({ios:String(key),android:String(key),web:String(key)})})};
const ledger={
  wallets:[
    {id:'cash',name:'Cash',included:true,hidden:false},
    {id:'bank',name:'Bank',included:true,hidden:false},
    {id:'excluded',name:'Excluded',included:false,hidden:false},
  ],
  transactions:[],transfers:[],
  changes:[
    {id:'open-cash',walletId:'cash',kind:'opening',deltaCentavos:50000,date:'2026-12-01',reason:'Starting balance',targetCentavos:null},
    {id:'open-bank',walletId:'bank',kind:'opening',deltaCentavos:100000,date:'2026-12-01',reason:'Starting balance',targetCentavos:null},
    {id:'open-excluded',walletId:'excluded',kind:'opening',deltaCentavos:20000,date:'2026-12-01',reason:'Starting balance',targetCentavos:null},
  ],
};
const deriveBalances=load('src/lib/ledger.ts').deriveBalances;
let balances=deriveBalances(ledger);
let slots=[],cursor=0,writes=[],saveError='',reloads=0,exits=[],dirty=null;
const react={
  useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],value=>slots[i]=typeof value==='function'?value(slots[i]):value];},
  useCallback:fn=>fn,useMemo:fn=>fn(),
};
const read=(file,mocks)=>{const module={exports:{}};const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;vm.runInThisContext('(function(require,module,exports){'+js+'})')(name=>{assert(name in mocks,name);return mocks[name]},module,module.exports);return module.exports;};
const moneyReview=read('src/components/money-review.tsx',{
  'react/jsx-runtime':jsx,'react-native':{Text:'Text',View:'View'},
  '../lib/money':load('src/lib/money.ts'),'../lib/wallet-order':load('src/lib/wallet-order.ts'),
  '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors,preferences:{walletOrder:[]}}),useBulsaLook:()=>({colors,preferences:{walletOrder:[]}})},'./bulsa-ui':bulsaUI,
}).MoneyReview;
const mocks={'../constants/raised': require('./load-typescript.cjs').createLoader()('src/constants/raised.ts'),'../constants/shape': require('./load-typescript.cjs').createLoader()('src/constants/shape.ts'),'../services/feedback':{withInteractionSound:action=>action,typingSound() {}},
  react,'../components/flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'react/jsx-runtime':jsx,'react-native':{Text:'Text',View:'View',Pressable:'Pressable',TextInput:'TextInput',BackHandler:{addEventListener:()=>({remove(){}})}},
  'expo-router':{useFocusEffect:fn=>{fn();}},
  // Opened cold (no screen to go back to): a save shows the existing Wallets tab.
  '../hooks/use-safe-router':{useSafeRouter:()=>({canGoBack:()=>false,back(){exits.push('back');},goToTab(href){exits.push('tab:'+href);}})},
  '../hooks/use-discard-guard':{useDiscardGuard:value=>{dirty=value;return{discardPopup:null,allowLeave(){exits.push('allowLeave');}};}},
  '../components/saved-toast':{showSavedMessage(text){exits.push('toast:'+text);}},
  '../components/centered-popup':{CenteredPopup:'Popup'},'../components/bulsa-screen':{BulsaScreen:'Screen'},
  '../components/screen-top':{ScreenTop:'ScreenTop'},'../components/bulsa-button':{BulsaButton:'Button'},'../components/bulsa-form':{BackButton:'Back',Field:'Field',ReadState:'Read',useUI:()=>ui},
  '../components/bulsa-symbol':{BulsaSymbol:'Symbol'},'../components/bulsa-ui':bulsaUI,
  '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors}),useBulsaLook:()=>({colors})},
  '../hooks/use-responsive':{useResponsive:()=>({width:390,fontScale:1,compact:false,screenPadding:24,contentWidth:342})},
  '../components/money-review':{MoneyReview:moneyReview},
  '../hooks/use-ledger':{useLedger:()=>({data:ledger,balances,loading:false,error:'',reload(){reloads++;}}),useSaveAction:()=>({busy:false,error:saveError,clearError(){saveError='';},run:async work=>{await work();return true;}})},
  '../lib/total-budget':load('src/lib/total-budget.ts'),'../lib/form-money':load('src/lib/form-money.ts'),
  '../lib/money':load('src/lib/money.ts'),'../lib/validation':load('src/lib/validation.ts'),
  '../storage/total-budget':{setTotalBudget:async(...args)=>writes.push(args)},
};
const screen=read('src/app/edit-total-budget.tsx',mocks).default;
const kids=value=>value&&typeof value==='object'&&!Array.isArray(value)?[value.props?.children,value.props?.footer]:[];
const nodes=value=>Array.isArray(value)?value.flatMap(nodes):value&&typeof value==='object'?[value,...kids(value).flatMap(nodes)]:[];
const text=value=>Array.isArray(value)?value.map(text).join(''):value&&typeof value==='object'?kids(value).map(text).join(''):typeof value==='string'||typeof value==='number'?String(value):'';
const changes=tree=>nodes(tree).filter(node=>node.type==='ChangeAmounts').map(node=>node.props.before+' → '+node.props.after);
// Buttons, wallet cards (Pressable) and reason chips, found by their visible or accessible label.
const button=(tree,title)=>nodes(tree).find(node=>(node.type==='Button'&&node.props.title===title)||(node.type==='Pressable'&&node.props.accessibilityLabel===title)||(node.type==='Chip'&&node.props.label===title));
const field=(tree,label)=>nodes(tree).find(node=>node.type==='Field'&&node.props.label===label);
const amountCard=tree=>nodes(tree).find(node=>node.type==='AmountCard');
const portion=(tree,name)=>nodes(tree).find(node=>node.type==='TextInput'&&node.props.accessibilityLabel===`${name} portion`);
const segments=tree=>nodes(tree).find(node=>node.type==='SegmentedControl');
const splitStatus=tree=>nodes(tree).find(node=>node.type==='Text'&&String(text(node)).startsWith('Split must equal'));
let tree;
const render=()=>{cursor=0;tree=screen();return tree;};
function prepare(target){
  slots=[];tree=render();
  segments(tree).props.onChange('exact');tree=render();
  button(tree,'Cash').props.onPress();tree=render();
  amountCard(tree).props.onChangeText(target);tree=render();
  button(tree,'Review Change').props.onPress();return render();
}
function reviewDetails(tree){
  const element=nodes(tree).find(node=>node.type===moneyReview);
  assert(element,'The review renders the real money review component');
  return {props:element.props,tree:moneyReview(element.props)};
}

slots=[];render();
assert.deepEqual(segments(tree).props.options.map(option=>[option.value,option.label]),[['add','Add'],['subtract','Subtract'],['exact','Set exact']]);
assert.equal(segments(tree).props.value,'add');
assert.equal(amountCard(tree).props.label,'Amount to add');
assert(text(tree).includes('Total Budget')&&text(tree).includes('₱1,500.00'),'The card shows the current Total Budget');
assert.equal(button(tree,'Recount').props.selected,true,'Recount is the default reason');
assert(['Forgot to record','Fee or interest','Other'].every(label=>button(tree,label).props.selected===false));
assert(!field(tree,'Other reason'),'The Other text field is hidden until Other is chosen');
assert.equal(nodes(tree).filter(node=>node.type==='InfoHint').length,1);
assert.equal(nodes(tree).find(node=>node.type==='InfoHint').props.text,'Not income or spending');
assert(!text(tree).includes('Picked for you'),'Two eligible wallets are not picked automatically');
segments(tree).props.onChange('subtract');render();
assert.equal(amountCard(tree).props.label,'Amount to subtract');
segments(tree).props.onChange('exact');render();
assert.equal(amountCard(tree).props.label,'New total');
amountCard(tree).props.onChangeText('1000');render();
assert(text(amountCard(tree).props.footer).includes('−₱500.00 from current'),'Set exact shows the change from the current total');
amountCard(tree).props.onChangeText('1600.50');render();
assert(text(amountCard(tree).props.footer).includes('+₱100.50 from current'));

tree=prepare('1250.00');
let review=reviewDetails(tree);
assert.equal(review.props.after.totalCentavos,125000,'Review calculates the requested Total Budget');
assert.deepEqual(review.props.walletIds,['cash'],'Review changes only the selected included wallet');
assert.equal(review.props.after.wallets.find(wallet=>wallet.id==='cash').balanceCentavos,25000);
assert.equal(review.props.after.wallets.find(wallet=>wallet.id==='bank').balanceCentavos,100000);
assert.equal(review.props.after.wallets.find(wallet=>wallet.id==='excluded').balanceCentavos,20000);
assert(changes(review.tree).includes('₱1,500.00 → ₱1,250.00'),'The review keeps the Total Budget before → after arrow');
assert(changes(review.tree).includes('₱500.00 → ₱250.00'),'The review keeps the selected wallet before → after arrow');
const popup1=nodes(tree).find(node=>node.type==='Popup');
assert(text(popup1).includes('−₱250.00'),'The review shows the big signed change');
assert(text(popup1).includes('Recount · Today'),'The review shows the reason and date');
assert(button(popup1,'Confirm')&&button(popup1,'Keep Editing'),'Confirm and Keep Editing sit in the popup');
assert(nodes(popup1.props.footer).some(node=>node.type==='Button'&&node.props.title==='Confirm'),'Confirm is in the popup footer');

tree=prepare('900.00');
review=reviewDetails(tree);
assert.equal(review.props.after.wallets.find(wallet=>wallet.id==='cash').balanceCentavos,-10000);
assert(text(review.tree).includes('Cash would fall below zero after this adjustment.'),'Negative warning names the selected wallet');

tree=prepare('1500.00');
assert(text(tree).includes('Total Budget already matches. No adjustment will be recorded.'));
assert(!button(tree,'Confirm'),'A no-op review has no save action');
assert.equal(writes.length,0,'A no-op review does not write a balance change');
console.log('Adjustment review passed: hero, modes, arrow layout, signed amount with reason, wallet-specific negative warning, excluded-wallet preservation and no-op behavior.');

function press(title) {
  const target=button(tree,title);
  assert(target,title);
  target.props.onPress();
  return render();
}
function enter(label,value) {
  field(tree,label).props.onChangeText(value);
  return render();
}
function amount(value){amountCard(tree).props.onChangeText(value);return render();}
function share(name,value){portion(tree,name).props.onChangeText(value);return render();}

(async()=>{
  slots=[];render();
  assert(!button(tree,'Excluded'));
  press('Review Change');
  assert.match(amountCard(tree).props.issue,/above zero/);
  amount('50.10');
  assert.equal(amountCard(tree).props.issue,undefined);
  press('Cash');press('Other');
  assert(field(tree,'Other reason'),'Other reveals a text field');
  press('Review Change');
  assert.equal(field(tree,'Other reason').props.issue,'Enter a reason for this correction.','Other needs typed text');
  assert(!nodes(tree).some(node=>node.type==='Popup'),'An empty Other reason does not open the review');
  enter('Other reason','QA recount');
  assert.equal(field(tree,'Other reason').props.issue,undefined);
  assert(!portion(tree,'Cash'),'One selected wallet takes the full change');
  assert.equal(button(tree,'Cash').props.accessibilityState.checked,true);
  assert(changes(tree).includes('₱500.00 → ₱550.10'),'The selected wallet previews before → after');
  press('Bank');
  assert.equal(portion(tree,'Cash').props.value,'25.05','Portions start evenly split');
  assert.equal(portion(tree,'Bank').props.value,'25.05');
  amount('50.11');
  assert.deepEqual([portion(tree,'Cash').props.value,portion(tree,'Bank').props.value],['25.05','25.06'],'The remainder centavo goes to the last wallet');
  assert.equal(splitStatus(tree).props.style.color,'income','A matching split uses the income color');
  assert(text(tree).includes('Split must equal ₱50.11'));
  amount('50.10');
  share('Cash','20');
  assert.equal(portion(tree,'Bank').props.value,'25.05','Editing one portion keeps the others');
  assert.equal(splitStatus(tree).props.style.color,'warning','A mismatched split uses the warning color');
  share('Bank','30.10');
  assert.equal(splitStatus(tree).props.style.color,'income');
  press('Split evenly');
  assert.deepEqual([portion(tree,'Cash').props.value,portion(tree,'Bank').props.value],['25.05','25.05'],'Split evenly resets the portions');
  share('Cash','20');share('Bank','30.10');
  segments(tree).props.onChange('exact');render();
  assert.equal(amountCard(tree).props.value,'');
  assert.equal(portion(tree,'Cash').props.value,'','Changing mode clears the split');
  assert.equal(field(tree,'Other reason').props.value,'QA recount','Changing mode keeps the reason');
  assert.equal(button(tree,'Other').props.selected,true);
  assert.equal(button(tree,'Cash').props.accessibilityState.checked,true,'Changing mode keeps the wallets');
  assert.equal(button(tree,'Bank').props.accessibilityState.checked,true);
  amount('1250.25');
  assert(text(tree).includes('Split must equal ₱249.75'));
  assert(text(amountCard(tree).props.footer).includes('−₱249.75 from current'));
  assert.deepEqual([portion(tree,'Cash').props.value,portion(tree,'Bank').props.value],['124.87','124.88']);
  share('Cash','100');
  share('Bank','149.74');
  press('Review Change');
  assert(text(tree).includes('must add up to the full adjustment'));
  share('Bank','149.75');
  assert(!text(tree).includes('must add up to the full adjustment'));
  press('Review Change');
  const both=reviewDetails(tree);
  assert.equal(both.props.after.totalCentavos,125025);
  assert.deepEqual(both.props.walletIds,['cash','bank']);
  assert(changes(both.tree).includes('₱500.00 → ₱400.00'));
  assert(changes(both.tree).includes('₱1,000.00 → ₱850.25'));
  assert(text(nodes(tree).find(node=>node.type==='Popup')).includes('QA recount · Today'));
  await button(tree,'Confirm').props.onPress();
  assert.deepEqual(writes[0][0].splits,[{walletId:'cash',amountCentavos:10000},{walletId:'bank',amountCentavos:14975}]);
  assert.equal(writes[0][0].targetCentavos,125025);
  assert.equal(writes[0][0].reason,'QA recount','Other saves the typed text');
  assert.equal(writes[0][1],JSON.stringify(ledger),'The review signature is passed to setTotalBudget');
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(exits,['allowLeave','toast:Total Budget updated.','tab:/wallets'],'A saved change allows leaving, says so and shows the existing Wallets tab');

  slots=[];render();assert.equal(dirty,false,'An untouched correction leaves without asking');
  press('Cash');assert.equal(dirty,true,'A chosen wallet asks before it is discarded');
  press('Cash');assert.equal(dirty,false,'Undoing the wallet choice leaves without asking again');
  press('Cash');amount('10');press('Fee or interest');press('Review Change');
  await button(tree,'Confirm').props.onPress();
  assert.equal(writes.at(-1)[0].reason,'Fee or interest','A reason chip saves its label');
  assert.equal(writes.at(-1)[0].walletId,'cash');
  assert.equal(writes.at(-1)[0].targetCentavos,151000);

  // A change smaller than one centavo per wallet is never prefilled as ₱0.00 portions.
  slots=[];render();press('Cash');press('Bank');amount('0.01');
  assert.deepEqual([portion(tree,'Cash').props.value,portion(tree,'Bank').props.value],['',''],'Too-small splits leave the portions empty');
  assert(text(tree).includes('Split must equal ₱0.01'),'The split message tells the person what to enter');
  assert.equal(splitStatus(tree).props.style.color,'warning','Empty portions are not a matching split');
  amount('0.02');
  assert.deepEqual([portion(tree,'Cash').props.value,portion(tree,'Bank').props.value],['0.01','0.01'],'One centavo each is still prefilled');

  // A chosen wallet that stops being eligible is dropped instead of blocking Review unseen.
  slots=[];render();press('Cash');press('Bank');amount('10');
  ledger.wallets[1].included=false;balances=deriveBalances(ledger);render();
  assert(!button(tree,'Bank'),'The ineligible wallet is no longer listed');
  assert(!portion(tree,'Cash'),'The remaining eligible wallet takes the full change');
  press('Review Change');
  assert.deepEqual(reviewDetails(tree).props.walletIds,['cash'],'Review only uses wallets that are still eligible');
  ledger.wallets[1].included=true;balances=deriveBalances(ledger);

  prepare('1250');
  saveError=mocks['../lib/total-budget'].staleTotalBudgetReview;
  render();
  const popup=nodes(tree).find(node=>node.type==='Popup');
  assert(button(popup,'Refresh and Review Again'));
  assert(!button(popup,'Confirm'));
  press('Refresh and Review Again');
  assert.equal(reloads,1);
  assert(!nodes(tree).some(node=>node.type==='Popup'));
  assert.equal(amountCard(tree).props.value,'1250');
  assert.equal(button(tree,'Cash').props.accessibilityState.checked,false,'Refresh requires choosing eligible wallets again');

  ledger.changes.push({id:'prior',walletId:'cash',kind:'adjustment',deltaCentavos:-51000,date:'2026-12-01',reason:'QA',targetCentavos:-1000});
  balances=deriveBalances(ledger);
  slots=[];render();press('Cash');amount('5');
  press('Review Change');
  assert(text(reviewDetails(tree).tree).includes('Cash would remain below zero'));

  // No eligible wallet: Manage Wallets returns to Wallets (here opened cold, so the existing Wallets tab).
  balances=deriveBalances({...ledger,wallets:ledger.wallets.map(wallet=>({...wallet,included:false}))});
  slots=[];exits=[];render();press('Manage Wallets');
  assert.deepEqual(exits,['tab:/wallets'],'Manage Wallets never stacks a second Wallets screen');
  balances=deriveBalances(ledger);
  console.log('Adjust flow passed: reason chips and Other validation, even split with remainder, split status colors, mode reset, multi-wallet confirmation, stale recovery, negative wording, saved message, discard guard and Manage Wallets return.');
})().catch(cause=>{ console.error(cause); process.exitCode=1; });
