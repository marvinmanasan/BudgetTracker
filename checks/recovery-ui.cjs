const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
let cleanups=0,slots=[],cursor=0,focus,selectedExports=[],restoreFails=true,navigation=[];
const snapshots={old:{createdAt:'2026-11-26T00:00:00.000Z',tables:{},id:'A'},new:{createdAt:'2026-11-27T00:00:00.000Z',tables:{},id:'B'}};
let locked=null,newest='old';const prefs=[],saved={};
const react={useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useRef(v){const i=cursor++;if(!(i in slots))slots[i]={current:v};return slots[i];},useCallback:f=>f};
const mocks={react,'../components/flow-parts':{raised:()=>({}),RealMoney:'RealMoney',ReviewAmount:'ReviewAmount',Divider:'Divider',signOf:value=>value<0?'−':value>0?'+':undefined},'react/jsx-runtime':{jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})},'react-native':{Platform:{OS:'android'},Text:'Text',View:'View',BackHandler:{addEventListener:()=>({remove(){}})}},'expo-router':{useRouter:()=>({replace(){}}),useFocusEffect:f=>focus=f},
 '../components/bulsa-form':{BackButton:'Back',Field:'Field',useUI:()=>({})},'../components/bulsa-button':{BulsaButton:'Button'},'../components/bulsa-screen':{BulsaScreen:'Screen'},'../components/bulsa-symbol':{BulsaSymbol:'Icon'},'../components/bulsa-ui':{ChangeAmounts:'Change',IconTile:'IconTile',Icons:{},friendlyDate:v=>v},'../components/screen-top':{ScreenTop:'ScreenTop'},'../components/centered-popup':{CenteredPopup:'Popup'},'../hooks/use-bulsa-theme':{useBulsaTheme:()=>({colors:{},preferences:saved,save:async patch=>{prefs.push(patch);return true;}}),useBulsaLook:()=>({colors:{},save:async patch=>{prefs.push(patch);return true;}})},'../hooks/use-responsive':{useResponsive:()=>({fontScale:1,width:411,compact:false})},
 '../hooks/use-safe-router':{useSafeRouter:()=>({replace:r=>navigation.push(['replace',r]),push:r=>navigation.push(['push',r]),goToTab:r=>navigation.push(['tab',r])})},
 '../hooks/shared-store':{refreshAllSharedData:async()=>{}},'../hooks/use-transaction-undo':{useTransactionUndo:()=>({record:null,busy:false,snapshot:()=>({record:null,busy:false})})},'../lib/display-date':{displayDate:v=>v},'../lib/validation':{localDate:()=>'2026-12-24'},'../lib/backup-reminder':require('./load-typescript.cjs').createLoader()('src/lib/backup-reminder.ts'),'../lib/csv': { ledgerToCsv: () => '' }, '../storage/wallets': { getLedger: async () => ({}) }, '../lib/backup':{backupCounts:()=>[]},
 '../services/backup-files':{savesToFolder:false,pickFinancialBackup:async()=>snapshots.old,saveFinancialBackup:async()=>true,shareFinancialBackup:async copy=>selectedExports.push(copy.id)},
 '../services/app-lock':{whenRecordsShown:()=>locked??Promise.resolve()},
 '../services/restore-safety':{KEPT_SAFETY_COPIES:3,deleteOldSafetyCopies:async()=>{cleanups++;throw Error('cleanup failed');},findRestoreSafetyCopy:async before=>{const uri=before==='new'?'old':before==='old'?null:newest;return uri?{uri,createdAt:snapshots[uri].createdAt}:null;},readRestoreSafetyCopy:async uri=>snapshots[uri],saveRestoreSafetyCopy:async()=>{newest='new';return 'new'}},
 '../storage/backup':{createFinancialBackup:async()=>snapshots.new,financialSignature:()=> 'current',restoreFinancialBackup:async()=>{if(restoreFails)throw Error('injected database failure');}},
};
const mod={exports:{}};const js=ts.transpileModule(fs.readFileSync('src/app/backup.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInThisContext('(function(require,module,exports){'+js+'})')(name=>{assert(name in mocks,name);return mocks[name]},mod,mod.exports);
const render=()=>{cursor=0;return mod.exports.default()};const nodes=t=>Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children),...nodes(t.props?.footer)]:[];const button=(t,title)=>nodes(t).find(n=>n.props?.title===title);const flush=()=>new Promise(r=>setImmediate(r));
async function click(title){const b=button(render(),title);assert(b,title);assert(!b.props.disabled,title+' is enabled');b.props.onPress();await flush();}
(async()=>{
 render();focus();await flush();
 assert(nodes(render()).some(n=>JSON.stringify(n.props?.children ?? null).includes('2026-11-26')&&JSON.stringify(n.props?.children ?? null).includes('00:00:00')),'Selected recovery copy has a persistent timestamp');
 await click('Export Previous Records');assert.deepEqual(selectedExports,['A']);
 await click('Choose Backup to Restore');assert.equal(nodes(render()).find(n=>n.type==='Popup').props.plain,true,'Review Replacement is a plain popup');assert.equal(button(render(),'Replace Financial Records').props.disabled,true,'Restore stays locked until RESTORE is typed');const confirm=nodes(render()).find(n=>n.props?.label==='Type RESTORE to Confirm');confirm.props.onChangeText('RESTORE');
 await click('Replace Financial Records');assert(nodes(render()).some(n=>n.props?.children==='injected database failure'));
 // A result at the end of the screen scrolls into view when it appears.
 let ends=0;render().props.scrollRef.current={scrollToEnd(){ends++;}};
 await click('Cancel Restore');nodes(render()).find(n=>n.props?.onLayout).props.onLayout();assert.equal(ends,1,'The error is brought into view');
 await click('Older Recovery Copy');await click('Newest Recovery Copy');nodes(render()).find(n=>n.props?.onLayout).props.onLayout();assert.equal(ends,2,'So is a message');
 assert.equal(cleanups,0,'A failed restore deletes no older copy');
 await click('Older Recovery Copy');await click('Export Previous Records');assert.deepEqual(selectedExports,['A','A'],'Earlier successful-restore snapshot remains reachable after a failed attempt');
 await click('Older Recovery Copy');assert(nodes(render()).some(n=>n.props?.children==='There are no earlier recovery copies.'));
 await click('Newest Recovery Copy');await click('Export Previous Records');assert.equal(selectedExports.at(-1),'B');
 assert(!button(render(),'Return Home'),'Return Home appears only after a successful restore');
 // Successful restore: Return Home closes Backup and Settings back to the existing Overview tab, so Back from Home exits.
 restoreFails=false;await click('Choose Backup to Restore');nodes(render()).find(n=>n.props?.label==='Type RESTORE to Confirm').props.onChangeText('RESTORE');
 await click('Replace Financial Records');assert(nodes(render()).some(n=>n.props?.children==='Financial records restored.'),'A cleanup problem never looks like a failed restore');assert.equal(cleanups,1,'Old copies are cleaned up after a restore that worked');
 await click('Return Home');assert.deepEqual(navigation,[['tab','/']],'Return Home goes back to Overview instead of replacing Backup with a second Home');
 // The file picker can bring up App Lock. The review waits, because it would open on top of the lock.
 let unlock;locked=new Promise(resolve=>{unlock=resolve;});await click('Choose Backup to Restore');assert(!nodes(render()).some(n=>n.type==='Popup'),'No review over the lock');
 unlock();await flush();assert(nodes(render()).some(n=>n.type==='Popup'),'The review opens after unlocking');locked=null;button(render(),'Cancel Restore').props.onPress();
 // Saving records the date. Sharing cannot be confirmed, so it only delays the reminder.
 await click('Save Backup to Device');assert.deepEqual(prefs,[{lastBackupDate:'2026-12-24'}]);
 assert(JSON.stringify(nodes(render())).includes('None saved yet'));saved.lastBackupDate='2026-12-20';assert(JSON.stringify(nodes(render())).includes('2026-12-20'),'The last backup is shown');
 await click('Share Backup');assert.deepEqual(prefs[1],{backupReminderAfter:'2026-12-31'});
 console.log('Recovery UI passed: failed restore error, older/newest selection, export targets and end-of-history retention.');
})().catch(e=>{console.error(e);process.exitCode=1});
