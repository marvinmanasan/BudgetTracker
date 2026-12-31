const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createLoader } = require('./load-typescript.cjs');
async function main() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(),'bulsa-prefs-'));
  const opened = new Set(); let failWrite = false, failRead = false;
  const fresh = () => createLoader({'expo-sqlite': {openDatabaseSync: name => {const db=new DatabaseSync(path.join(folder,name));return {getFirstSync:sql=>db.prepare(sql).get()??null,closeSync:()=>db.close()};}, openDatabaseAsync: async name => {
    assert.equal(name,'settings-test.db','Settings must not open financial or personal databases');
    const db = new DatabaseSync(path.join(folder,name)); opened.add(db);
    return {
      execAsync: async sql => db.exec(sql), closeAsync: async () => {db.close();opened.delete(db);},
      getFirstAsync: async (sql,...params) => {if(failRead) throw Error('read failed');return db.prepare(sql).get(...params)??null;},
      runAsync: async (sql,...params) => {const r=db.prepare(sql).run(...params);if(failWrite)throw Error('write failed');return r;},
      withTransactionAsync: async work => {db.exec('BEGIN');try{await work();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}},
    };
  }}});
  try {
    let load=fresh(), prefs=load('src/storage/preferences.ts');
    const name='settings-test.db';
    assert.deepEqual(await prefs.getPreferences(name),{displayName:'',themeStyle:'stitched',appearance:'light',onboardingComplete:false,showMonthlyLimitOnExpense:false,sounds:true,haptics:true,soundProfile:'balanced',soundStyle:'refined',appLock:false});
    await prefs.updatePreferences({displayName:"A'; DROP TABLE preferences;--",appearance:'dark'},name);
    await Promise.all([prefs.updatePreferences({onboardingComplete:true},name),prefs.updatePreferences({displayName:'Ana'},name)]);
    assert.deepEqual(await prefs.getPreferences(name),{displayName:'Ana',themeStyle:'stitched',appearance:'dark',onboardingComplete:true,showMonthlyLimitOnExpense:false,sounds:true,haptics:true,soundProfile:'balanced',soundStyle:'refined',appLock:false});
    for(const invalid of [{hideAmounts:1},{pocketFabrics:{stitched:'silk'}},{pocketFabrics:{og:'canvas'}},{lastWrapOpened:'2026-13'},{whatsNewSeen:'yes'},{totalStyle:'purse'},{totalStyle:1},{appearance:'blue'},{themeStyle:'og'},{themeStyle:1},{displayName:'x'.repeat(61)},{onboardingComplete:1},{showMonthlyLimitOnExpense:1},{sounds:1},{haptics:'off'},{appLock:1},{lastBackupDate:'soon'},{backupReminderAfter:'2026-02-30'},{secret:'ignored?'}]) await assert.rejects(prefs.updatePreferences(invalid,name));
    failWrite=true;await assert.rejects(prefs.updatePreferences({displayName:'Lost',appearance:'light'},name),/write failed/);failWrite=false;
    assert.deepEqual(await prefs.getPreferences(name),{displayName:'Ana',themeStyle:'stitched',appearance:'dark',onboardingComplete:true,showMonthlyLimitOnExpense:false,sounds:true,haptics:true,soundProfile:'balanced',soundStyle:'refined',appLock:false});
    failRead=true;await assert.rejects(prefs.getPreferences(name),/read failed/);failRead=false;
    for(const db of opened)db.close();opened.clear();load=fresh();prefs=load('src/storage/preferences.ts');
    assert.deepEqual(await prefs.getPreferences(name),{displayName:'Ana',themeStyle:'stitched',appearance:'dark',onboardingComplete:true,showMonthlyLimitOnExpense:false,sounds:true,haptics:true,soundProfile:'balanced',soundStyle:'refined',appLock:false});
    const savedOrder = ['wallet-maya', 'wallet-gcash', 'missing'];
    await prefs.updatePreferences({walletOrder:savedOrder},name);
    for(const db of opened)db.close();opened.clear();load=fresh();prefs=load('src/storage/preferences.ts');
    const {orderWallets} = load('src/lib/wallet-order.ts');
    const wallets = ['wallet-gcash','new','wallet-cash','wallet-maya'].map(id => ({id}));
    const reopened = await prefs.getPreferences(name);
    assert.deepEqual(reopened.walletOrder,savedOrder);
    assert.deepEqual(orderWallets(wallets,reopened.walletOrder).map(w=>w.id),['wallet-cash','wallet-maya','wallet-gcash','new']);
    await prefs.updatePreferences({appearance:'system',showMonthlyLimitOnExpense:true},name);
    assert.equal((await prefs.getPreferences(name)).appearance,'system');
    assert.equal((await prefs.getPreferences(name)).showMonthlyLimitOnExpense,true);
    for(const db of opened)db.close();opened.clear();
    const legacyDb=new DatabaseSync(path.join(folder,name));
    legacyDb.prepare('UPDATE preferences SET value=? WHERE id=1').run(JSON.stringify({displayName:'Ana',appearance:'system',onboardingComplete:true,walletOrder:savedOrder}));
    legacyDb.close();load=fresh();prefs=load('src/storage/preferences.ts');
    assert.deepEqual(await prefs.getPreferences(name),{displayName:'Ana',themeStyle:'stitched',appearance:'system',onboardingComplete:true,walletOrder:savedOrder,showMonthlyLimitOnExpense:false,sounds:true,haptics:true,soundProfile:'immersive',soundStyle:'refined',appLock:false},'Old preference JSON defaults the new switch off, sound and vibration on, and preserves existing fields');
    const mutedLegacyDb = new DatabaseSync(path.join(folder, name));
    mutedLegacyDb.prepare('UPDATE preferences SET value=? WHERE id=1')
      .run(JSON.stringify({ displayName: 'Ana', appearance: 'system', sounds: false, haptics: false }));
    mutedLegacyDb.close();
    const muted = await prefs.getPreferences(name);
    assert.equal(muted.soundProfile, 'balanced');
    assert.equal(muted.sounds, false);
    assert.equal(muted.haptics, false);
    assert.equal(muted.soundStyle, 'refined', 'Saved settings without a style start on Refined');
    await prefs.updatePreferences({ soundStyle: 'classic' }, name);
    assert.equal((await fresh()('src/storage/preferences.ts').getPreferences(name)).soundStyle, 'classic', 'Classic persists after restart');
    await assert.rejects(prefs.updatePreferences({ soundStyle: 'loud' }, name), /Invalid sound style/);
    assert.equal(muted.themeStyle, 'stitched', 'Settings saved before the looks start on Stitched leather');
    await prefs.updatePreferences({ themeStyle: 'denim' }, name);
    assert.equal((await fresh()('src/storage/preferences.ts').getPreferences(name)).themeStyle, 'denim', 'Denim persists after restart');
    await prefs.updatePreferences({ themeStyle: 'capiz', pocketFabrics: { capiz: 'banig' } }, name);
    assert.equal((await fresh()('src/storage/preferences.ts').getPreferences(name)).themeStyle, 'capiz', 'Capiz persists after restart');
    await prefs.updatePreferences({ themeStyle: 'denim', pocketFabrics: {} }, name);
    await assert.rejects(prefs.updatePreferences({ themeStyle: 'silk' }, name), { message: 'Choose Leather, Denim or Capiz.' });
    await prefs.updatePreferences({ soundProfile: 'minimal' }, name);
    assert.equal((await fresh()('src/storage/preferences.ts').getPreferences(name)).soundProfile, 'minimal');
    await prefs.updatePreferences({showMonthlyLimitOnExpense:true},name);
    assert.equal((await prefs.getPreferences(name)).showMonthlyLimitOnExpense,true,'The visibility switch persists independently');
    await prefs.updatePreferences({sounds:false,haptics:false},name);
    const quiet=await prefs.getPreferences(name);
    assert.equal(quiet.sounds,false,'Sounds off persists');assert.equal(quiet.haptics,false,'Vibration off persists');assert.equal(quiet.showMonthlyLimitOnExpense,true,'Other settings are kept');
    await prefs.updatePreferences({appLock:true,lastBackupDate:'2026-12-01'},name);
    const locked=await fresh()('src/storage/preferences.ts').getPreferences(name);
    assert.equal(locked.appLock,true,'App Lock persists after restart');assert.equal(locked.lastBackupDate,'2026-12-01');
    // One unreadable setting falls back to its default; the others stay, and App Lock stays locked.
    const damage=async value=>{const raw=new DatabaseSync(path.join(folder,name));raw.prepare('UPDATE preferences SET value=? WHERE id=1').run(value);raw.close();return fresh()('src/storage/preferences.ts').getPreferences(name);};
    const repaired=await damage(JSON.stringify({displayName:'Ana',appearance:'blue',onboardingComplete:true,showMonthlyLimitOnExpense:'yes',sounds:1,haptics:false,soundProfile:'loud',soundStyle:7,appLock:'on',walletOrder:['a','a'],lastExpenseWalletId:5,lastBackupDate:'soon'}));
    assert.deepEqual(repaired,{displayName:'Ana',themeStyle:'stitched',appearance:'light',onboardingComplete:true,showMonthlyLimitOnExpense:false,sounds:true,haptics:false,soundProfile:'balanced',soundStyle:'refined',appLock:true});
    const badLook=await damage(JSON.stringify({displayName:'Ana',appearance:'dark',themeStyle:'og'}));
    assert.deepEqual([badLook.themeStyle,badLook.appearance,badLook.displayName],['stitched','dark','Ana'],'An unknown look falls back alone');
    assert.equal((await damage(JSON.stringify({displayName:'x'.repeat(61),appearance:'dark'}))).displayName,'');
    assert.equal((await damage(JSON.stringify({appLock:null}))).appLock,true,'An unreadable App Lock never opens the records');
    // Total Budget on a card survives a restart. An unreadable choice falls back to the pocket alone.
    await prefs.updatePreferences({totalStyle:'card'},name);assert.equal((await fresh()('src/storage/preferences.ts').getPreferences(name)).totalStyle,'card');
    const badTotal=await damage(JSON.stringify({displayName:'Ana',themeStyle:'denim',totalStyle:'purse',hideAmounts:true}));
    assert.deepEqual([badTotal.totalStyle,badTotal.themeStyle,badTotal.hideAmounts],[undefined,'denim',true]);
    // Settings of 3.1.1 open unchanged, and Total Budget stays in the pocket.
    const before={displayName:'Ana',themeStyle:'denim',appearance:'dark',onboardingComplete:true,showMonthlyLimitOnExpense:true,sounds:true,haptics:false,soundProfile:'minimal',soundStyle:'classic',appLock:false,hideAmounts:true,pocketFabrics:{denim:'banig'},whatsNewSeen:true};
    assert.deepEqual(await damage(JSON.stringify(before)),before);
    // The first frame reads the look at once. Anything unreadable gives nothing, and nothing is written.
    const {readLookNow}=fresh()('src/storage/preferences.ts');
    assert.equal(readLookNow('never-opened.db'),null);
    await damage(JSON.stringify({appearance:'dark',themeStyle:'denim',displayName:'Ana'}));assert.deepEqual(readLookNow(name),{appearance:'dark',themeStyle:'denim'});
    await damage(JSON.stringify({appearance:'blue',themeStyle:'denim'}));assert.deepEqual(readLookNow(name),{appearance:'light',themeStyle:'denim'});
    await assert.rejects(damage('{broken'));assert.equal(readLookNow(name),null);
    await assert.rejects(damage('{broken'));await assert.rejects(damage('[]'),/Could not read saved settings/);
    console.log('Preferences SQLite checks passed: defaults, legacy JSON compatibility, independent database, validation, bound values, concurrent patches, rollback/read errors and reopen.');
  } finally {for(const db of opened)db.close();fs.rmSync(folder,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
