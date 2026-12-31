const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
let barHeights=[],nav=[],slots=[],cursor=0;
let onFocus, feedbacks=[];
const scopedRouter = { push: path => nav.push(path) };
const Tabs=Object.assign(()=>{}, {Screen:'Tab'}),Stack=Object.assign(()=>{}, {Screen:'StackScreen'});
const mocks={
 'react/jsx-runtime':jsx,react:{Fragment:'Fragment',useCallback:fn=>fn,useRef(value){const i=cursor++;return slots[i]??={current:value};},useState(x){let i=cursor++;if(!(i in slots))slots[i]=typeof x==='function'?x():x;return [slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v;}];}},
 'expo-router':{Tabs,Stack,router:{push(){throw Error('The imperative router is unavailable before the first render has finished.');}},useRouter:()=>scopedRouter,useFocusEffect(fn){onFocus=fn;},useLocalSearchParams:()=>({}),useNavigation:()=>({addListener:()=>()=>{}})},
 'hooks/use-safe-router':{useSafeRouter:()=>scopedRouter},
 'react-native':{Platform:{OS:'android'},Image:'Image',Text:'Text',View:'View',Pressable:'Pressable',Switch:'Switch',StyleSheet:{create:x=>x},BackHandler:{addEventListener:()=>({remove(){}})}},
 'services/feedback':{withInteractionSound:action=>action,interactionSound() {},feedback:kind=>feedbacks.push(kind)},
 'react-native-reanimated':{default:{View:'AnimatedView'},useSharedValue:value=>({get:()=>value,set(){}}),useAnimatedStyle:build=>build(),withTiming:value=>value},'constants/motion':{Motion:{press:{scale:0.96,opacity:0.75},tabIndicator:{duration:160}}},
 'components/saved-toast':{liftSavedMessage(height){barHeights.push(height);}},
 'expo-symbols':{SymbolView:'Icon'},'@/components/bulsa-symbol':{BulsaSymbol:'Icon'},'expo-image':{Image:'Image'},'react-native-safe-area-context':{useSafeAreaInsets:()=>({bottom:0})},
 'hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{},dark:false}),useBulsaLook:()=>({colors:{},dark:false}),useBulsaStyles:()=>({})},
 'components/bulsa-form':{BackButton:'Back',ReadState:'Read',useUI:()=>({})},'components/bulsa-button':{BulsaButton:'Button'},'components/bulsa-screen':{BulsaScreen:'Screen'},
 'components/overview-parts':{cardLook:()=>({}),EndLink:'EndLink'},'components/overview-pocket':{TotalHero:'TotalHero',useTotalLook:()=>({icon:'#111111'})},'components/wallet-list':{WalletRow:'WalletRow',AdjustButton:'AdjustButton',UnusedWallets:'UnusedWallets'},
 'constants/shape':{SHAPE:{}},'constants/raised':{floatShadow:()=>''},'hooks/use-tab-bar-space':{setTabBarTop(){},useKeyboardOpen:()=>false},'components/screen-top':{ScreenTop:({title,onBack,disabled,backLabel,children})=>({type:'View',props:{children:[{type:'Back',props:{title:backLabel,onPress:onBack,disabled}},{type:'Text',props:{accessibilityRole:'header',children:title}},children]}})},
 'hooks/daily-store':{lowAmountsResource:{}},'hooks/shared-data':{useSharedResource:()=>({data:[]})},'lib/limit-warnings':{lowNow:()=>null},
 'components/bulsa-ui':{Chip:'Chip',IconTile:'IconTile',Icons:new Proxy({},{get:(_,k)=>({ios:String(k),android:String(k),web:String(k)})})},
 'hooks/use-ledger':{useLedger:()=>({balances:{wallets:[],totalCentavos:0,generalCentavos:0},loading:false,reload:async()=>{}}),useSaveAction:()=>({busy:false,run:fn=>fn()})},
 'lib/responsive':require('./load-typescript.cjs').createLoader()('src/lib/responsive.ts'),'lib/money':{formatCentavos:()=> '₱0.00'},'hooks/use-fit':require('./load-typescript.cjs').fitParts(),'../hooks/use-fit':require('./load-typescript.cjs').fitParts(),'hooks/use-responsive':{useResponsive:()=>({width:360,fontScale:1,compact:false})},'storage/wallets':{setWalletFlags:async()=>{}},
};
function load(p){let m={exports:{}};let c=ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;vm.runInThisContext('(function(require,module,exports){'+c+'})')(n=>{if(n.endsWith('.png'))return n;const key=n.replace(/^(@\/|(\.\.\/)+|\.\/)/,'');assert(n in mocks||key in mocks,n);return mocks[n]??mocks[key]},m,m.exports);return m.exports;}
// Renders nested function components (such as each TabButton) so their output can be checked.
const render=t=>Array.isArray(t)?t.map(render):t&&typeof t==='object'?(typeof t.type==='function'?render(t.type(t.props)):{...t,props:{...t.props,children:render(t.props?.children)}}):t;
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children)]:[];
const tabs=load('src/components/bulsa-tabs.tsx').default();
assert.deepEqual(nodes(tabs).filter(n=>n.type==='Tab').map(n=>n.props.options.title),['Overview','Wallets','Budgets','Activity']);
const routes = nodes(tabs).filter(n => n.type === 'Tab').map(n => ({key:n.props.name, name:n.props.name, options:n.props.options}));
const adaptiveBar = tabs.props.tabBar({
  state:{routes,index:1}, descriptors:Object.fromEntries(routes.map(route => [route.key, route])),
  emitter:{emit:()=>({defaultPrevented:false})}, navigateToTab:key=>nav.push(key), insets:{left:0,right:0,bottom:24},
});
mocks.react.useEffect = () => {};
mocks['react-native'].Keyboard = {isVisible:()=>false};
for (const [width,fontScale,expectedWidth] of [[320,1,68],[320,2,138],[411,1,90.75]]) {
  mocks['react-native'].useWindowDimensions = () => ({width,fontScale});
  for (const name of ['hooks/use-fit','../hooks/use-fit']) mocks[name].useWindow = () => ({width,fontScale});
  cursor=0; slots=[];
  const bar = nodes(render(adaptiveBar.type(adaptiveBar.props)));
  assert.equal(bar.filter(n => Math.abs(n.props.style?.width - expectedWidth) < 0.02).length, 4);
  const buttons = bar.filter(n => n.props.accessibilityRole === 'tab');
  assert.deepEqual(buttons.map(n => n.props.accessibilityLabel), ['Overview','Wallets','Budgets','Activity']);
  assert.deepEqual(buttons.map(n => n.props.accessibilityState.selected), [false,true,false,false]);
  buttons[1].props.onPress();
  buttons[3].props.onPress();
  assert.deepEqual(nav, ['activity']);
  assert.deepEqual(feedbacks, ['selection'], 'Only a real tab change gives a light selection tap');
  feedbacks=[];
  nav=[];
}
cursor=0; slots=[];
const file='src/app/(tabs)/wallets.tsx';
const Wallets=load(file).default;let tree=Wallets();assert.equal(tree.props.header,undefined,'Wallets tab root has no misleading Back button');
const list=nodes(tree);const transfer=list.find(n=>n.type==='Pressable'&&n.props.accessibilityLabel==='Transfer Money Between Wallets');assert(transfer);const total=list.find(n=>n.type==='TotalHero');assert(total,'The Total Budget pocket');assert(list.indexOf(total)<list.indexOf(transfer),'Balance summary precedes Transfer');assert(list.indexOf(transfer)<list.findIndex(n=>n.type==='Text'&&n.props.children==='Your Wallets'),'Transfer remains reachable before wallet cards');
assert.equal(transfer.props.disabled, true, 'A Transfer press must wait until the Wallets navigator has focus');
assert.equal(transfer.props.accessibilityState.disabled, true);
transfer.props.onPress();
assert.equal(nav.length, 0);
const blur = onFocus();
cursor=0;
const readyTransfer = nodes(Wallets()).find(n => n.props?.accessibilityLabel === 'Transfer Money Between Wallets');
assert.equal(readyTransfer.props.disabled, false);
assert.equal(readyTransfer.props.accessibilityState.disabled, false);
transfer.props.onPress();
transfer.props.onPress();
assert.deepEqual(nav, ['/transfer'], 'Two quick presses open one Transfer on the mounted router');
blur();
transfer.props.onPress();
assert.equal(nav.length, 1, 'A stale press after leaving Wallets cannot navigate');
onFocus();
transfer.props.onPress();
assert.deepEqual(nav, ['/transfer', '/transfer'], 'Returning to Wallets enables the next visit');
assert.equal(list.filter(n=>n.type==='Pressable'&&n.props.accessibilityLabel==='Transfer Money Between Wallets').length,1);
const add=list.find(n=>n.type==='Chip'&&n.props.label==='Add wallet');assert(add&&add.props.kind==='add','Compact Add wallet chip stays named and accessible');add.props.onPress();assert.equal(nav.at(-1),'/wallets/add');assert.equal(list.filter(n=>n.type==='Chip'&&n.props.label==='Add wallet').length,1,'One shared Add action');assert(!list.some(n=>n.type==='Button'&&n.props.title==='Transfer Money Between Wallets'),'Transfer remains a single labeled card');
assert(nodes(transfer).some(n=>n.type==='Text'&&n.props.children==='Transfer Money'));
list.find(n=>n.type==='Pressable'&&n.props.accessibilityLabel==='Hidden wallets').props.onPress();cursor=0;tree=Wallets();{const back=nodes(render(tree.props.header)).find(n=>n.type==='Back');assert(back);back.props.onPress();}cursor=0;assert.equal(Wallets().props.header,undefined);
assert(fs.existsSync('src/app/wallets/[id].tsx')&&fs.existsSync('src/app/wallets/add.tsx'),'Wallet editors stay in the root stack so entry drafts retain their return path');
// Wallet details and Add Wallet: guarded pushes, a stacked wallet activity screen, and a saved message after leaving.
const details=fs.readFileSync('src/app/wallets/[id].tsx','utf8'),addWallet=fs.readFileSync('src/app/wallets/add.tsx','utf8');
assert(details.includes('const router = useSafeRouter();')&&!/\buseRouter\b/.test(details),'Wallet details pushes are double-tap guarded');
assert(details.includes('pathname: "/wallet-activity", params: { wallet: id }')&&!details.includes('pathname: "/activity"'),'View Wallet Activity stacks over the wallet, so Back returns to it');
assert(/showSavedMessage\("Wallet deleted\."\);\s*router\.back\(\);/.test(details),'A deleted wallet says so on the screen it returns to');
assert(/allowLeave\(\);\s*showSavedMessage\('Wallet added\.'\);\s*router\.back\(\);/.test(addWallet)&&addWallet.includes('{discardPopup}'),'Add Wallet asks before discarding typing and leaves freely after saving');
assert(!fs.existsSync('src/app/(tabs)/wallets/_layout.tsx'),'Wallet editor navigation must not switch away from an entry draft');
assert(!fs.existsSync('src/app/wallets/index.tsx'),'No duplicate public Wallets route');
assert(!fs.readFileSync('src/app/(tabs)/index.tsx','utf8').includes('StorageCheck'),'No training widget in Overview');
console.log('Wallet navigation passed: four tabs, early transfer action and route, no duplicate action/route, correct hidden-list Back and no training widget.');
