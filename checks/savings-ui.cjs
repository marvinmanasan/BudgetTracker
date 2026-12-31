const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const { createLoader } = require('./load-typescript.cjs');
const load = createLoader();
let slots = [], cursor = 0, busy = false, fail = false, writes = [], backs = 0, toasts = [], dismissed = [], guard = null, order = [], canGoBack = true, replaced = [], saveError = '', shown = [];
const jsx = { jsx: (type,props)=>type?.standIn?type(props):({type,props}), jsxs: (type,props)=>type?.standIn?type(props):({type,props}) };
const mocks = {
  react: { useCallback: fn => fn, useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], next => { slots[i] = typeof next === 'function' ? next(slots[i]) : next; }]; } },
  'react/jsx-runtime': jsx,
  'react-native': { Text:'Text', View:'View', BackHandler: {addEventListener: () => ({remove(){}})} },
  'expo-router': {useCanGoBack:()=>canGoBack,useRouter:()=>({replace(href){replaced.push(href);}, back(){backs++;order.push('back');}, dismissTo(href){dismissed.push(href);order.push('dismissTo');}}), useFocusEffect(){}},
  '../hooks/use-discard-guard': {useDiscardGuard:(dirty,options)=>{guard={dirty,options};return {discardPopup:dirty?'DiscardPopup':null,allowLeave(){order.push('allowLeave');}};}},
  './screen-top': {ScreenTop:Object.assign(p=>({type:'Top',props:{disabled:p.disabled,children:[{type:'Back',props:{onPress:p.onBack,disabled:p.disabled,title:p.backLabel}},{type:'Text',props:{children:p.title}},p.children]}}),{standIn:true})},
  './saved-toast': {showSavedMessage:text=>toasts.push(text)},
  './bulsa-screen': {BulsaScreen:'Screen'}, './bulsa-button':{BulsaButton:'Button'},
  './budget-calendar':{BudgetCalendar:'Calendar'},'./bulsa-ui':{AmountCard:'AmountCard',Chip:'Chip',DateChip:'DateChip',Icons:{}},'./bulsa-form': {BackButton:'Back', Field:'Field', ReadState:'ReadState', useUI:()=>({})},
  '../hooks/use-ledger': {useSaveAction: () => ({busy, error:saveError, clearError(){saveError='';}, run: async work => { try { await work(); return true; } catch { return false; } }})},
  '../storage/savings': {saveSavingsGoalWithState: async record => {if(fail) throw Error('write failed'); writes.push(record);return 'saved';}, recordSavingsContributionWithState: async record => {if(fail) throw Error('write failed'); writes.push(record);return 'saved';}},
  '../hooks/daily-store': {showSaved:(...args)=>shown.push(args)}, '../hooks/use-savings': {savingsResource:'savings'},
};
for(const name of ['form-money','money','editing','display-date','validation','alkansya']) mocks[`../lib/${name}`] = load(`src/lib/${name}.ts`);
const moduleResult = {exports:{}};
const code = ts.transpileModule(fs.readFileSync('src/components/savings-form.tsx','utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+code+'})')(name => mocks[name] ?? require(name), moduleResult, moduleResult.exports);
function nodes(tree) { if(Array.isArray(tree)) return tree.flatMap(nodes); if(!tree || typeof tree !== 'object') return []; return [tree,...nodes(tree.props?.children),...nodes(tree.props?.footer)]; }
const goal = {id:'main',title:'My Goal',targetCentavos:10000};
let props = {initial:goal,contribution:true,loading:false,readError:'',retry(){}};
const render = () => {cursor=0;return moduleResult.exports.SavingsForm(props);};
// Inputs: AmountCard (amount), DateChip (date), Field (name, note). DateChip reports through onChange.
const field = (tree,label) => { const node = nodes(tree).find(n => ['Field','AmountCard','DateChip'].includes(n.type) && n.props.label === label); return node && { ...node, props: { ...node.props, onChangeText: node.props.onChangeText ?? node.props.onChange } }; };
const save = tree => nodes(tree).find(n => n.type === 'Button' && /^Save Savings/.test(n.props.accessibilityLabel));
const tick = () => new Promise(resolve => setImmediate(resolve));
(async () => {
  let tree = render(); assert.equal(save(tree).props.title,'Save'); assert(!field(tree,'Note'),'The note stays behind its add chip');
  assert.equal(guard.dirty,false,'An untouched form leaves without asking');
  nodes(tree).find(n => n.type === 'Chip' && n.props.label === 'Add note').props.onPress(); tree = render(); assert(field(tree,'Note'),'Add note reveals the note field');
  save(tree).props.onPress(); await tick(); assert.equal(writes.length,0);
  assert(JSON.stringify(render()).includes('Enter an amount above zero'));saveError='Old failure';
  field(tree,'Amount saved').props.onChangeText('12.34');
  assert(!JSON.stringify(render()).includes('Enter an amount above zero')&&!saveError,'A corrected amount clears the old messages');
  assert(JSON.stringify(render()).includes('DiscardPopup'),'The form renders the discard popup');assert.equal(guard.dirty,true,'A typed amount asks before leaving');
  field(tree,'Date').props.onChangeText('02-29-2026');
  tree=render(); save(tree).props.onPress(); await tick(); assert.equal(writes.length,0);
  field(tree,'Date').props.onChangeText('02-29-2024');
  tree=render(); const originalId=slots[6];
  props={...props,loading:true}; tree=render(); assert(save(tree).props.disabled);
  assert.equal(field(tree,'Amount saved').props.value,'12.34');
  props={...props,loading:false,readError:'Read failed'}; tree=render(); assert(save(tree).props.disabled);
  props={...props,readError:''}; fail=true; tree=render(); save(tree).props.onPress(); await tick(); assert.equal(backs,0);
  assert.equal(field(render(),'Amount saved').props.value,'12.34');
  fail=false; tree=render(); save(tree).props.onPress(); await tick();
  assert.equal(writes.length,1); assert.equal(writes[0].amountCentavos,1234); assert.equal(writes[0].date,'2024-02-29'); assert.equal(writes[0].goalId,'main'); assert.equal(writes[0].id,originalId); assert.equal(backs,1);
  assert.deepEqual(order.splice(0),['allowLeave','back'],'A successful save allows leaving before going back');assert.deepEqual(toasts.splice(0),['Savings recorded.']);
  busy=true; tree=render(); assert(tree.props.header.props.disabled); assert(nodes(tree).filter(n=>n.type==='Button').every(n=>n.props.disabled));
  busy=false; slots=[]; props={...props,contribution:false}; tree=render();
  field(tree,'Goal name').props.onChangeText('Updated Goal'); field(tree,'Target amount').props.onChangeText('5.00');
  tree=render(); save(tree).props.onPress(); await tick(); assert.deepEqual(writes[1],{id:'main',title:'Updated Goal',targetCentavos:500});
  field(tree,'Target amount').props.onChangeText('0'); tree=render(); save(tree).props.onPress(); await tick(); assert.equal(writes.length,2,'A zero target is rejected');
  field(tree,'Target amount').props.onChangeText('5.00');
  nodes(tree).find(n => n.type === 'Chip' && n.props.label === 'Target date (optional)').props.onPress(); tree=render();
  field(tree,'Target date').props.onChangeText('03-01-2027'); tree=render(); save(tree).props.onPress(); await tick();
  assert.deepEqual(writes[2],{id:'main',title:'Updated Goal',targetCentavos:500,deadline:'2027-03-01'},'The optional target date saves');
  assert.equal(toasts.at(-1),'Goal saved.');assert.equal(dismissed.length,0,'Editing a goal goes back');
  // A new goal opens Savings with that goal selected (back to Savings below, or Savings replaces this form).
  slots=[]; order=[]; props={...props,initial:undefined}; tree=render(); const newGoalId=slots[7];
  field(tree,'Goal name').props.onChangeText('Trip Fund'); field(tree,'Target amount').props.onChangeText('100');
  tree=render(); const before=backs; save(tree).props.onPress(); await tick();
  assert.deepEqual(writes[3],{id:newGoalId,title:'Trip Fund',targetCentavos:10000});
  assert.deepEqual(dismissed,[{pathname:'/savings',params:{goalId:newGoalId}}],'A new goal returns to Savings showing it');
  assert.equal(backs,before);assert.deepEqual(order,['allowLeave','dismissTo']);assert.equal(toasts.at(-1),'Goal saved.');
  // Opened from a link there is no screen behind the form: a saved form must still close.
  slots=[];canGoBack=false;props={...props,initial:goal,contribution:true};tree=render();field(tree,'Amount saved').props.onChangeText('1');
  save(render()).props.onPress();await tick();assert.equal(backs,before);assert.deepEqual(replaced,['/savings']);
  assert.equal(shown.length,writes.length,'Every save shows the saved goals and records at once');
  // The ipon keeps its target and has no target date. A broken goal keeps the target it reached.
  slots=[];props={...props,contribution:false,initial:{id:'ipon',title:'52-week ipon',targetCentavos:6890000,kind:'ipon'}};tree=render();
  assert(!field(tree,'Target amount'),'The ipon target cannot be typed');assert(JSON.stringify(tree).includes('₱68,900'));assert(!nodes(tree).some(n=>n.type==='Chip'));
  field(tree,'Goal name').props.onChangeText('Ipon 2027');save(render()).props.onPress();await tick();
  assert.deepEqual(writes.at(-1),{id:'ipon',title:'Ipon 2027',targetCentavos:6890000},'Only its name changes');
  slots=[];props={...props,initial:{...goal,brokenOn:'2026-12-12'}};tree=render();
  assert(!field(tree,'Target amount')&&JSON.stringify(tree).includes('Open this alkansya again'));
  console.log('Savings form checks passed: amount/date validation, draft preservation, failed-save retry with stable ID, goal ID preservation and blocked controls. Native rendering not covered.');
})().catch(error => {console.error(error);process.exitCode=1;});
