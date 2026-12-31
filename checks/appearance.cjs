const assert=require('node:assert/strict');
const {createLoader}=require('./load-typescript.cjs');
const load=createLoader();
const {resolveAppearance,needsIntroduction}=load('src/lib/preferences.ts');
const {LightColors,THEME_COLORS}=load('src/constants/bulsa.ts');
const {THEME_STYLES}=load('src/lib/preferences.ts');
const {displayText,liftHeading}=load('src/constants/type.ts');
assert.deepEqual(Object.keys(THEME_COLORS),[...THEME_STYLES],'Each look has its color sets');
assert.equal(resolveAppearance('light','dark'),'light');assert.equal(resolveAppearance('dark','light'),'dark');
assert.equal(resolveAppearance('system','dark'),'dark');assert.equal(resolveAppearance('system',null),'light');
const data={wallets:[],transactions:[],changes:[],transfers:[]};
assert.equal(needsIntroduction(false,data),true);assert.equal(needsIntroduction(true,data),false);
for(const kind of ['transactions','changes','transfers'])assert.equal(needsIntroduction(false,{...data,[kind]:[{}]}),false);
function luminance(hex){const values=hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255).map(n=>n<=0.04045?n/12.92:((n+0.055)/1.055)**2.4);return values[0]*.2126+values[1]*.7152+values[2]*.0722;}
function contrast(a,b){const aa=luminance(a),bb=luminance(b);return(Math.max(aa,bb)+.05)/(Math.min(aa,bb)+.05);}
for(const colors of Object.values(THEME_COLORS).flatMap(look=>[look.light,look.dark])){
  assert.deepEqual(Object.keys(colors).sort(),Object.keys(LightColors).sort());
  for(const bg of ['background','surface','soft','excluded'])for(const fg of ['text','muted','warning','income'])assert(contrast(colors[bg],colors[fg])>=4.5,`${bg}/${fg} contrast`);
  assert(contrast(colors.accent,colors.onAccent)>=4.5);assert(contrast(colors.summary,colors.onSummary)>=4.5);assert(contrast(colors.summary,colors.summaryMuted)>=4.5);assert(contrast(colors.primary,colors.onPrimary)>=4.5,'Primary button label contrast');assert(contrast(colors.selected,colors.text)>=4.5);assert(contrast(colors.soft,colors.accent)>=4.5);
}
// Titles and big amounts: the look's own font without a weight (Android would draw fake bold), or the phone's bold font.
assert.deepEqual(displayText({font:'Bitter'},36,44),{fontFamily:'Bitter',letterSpacing:-0.36,fontSize:36,lineHeight:44});
assert.deepEqual(displayText({},20,24),{fontWeight:'700',fontSize:20,lineHeight:24},'A font that could not load leaves the phone font');
assert.deepEqual(liftHeading({font:'FamiljenGrotesk'}),{position:'relative',top:-2});assert.deepEqual([liftHeading({font:'Bitter'}),liftHeading({})],[{},{}]);
// A weight beside a display style would bring the fake bold back.
for(const file of require('node:fs').readdirSync('src',{recursive:true}).filter(name=>/\.tsx?$/.test(name))){
  const source=require('node:fs').readFileSync('src/'+file,'utf8');
  assert(!/\[ui\.(title|heading|amount\w*)\b[^\n\]]*fontWeight/.test(source),file+' sets a weight on a display style');
}
// People who update: settings from 3.1.1 open as they were, with the pocket. Only the card about the themes is new to them.
async function updating(){
  const {DatabaseSync}=require('node:sqlite'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
  const db=new DatabaseSync(':memory:');
  const storage=createLoader({'expo-sqlite':{openDatabaseSync:()=>({getFirstSync:sql=>db.prepare(sql).get()??null,closeSync(){}}),openDatabaseAsync:async()=>({
    execAsync:async sql=>db.exec(sql),closeAsync:async()=>{},getFirstAsync:async(sql,...values)=>db.prepare(sql).get(...values)??null,runAsync:async(sql,...values)=>db.prepare(sql).run(...values),
    withTransactionAsync:async work=>{db.exec('BEGIN');try{await work();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}})}})('src/storage/preferences.ts');
  assert.equal((await storage.getPreferences('test.db')).themeStyle,'stitched','A new install starts with Leather');
  const old={displayName:'Ana',themeStyle:'denim',appearance:'dark',onboardingComplete:true,showMonthlyLimitOnExpense:false,sounds:true,haptics:true,soundProfile:'balanced',soundStyle:'refined',appLock:false,hideAmounts:true,pocketFabrics:{denim:'banig'},whatsNewSeen:true};
  await storage.updatePreferences({displayName:'Ana'},'test.db');db.prepare('UPDATE preferences SET value=? WHERE id=1').run(JSON.stringify(old));
  const opened=await storage.getPreferences('test.db');
  assert.deepEqual(opened,old,'Theme, dark, fabric and hidden amounts stay, and nothing is added');
  assert.deepEqual(storage.readLookNow('test.db'),{appearance:'dark',themeStyle:'denim'},'Also on the first frame');
  await assert.rejects(storage.updatePreferences({newLookSeen:'yes'},'test.db'),/Invalid display setting/);

  let preferences=opened,slots=[],at=0;const saves=[],jsx=(type,props)=>({type,props});
  const mocks={react:{memo:part=>part,useCallback:run=>run,useEffect(){},useState:first=>{const i=at++;if(!(i in slots))slots[i]=first;return[slots[i],next=>{slots[i]=next;}];}},'react/jsx-runtime':{jsx,jsxs:jsx},
    'react-native':{Pressable:'Pressable',Text:'Text',View:'View',StyleSheet:{create:styles=>styles}},'react-native-reanimated':{default:{View:'View'},useAnimatedStyle:run=>run(),useReducedMotion:()=>false,useSharedValue:()=>({get:()=>1,set(){}}),withTiming:value=>value},'react-native-worklets':{},
    '../constants/motion':{Motion:{}},'../constants/shape':load('src/constants/shape.ts'),'../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{},dark:true,preferences,save:async patch=>{saves.push(patch);return true;}})},'../hooks/use-safe-router':{useSafeRouter:()=>({push(){}})},
    '../services/feedback':{withInteractionSound:run=>run},'./bulsa-symbol':{BulsaSymbol:'Symbol'},'./bulsa-form':{useUI:()=>({})},'./bulsa-ui':{Icons:{}},'./overview-parts':{cardLook:()=>({}),EndLink:'EndLink'},'./theme-picker':{ThemePicker:'ThemePicker'}};
  const part={exports:{}};vm.runInThisContext(`(function(require,module,exports){${ts.transpileModule(fs.readFileSync('src/components/update-card.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText}})`)(name=>mocks[name],part,part.exports);
  const nodes=tree=>Array.isArray(tree)?tree.flatMap(nodes):tree&&typeof tree==='object'?[tree,...nodes(typeof tree.type==='function'?tree.type(tree.props):tree.props?.children)]:[];
  const draw=()=>{at=0;return nodes(part.exports.UpdateCard());};
  assert(draw().some(node=>node.props?.children==='Bulsa has a new look'),'It comes back once, also after the 3.0 card was closed');
  assert.equal(draw().find(node=>node.type==='ThemePicker').props.value,'denim');assert.deepEqual(saves,[],'Seeing it changes nothing');
  draw().find(node=>node.props?.accessibilityLabel==='Close').props.onPress();assert.deepEqual(saves,[{newLookSeen:true}],'Closing it keeps the theme');
  await storage.updatePreferences(saves[0],'test.db');preferences=await storage.getPreferences('test.db');slots=[];
  assert.deepEqual(preferences,{...old,newLookSeen:true});assert.equal(part.exports.UpdateCard(),null,'and it stays away');
}
updating().then(()=>console.log('Appearance checks passed: overrides, system fallback, existing-user introduction protection and readable semantic text pairs, and nobody\'s settings change with the update.')).catch(e=>{console.error(e);process.exitCode=1;});
