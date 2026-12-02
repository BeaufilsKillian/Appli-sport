import React, { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { fetchOverview } from './db';
import { buildStatisticsExcel } from './statisticsExcel';
import { shareExcel } from './shareExcel';

function ExportAction({label,onPress,primary,busy,color,accent}:{label:string;onPress:()=>void;primary:boolean;busy:boolean;color:string;accent:string}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={onPress}
    style={{ backgroundColor: primary ? accent : 'transparent', borderColor: accent, borderWidth: 1, borderRadius: 12, padding: 13, alignItems: 'center', opacity: busy ? .6 : 1 }}>
    <Text style={{ color: primary ? '#FFFFFF' : color, fontWeight: '700' }}>{label}</Text>
  </Pressable>;
}

export function StatisticsExport({ db, color, muted, accent }: { db: SQLiteDatabase; color: string; muted: string; accent: string }) {
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<{ name: string; content: Uint8Array<ArrayBuffer> } | null>(null);
  const [message, setMessage] = useState('');
  const working = useRef(false);
  async function prepare() {
    if (working.current) return;
    working.current = true; setBusy(true); setMessage(''); setReady(null);
    try {
      await new Promise(resolve => setTimeout(resolve, 0));
      let snapshot: Awaited<ReturnType<typeof fetchOverview>> | undefined;
      await db.withExclusiveTransactionAsync(async txn => { snapshot = await fetchOverview(txn); });
      if (!snapshot) throw new Error('Impossible de lire les statistiques.');
      const now = new Date(), content = buildStatisticsExcel(snapshot, now.getTime());
      const stamp = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
      setReady({ name: `training-programme-statistiques-${stamp}.xlsx`, content });
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Export impossible. Réessaie.'); }
    finally { working.current = false; setBusy(false); }
  }
  async function save() {
    if (!ready || working.current) return;
    working.current = true; setBusy(true); setMessage('');
    try { await shareExcel(ready.name, ready.content); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Enregistrement impossible. Réessaie.'); }
    finally { working.current = false; setBusy(false); }
  }
  return <View style={{ gap: 8, marginBottom: 18 }}>
    <ExportAction label={busy ? 'Un instant…' : 'Exporter Excel'} onPress={() => { void prepare(); }} primary={!ready} busy={busy} color={color} accent={accent}/>
    {ready && <>
      <Text style={{ color: muted, fontSize: 12 }}>Fichier prêt · séances et exercices actuels.</Text>
      <ExportAction label="Enregistrer ou partager" onPress={() => { void save(); }} primary busy={busy} color={color} accent={accent}/>
    </>}
    {message ? <Text accessibilityRole="alert" style={{ color }}>{message}</Text> : null}
  </View>;
}
