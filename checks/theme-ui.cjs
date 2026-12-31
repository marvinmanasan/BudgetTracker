const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {createLoader}=require('./load-typescript.cjs');
const palettes=createLoader()('src/constants/bulsa.ts');let colors=palettes.LightColors;
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
const push={style:{pushed:true},onPressIn(){},onPressOut(){}};
const mocks={
 react:{useEffect() {}},
 './motion-views':{SegmentHighlight:'SegmentHighlight',PressableMoves:'Button',usePushIn:()=>push},
 '@/services/feedback':{interactionSound() {}},
 '../services/feedback':{interactionSound() {}, typingSound() {}},
 './savings-deadline':{SavingsDeadline:'Deadline'},
 'react/jsx-runtime':jsx,'react-native':{Pressable:'Button',Text:'Text',View:'View',StyleSheet:{create:s=>s},useWindowDimensions:()=>({width:390,fontScale:1})},
 '@/constants/bulsa':palettes,
 '@/constants/shape':createLoader()('src/constants/shape.ts'),'../constants/shape':createLoader()('src/constants/shape.ts'),'@/constants/type':require('./load-typescript.cjs').createLoader()('src/constants/type.ts'),'@/constants/raised':createLoader()('src/constants/raised.ts'),'../constants/raised':createLoader()('src/constants/raised.ts'),
 '../constants/type':createLoader()('src/constants/type.ts'),
 '../lib/money':createLoader()('src/lib/money.ts'),
 'expo-router':{useRouter:()=>({push(){}})},
 '../hooks/use-safe-router':{useSafeRouter:()=>({push(){}})},
 './bulsa-symbol':{BulsaSymbol:'Symbol'},'./bulsa-button':{BulsaButton:'Button'},'./bulsa-form':{ReadState:'ReadState',useUI:()=>({})},'./bulsa-ui':{ListRow:'ListRow',IconTile:'IconTile',InfoHint:'InfoHint',Icons:{}},'./manage-row':{ManageRow:'ManageRow',ManageIcons:{}},'./monthly-limit-notice':{TextLink:'TextLink'},
 '../lib/savings-summary':createLoader()('src/lib/savings-summary.ts'),
 '../hooks/use-savings':{useSavings:()=>({data:{goals:[{id:'main',title:'My Goal',targetCentavos:10000}],contributions:[{id:'saved',goalId:'main',amountCentavos:12000,date:'2026-11-12',note:''}]},loading:false,error:'',reload(){}})},
 '@/hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors}),useBulsaLook:()=>({colors}),useBulsaStyles:factory=>factory(colors)},
 '../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors}),useBulsaLook:()=>({colors}),useBulsaStyles:factory=>factory(colors)},
};
function component(file){const result={exports:{}};const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;vm.runInThisContext('(function(require,module,exports){'+code+'})')(name=>mocks[name]??require(name),result,result.exports);return result.exports;}
const button=component('src/components/bulsa-button.tsx').BulsaButton;
assert.equal(button({title:'Adjust',accessibilityLabel:'Adjust Total Budget',onPress(){}}).props.accessibilityLabel,'Adjust Total Budget','Shared buttons retain a descriptive accessible label when visible text is short');
const summary=component('src/components/summary-card.tsx').SummaryCard;
const everyPalette=Object.values(palettes.THEME_COLORS).flatMap(look=>[look.light,look.dark]);
for(const palette of everyPalette){
 colors=palette;
 const formStyles=component('src/components/bulsa-form.tsx').useUI();
 assert(formStyles.selected.boxShadow.endsWith('2px '+palette.accent));
 assert.notEqual(formStyles.selected.boxShadow,formStyles.choice.boxShadow,'Selection remains distinguishable even when dark fills match');
 const primary=button({title:'Save',onPress(){}});
 assert.equal(primary.props.style[0].backgroundColor,palette.primary);
 assert.equal(primary.props.children.at(-1).props.style[0].color,palette.onPrimary);
 assert.equal(primary.props.style.at(-1),push.style,'The push-in comes last, so no other style stops it');assert.equal(primary.props.onPressIn,push.onPressIn);assert.equal(primary.props.onPressOut,push.onPressOut);
 const secondary=button({title:'Cancel',secondary:true,disabled:true,selected:true,onPress(){}});
 assert.equal(secondary.props.style[1].backgroundColor,palette.button);
 assert.equal(secondary.props.children.at(-1).props.style[2].color,palette.accent);
 assert.equal(secondary.props.accessibilityState.disabled,true);assert.equal(secondary.props.accessibilityState.selected,true);
 const selectedPrimary=button({title:'Selected',selected:true,onPress(){}});
 assert.equal(selectedPrimary.props.children.at(-1).props.style[3].color,palette.text,'Selected buttons need readable text on their selected surface');
 const income=summary({label:'Income',tone:'income',amountCentavos:125});
 const amountText=card=>card.props.children[1].props.children.props.children;
 assert.equal(amountText(income),'+₱1.25');assert.equal(income.props.children[0].props.children[0].props.tone,'income','Income card shows its income-toned icon');
 const expense=summary({label:'Expenses',tone:'expense',amountCentavos:125});
 assert.equal(amountText(expense),'−₱1.25');assert.equal(expense.props.children[0].props.children[0].props.tone,'warning');
 assert.equal(amountText(summary({label:'Expenses',tone:'expense',amountCentavos:0})),'₱0.00','Zero has no sign');
}
console.log('Theme button checks passed: light/dark surfaces, foregrounds and disabled semantics. Native rendering not covered.');

function luminance(hex){const rgb=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;}
for(const palette of everyPalette) for(const [foreground,background] of [[palette.accent,palette.soft],[palette.text,palette.selected],[palette.warning,palette.soft],[palette.onAccent,palette.accent],[palette.onPrimary,palette.primary]]){const a=luminance(foreground),b=luminance(background);assert((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,'Button label contrast must meet 4.5:1');}
