const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const load = require('./load-typescript.cjs').createLoader();
const { adjustmentPreview, balanceEffectsSignature } = load('src/lib/editing.ts');
const { deriveBalances } = load('src/lib/ledger.ts');
let slots = [], cursor = 0, saveError = '', busy = false, reloads = 0, writes = 0;
const starting = { wallets: [{ id: 'cash', name: 'Cash', included: true, hidden: false }], transactions: [], transfers: [], changes: [{ id: 'opening', walletId: 'cash', kind: 'opening', deltaCentavos: 100000, date: '2026-11-13', reason: 'Starting balance', targetCentavos: null }] };
let displayed = starting, current = starting;
let saveExpected = false, exits = [], dirty = null;
const jsx = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
const mocks = {
  react: { useCallback: fn => fn, useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; } },
  '../components/flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'react/jsx-runtime': jsx,
  'react-native': { Text: 'Text', View: 'View', BackHandler: { addEventListener: () => ({ remove() {} }) } },
  'expo-router': { useRouter:()=>({ back: () => { if (!saveExpected) assert.fail('A rejected adjustment must not navigate away'); exits.push('back'); } }), useFocusEffect() {}, useLocalSearchParams: () => ({ wallet: 'cash' }) },
  '../components/saved-toast': { showSavedMessage: text => exits.push('toast:' + text) },
  '../hooks/use-discard-guard': { useDiscardGuard: (value, options) => { dirty = value; assert.equal(options.busy, busy, 'The guard knows when a save is running'); return { discardPopup: null, allowLeave: () => exits.push('allowLeave') }; } },
  '../components/centered-popup': { CenteredPopup: 'Popup' },
  '../components/bulsa-screen': { BulsaScreen: 'Screen' },
  '../components/screen-top': { ScreenTop: 'ScreenTop' }, '../components/bulsa-button': { BulsaButton: 'Button' },
  '../components/bulsa-form': { BackButton: 'Back', Field: 'Field', ReadState: 'ReadState', useUI: () => ({}) },
  '../components/bulsa-symbol': { BulsaSymbol: 'Symbol' },
  '../components/bulsa-ui': { AmountCard: 'AmountCard', ChangeAmounts: 'Change', Chip: 'Chip', IconTile: 'IconTile', InfoHint: 'Hint', Icons: new Proxy({}, { get: (_, k) => ({ android: String(k) }) }), walletIdIcon: () => ({ android: 'wallet' }) },
  '../hooks/use-bulsa-theme': { useBulsaTheme: () => ({ colors: { warning: 'w', income: 'i', text: 't', muted: 'm', track: 'k', surface: 's' } }) ,useBulsaLook:() => ({ colors: { warning: 'w', income: 'i', text: 't', muted: 'm', track: 'k', surface: 's' } }) },
  '../hooks/use-ledger': {
    useLedger: () => ({ data: displayed, balances: deriveBalances(displayed), loading: false, error: '', reload: async () => { reloads++; displayed = current; } }),
    useSaveAction: () => ({ busy, error: saveError, run: async work => { try { await work(); return true; } catch (cause) { saveError = cause.message; return false; } } }),
  },
  '../storage/wallets': { adjustWallet: async proposal => {
    const fresh = adjustmentPreview(current, proposal.walletId, proposal.targetCentavos);
    if (balanceEffectsSignature(fresh) !== proposal.expectedPreviewSignature) throw Error('Your balances changed. Refresh and review this adjustment again.');
    writes++;
  } },
};
for (const name of ['editing', 'form-money', 'money', 'validation']) mocks[`../lib/${name}`] = load(`src/lib/${name}.ts`);
const moduleObject = { exports: {} };
const code = ts.transpileModule(fs.readFileSync('src/app/adjust-balance.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
vm.runInThisContext('(function(require,module,exports){' + code + '})')(name => { assert(name in mocks, name); return mocks[name]; }, moduleObject, moduleObject.exports);
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(tree.props?.children), ...nodes(tree.props?.footer)] : [];
const changes = tree => nodes(tree).filter(n => n.type === 'Change').map(n => `${n.props.before} → ${n.props.after}`);
const amount = tree => nodes(tree).find(n => n.type === 'AmountCard' && n.props.label === 'Actual balance');
const chip = (tree, label) => nodes(tree).find(n => n.type === 'Chip' && n.props.label === label);
const render = () => { cursor = 0; return moduleObject.exports.default(); };
const button = (tree, title) => nodes(tree).find(n => n.type === 'Button' && n.props.title === title);
const popup = tree => nodes(tree).find(n => n.type === 'Popup');
const text = tree => nodes(tree).filter(n => n.type === 'Text').map(n => [].concat(n.props.children).join('')).join('\n');
const tick = () => new Promise(resolve => setImmediate(resolve));
(async () => {
  let tree = render();
  assert.equal(chip(tree, 'Counted my cash').props.selected, true, 'Counted my cash is picked by default');
  assert.equal(dirty, false, 'An untouched adjustment leaves without asking');
  amount(tree).props.onChangeText('950'); tree = render();
  assert.equal(dirty, true, 'A typed balance asks before it is discarded');
  assert(text(amount(tree).props.footer).includes('₱50.00 less than recorded'), 'Live difference under the amount');
  // Other needs a typed reason before review.
  chip(tree, 'Other').props.onPress(); tree = render(); button(tree, 'Review Adjustment').props.onPress(); tree = render();
  assert.equal(popup(tree), undefined, 'Other without text does not open the review');
  assert.equal(nodes(tree).find(n => n.type === 'Field' && n.props.label === 'Other reason').props.issue, 'Type a reason.');
  chip(tree, 'Counted my cash').props.onPress(); tree = render();
  button(tree, 'Review Adjustment').props.onPress(); tree = render();
  assert(changes(popup(tree)).includes('₱1,000.00 → ₱950.00'), 'Total Budget before → after');
  assert(text(popup(tree)).includes('Counted my cash · Cash · Today'), 'Reason, wallet and day sum up the review');
  current = { ...starting, wallets: starting.wallets.map(w => ({ ...w, included: false })) };
  button(popup(tree), 'Confirm Adjustment').props.onPress(); await tick(); tree = render();
  assert.equal(writes, 0, 'Rejected preview must not save');
  assert(text(popup(tree)).includes('Your balances changed'));
  const refresh = button(popup(tree), 'Refresh Balance');
  assert(refresh, 'Refresh must be reachable inside the modal, not behind its backdrop');
  busy = true; assert.equal(button(popup(render()), 'Refresh Balance').props.disabled, true); busy = false;
  refresh.props.onPress(); await tick(); tree = render();
  assert.equal(popup(tree), undefined, 'Refresh closes the obsolete review');
  assert.equal(reloads, 1);
  assert.equal(amount(tree).props.value, '950', 'Keep the target draft');
  assert.equal(chip(tree, 'Counted my cash').props.selected, true, 'Keep the reason');
  button(tree, 'Review Adjustment').props.onPress(); tree = render();
  assert(changes(popup(tree)).includes('₱0.00 → ₱0.00'), 'New review must derive real fresh excluded-wallet effects');
  assert(changes(popup(tree)).includes('₱1,000.00 → ₱950.00'), 'Wallet before → after');
  assert.equal(writes, 0);
  assert.deepEqual(exits, [], 'A rejected adjustment never shows a saved message');
  // The fresh review saves, then allows leaving, says so and goes back to the wallet.
  saveExpected = true; saveError = '';
  button(popup(tree), 'Confirm Adjustment').props.onPress(); await tick();
  assert.equal(writes, 1);
  assert.deepEqual(exits, ['allowLeave', 'toast:Balance adjusted.', 'back']);
  console.log('Adjustment refresh UI passed: rejected approval, in-popup refresh, saving lock, reload, retained draft, fresh money figures, discard guard and saved message. Native rendering not covered.');
})().catch(error => { console.error(error); process.exitCode = 1; });
