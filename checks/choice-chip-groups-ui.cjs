const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
const colors={background:'#fff',track:'#ddd',selected:'#edc',soft:'#f2e4d4',accent:'#854d32',onAccent:'#fff',muted:'#685a53',text:'#211'};
let windowWidth=390,windowScale=1;
const loader=require('./load-typescript.cjs').createLoader();
const responsive=loader('src/lib/responsive.ts');
const icons=loader('src/lib/category-icons.ts');
// Saved custom icons as useCategoryIcons would read them (Badminton chose the sports icon).
const savedIcons=new Map([['badminton','sports']]);
const mocks={react:{useState:initial=>[initial,()=>{}]},'react/jsx-runtime':jsx,'react-native':{StyleSheet:{create:value=>value},Pressable:'Chip',Text:'Text',View:'View'},'../lib/responsive':responsive,'../constants/shape':loader('src/constants/shape.ts'),'../constants/motion':{Motion:{pressWide:{look:{}}}},'../services/feedback':{interactionSound(){}},'./bulsa-symbol':{BulsaSymbol:'Symbol'},
 '../hooks/use-responsive':{useResponsive:()=>({width:windowWidth,fontScale:windowScale,compact:windowWidth<responsive.COMPACT_WIDTH,screenPadding:responsive.screenPadding(windowWidth),contentWidth:responsive.contentWidth(windowWidth)})},
 '../hooks/use-category-icons':{useCategoryIcons:()=>({symbolFor:name=>icons.categorySymbol(name,savedIcons)})},
 '../hooks/use-bulsa-theme':{useBulsaStyles:create=>create(colors)},'./bulsa-ui':{IconTile:'Tile',Icons:{}}};
const mod={exports:{}};
const source=ts.transpileModule(fs.readFileSync('src/components/choice-chip-groups.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+source+'})')(name=>{assert(name in mocks,`Unexpected import ${name}`);return mocks[name]},mod,mod.exports);
const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children)]:[];
const chips=tree=>nodes(tree).filter(n=>n.type==='Chip');
// What is drawn for one choice: its width, its icon and whether it is chosen.
const look=node=>Object.assign({},...node.props.style({pressed:false}).filter(Boolean));
const cellWidth=node=>look(node).width;
const columnsOf=(tree,grid)=>Math.round((grid+4)/(cellWidth(chips(tree)[0])+4));
const gridAt=width=>responsive.contentWidth(width);
const icon=node=>nodes(node).find(n=>n.type==='Tile').props.icon;
let chosen='Food';
const render=()=>mod.exports.ChoiceChipGroups({label:'Expense Categories',sections:[{title:'Common Categories',options:[{id:'food',name:'Food'},{id:'travel',name:'Travel'}]},{title:'Your Custom Categories',options:[{id:'other',name:'Custom'}]},{title:'Empty',options:[]}],value:chosen,onChange:value=>chosen=value});
let tree=render();
const group=nodes(tree).find(n=>n.type==='View'&&n.props.accessibilityRole==='radiogroup');
assert.equal(group.props.accessibilityLabel,'Expense Categories');
const chip=(tree,name)=>chips(tree).find(n=>n.props.accessibilityLabel===name);
const food=chip(tree,'Food');
assert.equal(food.props.accessibilityRole,'radio');
assert.equal(food.props.accessibilityState.checked,true,'The chosen category says so');
assert.deepEqual([look(food).borderColor,look(food).backgroundColor],[colors.accent,colors.selected],'and has a ring');
assert.equal(chip(tree,'Travel').props.accessibilityState.checked,false);
assert.equal(look(chip(tree,'Travel')).borderWidth,look(food).borderWidth,'Choosing never changes the size');
assert.equal(icon(food).android,'restaurant','Preset categories keep their fixed icon');
assert.equal(icon(chip(tree,'Custom')).android,'sell','A custom category without an icon shows the tag');
chip(tree,'Travel').props.onPress();tree=render();
assert.equal(chosen,'Travel','Tapping a chip chooses it');
assert.equal(chip(tree,'Travel').props.accessibilityState.checked,true);
assert.equal(chip(tree,'Food').props.accessibilityState.checked,false,'Only one choice is selected');
assert(!nodes(tree).some(n=>n.type==='Text'&&n.props.children==='Empty'),'Empty groups do not add visual clutter');
const wide=chips(tree);
assert.equal(columnsOf(tree,gridAt(390)),4,'Short labels on a 390 dp phone use four equal columns');
assert(wide.every(node=>cellWidth(node)===cellWidth(wide[0])),'Category chips share one width');
// Icons: a chosen custom icon (useCategoryIcons) and an explicit option icon both show.
const iconTree=mod.exports.ChoiceChipGroups({label:'Expense Categories',sections:[{options:[{id:'b',name:'Badminton'},{id:'m',name:'Mobile Data',icon:icons.CUSTOM_CATEGORY_ICONS.find(icon=>icon.id==='load').symbol}]}],value:'',onChange(){}});
assert.equal(icon(chip(iconTree,'Badminton')).android,'sports_tennis','A saved custom icon is shown');
assert.equal(icon(chip(iconTree,'Mobile Data')).android,'smartphone','A freshly chosen icon passed with the option wins');
// New stands after the first section, also when that is empty. Sources are names only, but keep an emoji.
let opened=0;
const pills=sections=>mod.exports.ChoiceChipGroups({label:'Income Sources',pills:true,add:{label:'New income source',onPress:()=>opened++},sections,value:'Salary',onChange(){}});
const incomeTree=pills([{options:[{id:'s',name:'Salary'},{id:'t',name:'Tips',icon:{android:'sell',emoji:'☕'}}]},{title:'Previously Used',options:[{id:'o',name:'Old'}]}]);
assert.deepEqual(chips(incomeTree).map(n=>n.props.accessibilityLabel),['Salary','Tips','New income source','Old']);
assert.equal(chip(incomeTree,'New income source').props.accessibilityRole,'button');chip(incomeTree,'New income source').props.onPress();assert.equal(opened,1);
assert.equal(nodes(incomeTree).filter(n=>n.type==='Tile').length,0);assert.equal(nodes(chip(incomeTree,'Tips')).filter(n=>n.type==='Symbol').length,1);assert.equal(nodes(chip(incomeTree,'Salary')).filter(n=>n.type==='Symbol').length,0);
assert.equal(chips(pills([{options:[]}])).length,1,'New is there without any choice');
windowWidth=320;
const narrowTree=mod.exports.ChoiceChipGroups({label:'Expense Categories',sections:[{title:'',options:[{id:'food',name:'Food'},{id:'transport',name:'Transport'}]}],value:'Food',onChange(){}});
assert.equal(columnsOf(narrowTree,gridAt(320)),3,'A 320 dp phone keeps Transport whole in three columns');
const measure=nodes(narrowTree).find(n=>n.type==='Text'&&n.props.accessible===false);
assert.equal(measure.props.children,'Transport','The longest word is measured at the real text size');
assert.equal(measure.props.importantForAccessibility,'no-hide-descendants','The measuring text is hidden from screen readers');
assert(measure.props.style.some(style=>style?.fontSize===14)&&measure.props.style.some(style=>style?.fontWeight==='600'),'The word is measured as a chosen (bold) name, the widest state');
windowWidth=360;
const opposTree=mod.exports.ChoiceChipGroups({label:'Expense Categories',sections:[{title:'',options:['Food','Transport','Bills','Shopping','School','Other'].map(name=>({id:name,name}))},{title:'Your Custom Categories',options:[{id:'b',name:'Badminton'},{id:'m',name:'Mobile Data'}]}],value:'Food',onChange(){}});
assert.equal(columnsOf(opposTree,gridAt(360)),4,'A 360 dp phone (Oppo A16) still has room for four');
assert(cellWidth(chips(opposTree)[0])>=responsive.estimateTextWidth('Transport',14)+mod.exports.TILE_OVERHEAD,'Transport is never split');
windowWidth=411;windowScale=2;
const largeTree=mod.exports.ChoiceChipGroups({label:'Expense Categories',sections:[{title:'',options:[{id:'f',name:'Food'},{id:'s',name:'Shopping'}]}],value:'Food',onChange(){}});
assert(columnsOf(largeTree,gridAt(411))<4,'A larger phone font setting reduces the number of columns');
windowScale=1;
const disabledTree=mod.exports.ChoiceChipGroups({label:'Expense Categories',sections:[{title:'Common Categories',options:[{id:'food',name:'Food'}]}],value:'Food',disabled:true,onChange(){}});
assert.equal(chips(disabledTree)[0].props.disabled,true,'Disabled state reaches every chip');
console.log('Choice chip checks passed: round icon tiles, names only for sources, New, single selection, adaptive no-split columns and disabled state.');
