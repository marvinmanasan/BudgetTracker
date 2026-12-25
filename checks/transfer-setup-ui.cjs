const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./load-typescript.cjs').createLoader();const {deriveBalances}=load('src/lib/ledger.ts');
let slots=[],cursor=0,routes=[],written=[],fees=[],savedPrefs=[],loading=false,readError='';
let prefs={showMonthlyLimitOnExpense:false};
let ledger={wallets:[{id:'mari',name:'MariBank',included:true,hidden:false},{id:'go',name:'GoTyme',included:true,hidden:false}],transactions:[],transfers:[],changes:[{id:'open-mari',walletId:'mari',kind:'opening',deltaCentavos:100000,date:'2026-11-13',reason:'Starting balance',targetCentavos:null}]};
// Amounts drawn by MoneyText count as text here.
const element=(type,props,key)=>type==='RealMoney'||type==='ReviewAmount'?{type:'Text',props:{children:(props.sign??'')+require('./load-typescript.cjs').createLoader()('src/lib/money.ts').formatCentavos(props.centavos)},key}:{type,props,key};
const jsx={jsx:element,jsxs:element};
const mocks={'../components/flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'../services/feedback':{withInteractionSound:action=>action,typingSound() {}},'../hooks/use-responsive':{useResponsive:()=>({width:390,fontScale:1,compact:false,screenPadding:24,contentWidth:342})},'../lib/responsive':require('./load-typescript.cjs').createLoader()('src/lib/responsive.ts'),react:{useMemo(fn,deps){const i=cursor++,previous=slots[i];if(previous&&deps.every((v,j)=>Object.is(v,previous.deps[j])))return previous.value;const value=fn();slots[i]={deps,value};return value;},useRef:value=>({current:value}),useCallback:f=>f,useEffect:f=>f(),useState(x){let i=cursor++;if(!(i in slots))slots[i]=typeof x==='function'?x():x;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];}},'react/jsx-runtime':jsx,'react-native':{AccessibilityInfo:{announceForAccessibility(){}},Text:'Text',View:'View',Pressable:'WalletRow',Modal:'Modal',ScrollView:'ScrollView',TextInput:'TextInput',Keyboard:{dismiss(){}},BackHandler:{addEventListener:()=>({remove(){}})}},'react-native-reanimated':{useReducedMotion:()=>false},'react-native-safe-area-context':{useSafeAreaInsets:()=>({top:0,right:0,bottom:0,left:0})},'../components/bulsa-symbol':{BulsaSymbol:'Symbol'},'../components/bulsa-ui':{walletIdIcon:id=>({android:String(id)}),ChangeAmounts:'Change',Chip:'Chip',AmountCard:'AmountCard',DateChip:'DateChip',IconTile:'IconTile',Icons:new Proxy({},{get:(_,k)=>({ios:String(k),android:String(k),web:String(k)})}),friendlyDate:v=>v},'expo-router':{useRouter:()=>({push:r=>routes.push(r),replace:r=>routes.push(r)}),useFocusEffect(){}},'../components/centered-popup':{CenteredPopup:'Popup'},'../components/bulsa-screen':{BulsaScreen:'Screen'},'../components/bulsa-button':{BulsaButton:'Button'},'../components/budget-calendar':{BudgetCalendar:'Calendar'},'../components/bulsa-form':{BackButton:'Back',Field:'Field',ReadState:'Read',useUI:()=>({})},'../components/money-review':{MoneyReview:'Money'},'../hooks/use-bulsa-theme':{useBulsaTheme:()=>({preferences:prefs,save:async patch=>{savedPrefs.push(patch);return true;},colors:{track:'#777',accent:'#aaa'}}),useBulsaLook:()=>({preferences:prefs,save:async patch=>{savedPrefs.push(patch);return true;},colors:{track:'#777',accent:'#aaa'}})},'../hooks/use-ledger':{useLedger:()=>({data:ledger,balances:deriveBalances(ledger),loading,error:readError,reload:async()=>{}}),useSaveAction:()=>({busy:false,error:'',clearError(){},run:async f=>{await f();return true;}})},'../storage/wallets':{recordTransfer:async(r,db,signature,fee)=>{written.push(r);fees.push(fee);}}};
for(const n of ['transfers','form-money','money','display-date','validation','wallet-order'])mocks['../lib/'+n]=load('src/lib/'+n+'.ts');
// Transfer: guarded pushes, the discard guard and the saved message (the shared pieces have their own checks).
let transferExits=[],transferDirty=null;
mocks['../hooks/use-safe-router']={useSafeRouter:()=>({push:r=>routes.push(r),back:()=>{transferExits.push('back');routes.push('back');}})};
mocks['../hooks/use-discard-guard']={useDiscardGuard:(dirty,options)=>{transferDirty=dirty;assert.equal(typeof options.busy,'boolean','The guard knows when a save is running');return{discardPopup:null,allowLeave:()=>transferExits.push('allowLeave')};}};
mocks['../components/saved-toast']={showSavedMessage:text=>transferExits.push('toast:'+text)};
assert(!/\buseRouter\b/.test(fs.readFileSync('src/app/transfer.tsx','utf8')),'Transfer navigates only through the double-tap guarded router');
const m={exports:{}};const c=ts.transpileModule(fs.readFileSync('src/app/transfer.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;vm.runInThisContext('(function(require,module,exports){'+c+'})')(n=>{assert(n in mocks,n);return mocks[n]},m,m.exports);
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children),...nodes(t.props?.footer)]:[];const render=()=>{cursor=0;return m.exports.default();};const button=(t,title)=>nodes(t).find(n=>(n.type==='Button'&&n.props.title===title)||(n.type==='WalletRow'&&n.props.accessibilityLabel===title));const field=(t,label)=>nodes(t).find(n=>n.type==='Field'&&n.props.label===label);
const entrySource = fs.readFileSync('src/components/entry-form.tsx', 'utf8');
const entryMocks = {
 '../services/feedback':mocks['../services/feedback'],
  ...mocks,
  './budget-calendar':{BudgetCalendar:'Calendar'},'./bulsa-form': mocks['../components/bulsa-form'],
  './bulsa-screen': mocks['../components/bulsa-screen'],
  './bulsa-symbol': { BulsaSymbol: 'Symbol' }, './flow-parts': mocks['../components/flow-parts'],
  './bulsa-button': mocks['../components/bulsa-button'],
  './category-picker': { CategoryPicker: 'Category' },
  '../hooks/limit-warnings':{shownAfter:(shown,keys)=>keys,warningAfter:()=>null},'../hooks/daily-store':{billsResource:{refreshIfStale(){}}},'../lib/bills':load('src/lib/bills.ts'),'../lib/day-names':load('src/lib/day-names.ts'),'../hooks/use-current-date':{useCurrentDate:()=>'2026-11-13'},'./bill-row':{BillTile:'BillTile'},'./overview-parts':{HueTile:'HueTile'},
  './expense-limit-preview': { ExpenseLimitPreview: 'Limit', ExpenseLimitReviewRow: 'LimitRow' },
  './centered-popup': mocks['../components/centered-popup'],
  './money-review': mocks['../components/money-review'],
  './bulsa-ui': { ...mocks['../components/bulsa-ui'], SegmentedControl: 'Segments', InfoHint: 'Hint' },
  '../lib/category-icons': load('src/lib/category-icons.ts'),
  '../storage/transactions': { saveTransaction: async row => { if (entrySaveFailure) throw new Error(entrySaveFailure); written.push(row); return { ...ledger, transactions: [row] }; } },
  // The saved records reach every screen at once, this form included.
  '../hooks/ledger-store': { showSavedLedger: next => { shownLedgers.push(next); ledger = next; }, afterClosing:show=>show(),showSavedEntry: (next, kind) => { shownLedgers.push(next); shownKinds.push(kind); ledger = next; } },
  // After a save the form allows leaving, shows the saved message and goes back (no new Activity tab).
  '../hooks/use-safe-router': { useSafeRouter: () => ({ push: r => routes.push(r), replace: r => routes.push(r), back: () => { entryExits.push('back'); routes.push('back'); }, canGoBack: () => true }) },
  '../hooks/use-discard-guard': { useDiscardGuard: () => ({ discardPopup: null, allowLeave: () => entryExits.push('allowLeave') }) },
  './saved-toast': { showSavedMessage: text => entryExits.push('toast:' + text) },
};
// Like the real action: a failed save is reported as not saved.
entryMocks['../hooks/use-ledger'] = { ...mocks['../hooks/use-ledger'], useSaveAction: () => ({ ...mocks['../hooks/use-ledger'].useSaveAction(), run: async work => { try { await work(); return true; } catch { return false; } } }) };
let entryExits = [], shownKinds = [], shownLedgers = [], entrySaveFailure = '';
for (const name of ['expense-wallets', 'editing', 'ledger']) entryMocks['../lib/'+name] = load('src/lib/'+name+'.ts');
entryMocks['../lib/validation']={...load('src/lib/validation.ts'),localDate:()=> '2026-11-13'};
let monthlyScans=0;
const realMonthlyTotals=entryMocks['../lib/ledger'].monthlyTotals;
entryMocks['../lib/ledger']={...entryMocks['../lib/ledger'],monthlyTotals(...args){monthlyScans++;return realMonthlyTotals(...args);}};
const entryModule = { exports: {} };
const compiled = ts.transpileModule(entrySource, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+compiled+'})')(name => entryMocks[name], entryModule, entryModule.exports);
async function checkIncomeSetup() {
  slots = []; written = []; savedPrefs = []; routes = []; entryExits = [];
  prefs = { showMonthlyLimitOnExpense:false };
  ledger = { wallets: [{ id:'cash', name:'Cash', included:true, hidden:false }], changes:[], transactions:[], transfers:[] };
  const chip = (t, label) => nodes(t).find(n => n.type === 'Chip' && (n.props.label === label || n.props.accessibilityLabel === label));
  const amountCard = t => nodes(t).find(n => n.type === 'AmountCard');
  const dateChip = t => nodes(t).find(n => n.type === 'DateChip');
  const category = t => nodes(t).find(n => n.type === 'Category');
  const segments = t => nodes(t).find(n => n.type === 'Segments');
  const textOf = n => typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(textOf).join('') : n && typeof n === 'object' ? textOf(n.props?.children) : '';
  const texts = t => nodes(t).filter(n => n.type === 'Text').map(textOf);
  const walletLabel = t => nodes(t).find(n => n.type === 'Chip' && n.props.kind === 'value' && n.props.icon?.android === 'wallet').props.label;
  function form() {
    cursor = 0;
    return entryModule.exports.EntryFields({start:{type:'income'},ledger:entryMocks['../hooks/use-ledger'].useLedger()});
  }
  monthlyScans=0;
  let tree = form();
  assert.equal(segments(tree).props.value,'income','The segmented control shows the chosen entry type');
  assert.deepEqual(segments(tree).props.options.map(o => [o.value, o.label]),[['expense','Expense'],['income','Income']]);
  assert(segments(tree).props.options.every(o => o.icon),'Each entry type shows an icon');
  assert.equal(category(tree).props.value,'Salary');
  segments(tree).props.onChange('expense'); tree = form();
  assert.equal(segments(tree).props.value,'expense');
  assert.equal(category(tree).props.value,'Food','Switching to Expense resets the category to Food');
  assert.equal(amountCard(tree).props.tone,undefined,'Expense amount uses the accent emphasis');
  segments(tree).props.onChange('income'); tree = form();
  assert.equal(category(tree).props.value,'Salary','Switching to Income resets the source to Salary');
  const card = amountCard(tree);
  assert.equal(card.props.label,'Amount');
  assert.equal(card.props.emphasis,true,'The amount card is emphasized');
  assert.equal(card.props.tone,'income','Income amount uses the income tone');
  card.props.onChangeText('200.50');
  dateChip(tree).props.onChange('11-13-2026');
  category(tree).props.onChange('Bonus');
  assert(!button(tree,'More Details · Optional'),'Optional note does not require opening an unnecessary details section');
  assert(!field(form(),'Note'),'The note field stays hidden until Add note');
  assert.equal(chip(form(),'Add note').props.kind,'add');
  chip(form(),'Add note').props.onPress();
  tree = form();
  assert(!chip(tree,'Add note'),'Add note gives way to the note field');
  field(tree,'Note').props.onChangeText('My Note');
  dateChip(form()).props.onChange('12-01-2026');form();
  dateChip(form()).props.onChange('11-13-2026');form();
  assert.equal(monthlyScans,0,'Income entry never calculates spending limits');
  tree = form();
  assert(nodes(tree).some(n => n.type === 'Hint' && n.props.text === 'Starts this wallet at ₱0'),'Income into a wallet that is not set up says it starts the wallet');
  assert(!texts(tree).some(t => t.includes('This entry affects the wallet and Total Budget')),'The old wallet sentence is removed');
  assert(!nodes(tree).some(n => n.type === 'Limit'),'Income form has no expense limit preview');

  const walletChip = chip(tree,'Wallet: Cash. Change wallet');
  assert.equal(walletChip.props.kind,'value');
  assert.equal(walletChip.props.label,'Cash');
  walletChip.props.onPress();
  tree = form();
  const unconfiguredCash = nodes(tree).find(n => n.props?.accessibilityRole === 'radio' && nodes(n).some(t => t.type === 'Text' && String(t.props.children).includes('Income starts at ₱0.00')));
  assert(unconfiguredCash,'Income wallet picker explains that unconfigured wallet starts at zero');
  unconfiguredCash.props.onPress();
  tree = form();
  assert(chip(tree,'Wallet: Cash. Change wallet'));
  assert.equal(written.length,0);
  assert.equal(amountCard(tree).props.value,'200.50');
  assert.equal(field(tree,'Note').props.value,'My Note');
  button(tree,'Review Income').props.onPress();
  tree = form();
  assert.equal(written.length,0,'Reviewing income does not save early');
  const popup = nodes(tree).find(n => n.type === 'Popup');
  assert.equal(popup.props.plain,true,'Review uses the plain white popup');
  assert.equal(nodes(popup).find(n => n.type === 'IconTile').props.icon.android,'sell','Review shows the category icon (tag for a custom source)');
  const review = texts(popup);
  assert(review.includes('Review Income'));
  assert(review.includes('+₱200.50'),'Income shows a signed amount');
  assert(review.includes('Bonus · Cash · 11-13-2026'),'Review sums up category, wallet and date');
  const changes = nodes(popup).filter(n => n.type === 'Change').map(n => `${n.props.before} → ${n.props.after}`);
  assert(changes.includes('₱0.00 → ₱200.50'),'Wallet before → after');
  assert(review.includes('Total Budget'));
  assert.equal(changes.filter(t => t === '₱0.00 → ₱200.50').length,2,'Included wallet: Total Budget before → after matches');
  assert(!nodes(popup).some(n => n.type === 'Text' && textOf(n).includes('→')),'Before → after uses the shared wrapping ChangeAmounts, not one nested Text that Oppo-style fonts clip');
  assert(review.includes('Note') && review.includes('My Note'),'A note shows in review');
  assert(button(tree,'Confirm Income'));
  assert(button(tree,'Keep Editing'));
  button(tree,'Confirm Income').props.onPress();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(written.length,1);
  assert.deepEqual([written[0].walletId,written[0].amountCentavos,written[0].date,written[0].category,written[0].note],
    ['cash',20050,'2026-11-13','Bonus','My Note']);
  assert.deepEqual(savedPrefs,[{lastIncomeWalletId:'cash'}],'A saved income remembers its wallet');
  assert.deepEqual(entryExits,['allowLeave','toast:Income saved to Cash.','back'],'A saved income allows leaving, says so and goes back');
  assert(!routes.some(r => r?.pathname === '/activity'),'Saving never opens a second Activity tab');

  // Remembered wallets: used while visible and usable; otherwise the old default (Cash).
  const funded = (bank = {}) => ({ wallets:[{ id:'cash', name:'Cash', included:true, hidden:false }, { id:'bank', name:'Bank', included:true, hidden:false, ...bank }], transactions:[], transfers:[],
    changes:[{id:'open-cash',walletId:'cash',kind:'opening',deltaCentavos:5000,date:'2026-11-13',reason:'Starting balance',targetCentavos:null},{id:'open-bank',walletId:'bank',kind:'opening',deltaCentavos:bank.balance ?? 8000,date:'2026-11-13',reason:'Starting balance',targetCentavos:null}] });
  const expense = () => { cursor=0; return entryModule.exports.EntryFields({ledger:entryMocks['../hooks/use-ledger'].useLedger(),start:{type:'expense'}}); };
  const fresh = (build, bank, remembered) => { slots = []; ledger = funded(bank); prefs = { showMonthlyLimitOnExpense:false, ...remembered }; return walletLabel(build()); };
  assert.equal(fresh(expense, {}, {}),'Cash','No remembered wallet: Cash');
  assert.equal(fresh(expense, {}, {lastExpenseWalletId:'bank'}),'Bank','The last expense wallet is the default');
  assert.equal(fresh(expense, {hidden:true}, {lastExpenseWalletId:'bank'}),'Cash','A hidden remembered wallet is ignored');
  assert.equal(fresh(expense, {balance:0}, {lastExpenseWalletId:'bank'}),'Cash','A remembered wallet with no money cannot pay an expense');
  assert.equal(fresh(expense, {}, {lastExpenseWalletId:'deleted'}),'Cash','A removed remembered wallet is ignored');
  assert.equal(fresh(expense, {}, {lastIncomeWalletId:'bank'}),'Cash','Expense ignores the income wallet');
  assert.equal(fresh(form, {}, {lastIncomeWalletId:'bank'}),'Bank','The last income wallet is the income default');
  assert.equal(fresh(form, {hidden:true}, {lastIncomeWalletId:'bank'}),'Cash');
  assert.equal(fresh(form, {balance:0}, {lastIncomeWalletId:'bank'}),'Bank','Income can go to an empty wallet');

  fresh(expense, {included:false}, {});
  assert(!nodes(expense()).some(n => n.type === 'Hint'),'A wallet in Total Budget needs no hint');
  fresh(expense, {included:false}, {lastExpenseWalletId:'bank'});
  assert(nodes(expense()).some(n => n.type === 'Hint' && n.props.text === 'Not in Total Budget'),'A wallet outside Total Budget is flagged under the wallet chip');

  // Opened with values from another screen: filled in, never saved, and leaving asks nothing.
  slots = []; written = []; ledger = funded(); prefs = { showMonthlyLimitOnExpense:false };
  const filled = () => { cursor=0; return entryModule.exports.EntryFields({ledger:entryMocks['../hooks/use-ledger'].useLedger(),start:{type:'expense',amount:'60.00',category:'Coffee',note:'Iced',date:'11-10-2026'}}); };
  assert.deepEqual([amountCard(filled()).props.value,category(filled()).props.value,category(filled()).props.retainedValue],['60.00','Coffee','Coffee']);
  assert(nodes(filled()).some(n => n.type === 'DateChip' && n.props.value === '11-10-2026')||JSON.stringify(filled()).includes('11-10-2026'),'The given date is filled in');
  assert(nodes(filled()).some(n => n.props?.label === 'Note' && n.props.value === 'Iced' && !n.props.autoFocus),'The note shows without opening the keyboard');
  assert(nodes(filled()).some(n => n.type === 'Hint' && n.props.text === 'Not enough money in Cash. Choose another wallet.'),'A filled-in amount the wallet cannot pay says so');
  assert.equal(written.length,0,'Filled-in values are never saved by themselves');

  slots = []; written = []; savedPrefs = []; routes = []; entryExits = [];
  ledger = funded(); prefs = { showMonthlyLimitOnExpense:false, lastExpenseWalletId:'bank' };
  amountCard(expense()).props.onChangeText('100');
  chip(expense(),'Wallet: Bank. Change wallet').props.onPress();
  const short = nodes(expense()).find(n => n.type === 'WalletRow' && nodes(n).some(t => t.type === 'Text' && t.props.children === 'Not Enough for This Expense'));
  assert(short && short.props.disabled,'A wallet that cannot cover the expense is disabled');
  expense().props.header.props.onPress();
  button(expense(),'Review Expense').props.onPress();
  assert(!nodes(expense()).some(n => n.type === 'Popup'),'Review does not open for more than the wallet holds');
  assert.match(amountCard(expense()).props.issue,/^Not enough money/);
  amountCard(expense()).props.onChangeText('10.25');
  button(expense(),'Review Expense').props.onPress();
  let reviewed = expense();
  assert.equal(written.length,0,'Review never writes an expense');
  const expenseReview = texts(nodes(reviewed).find(n => n.type === 'Popup'));
  assert(expenseReview.includes('−₱10.25'),'Expense shows a signed amount');
  const expenseChanges = nodes(nodes(reviewed).find(n => n.type === 'Popup')).filter(n => n.type === 'Change').map(n => `${n.props.before} → ${n.props.after}`);
  assert(expenseChanges.includes('₱80.00 → ₱69.75'),'Remembered wallet before → after');
  assert(expenseChanges.includes('₱130.00 → ₱119.75'),'Total Budget before → after');
  assert(!expenseReview.includes('Note'),'No note row without a note');
  assert(button(reviewed,'Confirm Expense'));
  button(reviewed,'Keep Editing').props.onPress();
  assert.equal(amountCard(expense()).props.value,'10.25');
  button(expense(),'Review Expense').props.onPress();
  shownLedgers = []; entrySaveFailure = 'Disk full';
  button(expense(),'Confirm Expense').props.onPress();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(shownLedgers,[],'A failed save shows no new records');
  assert.deepEqual(entryExits,[],'and stays on the form');
  ledger = { ...ledger, wallets: ledger.wallets.map(wallet => ({ ...wallet, name: wallet.name + ' 2' })) };
  assert.equal(walletLabel(expense()),'Bank 2','After a failed save the form follows the latest records again');
  ledger = funded(); entrySaveFailure = '';
  button(expense(),'Confirm Expense').props.onPress();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(written.length,1,'Confirm writes exactly one expense');
  assert.deepEqual(shownLedgers.map(next => next.transactions),[written],'The saved records are shown at once, once');
  assert.equal(shownKinds.at(-1),'expense','and the pocket is told an expense moved');
  const leaving = nodes(nodes(expense()).find(n => n.type === 'Popup')).filter(n => n.type === 'Change').map(n => `${n.props.before} → ${n.props.after}`);
  assert(leaving.includes('₱80.00 → ₱69.75'),'The closing review keeps its amounts and never counts the entry twice');
  assert.equal(written[0].amountCentavos,1025);
  assert.equal(written[0].walletId,'bank','The remembered wallet is saved');
  assert.deepEqual(savedPrefs,[{lastExpenseWalletId:'bank'}],'A saved expense remembers its wallet');
  assert.deepEqual(entryExits,['allowLeave','toast:Expense saved to Bank.','back'],'A saved expense allows leaving, says so and goes back');
  assert(!routes.some(r => r?.pathname === '/activity'),'Saving never opens a second Activity tab');
  console.log('Income without a starting balance passed with wallet selection, review confirmation, draft retention and one save.');
}
const amountCard=t=>nodes(t).find(n=>n.type==='AmountCard'&&n.props.label==='Amount');
const sheet=t=>nodes(t).find(n=>n.type==='ScrollView');
const input=(t,label)=>nodes(t).find(n=>n.type==='TextInput'&&n.props.accessibilityLabel===label);
const chip=(t,label)=>nodes(t).find(n=>n.type==='Chip'&&n.props.label===label);
const texts=t=>nodes(t).filter(n=>n.type==='Text').map(n=>[].concat(n.props.children).filter(x=>typeof x!=='object').join(''));
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const opening=(walletId,cents)=>({id:'open-'+walletId,walletId,kind:'opening',deltaCentavos:cents,date:'2026-11-13',reason:'Starting balance',targetCentavos:null});
(async()=>{
 ledger={...ledger,wallets:[...ledger.wallets].reverse()};
 let t=render();assert(amountCard(t),'One configured source must not block the whole transfer form');
 assert(texts(t).includes('Transfer'),'Screen title is Transfer');
 assert(!texts(t).some(x=>x.includes('Bulsa updates your records only')),'Intro paragraph is removed');
 assert(!texts(t).includes('Last used pair'),'No remembered pair, no caption');
 assert(button(t,'From: Choose wallet')&&button(t,'To: Choose wallet'),'One configured wallet leaves From and To empty');
 assert(button(t,'Swap wallets'),'Swap button sits between the wallet cards');
 assert(nodes(t.props.footer).some(n=>n.type==='Button'&&n.props.title==='Review Transfer'),'Review Transfer is the pinned footer action');
 assert.equal(transferDirty,false,'An untouched transfer leaves without asking');
 amountCard(t).props.onChangeText('250');t=render();assert.equal(transferDirty,true,'A typed amount asks before it is discarded');
 button(t,'From: Choose wallet').props.onPress();t=render();
 assert.equal(sheet(t).key,'from');assert(texts(t).includes('Transfer from'),'Sheet title names the side');
 assert.equal(nodes(sheet(t)).find(n=>n.type==='WalletRow').props.accessibilityLabel,'Set Up GoTyme','Transfer retains wallet order even when the first wallet needs setup');
 assert(texts(sheet(t)).includes('Set up'),'Unconfigured wallet shows a Set up pill');
 assert(button(t,'Add wallet'),'Sheet offers Add wallet');
 button(t,'Add wallet').props.onPress();assert.equal(routes.at(-1),'/wallets/add');t=render();
 assert(!sheet(t),'The picker closes before Add Wallet opens, so Back returns to the form');
 button(t,'From: Choose wallet').props.onPress();t=render();
 button(t,'MariBank').props.onPress();t=render();assert(!sheet(t),'Choosing a wallet closes the sheet');
 button(t,'To: Choose wallet').props.onPress();t=render();
 assert.equal(sheet(t).key,'to','Picker remounts its scroll view independently of the form');assert(texts(t).includes('Transfer to'));
 assert(nodes(t).filter(n=>n.type==='Text'&&String(n.props.children).includes('If it was empty')).length<=1,'Setup explanation is not repeated per wallet');
 assert(!button(t,'MariBank'),'Destination excludes its own source');button(t,'Set Up GoTyme').props.onPress();assert.deepEqual(routes.at(-1),{pathname:'/wallets/[id]',params:{id:'go',setup:'entry'}},'Setup opens the save-and-return starting balance screen, as in Add Expense');assert.equal(written.length,0,'Opening setup never fabricates a transfer or balance');
 t=render();assert(!sheet(t),'The picker closes before the setup screen opens');
 t=render();assert(button(t,'To: Choose wallet'),'Backing out of setup without saving picks nothing');
 // React re-renders right after a state update made while rendering; the mock needs a second render.
 ledger={...ledger,changes:[...ledger.changes,opening('go',0)]};t=render();t=render();
 assert(button(t,'To: GoTyme')&&button(t,'From: MariBank'),'Back from setup, the new wallet fills the side being picked');assert(!sheet(t));
 assert.equal(amountCard(t).props.value,'250','Wallet setup return retains draft amount');
 button(t,'To: GoTyme').props.onPress();t=render();assert.equal(button(t,'GoTyme').props.disabled,false,'A zero-balance destination can receive money');
 nodes(t).find(n=>n.type==='Modal').props.onRequestClose();t=render();
 assert(!texts(t).includes('Last used pair'),'Picked pair is not labelled as remembered');
 button(t,'Review Transfer').props.onPress();t=render();const copy=texts(t).join(' ');
  assert(copy.includes('₱250.00') && copy.includes('Total from MariBank') && copy.includes('Total Budget'));
  assert(!copy.includes('Fee counts as spending'),'No fee, no fee caption');
  const transitions=nodes(t).filter(n=>n.type?.name==='AmountTransition').map(n=>[n.props.before,n.props.after]);
  assert.deepEqual(transitions,[[100000,75000],[0,25000],[100000,100000]],'Review aligns the exact source, destination and Total Budget before/after values');
 assert(!copy.includes('General'),'Named-wallet transfer review omits General');
 const popup=nodes(t).find(n=>n.type==='Popup');
 assert(nodes(popup.props.footer).some(n=>n.type==='Button'&&n.props.title==='Confirm Transfer'),'Confirmation is fixed outside scrolling details');
 assert(nodes(popup.props.footer).some(n=>n.type==='Button'&&n.props.secondary&&n.props.title==='Keep Editing'));
 assert.equal(written.length,0,'Review must not save');assert.equal(savedPrefs.length,0,'Review never remembers the pair');
 button(t,'Keep Editing').props.onPress();t=render();assert(!nodes(t).some(n=>n.type==='Popup'));button(t,'From: MariBank').props.onPress();t=render();assert(!button(t,'GoTyme'),'Source picker excludes selected destination');
 assert.equal(button(t,'MariBank').props.accessibilityState.checked,true,'Current wallet is checked');
 loading=true;t=render();assert(nodes(sheet(t)).some(n=>n.type==='Read'));assert(!button(t,'MariBank'),'Loading picker cannot offer stale wallets');loading=false;
 t=render();nodes(t).find(n=>n.type==='Modal').props.onRequestClose();t=render();assert(!sheet(t),'Back closes the picker');

 // Exactly two usable wallets: auto-picked, From = larger balance.
 slots=[];t=render();assert(button(t,'From: MariBank')&&button(t,'To: GoTyme'),'Two usable wallets are picked with the larger balance as From');
 assert(!texts(t).includes('Last used pair'),'Auto-picked pair is not labelled as remembered');
 button(t,'Swap wallets').props.onPress();t=render();assert(button(t,'From: GoTyme')&&button(t,'To: MariBank'),'Swap exchanges From and To');
 button(t,'From: GoTyme').props.onPress();t=render();assert.equal(button(t,'GoTyme').props.disabled,true,'Zero balance cannot fund a transfer');
 assert(texts(sheet(t)).includes('Not enough'),'Disabled source shows Not enough');
 nodes(t).find(n=>n.type==='Modal').props.onRequestClose();t=render();
 amountCard(t).props.onChangeText('10');t=render();button(t,'Review Transfer').props.onPress();t=render();
 assert(texts(t).includes('Not enough money in the source wallet for the transfer and fee.'),'Swapped zero-balance source is still rejected');assert(!nodes(t).some(n=>n.type==='Popup'));
 button(t,'Swap wallets').props.onPress();t=render();assert(button(t,'From: MariBank')&&button(t,'To: GoTyme'),'Swap again restores the pair');
 button(t,'To: GoTyme').props.onPress();t=render();assert.equal(button(t,'GoTyme').props.disabled,false,'Zero balance can receive a transfer');nodes(t).find(n=>n.type==='Modal').props.onRequestClose();

 // Date validation keeps its messages.
 slots=[];t=render();amountCard(t).props.onChangeText('5');t=render();nodes(t).find(n=>n.type==='DateChip').props.onChange('02-30-2026');t=render();button(t,'Review Transfer').props.onPress();t=render();
 assert(texts(t.props.footer).includes('That date doesn’t exist. Check the month and day.'),'Impossible date is rejected');assert(!nodes(t).some(n=>n.type==='Popup'));
 nodes(t).find(n=>n.type==='DateChip').props.onChange('2026-11-13');t=render();button(t,'Review Transfer').props.onPress();t=render();
 assert(texts(t).includes('Enter a valid date in MM-DD-YYYY format.'),'Malformed date is rejected');

 // Fee: add chip reveals the field, × clears it, total shows in the amount card, fee saved as Transfer Fee expense.
 slots=[];written=[];fees=[];savedPrefs=[];transferExits=[];t=render();amountCard(t).props.onChangeText('100');t=render();
 assert(!input(t,'Transfer/Cash-out fee'),'Fee field is hidden until asked for');assert.equal(amountCard(t).props.footer,undefined,'No fee, no total footer');
 chip(t,'Transfer/Cash-out fee').props.onPress();t=render();assert(!chip(t,'Transfer/Cash-out fee'),'Fee chip hides once open');
 assert(texts(t).includes('Transfer/Cash-out fee'),'Open fee field is labelled');
 input(t,'Transfer/Cash-out fee').props.onChangeText('15');t=render();
 const total=texts(amountCard(t).props.footer);assert(total.includes('Total from MariBank')&&total.includes('₱115.00'),'Amount card shows total from source with fee');
 button(t,'Remove fee').props.onPress();t=render();assert(!input(t,'Transfer/Cash-out fee')&&chip(t,'Transfer/Cash-out fee'),'× removes the fee field');
 chip(t,'Transfer/Cash-out fee').props.onPress();t=render();assert.equal(input(t,'Transfer/Cash-out fee').props.value,'','Removing the fee clears it');
 input(t,'Transfer/Cash-out fee').props.onChangeText('15');t=render();chip(t,'Add note').props.onPress();t=render();assert(!chip(t,'Add note'));input(t,'Note').props.onChangeText(' Sent for bills ');t=render();
 button(t,'Review Transfer').props.onPress();t=render();
 const feeCopy=texts(t);assert(feeCopy.includes('Fee')&&feeCopy.includes('₱15.00')&&feeCopy.includes('Total from MariBank')&&feeCopy.includes('₱115.00'));
 assert(feeCopy.some(x=>x.startsWith('Fee counts as spending · ')),'Fee caption shows with a fee');
 assert.deepEqual(nodes(t).filter(n=>n.type?.name==='AmountTransition').map(n=>[n.props.before,n.props.after]),[[100000,88500],[0,10000],[100000,98500]],'Fee counts against the source and Total Budget');
 assert.equal(written.length,0);button(t,'Confirm Transfer').props.onPress();await settle();
 assert.equal(written.length,1,'Confirm writes exactly one transfer');
 assert.deepEqual([written[0].fromWalletId,written[0].toWalletId,written[0].amountCentavos,written[0].note],['mari','go',10000,'Sent for bills']);
 assert.deepEqual([fees[0].type,fees[0].category,fees[0].walletId,fees[0].amountCentavos,fees[0].date,fees[0].paymentMethod,fees[0].note],['expense','Transfer Fee','mari',1500,written[0].date,'MariBank','Transfer to GoTyme']);
 assert.deepEqual(transferExits,['allowLeave','toast:Transfer and fee recorded. Fee counts as spending.','back'],'A saved transfer allows leaving, says so and goes back to Wallets');
 assert(!routes.some(r=>r?.pathname==='/activity'),'Saving never opens a second Activity tab');
 assert.deepEqual(savedPrefs,[{lastTransferFromId:'mari',lastTransferToId:'go'}],'Successful transfer remembers the pair');

 // Remembered pair wins when both wallets are still usable; ignored otherwise.
 ledger={...ledger,wallets:[...ledger.wallets,{id:'cash',name:'Cash',included:true,hidden:false}],changes:[...ledger.changes,opening('cash',5000)]};
 prefs={...prefs,lastTransferFromId:'go',lastTransferToId:'cash'};slots=[];t=render();
 assert(button(t,'From: GoTyme')&&button(t,'To: Cash'),'Remembered pair is applied');assert(texts(t).includes('Last used pair'),'Remembered pair is labelled');
 button(t,'Swap wallets').props.onPress();t=render();assert(!texts(t).includes('Last used pair'),'Caption hides once the pair changes');
 prefs={...prefs,lastTransferFromId:'go',lastTransferToId:'go'};slots=[];t=render();assert(button(t,'From: Choose wallet'),'Same-wallet remembered pair is ignored with three wallets');
 prefs={...prefs,lastTransferFromId:'gone',lastTransferToId:'cash'};slots=[];t=render();assert(button(t,'From: Choose wallet')&&!texts(t).includes('Last used pair'),'Missing remembered wallet is ignored');
 ledger={...ledger,wallets:ledger.wallets.map(w=>w.id==='go'?{...w,hidden:true}:w)};prefs={...prefs,lastTransferFromId:'go',lastTransferToId:'cash'};slots=[];t=render();
 assert(button(t,'From: MariBank')&&button(t,'To: Cash'),'Hidden remembered wallet falls back to the two-wallet auto-pick');assert(!texts(t).includes('Last used pair'));
 prefs={showMonthlyLimitOnExpense:false};ledger={...ledger,wallets:ledger.wallets.filter(w=>w.id!=='cash'),changes:ledger.changes.filter(c=>c.walletId!=='cash')};
 ledger={...ledger,wallets:ledger.wallets.map(w=>({...w,hidden:false}))};

 // A picked wallet that is later hidden or reset is re-checked like the defaults and falls back.
 const beforeStale=ledger;
 ledger={...ledger,wallets:[...ledger.wallets,{id:'cash',name:'Cash',included:true,hidden:false}],changes:[...ledger.changes,opening('cash',5000)]};
 slots=[];t=render();assert(button(t,'From: Choose wallet')&&button(t,'To: Choose wallet'),'Three usable wallets start unpicked');
 button(t,'From: Choose wallet').props.onPress();t=render();button(t,'Cash').props.onPress();t=render();
 button(t,'To: Choose wallet').props.onPress();t=render();button(t,'GoTyme').props.onPress();t=render();
 assert(button(t,'From: Cash')&&button(t,'To: GoTyme'),'The picked pair is shown');
 ledger={...ledger,wallets:ledger.wallets.map(w=>w.id==='cash'?{...w,hidden:true}:w)};t=render();
 assert(button(t,'From: MariBank')&&button(t,'To: GoTyme'),'A picked wallet that became hidden falls back to the default');
 ledger={...ledger,wallets:ledger.wallets.map(w=>({...w,hidden:false})),changes:ledger.changes.filter(c=>c.walletId!=='cash')};t=render();
 assert(button(t,'From: MariBank')&&button(t,'To: GoTyme'),'A picked wallet that is no longer set up falls back to the default');
 ledger=beforeStale;

 // No fee: plain success message.
 slots=[];written=[];fees=[];savedPrefs=[];transferExits=[];t=render();amountCard(t).props.onChangeText('1');t=render();button(t,'Review Transfer').props.onPress();t=render();
 assert(!texts(t).some(x=>x.startsWith('Fee counts as spending')));button(t,'Confirm Transfer').props.onPress();await settle();
 assert.equal(fees[0],undefined,'No fee record without a fee');assert.deepEqual(transferExits,['allowLeave','toast:Transfer recorded. No fee was added.','back']);

 // Setting up a source from the From picker fills From when it holds enough; otherwise the picker reopens on From.
 for(const [cents,fills] of [[50000,true],[0,false]]){
  const beforeSetup=ledger;
  ledger={...ledger,wallets:[...ledger.wallets,{id:'cash',name:'Cash',included:true,hidden:false}]};
  slots=[];t=render();amountCard(t).props.onChangeText('100');t=render();
  button(t,'From: MariBank').props.onPress();t=render();button(t,'Set Up Cash').props.onPress();
  assert.deepEqual(routes.at(-1),{pathname:'/wallets/[id]',params:{id:'cash',setup:'entry'}});t=render();assert(!sheet(t));
  ledger={...ledger,changes:[...ledger.changes,opening('cash',cents)]};t=render();t=render();
  if(fills){assert(button(t,'From: Cash')&&button(t,'To: GoTyme')&&!sheet(t),'A funded new source fills From and keeps To');}
  else{assert(button(t,'From: MariBank'),'An empty new source is not picked');assert.equal(sheet(t).key,'from','The From picker reopens to show Not enough');assert.equal(button(t,'Cash').props.disabled,true);}
  ledger=beforeSetup;
 }

 await checkIncomeSetup();
 console.log('Transfer setup UI passed: one configured source, sheet picker with setup pills and Not enough, zero destination, retained draft, remembered pair, two-wallet auto-pick, swap, fee chip and total, exact review, no premature write, pair saved after success, distinct wallets and loading guard.');
})().catch(e=>{console.error(e);process.exitCode=1});
