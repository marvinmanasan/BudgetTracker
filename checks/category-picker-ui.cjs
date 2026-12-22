const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const jsx = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(tree.props?.children), ...nodes(tree.props?.footer), ...nodes(tree.props?.header), ...(tree.props?.sections ?? []).flatMap(section => nodes(section.header))] : [];
const loader = require('./load-typescript.cjs').createLoader();
const icons = loader('src/lib/category-icons.ts');
// Slot 0 holds the custom choices already read from storage; the rest start from their initial values.
let slots = [], cursor = 0, calls = [], changes = [];
// The picker starts from the shared choices copy and refreshes it through storage.
let sharedChoices = null;
const mocks={'../services/feedback':{withInteractionSound:action=>action,typingSound() {}},
 '../hooks/use-choices': {choicesResource: kind => ({ get: () => ({ data: sharedChoices, error: '', loading: false }), refresh: async () => { sharedChoices = await mocks['../storage/choices'].getChoices(kind); } })},
 '../hooks/shared-store': {refreshAllSharedData: async () => {}},
 'react/jsx-runtime': jsx,
 react: { useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; }, useRef: value => ({current:value}), useEffect() {} },
 'react-native': { Alert:{alert(){}}, Pressable:'Pressable', StyleSheet:{create:value=>value}, Text:'Text', TextInput:'TextInput', View:'View' },
 '../constants/bulsa': {},
 '../hooks/use-bulsa-theme': {useBulsaStyles: create => create({background:'#fff',track:'#ddd',selected:'#eee',accent:'#854d32',text:'#211',warning:'#984F40',surface:'#fff',muted:'#685A53'}),useBulsaTheme:()=>({colors:{accent:'#854d32',muted:'#685A53'}})},
 '../hooks/use-responsive': {useResponsive:()=>({width:390,fontScale:1,compact:false,screenPadding:24,contentWidth:342})},
 '../lib/choices': {PRESET_CHOICES:{expense:['Food','Transport','Bills','Shopping','School','Other'],income:['Salary','Allowance','Freelance','Business','Gift','Other']}},
 '../lib/category-icons': icons, '../lib/responsive': loader('src/lib/responsive.ts'),
 '../lib/form-money': {newRecordId:()=> 'choice-new'},
 '../storage/choices': {
   addChoice:async choice=>{calls.push(['add',choice]);}, getChoices:async()=>[], removeChoice:async(...args)=>{calls.push(['remove',...args]);},
   renameChoice:async(...args)=>{calls.push(['rename',...args]);}, setChoiceIcon:async(...args)=>{calls.push(['icon',...args]);},
 },
 './bulsa-form': {useUI:()=>({card:{},heading:{},caption:{},body:{},error:{},row:{}})}, './bulsa-button': {BulsaButton:'Button'}, './bulsa-symbol': {BulsaSymbol:'Symbol'},
 './bulsa-ui': {Chip:'Chip',ChipGrid:'ChipGrid',IconTile:'IconTile'}, './centered-popup': {CenteredPopup:'Popup'}, './confirm-popup': {ConfirmPopup:'Confirm'},
 './choice-chip-groups': {ChoiceChipGroups:'ChoiceChipGroups'},
};
const mod = {exports:{}};
const compiled = ts.transpileModule(fs.readFileSync('src/components/category-picker.tsx','utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+compiled+'})')(name=>{assert(name in mocks,`Unexpected import ${name}`);return mocks[name]},mod,mod.exports);
let props;
function render(next) {
 if (next) { props = next; }
 cursor = 0;
 return mod.exports.CategoryPicker(props);
}
function start(kind, custom, retainedValue) {
 slots = [custom]; calls = []; changes = [];
 return render({kind,value:'Travel',retainedValue,onChange:value=>changes.push(value),disabled:false,onBusyChange(){}});
}
const tick = () => new Promise(resolve => setImmediate(resolve));
const find = (tree, test) => nodes(tree).find(test);
const button = (tree, title) => find(tree, node => node.type === 'Button' && node.props.title === title);
const pressable = (tree, label) => find(tree, node => node.type === 'Pressable' && node.props.accessibilityLabel === label);

async function main() {
 let tree = start('expense', [{id:'custom-1',kind:'expense',name:'Travel',icon:null}]);
 const groups = find(tree, node => node.type === 'ChoiceChipGroups');
 assert.deepEqual(groups.props.sections.map(section => section.title), [undefined, undefined, 'Previously Used']);
 assert.deepEqual(groups.props.sections[0].options.map(option => option.name), ['Food','Transport','Bills','Shopping','School','Other']);
 assert.deepEqual(groups.props.sections[0].options.map(option => option.icon.android), ['restaurant','commute','receipt_long','shopping_bag','school','category'], 'Presets keep their fixed icons');
 assert.deepEqual(groups.props.sections[1].options.map(option => option.name), ['Travel'], 'Custom categories sit below the divider');
 assert.equal(groups.props.sections[1].options[0].icon.android, 'sell', 'A custom category without an icon shows the tag');
 assert.equal(groups.props.value, 'Travel', 'Current choice is passed to the shared radio chip group');
 assert(find(tree, node => node.type === 'Text' && node.props.children === 'Category'), 'Expense card is titled Category');
 const newChip = find(tree, node => node.type === 'Chip' && node.props.label === 'New');
 assert.equal(newChip.props.kind, 'add'); assert.equal(newChip.props.accessibilityLabel, 'New category');
 assert(pressable(tree, 'Edit your categories'), 'Edit appears when custom categories exist');

 const income = start('income', []);
 assert(find(income, node => node.type === 'Text' && node.props.children === 'Source'), 'Income card is titled Source');
 assert.equal(find(income, node => node.type === 'Chip' && node.props.label === 'New').props.accessibilityLabel, 'New income source');
 assert(!pressable(income, 'Edit your income sources'), 'Edit is hidden while there are no custom sources');
 const incomeGroups = find(income, node => node.type === 'ChoiceChipGroups');
 assert(incomeGroups.props.sections[1].header, 'The New chip shows even with no custom sources');

 const retained = find(start('expense', [], 'Old Category'), node => node.type === 'ChoiceChipGroups').props.sections[2].options;
 assert.deepEqual(retained.map(option => option.name), ['Old Category'], 'A removed historical label stays available while editing the old record');

 // New category with an icon: 20 icon choices, optional, saved with addChoice({ ..., icon }).
 tree = start('expense', []);
 find(tree, node => node.type === 'Chip' && node.props.label === 'New').props.onPress();
 tree = render();
 const popup = find(tree, node => node.type === 'Popup');
 assert(popup, 'New opens the add popup');
 assert(find(popup, node => node.type === 'Text' && node.props.children === 'New category'));
 const grid = find(popup, node => node.type === 'ChipGrid');
 assert.equal(grid.props.max, 5, 'Icons use an adaptive grid of up to five columns');
 const iconChips = nodes(grid).filter(node => node.type === 'Pressable' && node.props.accessibilityRole === 'radio');
 assert.deepEqual(iconChips.map(node => node.props.accessibilityLabel), icons.CUSTOM_CATEGORY_ICONS.map(icon => icon.label), 'All 20 icons are offered in order');
 assert(iconChips.every(node => node.props.accessibilityState.checked === false), 'No icon is chosen by default (the tag icon)');
 assert(find(popup, node => node.type === 'Text' && node.props.children === 'Optional. Tag icon if none.'));
 find(popup, node => node.type === 'TextInput' && node.props.accessibilityLabel === 'Name').props.onChangeText('Badminton');
 tree = render();
 pressable(tree, 'Sports').props.onPress();
 tree = render();
 assert.equal(pressable(tree, 'Sports').props.accessibilityState.checked, true, 'The chosen icon is selected');
 assert.equal(find(tree, node => node.type === 'Symbol' && node.props.name.android === 'sports_tennis' && !nodes(pressable(tree, 'Sports')).includes(node)) !== undefined, true, 'The preview tile shows the chosen icon');
 button(tree, 'Add Category').props.onPress();
 await tick();
 assert.deepEqual(calls, [['add', {id:'choice-new',kind:'expense',name:'Badminton',icon:'sports'}]], 'The new category is saved once, with its icon');
 assert.deepEqual(changes, ['Badminton'], 'The new category becomes the selected choice');
 assert(!find(render(), node => node.type === 'Popup'), 'The popup closes after saving');

 // Without an icon the category saves with icon null (the tag).
 tree = start('income', []);
 find(tree, node => node.type === 'Chip' && node.props.label === 'New').props.onPress();
 tree = render();
 find(tree, node => node.type === 'TextInput').props.onChangeText('Tips');
 tree = render();
 pressable(tree, 'Coffee').props.onPress(); tree = render();
 pressable(tree, 'Coffee').props.onPress(); tree = render();
 assert.equal(pressable(tree, 'Coffee').props.accessibilityState.checked, false, 'Tapping the chosen icon again clears it');
 button(tree, 'Add Source').props.onPress();
 await tick();
 assert.deepEqual(calls, [['add', {id:'choice-new',kind:'income',name:'Tips',icon:null}]]);

 // Edit: change only the icon → setChoiceIcon, no rename.
 tree = start('expense', [{id:'custom-1',kind:'expense',name:'Travel',icon:null}]);
 pressable(tree, 'Edit your categories').props.onPress();
 tree = render();
 pressable(tree, 'Edit Travel').props.onPress();
 tree = render();
 assert(find(tree, node => node.type === 'Text' && node.props.children === 'Edit category'));
 assert.equal(find(tree, node => node.type === 'TextInput').props.value, 'Travel', 'Edit starts from the current name');
 pressable(tree, 'Travel').props.onPress();
 tree = render();
 button(tree, 'Save Changes').props.onPress();
 await tick();
 assert.deepEqual(calls, [['icon','custom-1','expense','travel']], 'Changing only the icon saves just the icon');
 assert.deepEqual(changes, ['Travel'], 'The selected choice stays selected');

 // Edit: rename and clear the icon.
 tree = start('expense', [{id:'custom-1',kind:'expense',name:'Travel',icon:'travel'}]);
 pressable(tree, 'Edit your categories').props.onPress(); tree = render();
 assert(find(tree, node => node.type === 'IconTile' && node.props.icon.android === 'flight'), 'Manage rows show each saved icon');
 pressable(tree, 'Edit Travel').props.onPress(); tree = render();
 assert.equal(pressable(tree, 'Travel').props.accessibilityState.checked, true, 'Edit starts from the saved icon');
 find(tree, node => node.type === 'TextInput').props.onChangeText('Trips'); tree = render();
 pressable(tree, 'Travel').props.onPress(); tree = render();
 button(tree, 'Save Changes').props.onPress();
 await tick();
 assert.deepEqual(calls, [['rename','custom-1','expense','Trips'],['icon','custom-1','expense',null]]);
 assert.deepEqual(changes, ['Trips'], 'A renamed selected choice stays selected under its new name');
 // Remove: the app's confirm popup (no phone alert). Keep removes nothing; Remove Choice removes it.
 tree = start('expense', [{id:'custom-1',kind:'expense',name:'Travel',icon:'travel'}]);
 pressable(tree, 'Edit your categories').props.onPress(); tree = render();
 pressable(tree, 'Remove Travel').props.onPress(); tree = render();
 let confirm = find(tree, node => node.type === 'Confirm');
 assert(confirm, 'Remove asks with the shared confirm popup');
 assert.equal(confirm.props.confirmLabel, 'Remove Choice'); assert.equal(confirm.props.keepLabel, 'Keep Choice');
 confirm.props.onKeep(); tree = render(); await tick();
 assert(!find(tree, node => node.type === 'Confirm')); assert.deepEqual(calls, [], 'Keep Choice removes nothing');
 pressable(tree, 'Remove Travel').props.onPress(); tree = render();
 find(tree, node => node.type === 'Confirm').props.onConfirm(); await tick();
 assert.deepEqual(calls, [['remove','custom-1','expense']], 'Remove Choice removes only that choice');
 console.log('Category picker UI checks passed: titles, divider New/Edit, preset and custom icons, add with icon, icon change, rename and remove confirmation.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
