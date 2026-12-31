// Wallet details: every rename error shows inside the popup, and Cash has no rename button.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const { createLoader } = require('./load-typescript.cjs');
const load = createLoader(), jsx = (type, props) => ({ type, props });
let slots = [], cursor = 0, id = 'wallet-gcash', error = '';
const wallet = (walletId, name) => ({ id: walletId, name, included: true, hidden: false, configured: true, balanceCentavos: 0 });
const mocks = {
  react: { useState(value) { const at = cursor++; if (!(at in slots)) slots[at] = value; return [slots[at], next => { slots[at] = next; }]; } },
  '../../components/flow-parts': {raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},
  'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
  '../../components/bulsa-switch': { BulsaSwitch: 'Switch' },
  'react-native': { Pressable: 'Pressable', Text: 'Text', View: 'View' },
  'expo-router': { useLocalSearchParams: () => ({ id }) },
  '../../services/feedback': { withInteractionSound: fn => fn },
  '../../hooks/use-bulsa-theme': { useBulsaTheme: () => ({ colors: {}, save: async () => true }) ,useBulsaLook:() => ({ colors: {}, save: async () => true }) },
  '../../hooks/use-ledger': {
    useLedger: () => ({ balances: { wallets: [wallet('wallet-cash', 'Cash'), wallet('wallet-gcash', 'GCash')] }, data: { changes: [], transactions: [], transfers: [] }, loading: false, error: '', reload: async () => {} }),
    useSaveAction: () => ({ busy: false, error, clearError: () => { error = ''; }, run: async work => { try { await work(); return true; } catch (cause) { error = cause.message; return false; } } }),
  },
  '../../hooks/use-responsive': { useResponsive: () => ({ width: 390, fontScale: 1 }) }, '../../hooks/use-safe-router': { useSafeRouter: () => ({}) },
  '../../components/bulsa-form': { BackButton: 'Back', Field: 'Field', ReadState: 'Read', useUI: () => ({ error: 'error-style' }) },
  '../../components/screen-top': {ScreenTop:({title,onBack,disabled,backLabel,children})=>({type:'View',props:{children:[{type:'Back',props:{title:backLabel,onPress:onBack,disabled}},{type:'Text',props:{accessibilityRole:'header',children:title}},children]}})},
  '../../components/bulsa-button': { BulsaButton: 'Button' }, '../../components/bulsa-screen': { BulsaScreen: 'Screen' }, '../../components/bulsa-symbol': { BulsaSymbol: 'Icon' },
  '../../components/bulsa-ui': { AmountCard: 'AmountCard', IconTile: 'IconTile', InfoHint: 'InfoHint', ListRow: 'ListRow', Icons: {}, walletIdIcon: () => 'icon' },
  '../../components/centered-popup': { CenteredPopup: 'Popup' }, '../../components/header-delete-button': { HeaderDeleteButton: 'Delete' }, '../../components/saved-toast': { showSavedMessage() {} },
  '../../components/low-balance': { BelowLowAmount: 'Below', LowBalance: 'LowBalance' },
  '../../lib/form-money': {}, '../../lib/money': load('src/lib/money.ts'), '../../lib/wallet-order': load('src/lib/wallet-order.ts'),
  '../../storage/wallets': { renameWallet: async (_, name) => { if (!name.trim()) throw Error('Enter a wallet name.'); if (name === 'Maya') throw Error('A wallet already uses this name.'); } },
};
const mod = { exports: {} };
const code = ts.transpileModule(fs.readFileSync('src/app/wallets/[id].tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
vm.runInThisContext('(function(require,module,exports){' + code + '})')(name => { assert(name in mocks, name); return mocks[name]; }, mod, mod.exports);
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? typeof tree.type === 'function' ? nodes(tree.type(tree.props)) : [tree, ...nodes(tree.props?.header), ...nodes(tree.props?.children), ...nodes(tree.props?.footer)] : [];
const render = () => { cursor = 0; return nodes(mod.exports.default()); };
const renameButton = () => render().find(node => node.props.accessibilityLabel === 'Rename Wallet');
const field = () => render().find(node => node.type === 'Field');
const pageErrors = () => render().filter(node => node.type === 'Text' && node.props.style === 'error-style');
const tick = () => new Promise(resolve => setImmediate(resolve));

(async () => {
  error = 'An older problem'; renameButton().props.onPress();
  assert.equal(field().props.issue, undefined, 'The popup opens without an older error');
  for (const [name, message] of [['  ', 'Enter a wallet name.'], ['Maya', 'A wallet already uses this name.']]) {
    field().props.onChangeText(name); assert.equal(field().props.issue, undefined, 'Typing clears the error');
    render().find(node => node.type === 'Button' && node.props.title === 'Save Name').props.onPress(); await tick();
    assert.equal(field().props.issue, message); assert.equal(pageErrors().length, 0, 'Not hidden behind the popup');
  }
  render().find(node => node.type === 'Button' && node.props.title === 'Cancel').props.onPress();
  assert(!field()); assert.equal(error, '');
  id = 'wallet-cash'; slots = []; assert(!renameButton(), 'Cash cannot be renamed');
  console.log('Wallet rename checks passed: errors in the popup, cleared on typing and closing, no button for Cash.');
})().catch(cause => { console.error(cause); process.exitCode = 1; });
