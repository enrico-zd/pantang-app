import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, space } from '@/constants/theme';
import { DAY_INITIALS } from '@/lib/dates';
import type { AbstinenceDraft, ProofType } from '@/lib/types';

import { Body, Button, Card, Chip, Field, Heading, Row } from './ui';

interface Template {
  label: string;
  draft: Partial<AbstinenceDraft>;
}

const TEMPLATES: Template[] = [
  { label: 'Pesan makanan online', draft: { title: 'Pesan makanan online', type: 'limit', limit_value: 1, unit: 'kali', proof_type: 'photo' } },
  { label: 'Main game', draft: { title: 'Main game', type: 'limit', limit_value: 2, unit: 'jam', proof_type: 'screenshot' } },
  { label: 'Scroll media sosial', draft: { title: 'Scroll media sosial', type: 'limit', limit_value: 1, unit: 'jam', proof_type: 'screenshot' } },
  { label: 'Begadang lewat jam 12', draft: { title: 'Begadang lewat jam 12 malam', type: 'total', proof_type: 'none' } },
  { label: 'Minuman manis', draft: { title: 'Jajan minuman manis', type: 'total', proof_type: 'photo' } },
];

const UNITS = ['jam', 'kali', 'porsi'];

const PROOFS: { value: ProofType; label: string }[] = [
  { value: 'none', label: 'Check-in saja' },
  { value: 'photo', label: 'Foto' },
  { value: 'screenshot', label: 'Screenshot screen time' },
];

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export function PantanganForm({
  onSubmit,
  onCancel,
  submitLabel = 'Tambah pantangan',
}: {
  onSubmit: (draft: AbstinenceDraft) => void | Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
}) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'total' | 'limit'>('total');
  const [limit, setLimit] = useState('');
  const [unit, setUnit] = useState('jam');
  const [whenTempted, setWhenTempted] = useState('');
  const [thenAction, setThenAction] = useState('');
  const [proof, setProof] = useState<ProofType>('none');
  const [days, setDays] = useState<number[]>(ALL_DAYS);
  const [error, setError] = useState<string | null>(null);

  const applyTemplate = (t: Template) => {
    setTitle(t.draft.title ?? '');
    setType(t.draft.type ?? 'total');
    setLimit(t.draft.limit_value != null ? String(t.draft.limit_value) : '');
    setUnit(t.draft.unit ?? 'jam');
    setProof(t.draft.proof_type ?? 'none');
    setError(null);
  };

  const toggleDay = (d: number) =>
    setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort()));

  const submit = async () => {
    const limitValue = Number(limit.replace(',', '.'));
    if (!title.trim()) return setError('Tulis dulu nama pantangannya.');
    if (type === 'limit' && (!limit || Number.isNaN(limitValue) || limitValue < 0)) {
      return setError('Isi batasnya dengan angka, misalnya 2.');
    }
    if (days.length === 0) return setError('Pilih minimal satu hari aktif.');
    const plan =
      whenTempted.trim() && thenAction.trim()
        ? `Kalau ${whenTempted.trim()}, maka saya akan ${thenAction.trim()}`
        : null;
    await onSubmit({
      title: title.trim(),
      type,
      limit_value: type === 'limit' ? limitValue : null,
      unit: type === 'limit' ? unit : null,
      active_days: days,
      if_then_plan: plan,
      proof_type: proof,
    });
  };

  return (
    <Card>
      <Heading>Pantangan baru</Heading>
      <View style={{ gap: space.sm }}>
        <Body muted>Pakai contoh:</Body>
        <Row wrap>
          {TEMPLATES.map((t) => (
            <Chip key={t.label} label={t.label} onPress={() => applyTemplate(t)} />
          ))}
        </Row>
      </View>

      <Field label="Saya akan menahan diri dari..." value={title} onChangeText={setTitle} placeholder="contoh: Main game" />

      <View style={{ gap: space.sm }}>
        <Text style={styles.label}>Jenis</Text>
        <Row>
          <Chip label="Sama sekali tidak" selected={type === 'total'} onPress={() => setType('total')} />
          <Chip label="Ada batasnya" selected={type === 'limit'} onPress={() => setType('limit')} />
        </Row>
      </View>

      {type === 'limit' && (
        <View style={{ gap: space.sm }}>
          <Field label="Batas maksimal per hari" value={limit} onChangeText={setLimit} keyboardType="decimal-pad" placeholder="2" />
          <Row>
            {UNITS.map((u) => (
              <Chip key={u} label={u} selected={unit === u} onPress={() => setUnit(u)} />
            ))}
          </Row>
        </View>
      )}

      <View style={{ gap: space.sm }}>
        <Text style={styles.label}>Rencana saat tergoda (opsional)</Text>
        <Field label="Kalau..." value={whenTempted} onChangeText={setWhenTempted} placeholder="jam 9 malam saya ingin main game" />
        <Field label="maka saya akan..." value={thenAction} onChangeText={setThenAction} placeholder="menaruh HP di luar kamar" />
      </View>

      <View style={{ gap: space.sm }}>
        <Text style={styles.label}>Bukti saat check-in</Text>
        <Row wrap>
          {PROOFS.map((p) => (
            <Chip key={p.value} label={p.label} selected={proof === p.value} onPress={() => setProof(p.value)} />
          ))}
        </Row>
        <Body muted style={{ fontSize: 13 }}>
          Bukti hanya untuk dirimu sendiri. Aplikasi tidak pernah memeriksanya.
        </Body>
      </View>

      <View style={{ gap: space.sm }}>
        <Text style={styles.label}>Hari aktif</Text>
        <Row>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityState={{ selected: days.includes(d) }}
              onPress={() => toggleDay(d)}
              style={[styles.day, days.includes(d) && styles.daySelected]}
            >
              <Text style={[styles.dayText, days.includes(d) && { color: '#FFFFFF' }]}>{DAY_INITIALS[d]}</Text>
            </Pressable>
          ))}
        </Row>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}
      <Button title={submitLabel} onPress={submit} />
      {onCancel && <Button title="Batal" variant="ghost" onPress={onCancel} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: colors.muted },
  day: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  daySelected: { backgroundColor: colors.green, borderColor: colors.green },
  dayText: { fontWeight: '600', color: colors.text },
  error: { color: colors.red, fontSize: 14 },
});
