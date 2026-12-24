import { withInteractionSound } from '../services/feedback';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { monthName, shiftMonth } from '../lib/display-date';
import { useCurrentDate } from '../hooks/use-current-date';
import { BulsaButton } from './bulsa-button';
import { useUI } from './bulsa-form';

export function MonthPicker({ value, onChange, allowAll = false, compact = false, bare = false }: {value:string; onChange:(month:string)=>void; allowAll?:boolean; compact?:boolean; bare?:boolean}) {
  const ui = useUI(), current = useCurrentDate().slice(0,7), selected = value || current;
  const [choosing, setChoosing] = useState(false);
  const [year, setYear] = useState(Number(selected.slice(0,4)));
  const showThisMonth = !compact || value !== current;
  const label = value ? monthName(value) : 'All Months';
  const toggle = () => { setYear(Number(selected.slice(0,4))); setChoosing(v=>!v); };
  const chooser = choosing && <View style={{gap:12}}>
    <View style={ui.row}><BulsaButton secondary title="Previous Year" disabled={year===1} onPress={()=>setYear(y=>y-1)} /><Text style={ui.heading}>{year}</Text><BulsaButton secondary title="Next Year" disabled={year===9999} onPress={()=>setYear(y=>y+1)} /></View>
    <View style={ui.row}>{Array.from({length:12},(_,i)=>{const month=`${String(year).padStart(4,'0')}-${String(i+1).padStart(2,'0')}`; return <BulsaButton key={month} secondary={month!==value} selected={month===value} title={monthName(month).split(' ')[0]} onPress={()=>{onChange(month);setChoosing(false);}} />;})}</View>
  </View>;
  // Budgets month line (redesign): "‹ December 2026 ›" as one quiet row; the month name opens the chooser.
  if (compact) return <View style={{ gap: 8 }}>
    {/* ‹ month › never wrap apart; at large text the month name wraps between the arrows instead. */}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1, minWidth: 0 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Previous Month" disabled={selected==='0001-01'} onPress={withInteractionSound(()=>onChange(shiftMonth(selected,-1)), 'selection')}
        style={({ pressed }) => ({ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}><Text style={[ui.backLabel, { fontSize: 24 }]}>‹</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Choose Month, ${label}`} accessibilityState={{ expanded: choosing }} onPress={withInteractionSound(toggle)}
        style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', flexShrink: 1, opacity: pressed ? 0.65 : 1 })}><Text accessibilityLiveRegion="polite" style={[ui.body, { fontWeight: '600' }]}>{label}</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Next Month" disabled={selected==='9999-12'} onPress={withInteractionSound(()=>onChange(shiftMonth(selected,1)), 'selection')}
        style={({ pressed }) => ({ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}><Text style={[ui.backLabel, { fontSize: 24 }]}>›</Text></Pressable>
      </View>
      {showThisMonth && <Pressable accessibilityRole="button" accessibilityLabel="Back to This Month" onPress={withInteractionSound(()=>{onChange(current);setChoosing(false);}, 'toggle')}
        style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}><Text style={ui.backLabel}>This month</Text></Pressable>}
    </View>
    {chooser}
  </View>;
  // `bare` drops the card so the picker can sit inside another card's header.
  return <View style={bare ? { gap: 8 } : ui.card}>
    <Text style={ui.caption}>Month</Text>
    <View style={ui.row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Previous Month" disabled={selected==='0001-01'} onPress={withInteractionSound(()=>onChange(shiftMonth(selected,-1)), 'selection')} style={[ui.choice, { minWidth: 48, alignItems: 'center' }]}><Text style={[ui.backLabel, { fontSize: 24 }]}>‹</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Choose Month, ${label}`} accessibilityState={{ expanded: choosing }} onPress={withInteractionSound(toggle)} style={{ flex: 1, minWidth: 120, minHeight: 48, justifyContent: 'center' }}><Text accessibilityLiveRegion="polite" style={[ui.heading,{textAlign:'center'}]}>{label} ▾</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Next Month" disabled={selected==='9999-12'} onPress={withInteractionSound(()=>onChange(shiftMonth(selected,1)), 'selection')} style={[ui.choice, { minWidth: 48, alignItems: 'center' }]}><Text style={[ui.backLabel, { fontSize: 24 }]}>›</Text></Pressable>
    </View>
    {chooser}
    {/* Only draw the row when it has a button, so it adds no empty gap. */}
    {(showThisMonth || allowAll) && <View style={ui.row}>
      {showThisMonth && <BulsaButton secondary title="This Month" onPress={()=>{onChange(current);setChoosing(false);}} />}
      {allowAll && <BulsaButton secondary title="All Months" onPress={()=>onChange('')} />}
    </View>}
  </View>;
}
