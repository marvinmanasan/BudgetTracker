const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const jsx = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
// The window for a name and emoji is its own component with its own state, so it is drawn where it stands.
let editor, editorSlots = [];
function drawEditor(props) { const outer = [slots, cursor]; [slots, cursor] = [editorSlots, 0]; try { return editor(props); } finally { [slots, cursor] = outer; } }
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? tree.type === editor && editor ? nodes(drawEditor(tree.props)) : [tree, ...nodes(tree.props?.children), ...nodes(tree.props?.footer), ...nodes(tree.props?.header), ...(tree.props?.sections ?? []).flatMap(section => nodes(section.header))] : [];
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
 react: { useState(initial) { const i = cursor++, own = slots; if (!(i in own)) own[i] = typeof initial === 'function' ? initial() : initial; return [own[i], value => { own[i] = typeof value === 'function' ? value(own[i]) : value; }]; }, useRef: value => ({current:value}), useEffect() {} },
 'react-native': { Alert:{alert(){}}, Pressable:'Pressable', StyleSheet:{create:value=>value}, Text:'Text', TextInput:'TextInput', View:'View' },
 '../constants/bulsa': {}, '../constants/shape': require('./load-typescript.cjs').createLoader()('src/constants/shape.ts'), '../constants/raised': require('./load-typescript.cjs').createLoader()('src/constants/raised.ts'),
 '../hooks/use-bulsa-theme': {useBulsaStyles: create => create({background:'#fff',track:'#ddd',selected:'#eee',accent:'#854d32',text:'#211',warning:'#984F40',surface:'#fff',muted:'#685A53'}),useBulsaTheme:()=>({colors:{accent:'#854d32',muted:'#685A53'}}),useBulsaLook:()=>({colors:{accent:'#854d32',muted:'#685A53'}})},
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
function component(file) {
 const mod = {exports:{}};
 const compiled = ts.transpileModule(fs.readFileSync(`src/components/${file}.tsx`,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 vm.runInThisContext('(function(require,module,exports){'+compiled+'})')(name=>{assert(name in mocks,`Unexpected import ${name}`);return mocks[name]},mod,mod.exports);
 return mod;
}
mocks['./choice-editor'] = component('choice-editor').exports; editor = mocks['./choice-editor'].ChoiceEditor;
const mod = component('category-picker');
let props, open;
function render(next) {
 if (next) { props = next; }
 cursor = 0;
 const tree = mod.exports.CategoryPicker(props), at = [tree.props.children].flat().find(child => child && child.type === editor);
 // A new window starts empty, as its key does on the phone.
 const now = at && (at.props.choice?.id ?? 'new'); if (now !== open) { open = now; editorSlots = []; }
 return tree;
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
 // React Compiler must cover the picker. When it skips the file, every key typed in the name box redraws every chip.
 {const events=[];const babel=require('@babel/core');
  babel.transformSync(fs.readFileSync('src/components/category-picker.tsx','utf8'),{filename:'category-picker.tsx',configFile:false,babelrc:false,parserOpts:{plugins:['typescript','jsx']},plugins:[['babel-plugin-react-compiler',{logger:{logEvent:(_,event)=>events.push(event)}}]]});
  assert.deepEqual(events.filter(event=>event.kind!=='CompileSuccess').map(event=>event.detail?.reason??event.kind),[],'React Compiler skipped part of the category picker');assert(events.length>0);}
 // One name in both lists: the choice without an icon never hides the other one's emoji.
 {const lists={expense:[{id:'a',kind:'expense',name:'Side Job',icon:'🎨'}],income:[{id:'b',kind:'income',name:'Side Job',icon:null}]};
  const hook=require('./load-typescript.cjs').createLoader({react:{useMemo:make=>make(),useCallback:fn=>fn},'./use-choices':{choicesResource:kind=>kind},'./shared-data':{useSharedResource:kind=>({data:lists[kind]})}})('src/hooks/use-category-icons.ts');
  assert.equal(hook.useCategoryIcons().symbolFor('Side Job').emoji,'🎨','The saved emoji shows');}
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

 // New category with an emoji typed on the phone's keyboard: optional, saved with addChoice({ ..., icon }).
 const HINT = 'Optional. Tap the smiley key on your keyboard. Bulsa matches its color.';
 const says = (tree, text) => !!find(tree, node => node.type === 'Text' && node.props.children === text);
 const field = (tree, label) => find(tree, node => node.type === 'TextInput' && node.props.accessibilityLabel === label);
 const type = (tree, text) => { field(tree, 'Emoji, optional').props.onChangeText(text); return render(); };
 const preview = tree => nodes(pressable(tree, 'Choose an emoji')).find(node => node.type === 'Symbol').props.name;
 tree = start('expense', []);
 find(tree, node => node.type === 'Chip' && node.props.label === 'New').props.onPress();
 tree = render();
 const popup = find(tree, node => node.type === 'Popup');
 assert(popup, 'New opens the add popup');
 assert(says(popup, 'New category'));
 assert(!find(popup, node => node.props?.accessibilityRole === 'radio'), 'No ready-made icons are offered');
 assert.equal(field(tree, 'Emoji, optional').props.value, '');
 assert.equal(preview(tree).android, 'sell', 'The tag shows until an emoji is typed');
 assert(!pressable(tree, 'Clear icon')); assert(says(tree, HINT));
 field(tree, 'Name').props.onChangeText('Badminton'); tree = render();
 tree = type(tree, 'abc');
 assert(says(tree, 'Only an emoji works here. Tap the smiley key on your keyboard.'), 'Letters explain what to do');
 assert.equal(field(tree, 'Emoji, optional').props.value, '');
 tree = type(tree, '🏸');
 assert(says(tree, HINT), 'The message goes away once an emoji is typed');
 assert.equal(preview(tree).emoji, '🏸', 'The preview tile shows the emoji');
 tree = type(tree, '🏸🎾');
 assert.equal(field(tree, 'Emoji, optional').props.value, '🎾', 'A second emoji replaces the first');
 button(tree, 'Add Category').props.onPress();
 await tick();
 assert.deepEqual(calls, [['add', {id:'choice-new',kind:'expense',name:'Badminton',icon:'🎾'}]], 'The new category is saved once, with its emoji');
 assert.deepEqual(changes, ['Badminton'], 'The new category becomes the selected choice');
 assert(!find(render(), node => node.type === 'Popup'), 'The popup closes after saving');

 // Cleared, by button or by emptying the box: saves with icon null (the tag).
 tree = start('income', []);
 find(tree, node => node.type === 'Chip' && node.props.label === 'New').props.onPress();
 tree = render();
 field(tree, 'Name').props.onChangeText('Tips'); tree = render();
 tree = type(tree, '☕'); tree = type(tree, '');
 assert.equal(preview(tree).emoji, undefined, 'Emptying the box clears the emoji');
 tree = type(tree, '☕');
 pressable(tree, 'Clear icon').props.onPress(); tree = render();
 assert(!pressable(tree, 'Clear icon'));
 button(tree, 'Add Source').props.onPress();
 await tick();
 assert.deepEqual(calls, [['add', {id:'choice-new',kind:'income',name:'Tips',icon:null}]]);

 // Edit: change only the emoji → setChoiceIcon, no rename.
 tree = start('expense', [{id:'custom-1',kind:'expense',name:'Travel',icon:'🚌'}]);
 pressable(tree, 'Edit your categories').props.onPress(); tree = render();
 pressable(tree, 'Edit Travel').props.onPress(); tree = render();
 assert(says(tree, 'Edit category'));
 assert.equal(field(tree, 'Name').props.value, 'Travel', 'Edit starts from the current name');
 assert.equal(field(tree, 'Emoji, optional').props.value, '🚌', 'Edit starts from the saved emoji');
 tree = type(tree, '✈️');
 button(tree, 'Save Changes').props.onPress();
 await tick();
 assert.deepEqual(calls, [['icon','custom-1','expense','✈️']], 'Changing only the emoji saves just the icon');
 assert.deepEqual(changes, ['Travel'], 'The selected choice stays selected');

 // A category saved with an earlier ready-made icon keeps it through a rename and stray letters.
 const older = [{id:'custom-1',kind:'expense',name:'Travel',icon:'travel'}];
 tree = start('expense', older);
 pressable(tree, 'Edit your categories').props.onPress(); tree = render();
 assert(find(tree, node => node.type === 'IconTile' && node.props.icon.android === 'flight'), 'Manage rows show each saved icon');
 pressable(tree, 'Edit Travel').props.onPress(); tree = render();
 assert.equal(field(tree, 'Emoji, optional').props.value, '');
 assert.equal(preview(tree).android, 'flight');
 tree = type(tree, 'a'); tree = type(tree, '');
 field(tree, 'Name').props.onChangeText('Trips'); tree = render();
 button(tree, 'Save Changes').props.onPress();
 await tick();
 assert.deepEqual(calls, [['rename','custom-1','expense','Trips']], 'The earlier icon is untouched');
 assert.deepEqual(changes, ['Trips'], 'A renamed selected choice stays selected under its new name');

 // Rename and clear the earlier icon.
 tree = start('expense', older);
 pressable(tree, 'Edit your categories').props.onPress(); tree = render();
 pressable(tree, 'Edit Travel').props.onPress(); tree = render();
 field(tree, 'Name').props.onChangeText('Trips'); tree = render();
 pressable(tree, 'Clear icon').props.onPress(); tree = render();
 button(tree, 'Save Changes').props.onPress();
 await tick();
 assert.deepEqual(calls, [['rename','custom-1','expense','Trips'],['icon','custom-1','expense',null]]);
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
 console.log('Category picker UI checks passed: titles, divider New/Edit, preset and custom icons, typed emoji, letters refused, clear, earlier icons kept, rename and remove confirmation.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
