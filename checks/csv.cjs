// The spreadsheet has every record, exact amounts, and no cell that a spreadsheet would run.
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');
const { ledgerToCsv } = createLoader()('src/lib/csv.ts');
const data = {
  wallets: [{ id: 'cash', name: 'Cash' }, { id: 'bank', name: 'Bank, "A"' }],
  transactions: [
    { id: '1', type: 'expense', amountCentavos: 1205, category: 'Food', date: '2026-12-03', paymentMethod: 'x', note: '=HYPERLINK("a")', walletId: 'cash' },
    { id: '2', type: 'income', amountCentavos: 9007199254740991, category: 'Salary', date: '2026-12-01', paymentMethod: 'Old wallet', walletId: null },
    { id: '3', type: 'expense', amountCentavos: 5, category: 'Piña', date: '2026-12-02', paymentMethod: 'x', note: 'two\nlines', walletId: 'cash' },
  ],
  transfers: [{ id: 't', fromWalletId: 'cash', toWalletId: 'bank', amountCentavos: 10000, date: '2026-12-04', note: '' }],
  changes: [{ id: 'c', walletId: 'cash', kind: 'adjustment', deltaCentavos: -250, date: '2026-12-05', reason: 'Lost', targetCentavos: null }],
};
const csv = ledgerToCsv(data);
assert(csv.startsWith('\uFEFFDate,Time,Type,Category,Note,Wallet,To wallet,Amount\r\n'));
const rows = csv.slice(1).trimEnd().split('\r\n').slice(1);
assert.equal(rows.length, 5); assert.deepEqual(rows.map(row => row.slice(0, 10)), ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
assert(rows[0].endsWith('"Old wallet","",90071992547409.91'), 'To the last centavo'); assert(rows[1].includes('"two\nlines"') && rows[1].endsWith(',-0.05'));
assert(rows[2].includes(`"'=HYPERLINK(""a"")"`) && rows[2].endsWith(',-12.05'), 'A note never runs as a formula');
assert(rows[3].includes('"Cash","Bank, ""A""",100.00')); assert(rows[4].includes('"Adjustment"') && rows[4].endsWith(',-2.50'));
console.log('csv ok');
