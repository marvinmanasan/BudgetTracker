const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const jsx = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(tree.props?.children)] : [];
const slotsFor = custom => [custom, false, '', false, null, '', false];
let slots = [], cursor = 0;
const mocks = {
 'react/jsx-runtime': jsx,
 react: { useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = slotsFor([{id:'custom-1',kind:'expense',name:'Travel'}])[i] ?? (typeof initial === 'function' ? initial() : initial); return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; }, useRef: value => ({current:value}), useEffect() {} },
 'react-native': { Alert:{alert(){}}, Pressable:'Pressable', StyleSheet:{create:value=>value}, Text:'Text', View:'View' },
 '../constants/bulsa': {}, '../hooks/use-bulsa-theme': {useBulsaStyles: create => create({background:'#fff',track:'#ddd',selected:'#eee',accent:'#854d32',text:'#211'})},
 '../lib/choices': {PRESET_CHOICES:{expense:['Food','Transport','Bills','Shopping','School','Other'],income:['Salary','Allowance','Freelance','Business','Gift','Other']}},
 '../lib/form-money': {newRecordId:()=> 'id'}, '../storage/choices': {addChoice:async()=>{},getChoices:async()=>[],removeChoice:async()=>{},renameChoice:async()=>{}},
 './bulsa-form': {Field:'Field',useUI:()=>({card:{},heading:{},caption:{},body:{},error:{},row:{}})}, './bulsa-button': {BulsaButton:'Button'},
 './choice-chip-groups': {ChoiceChipGroups:'ChoiceChipGroups'},
 };
function render(kind, retainedValue) {
 cursor = 0; slots = slotsFor([{id:'custom-1',kind,name:'Travel'}]);
 const mod = {exports:{}};
 const compiled = ts.transpileModule(fs.readFileSync('src/components/category-picker.tsx','utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 vm.runInThisContext('(function(require,module,exports){'+compiled+'})')(name=>{assert(name in mocks,`Unexpected import ${name}`);return mocks[name]},mod,mod.exports);
 return mod.exports.CategoryPicker({kind,value:'Travel',retainedValue,onChange(){},disabled:false,onBusyChange(){}});
}
const tree = render('expense');
assert(nodes(tree).some(node=>node.type==='Button'&&node.props.title==='Add Category'),'Expense action names the category being added');
assert(nodes(tree).some(node=>node.type==='Button'&&node.props.title==='Manage Categories'),'Expense management action names the category being managed');
const income = render('income');
const incomeButtons = nodes(income).filter(node=>node.type==='Button').map(node=>node.props.title);
assert(incomeButtons.includes('Add Income Source'),'Income action names an income source');
assert(incomeButtons.includes('Manage Income Sources'),'Income management action names income sources');
assert.deepEqual(nodes(income).find(node=>node.type==='ChoiceChipGroups').props.sections.map(section=>section.title),[undefined,'Your Custom Income Sources','Previously Used']);
const groups = nodes(tree).find(node=>node.type==='ChoiceChipGroups');
assert.deepEqual(groups.props.sections.map(section=>section.title),[undefined,'Your Custom Categories','Previously Used']);
assert.deepEqual(groups.props.sections[0].options.map(option=>option.name),['Food','Transport','Bills','Shopping','School','Other']);
assert.deepEqual(groups.props.sections[1].options.map(option=>option.name),['Travel']);
assert.equal(groups.props.value,'Travel','Current choice is passed to the shared radio chip group');
const retained = nodes(render('expense','Old Category')).find(node=>node.type==='ChoiceChipGroups').props.sections[2].options;
assert.deepEqual(retained.map(option=>option.name),['Old Category'],'A removed historical label stays available while editing the old record');
console.log('Category picker UI checks passed.');
