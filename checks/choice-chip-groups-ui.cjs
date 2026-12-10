const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
const colors={background:'#fff',track:'#ddd',selected:'#edc',soft:'#f2e4d4',accent:'#854d32',onAccent:'#fff',muted:'#685a53',text:'#211'};
let windowWidth=390,windowScale=1;
const loader=require('./load-typescript.cjs').createLoader();
const responsive=loader('src/lib/responsive.ts');
const icons=loader('src/lib/category-icons.ts');
// Saved custom icons as useCategoryIcons would read them (Badminton chose the sports icon).
const savedIcons=new Map([['badminton','sports']]);
const mocks={react:{useState:initial=>[initial,()=>{}]},'react/jsx-runtime':jsx,'react-native':{StyleSheet:{create:value=>value},Text:'Text',View:'View'},'../lib/responsive':responsive,
 '../hooks/use-responsive':{useResponsive:()=>({width:windowWidth,fontScale:windowScale,compact:windowWidth<responsive.COMPACT_WIDTH,screenPadding:responsive.screenPadding(windowWidth),contentWidth:responsive.contentWidth(windowWidth)})},
 '../hooks/use-category-icons':{useCategoryIcons:()=>({symbolFor:name=>icons.categorySymbol(name,savedIcons)})},
 '../hooks/use-bulsa-theme':{useBulsaStyles:create=>create(colors)},'./bulsa-ui':{Chip:'Chip'}};
const mod={exports:{}};
const source=ts.transpileModule(fs.readFileSync('src/components/choice-chip-groups.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+source+'})')(name=>{assert(name in mocks,`Unexpected import ${name}`);return mocks[name]},mod,mod.exports);
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children)]:[];
const chips=tree=>nodes(tree).filter(n=>n.type==='Chip');
// Each chip sits in an equal-width cell: the View that directly wraps it.
const cellWidth=(tree,chip)=>nodes(tree).find(n=>n.type==='View'&&n.props.children===chip).props.style.width;
const columnsOf=(tree,grid)=>{const width=cellWidth(tree,chips(tree)[0]);return Math.round((grid+8)/(width+8));};
const gridAt=width=>responsive.contentWidth(width)-36;
let chosen='Food';
const render=()=>mod.exports.ChoiceChipGroups({label:'Expense Categories',sections:[{title:'Common Categories',options:[{id:'food',name:'Food'},{id:'travel',name:'Travel'}]},{title:'Your Custom Categories',options:[{id:'other',name:'Custom'}]},{title:'Empty',options:[]}],value:chosen,onChange:value=>chosen=value});
let tree=render();
const group=nodes(tree).find(n=>n.type==='View'&&n.props.accessibilityRole==='radiogroup');
assert.equal(group.props.accessibilityLabel,'Expense Categories');
const chip=(tree,name)=>chips(tree).find(n=>n.props.label===name);
const food=chip(tree,'Food');
assert.equal(food.props.kind,'choice','Categories are choice chips (radio role and checked state come from Chip)');
assert.equal(food.props.stacked,true,'Category chips stack the icon above the label');
assert.equal(food.props.selected,true,'Selected choice is passed to the chip');
assert.equal(chip(tree,'Travel').props.selected,false);
assert.equal(food.props.icon.android,'restaurant','Preset categories keep their fixed icon');
assert.equal(chip(tree,'Custom').props.icon.android,'sell','A custom category without an icon shows the tag');
chip(tree,'Travel').props.onPress();tree=render();
assert.equal(chosen,'Travel','Tapping a chip chooses it');
assert.equal(chip(tree,'Travel').props.selected,true);
assert.equal(chip(tree,'Food').props.selected,false,'Only one choice is selected');
assert(!nodes(tree).some(n=>n.type==='Text'&&n.props.children==='Empty'),'Empty groups do not add visual clutter');
const wide=chips(tree);
assert.equal(columnsOf(tree,gridAt(390)),3,'Short labels on a 390 dp phone use three equal columns');
assert(wide.every(node=>cellWidth(tree,node)===cellWidth(tree,wide[0])),'Category chips share one width');
assert.deepEqual(wide[0].props.style,{flexGrow:1},'Chips grow to the row height so a row stays even');
// Icons: a chosen custom icon (useCategoryIcons) and an explicit option icon both show.
const iconTree=mod.exports.ChoiceChipGroups({label:'Expense Categories',sections:[{options:[{id:'b',name:'Badminton'},{id:'m',name:'Mobile Data',icon:icons.CUSTOM_CATEGORY_ICONS.find(icon=>icon.id==='load').symbol}]}],value:'',onChange(){}});
assert.equal(chip(iconTree,'Badminton').props.icon.android,'sports_tennis','A saved custom icon is shown');
assert.equal(chip(iconTree,'Mobile Data').props.icon.android,'smartphone','A freshly chosen icon passed with the option wins');
// A section header (divider and New chip) shows even before any custom option exists.
const headerTree=mod.exports.ChoiceChipGroups({label:'Expense Categories',sections:[{options:[{id:'f',name:'Food'}]},{header:{type:'Divider',props:{}},options:[]}],value:'Food',onChange(){}});
assert(nodes(headerTree).some(n=>n.type==='Divider'),'Section header is shown without options');
windowWidth=320;
const narrowTree=mod.exports.ChoiceChipGroups({label:'Expense Categories',sections:[{title:'',options:[{id:'food',name:'Food'},{id:'transport',name:'Transport'}]}],value:'Food',onChange(){}});
assert.equal(columnsOf(narrowTree,gridAt(320)),2,'Before measuring, a 320 dp phone keeps Transport whole in two columns (the check wraps above the label when tight)');
const measure=nodes(narrowTree).find(n=>n.type==='Text'&&n.props.accessible===false);
assert.equal(measure.props.children,'Transport','The longest word is measured at the real text size');
assert.equal(measure.props.importantForAccessibility,'no-hide-descendants','The measuring text is hidden from screen readers');
assert(measure.props.style.some(style=>style?.fontSize===16&&style?.fontWeight==='600'),'The word is measured as a selected (bold) chip label, the widest state');
windowWidth=360;
const opposTree=mod.exports.ChoiceChipGroups({label:'Expense Categories',sections:[{title:'',options:['Food','Transport','Bills','Shopping','School','Other'].map(name=>({id:name,name}))},{title:'Your Custom Categories',options:[{id:'b',name:'Badminton'},{id:'m',name:'Mobile Data'}]}],value:'Food',onChange(){}});
assert.equal(columnsOf(opposTree,gridAt(360)),2,'A 360 dp phone (Oppo A16) uses two columns so Transport, Shopping and Badminton stay whole');
// Every cell leaves room for the longest word plus the selected chip's border and padding (the check wraps above the label when needed).
const opposWidth=cellWidth(opposTree,chips(opposTree)[0]);
assert(opposWidth>=responsive.estimateTextWidth('Transport',16,1,true)+mod.exports.selectedChipOverhead(1),'A selected Transport chip never splits the word');
windowWidth=411;windowScale=1.3;
const largeTree=mod.exports.ChoiceChipGroups({label:'Expense Categories',sections:[{title:'',options:[{id:'f',name:'Food'},{id:'s',name:'Shopping'}]}],value:'Food',onChange(){}});
assert(columnsOf(largeTree,gridAt(411))<3,'A larger phone font setting reduces the number of columns');
assert.equal(mod.exports.selectedChipOverhead(2),mod.exports.selectedChipOverhead(1),'The check wraps instead of taking label width, so overhead does not grow with the font setting');
windowScale=1;
const disabledTree=mod.exports.ChoiceChipGroups({label:'Expense Categories',sections:[{title:'Common Categories',options:[{id:'food',name:'Food'}]}],value:'Food',disabled:true,onChange(){}});
assert.equal(chips(disabledTree)[0].props.disabled,true,'Disabled state reaches every chip');
console.log('Choice chip checks passed: stacked choice chips with icons, single selection, adaptive no-split columns and disabled state.');
