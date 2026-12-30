// "Money just moved": plays once, never on another screen, and quick repeats go on from the number on screen.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const { createLoader } = require('./load-typescript.cjs');

// A very small React: enough to run hooks for one screen and redraw it until it rests.
function miniReact() {
  let screen;
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const slot = make => { const at = screen.at++; return screen.slots[at] ??= make(); };
  const effect = (run, deps) => { const s = slot(() => ({})); if (!deps || !same(s.deps, deps)) screen.effects.push(() => { s.stop?.(); s.stop = run(); }); s.deps = deps; };
  let ids = 0;
  const react = {
    memo: part => part, useEffect: effect, useLayoutEffect: effect,
    useId: () => slot(() => ({ id: `id${++ids}` })).id,
    useMemo: (make, deps) => { const s = slot(() => ({})); if (!same(s.deps, deps)) { s.value = make(); s.deps = deps; } return s.value; },
    useState: first => { const s = slot(() => ({ value: first })), own = screen; return [s.value, next => { const value = typeof next === 'function' ? next(s.value) : next; if (!Object.is(value, s.value)) { s.value = value; own.stale = true; } }]; },
    useSyncExternalStore: (subscribe, get) => { const own = screen; effect(() => subscribe(() => { own.stale = true; }), [subscribe]); return get(); },
  };
  const mount = part => {
    const own = { slots: [], effects: [], at: 0, stale: true, draws: 0 };
    own.draw = props => {
      own.props = props ?? own.props; let times = 0;
      do { assert(++times < 20, 'The screen never rests'); own.draws++; own.stale = false; own.at = 0; screen = own; own.result = part(own.props); const run = own.effects.splice(0); run.forEach(f => f()); } while (own.stale);
      return own.result;
    };
    return own;
  };
  return { react, mount };
}

const news = (react) => createLoader({ react })('src/hooks/money-moved.ts');
{
  const { react, mount } = miniReact(), store = news(react);
  const { moneyMoved, screenShown, useMoneyMoved } = store;
  const overview = mount(({ focused }) => useMoneyMoved(focused)), wallets = mount(({ focused }) => useMoneyMoved(focused));
  screenShown('/'); overview.draw({ focused: true }); wallets.draw({ focused: false });
  assert.deepEqual(overview.result, { waiting: null, playing: null }, 'Nothing plays when a screen opens');

  // Form, confirm, back to Overview.
  screenShown('/entry'); overview.draw({ focused: false });
  moneyMoved('expense', 1000, 750);
  assert.deepEqual(overview.draw(), { waiting: 1000, playing: null }, 'The old total stays until the pocket is seen');
  screenShown('/'); overview.draw({ focused: true });
  const played = overview.result.playing;
  assert.equal(played.kind, 'expense'); assert.equal(played.before, 1000); assert.equal(played.after, 750); assert.equal(overview.result.waiting, null);
  // Once: not on Wallets, and not again after coming back.
  screenShown('/wallets'); overview.draw({ focused: false }); wallets.draw({ focused: true });
  assert.equal(wallets.result.playing, null);
  screenShown('/'); wallets.draw({ focused: false }); assert.equal(overview.draw({ focused: true }).playing, played, 'The same object, so it is not played twice');

  // Landing on another screen drops it.
  screenShown('/entry'); overview.draw({ focused: false }); moneyMoved('income', 750, 900);
  screenShown('/activity'); assert.equal(overview.draw().waiting, null);
  screenShown('/'); assert.equal(overview.draw({ focused: true }).playing, played);

  // Overview was reading its records and could not play it: Wallets does not play it later.
  screenShown('/entry'); overview.draw({ focused: false }); moneyMoved('income', 900, 1000); screenShown('/'); screenShown('/wallets');
  assert.deepEqual(wallets.draw({ focused: true }), { waiting: null, playing: null });
  screenShown('/'); wallets.draw({ focused: false });
  moneyMoved('expense', 1000, 990); // quick add on a pocket screen that cannot play
  screenShown('/wallets'); assert.equal(wallets.draw({ focused: true }).playing, null);

  // Quick add on the screen itself plays without leaving it. Each one is a new move.
  screenShown('/'); wallets.draw({ focused: false }); overview.draw({ focused: true });
  moneyMoved('expense', 1000, 987); const first = overview.draw().playing;
  moneyMoved('expense', 987, 974); const second = overview.draw().playing;
  assert.notEqual(first.id, second.id); assert.equal(second.after, 974);

  // A wallet outside Total Budget changes nothing on the pocket.
  moneyMoved('expense', 974, 974); assert.equal(overview.draw().playing, second);
  // Two saves before the pocket is seen: one move, from the number still on screen.
  screenShown('/entry'); overview.draw({ focused: false }); moneyMoved('expense', 974, 900); moneyMoved('expense', 900, 800);
  screenShown('/'); overview.draw({ focused: true }); assert.equal(overview.result.playing.before, 974); assert.equal(overview.result.playing.after, 800);
  // A form that was cancelled or a save that failed never calls moneyMoved; Undo takes waiting news back.
  screenShown('/entry'); overview.draw({ focused: false }); moneyMoved('expense', 800, 700); store.dropMoneyMove();
  screenShown('/'); assert.equal(overview.draw({ focused: true }).playing.after, 800);
}

// The counting amount.
function counter({ still = false } = {}) {
  const { react, mount } = miniReact(), motion = [];
  let hidden = false;
  const shared = value => ({ value, get() { return this.value; }, set(next) { if (next?.timing) motion.push({ from: this.value, ...next }); else { this.value = next; motion.push({ jump: next }); } } });
  const mocks = {
    react, 'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) },
    'react-native': { Text: 'Text', TextInput: 'TextInput', View: 'View', StyleSheet: { create: s => s, absoluteFill: {} }, useWindowDimensions: () => ({ fontScale: 1 }) },
    'react-native-reanimated': { default: { createAnimatedComponent: part => part }, useAnimatedProps: f => f(), useAnimatedStyle: f => f(), useReducedMotion: () => still, withTiming: (to, how, end) => ({ timing: how, to, end }),
      useSharedValue: value => { const [own] = react.useState(shared(value)); return own; } },
    'react-native-worklets': { scheduleOnRN: (run, ...values) => run(...values) },
    '../constants/motion': { Motion: { count: 'count' } }, '../lib/money': createLoader()('src/lib/money.ts'),
    '../hooks/money-privacy': { HIDDEN_AMOUNT: '₱••••', HIDDEN_LABEL: 'Amounts hidden', useMoneyHidden: () => hidden },
  };
  const module_ = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${ts.transpileModule(fs.readFileSync('src/components/money-text.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText}})`)(name => mocks[name] ? { __esModule: true, ...mocks[name] } : require(name), module_, module_.exports);
  const { MoneyText, amountFont } = module_.exports, base = { font: amountFont('stitched'), color: '#000000', size: 42, centsSize: 28 };
  const screen = mount(props => MoneyText({ ...base, hidden, ...props }));
  const said = () => screen.result.props.accessibilityLabel, counting = () => !!screen.result.props.children[1];
  return { screen, motion, said, counting, hide: value => { hidden = value; } };
}
const none = { waiting: null, playing: null }, move = (id, before, after) => ({ waiting: null, playing: { id, kind: 'expense', before, after } });
{
  const { screen, said, hide } = counter();
  screen.draw({ centavos: 9007199254891047n });
  assert.equal(said(), '₱90,071,992,548,910.47');
  hide(true); screen.draw(); assert.equal(said(), 'Amounts hidden');
}
{
  const { screen, motion, said, counting, hide } = counter();
  // Already played before this amount appeared.
  screen.draw({ centavos: 1000, moved: move(4, 2000, 1000) }); assert(!counting()); assert.equal(motion.length, 0);
  // A change without news (a transfer, an edit, a delete) shows at once.
  screen.draw({ centavos: 5000, moved: move(4, 2000, 1000) }); assert(!counting()); assert.equal(said(), '₱50.00');

  screen.draw({ centavos: 4000, moved: move(5, 5000, 4000) });
  assert(counting()); assert.deepEqual(motion.map(m => m.jump ?? m.to), [5000, 4000]); assert.equal(said(), '₱40.00', 'The screen reader hears the final amount only');
  const draws = screen.draws; const drawing = screen.result;
  screen.draw(); assert.equal(screen.draws, draws + 1); assert.equal(motion.length, 2, 'A redraw does not restart the count'); assert(drawing);
  // Quick repeat: no jump, so it goes on from the number on screen; the first end is ignored.
  screen.draw({ centavos: 3000, moved: move(6, 4000, 3000) });
  assert.equal(motion.length, 3); assert.equal(motion[2].to, 3000); motion[1].end(true); screen.draw(); assert(counting());
  // The background check finds another total while it counts: it ends on that one.
  screen.draw({ centavos: 2900, moved: move(6, 4000, 3000) }); assert.equal(motion[3].to, 2900); assert.equal(said(), '₱29.00');
  motion[3].end(true); screen.draw(); assert(!counting()); assert.equal(said(), '₱29.00');
  // The news may arrive before the new records are drawn.
  screen.draw({ centavos: 2900, moved: move(7, 2900, 2000) }); assert.equal(motion.at(-1).to, 2000);
  const before = motion.length; screen.draw({ centavos: 2000, moved: move(7, 2900, 2000) }); assert.equal(motion.length, before);
  // Hidden in the middle of a count: it stops, and shows the exact amount later.
  hide(true); screen.draw(); assert(!counting()); assert.equal(said(), 'Amounts hidden');
  screen.draw({ centavos: 1500, moved: move(8, 2000, 1500) }); assert(!counting()); assert.equal(motion.length, before);
  hide(false); screen.draw(); assert(!counting(), 'A move made while hidden is not played later'); assert.equal(said(), '₱15.00');
}
{
  const { screen, motion, said, counting } = counter({ still: true });
  screen.draw({ centavos: 5000, moved: none }); screen.draw({ centavos: 4000, moved: move(1, 5000, 4000) });
  assert(!counting()); assert.equal(motion.length, 0); assert.equal(said(), '₱40.00', 'Reduce Motion shows the result at once');
}
console.log('Money moved checks passed: played once, dropped elsewhere, quick repeats, hidden and Reduce Motion.');
