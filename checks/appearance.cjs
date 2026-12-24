const assert=require('node:assert/strict');
const {createLoader}=require('./load-typescript.cjs');
const load=createLoader();
const {resolveAppearance,needsIntroduction}=load('src/lib/preferences.ts');
const {LightColors,THEME_COLORS}=load('src/constants/bulsa.ts');
const {THEME_STYLES}=load('src/lib/preferences.ts');
const {displayText,liftHeading}=load('src/constants/type.ts');
assert.deepEqual(Object.keys(THEME_COLORS),[...THEME_STYLES],'Each look has its color sets');
assert.equal(resolveAppearance('light','dark'),'light');assert.equal(resolveAppearance('dark','light'),'dark');
assert.equal(resolveAppearance('system','dark'),'dark');assert.equal(resolveAppearance('system',null),'light');
const data={wallets:[],transactions:[],changes:[],transfers:[]};
assert.equal(needsIntroduction(false,data),true);assert.equal(needsIntroduction(true,data),false);
for(const kind of ['transactions','changes','transfers'])assert.equal(needsIntroduction(false,{...data,[kind]:[{}]}),false);
function luminance(hex){const values=hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255).map(n=>n<=0.04045?n/12.92:((n+0.055)/1.055)**2.4);return values[0]*.2126+values[1]*.7152+values[2]*.0722;}
function contrast(a,b){const aa=luminance(a),bb=luminance(b);return(Math.max(aa,bb)+.05)/(Math.min(aa,bb)+.05);}
for(const colors of Object.values(THEME_COLORS).flatMap(look=>[look.light,look.dark])){
  assert.deepEqual(Object.keys(colors).sort(),Object.keys(LightColors).sort());
  for(const bg of ['background','surface','soft','excluded'])for(const fg of ['text','muted','warning','income'])assert(contrast(colors[bg],colors[fg])>=4.5,`${bg}/${fg} contrast`);
  assert(contrast(colors.accent,colors.onAccent)>=4.5);assert(contrast(colors.summary,colors.onSummary)>=4.5);assert(contrast(colors.summary,colors.summaryMuted)>=4.5);assert(contrast(colors.primary,colors.onPrimary)>=4.5,'Primary button label contrast');assert(contrast(colors.selected,colors.text)>=4.5);assert(contrast(colors.soft,colors.accent)>=4.5);
}
// Titles and big amounts: the look's own font without a weight (Android would draw fake bold), or the phone's bold font.
assert.deepEqual(displayText({font:'Bitter'},36,44),{fontFamily:'Bitter',letterSpacing:-0.36,fontSize:36,lineHeight:44});
assert.deepEqual(displayText({},20,24),{fontWeight:'700',fontSize:20,lineHeight:24},'A font that could not load leaves the phone font');
assert.deepEqual(liftHeading({font:'FamiljenGrotesk'}),{position:'relative',top:-2});assert.deepEqual([liftHeading({font:'Bitter'}),liftHeading({})],[{},{}]);
// A weight beside a display style would bring the fake bold back.
for(const file of require('node:fs').readdirSync('src',{recursive:true}).filter(name=>/\.tsx?$/.test(name))){
  const source=require('node:fs').readFileSync('src/'+file,'utf8');
  assert(!/\[ui\.(title|heading|amount\w*)\b[^\n\]]*fontWeight/.test(source),file+' sets a weight on a display style');
}
console.log('Appearance checks passed: overrides, system fallback, existing-user introduction protection and readable semantic text pairs.');
