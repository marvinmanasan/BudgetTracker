const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
let reduced=false,closed=0;
const jsx={jsx:(type,props,key)=>({type,props,key}),jsxs:(type,props,key)=>({type,props,key})};
const mocks = {
 '../hooks/use-responsive':{useResponsive:()=>({screenPadding:24})},'../lib/responsive':require('./load-typescript.cjs').createLoader()('src/lib/responsive.ts'),
 '../constants/raised':require('./load-typescript.cjs').createLoader()('src/constants/raised.ts'),'../services/feedback':{withInteractionSound:action=>action},'react/jsx-runtime':jsx,'react-native':{Modal:'Modal',Pressable:'Backdrop',View:'View',ScrollView:'Scroll',KeyboardAvoidingView:'Keyboard',Platform:{OS:'android'}},'react-native-safe-area-context':{SafeAreaView:'Safe'},'react-native-reanimated':{useReducedMotion:()=>reduced},'../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{background:'#fff',track:'#888'}}),useBulsaLook:()=>({colors:{background:'#fff',track:'#888'}})},'./bulsa-form':{BackButton:'Back'}};
const mod={exports:{}};const code=ts.transpileModule(fs.readFileSync('src/components/centered-popup.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+code+'})')(n=>mocks[n]??require(n),mod,mod.exports);
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children)]:[];
const render=(busy=false,dismissOnBackdropPress=false)=>mod.exports.CenteredPopup({busy,dismissOnBackdropPress,onClose:()=>closed++,stepKey:'confirmation',children:'review'});
let tree=render(true);tree.props.onRequestClose();nodes(tree).find(n=>n.type==='Back').props.onPress();assert.equal(closed,0,'Saving blocks Android Back and explicit dismiss');
tree=render();tree.props.onRequestClose();assert.equal(closed,1);nodes(tree).find(n=>n.type==='Back').props.onPress();assert.equal(closed,2);
assert.equal(tree.props.transparent,true);assert.equal(nodes(tree).find(n=>n.type==='Scroll').key,'confirmation');
reduced=true;assert.equal(render().props.animationType,'none','Reduced motion skips fade');
tree=render();assert(!nodes(tree).some(n=>n.type==='Backdrop'),'Money reviews do not enable outside dismissal by default');
tree=render(false,true);let backdrop=nodes(tree).find(n=>n.type==='Backdrop');assert(backdrop,'Opt-in popup has an outside tap target');assert.equal(backdrop.props.accessible,false);backdrop.props.onPress();assert.equal(closed,3,'Outside tap uses the same close callback as Cancel');
assert.equal(nodes(tree).find(n=>n.type==='Keyboard').props.pointerEvents,'box-none');assert(!nodes(backdrop).some(n=>n.type==='Scroll'),'Popup content must be a sibling of the backdrop, not a child that bubbles its presses');
tree=render(true,true);backdrop=nodes(tree).find(n=>n.type==='Backdrop');assert.equal(backdrop.props.disabled,true);backdrop.props.onPress();assert.equal(closed,3,'Saving blocks outside dismissal even if its callback is invoked');
console.log('Centered popup checks passed: Android/explicit Back, save lock, reduced motion and separate step scroll.');
