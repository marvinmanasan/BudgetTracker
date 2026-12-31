const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
let checkWait=null,links=[],prompts=[],lockable=true,passes=true,feedbacks=[],slots=[],cursor=0,writes=[],saved=true,navigation=[],tabSwitches=[],guard=null,saving=false,focused=true;
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
const theme={colors:{},preferences:{displayName:'Ana',appearance:'light',onboardingComplete:false,sounds:true,haptics:true,soundProfile:'balanced',soundStyle:'refined',appLock:false,themeStyle:'stitched',overviewBills:true,overviewThread:true},saving:false,error:'',save:async patch=>{writes.push(patch);return saved;}};
let daily={quickAdds:null,payday:null,paydayRead:false};
const mocks={
 '../constants/shape': require('./load-typescript.cjs').createLoader()('src/constants/shape.ts'),'../constants/raised':require('./load-typescript.cjs').createLoader()('src/constants/raised.ts'),
 '../hooks/daily-store':{quickAddsResource:'quickAdds',paydayResource:'payday'},'../hooks/shared-data':{useSharedResource:name=>({data:daily[name],loaded:daily[name]!==null||daily[name+'Read'],})},
 '../lib/payday-text':require('./load-typescript.cjs').createLoader()('src/lib/payday-text.ts'),
 'react':{useCallback:fn=>fn,useRef(initial){const i=cursor++;return slots[i]??={current:initial};},useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],value=>{slots[i]=value;}];}},
 './bulsa-switch':{BulsaSwitch:'Switch'}, 'react/jsx-runtime':jsx,'react-native':{Text:'Text',View:'View',TextInput:'TextInput',Linking:{openURL:async url=>{links.push(url);}},BackHandler:{addEventListener:()=>({remove(){}})}},
 'expo-router':{useRouter:()=>({push:route=>navigation.push(route)}),useFocusEffect(){},useNavigation:()=>({isFocused:()=>focused})},
 '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({...theme,saving}),useBulsaLook:()=>({...theme,saving})},
 // Guarded router: push opens a screen; goToTab returns to the existing tab bar.
 '../hooks/use-safe-router':{useSafeRouter:()=>({push:route=>navigation.push(route),goToTab:route=>tabSwitches.push(route)})},
 '../services/feedback':{typingSound() {}, interactionSound() {}, previewSoundProfile() {}, feedback:kind=>feedbacks.push(kind),setFeedbackSettings:value=>feedbacks.push(value)},
 '../hooks/use-discard-guard':{useDiscardGuard:(dirty,options)=>{guard={dirty,options};return{discardPopup:dirty?{type:'DiscardPopup',props:{}}:null,allowLeave(){}};}},
 '../constants/feedback':{APP_VERSION:'9.9.9',feedbackUrl:()=>'https://feedback'},
 '../services/app-lock':{canLock:async()=>lockable,authenticate:async text=>{prompts.push(text);await checkWait;return passes;},unlock:async text=>{if(!lockable)return true;prompts.push(text);return passes;}},
 './bulsa-screen':{BulsaScreen:'Screen'},'./bulsa-button':{BulsaButton:'Button'},'./bulsa-form':{BackButton:'Back',Field:'Field',useUI:()=>({})},
 '../constants/motion':{Motion:{pressWide:{look:{transform:[{scale:0.97}]}}}},
 './theme-picker':{ThemePicker:'ThemePicker'},'./screen-top':{ScreenTop:'ScreenTop'},
 './bulsa-ui':{Icons:{},walletIdIcon:id=>id,IconTile:'IconTile',InfoHint:'InfoHint',ListRow:'ListRow',SegmentedControl:'Segmented'},
};
function read(file){const result={exports:{}};const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;vm.runInThisContext('(function(require,module,exports){'+code+'})')(name=>mocks[name]??(name==='../types/daily'?{POCKET_FABRICS:['theme','canvas','black-denim','banig']}:require(name)),result,result.exports);return result.exports;}
mocks['./validation'] = read('src/lib/validation.ts');
mocks['../lib/fit'] = mocks['./fit'] = read('src/lib/fit.ts');
mocks['./quick-suggestion'] = { MAX_SUGGESTIONS_SEEN: 30 };
mocks['../lib/preferences'] = read('src/lib/preferences.ts');
const form=read('src/components/settings-form.tsx').SettingsForm;
const intro=read('src/components/first-use.tsx').FirstUse;
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...(t.type?.name==='SwitchRow'?nodes(t.type(t.props)):[]),...nodes(t.props?.header),...nodes(t.props?.children),...nodes(t.props?.footer)]:[];
const nameField=t=>nodes(t).find(n=>n.type==='TextInput'&&n.props.accessibilityLabel==='Display Name (Optional)');
const segmented=t=>nodes(t).find(n=>n.type==='Segmented');
const row=(t,title)=>nodes(t).find(n=>n.type==='ListRow'&&n.props.title===title);
const texts=t=>nodes(t).filter(n=>n.type==='Text').map(n=>[n.props.children].flat().join(''));
const button=(t,title)=>nodes(t).find(n=>n.type==='Button'&&n.props.title===title);
const render=()=>{cursor=0;return form();};const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 // The picker itself: three radio cards in one group, one tap each, named and checked.
 {
  const heard=[],picks=[];let width=363,fontScale=1;
  Object.assign(mocks,{'../constants/bulsa':{THEME_COLORS:{stitched:{light:{},dark:{}},denim:{light:{},dark:{}},capiz:{light:{},dark:{}}}},'../hooks/use-responsive':{useResponsive:()=>({contentWidth:width,fontScale})},
   'react-native-svg':{default:'Svg',Circle:'Circle',ClipPath:'ClipPath',Defs:'Defs',G:'G',Image:'SvgImage',Path:'Path',Rect:'Rect'},'./motion-views':{SelectionFade:'Fade'},'../../assets/images/grain-leather.png':1,'../../assets/images/grain-denim.png':2});
  const kept=mocks['../services/feedback'];mocks['../services/feedback']={feedback:kind=>heard.push(kind)};mocks['react-native']={...mocks['react-native'],Pressable:'Pressable'};mocks['./overview-parts']={Press:'Pressable'};mocks['../lib/responsive']=require('./load-typescript.cjs').createLoader()('src/lib/responsive.ts');
  const {ThemePicker}=read('src/components/theme-picker.tsx');mocks['../services/feedback']=kept;
  const draw=(value,disabled=false)=>ThemePicker({value,dark:false,disabled,onChange:pick=>picks.push(pick)});
  const cards=t=>nodes(t).filter(n=>n.type==='Pressable');
  let group=draw('stitched');assert.equal(group.props.accessibilityRole,'radiogroup');assert.equal(group.props.accessibilityLabel,'Theme');
  assert.deepEqual(cards(group).map(n=>[n.props.accessibilityRole,n.props.accessibilityLabel,n.props.accessibilityState.checked]),[['radio','Leather',true],['radio','Denim',false],['radio','Capiz',false]]);
  cards(group)[0].props.onPress();cards(group)[2].props.onPress();assert.deepEqual(picks,['stitched','capiz']);assert.deepEqual(heard,['selection'],'Only a new choice gives feedback');
  assert.equal(cards(draw('denim',true)).every(n=>n.props.disabled&&n.props.accessibilityState.disabled),true);
  assert.equal(group.props.style.flexDirection,'row');fontScale=2;assert.equal(draw('denim').props.style.flexDirection,'column','Large text stacks the cards');
  fontScale=1;width=328;assert.equal(draw('denim').props.style.flexDirection,'row','360 dp keeps three cards');width=288;assert.equal(draw('denim').props.style.flexDirection,'row');fontScale=1.6;assert.equal(draw('denim').props.style.flexDirection,'column');
 }
 let tree=render();
 assert.equal(guard.dirty,false,'Unchanged settings leave without asking');assert.equal(guard.options.busy,false);assert(!nodes(tree).some(n=>n.type==='DiscardPopup'));
 const field=nameField(tree);assert.equal(field.props.maxLength,60);assert.equal(field.props.autoCapitalize,'words');assert.equal(field.props.editable,true);
 assert(texts(tree).includes('Display Name (Optional)'),'Name label stays visible');
 const seg=segmented(tree);assert.equal(seg.props.label,'Appearance');assert.equal(seg.props.value,'light');
 assert.deepEqual(seg.props.options.map(o=>[o.value,o.label,o.icon.ios,o.icon.android]),[['light','Light','sun.max','light_mode'],['dark','Dark','moon','dark_mode'],['system','System','iphone','smartphone']]);
 assert(texts(tree).includes('Auto fits everything to your phone. Text also follows your phone’s own text size. Your choice applies when you save.'));assert(!nodes(tree).some(n=>n.type==='InfoHint'));
 assert(['Theme','Appearance','Total Budget sits in'].every(text=>texts(tree).includes(text)),'One Theme card, with a small label for each choice');
 // The look is part of the draft: shown at once in the picker, dirty until saved, applied on Save only.
 const look=()=>nodes(render()).find(n=>n.type==='ThemePicker').props;
 assert.deepEqual([look().value,look().dark,look().disabled],['stitched',false,false]);
 look().onChange('denim');assert.equal(look().value,'denim');assert.equal(guard.dirty,true,'An unsaved look asks Discard changes?');assert.equal(writes.length,0);
 look().onChange('stitched');tree=render();assert.equal(guard.dirty,false);
 // Pocket or card: nothing saved means the pocket. A draft like the others.
 const total=()=>nodes(render()).find(n=>n.type==='Segmented'&&n.props.label==='Total Budget sits in').props;
 assert.deepEqual([total().value,total().options.map(o=>o.label)],['pocket',['Pocket','Card']]);assert.equal(guard.dirty,false,'The pocket nobody chose is not a change');
 total().onChange('card');assert.equal(total().value,'card');assert.equal(guard.dirty,true);assert.equal(writes.length,0);
 {const kept=theme.preferences;theme.preferences={...kept,totalStyle:'card'};render();assert.equal(guard.dirty,false,'A saved card is not a change');theme.preferences=kept;}
 total().onChange('pocket');tree=render();assert.equal(guard.dirty,false);
 assert(texts(tree).includes('Your records and preferences are stored on this device. Bulsa does not connect to your bank or sync records between devices.'));
 assert(texts(tree).includes('Removing the app or clearing its data can delete your records. Bulsa does not provide cloud recovery. Keep a separate copy of important records.'),'Data-loss warning stays visible');
 assert(button(tree.props.footer,'Save Settings'),'Save Settings is the pinned footer action');
 // Success message sits in the footer and clears on edit.
 slots[6]='Settings saved.';tree=render();assert(texts(tree.props.footer).includes('Settings saved.'));
 assert.equal(nodes(tree.props.footer).find(n=>n.type==='Text').props.accessibilityLiveRegion,'polite');
 nameField(tree).props.onChangeText('  Mika  ');tree=render();assert(!texts(tree).includes('Settings saved.'),'Editing the name clears the saved message');
 assert.equal(guard.dirty,true,'An unsaved display name asks Discard changes? on exit');assert(nodes(tree).some(n=>n.type==='DiscardPopup'),'The discard popup is rendered by the screen');
 // Appearance applies only on Save.
 segmented(tree).props.onChange('dark');assert.equal(writes.length,0,'Appearance applies only on Save');
 tree=render();assert.equal(segmented(tree).props.value,'dark','Selected appearance drives the radio checked state');assert.equal(look().dark,true,'The previews follow the drafted appearance');
 saved=false;button(tree,'Save Settings').props.onPress();await tick();assert.deepEqual(writes[0],{displayName:'Mika',appearance:'dark',sounds:true,haptics:true,soundProfile:'balanced',soundStyle:'refined',appLock:false,themeStyle:'stitched',overviewBills:true,overviewThread:true,appSize:'auto',totalStyle:'pocket'},'Name is trimmed on save');
 tree=render();assert(!texts(tree).includes('Settings saved.'),'No success message after a failed save');assert.deepEqual(feedbacks,[],'No success sound after a failed save');
 theme.preferences={...theme.preferences,displayName:'Other'};tree=render();assert.equal(nameField(tree).props.value,'  Mika  ','Refresh preserves draft after failed write');
 assert.equal(guard.dirty,true,'A failed save keeps the draft guarded');
 // A successful save stays on Settings; the saved (trimmed) values are no longer dirty.
 saved=true;button(tree,'Save Settings').props.onPress();await tick();assert.deepEqual(writes[1],{displayName:'Mika',appearance:'dark',sounds:true,haptics:true,soundProfile:'balanced',soundStyle:'refined',appLock:false,themeStyle:'stitched',overviewBills:true,overviewThread:true,appSize:'auto',totalStyle:'pocket'});
 theme.preferences={...theme.preferences,displayName:'Mika',appearance:'dark'};tree=render();
 assert(texts(tree.props.footer).includes('Settings saved.'),'Save stays on Settings with its message');assert.deepEqual(feedbacks,[{sounds:true,haptics:true,soundProfile:'balanced',soundStyle:'refined'},'success'],'A confirmed save applies the saved sound choice, then gives success feedback');
 assert.equal(guard.dirty,false,'Saved settings leave without asking');assert(!nodes(tree).some(n=>n.type==='DiscardPopup'));
 segmented(tree).props.onChange('system');tree=render();assert.equal(guard.dirty,true,'An unsaved appearance asks Discard changes? on exit');
 segmented(tree).props.onChange('dark');tree=render();assert.equal(guard.dirty,false,'Choosing the saved appearance again is not a change');
 // Sound and vibration: on by default, a change is a draft until Save, and both are saved.
 const switches=t=>nodes(t).filter(n=>n.type==='Switch');
 assert.deepEqual(switches(tree).map(n=>[n.props.accessibilityLabel,n.props.value]),[['Bill reminder',true],['Your thread',true],['Sounds',true],['Vibration',true],['App Lock',false]]);
 switches(tree)[2].props.onValueChange(false);tree=render();assert.equal(guard.dirty,true,'Turning sounds off is unsaved until Save');assert.equal(writes.length,2,'Switches apply only on Save');
 button(tree,'Save Settings').props.onPress();await tick();assert.deepEqual(writes[2],{displayName:'Mika',appearance:'dark',sounds:false,haptics:true,soundProfile:'balanced',soundStyle:'refined',appLock:false,themeStyle:'stitched',overviewBills:true,overviewThread:true,appSize:'auto',totalStyle:'pocket'},'Sound choice is saved with the form');
 theme.preferences={...theme.preferences,sounds:false};tree=render();assert.equal(guard.dirty,false);
 // Sound style: Refined by default, Classic is a draft until Save, then saved and applied.
 const styleControl=t=>nodes(t).find(n=>n.type==='Segmented'&&n.props.label==='Sound style');
 assert.deepEqual([styleControl(tree).props.value,styleControl(tree).props.options.map(o=>o.label)],['refined',['Refined','Classic']]);
 styleControl(tree).props.onChange('classic');tree=render();assert.equal(guard.dirty,true,'An unsaved style asks Discard changes? on exit');
 feedbacks.length=0;button(tree,'Save Settings').props.onPress();await tick();assert.equal(writes[3].soundStyle,'classic','Style is saved with the form');assert.equal(feedbacks[0].soundStyle,'classic','Saved style applies at once');
 theme.preferences={...theme.preferences,soundStyle:'classic'};tree=render();assert.equal(guard.dirty,false);
 // Every row opens its screen above Settings. Wallets has its own tab, so it is not here.
 assert.equal(row(tree,'Manage Wallets'),undefined);assert.deepEqual(tabSwitches,[]);
 for (const [title,route] of [['Reset Selected Data','/reset-data'],['Backup and Restore','/backup'],['Credits and Licenses','/credits'],['Quick add','/quick-adds'],['Payday','/payday-setup'],['Patches and fabrics','/patches'],['What’s New','/whats-new'],['Privacy Policy','/privacy']]) {row(tree,title).props.onPress();assert.equal(navigation.at(-1),route);}
 assert.equal(row(tree,'Reset Selected Data').props.tone,'warning');
 // Two open Settings screens would each hold their own choices, and saving the older one would undo the newer.
 {const news=require('node:fs').readFileSync('src/app/whats-new.tsx','utf8'),open=news.match(/const OPEN_ALREADY = new Set\(\[([^\]]*)\]\)/)?.[1]??'';
 for (const place of ['/settings','/wallets','/budgets','/activity']) assert(open.includes(`'${place}'`),`${place} is shown again, not opened twice`);
 assert(news.includes('OPEN_ALREADY.has(to) ? router.goToTab(to as Href) : router.push(to as Href)'));}
 // Shortcuts say what is set. Nothing is claimed before the records are read.
 assert(texts(tree).includes('Shortcuts'));const said=()=>{tree=render();return ['Quick add','Payday'].map(title=>row(tree,title).props.subtitle);};
 assert.deepEqual(said(),[undefined,undefined]);
 daily={quickAdds:[{name:'Jeep'},{name:'Kape'},{name:'Lunch'}],payday:{cadence:'semimonthly',anchorDate:'2026-12-31'}};assert.deepEqual(said(),['Jeep, Kape, Lunch','15th and end of the month']);
 daily={quickAdds:[],payday:null,paydayRead:true};assert.deepEqual(said(),['Add your first one','Set your payday']);
 const {paydayPlanText}=mocks['../lib/payday-text'],words=(cadence,anchorDate)=>paydayPlanText({cadence,anchorDate});
 assert.deepEqual([words('weekly','2026-12-25'),words('biweekly','2026-12-25'),words('monthly','2026-12-30'),words('monthly','2026-12-22'),words('monthly','2026-12-11'),words('monthly','2026-12-31'),words('once','2027-01-05')],
  ['Every Friday','Every two weeks, Friday','30th of every month','22nd of every month','11th of every month','End of every month','January 5, 2027']);
 row(tree,'Send Feedback').props.onPress();await tick();assert.deepEqual(links,['https://feedback']);
 // App Lock: the phone's own check must pass before the setting is saved, on and off.
 const lock=t=>switches(t).find(n=>n.props.accessibilityLabel==='App Lock'),count=writes.length;
 const trySave=async()=>{button(tree,'Save Settings').props.onPress();await tick();await tick();await tick();tree=render();};
 lock(tree).props.onValueChange(true);tree=render();assert.equal(guard.dirty,true);
 lockable=false;await trySave();assert.equal(writes.length,count);assert.equal(prompts.length,0);assert(texts(tree).some(t=>t.startsWith('Set a fingerprint, PIN')),'No screen lock: explain, save nothing');
 lockable=true;passes=false;await trySave();assert.equal(writes.length,count,'A failed check saves nothing');assert.deepEqual(prompts,['Turn on App Lock']);
 passes=true;await trySave();assert.equal(writes.at(-1).appLock,true);
 theme.preferences={...theme.preferences,appLock:false,themeStyle:'stitched',overviewBills:true,overviewThread:true};tree=render();
 // Two quick taps, both before the screen is redrawn: one fingerprint question, one save. Everything waits meanwhile.
 {let finish;checkWait=new Promise(resolve=>{finish=resolve;});const asked=prompts.length,saves=writes.length,save=button(tree,'Save Settings').props.onPress;
  save();save();await tick();await tick();assert.equal(prompts.length,asked+1,'A double tap asks for the fingerprint once');
  tree=render();assert.equal(button(tree,'Saving…')?.props.disabled,true,'The button is blocked during the check');assert.equal(tree.props.header.props.disabled,true);assert.equal(guard.options.busy,true);assert.equal(lock(tree).props.disabled,true);
  finish();checkWait=null;await tick();await tick();tree=render();assert.equal(writes.length,saves+1,'One save');assert.equal(button(tree,'Save Settings').props.disabled,false);}
 theme.preferences={...theme.preferences,appLock:true};tree=render();lock(tree).props.onValueChange(false);tree=render();
 passes=false;await trySave();assert.equal(writes.length,count+2,'Turning it off needs the check too');assert.equal(prompts.at(-1),'Turn off App Lock');
 passes=true;await trySave();assert.equal(writes.at(-1).appLock,false);theme.preferences={...theme.preferences,appLock:false,themeStyle:'stitched',overviewBills:true,overviewThread:true};tree=render();
 // The phone's screen lock was removed while App Lock was on: it can still be turned off.
 theme.preferences={...theme.preferences,appLock:true};tree=render();lock(tree).props.onValueChange(false);tree=render();const asked=prompts.length;
 lockable=false;await trySave();assert.equal(writes.at(-1).appLock,false,'App Lock turns off without a screen lock');assert.equal(prompts.length,asked);lockable=true;theme.preferences={...theme.preferences,appLock:false,themeStyle:'stitched',overviewBills:true,overviewThread:true};tree=render();
 saving=true;tree=render();assert(tree.props.header.props.disabled);assert(nodes(tree).filter(n=>n.type==='Button').every(n=>n.props.disabled));
 assert(button(tree.props.footer,'Saving…'),'Save button shows Saving… while saving');assert.equal(segmented(tree).props.disabled,true);assert.equal(nameField(tree).props.editable,false);
 const rows=nodes(tree).filter(n=>n.type==='ListRow');assert.equal(rows.length,9);assert(rows.every(n=>n.props.disabled),'Records and credits rows are disabled while saving');
 assert(nodes(tree).filter(n=>n.type==='Switch').every(n=>n.props.disabled),'Sound and vibration switches are disabled while saving');
 assert.equal(guard.options.busy,true,'Leaving is blocked without asking while saving');
 saving=false;slots=[];cursor=0;navigation=[];const writesBeforeIntro=writes.length;
 const wallets=[{id:'cash',name:'Cash'},{id:'gcash',name:'GCash'},{id:'gotyme',name:'GoTyme'}];
 tree=intro({wallets});
 for (const wallet of wallets) {
   row(tree,wallet.name).props.onPress();
   assert.deepEqual(navigation.at(-1),{pathname:'/wallets/[id]',params:{id:wallet.id,setup:'intro'}});
 }
 row(tree,'Add Another Wallet').props.onPress();
 assert.deepEqual(navigation.at(-1),{pathname:'/wallets/add',params:{setup:'intro'}});
 assert.equal(writes.length,writesBeforeIntro,'Choosing a wallet must leave introduction available on Back');
 button(tree,'Skip for Now').props.onPress();await tick();
 assert.deepEqual(writes.at(-1),{onboardingComplete:true});
 console.log('Settings/first-use checks passed: drafts, saved payload, disabled controls and navigation only after persisted introduction. Native rendering not covered.');
})().catch(e=>{console.error(e);process.exitCode=1;});
