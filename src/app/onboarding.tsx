import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { PantanganForm } from '@/components/PantanganForm';
import { Body, Button, Card, Chip, Field, Heading, Row, Screen, Title } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { createAbstinences, updateProfile } from '@/lib/api';
import { deviceTimeZone, todayLocal } from '@/lib/dates';
import { ensureNotificationPermission, scheduleReminders } from '@/lib/notifications';
import type { AbstinenceDraft } from '@/lib/types';

const MAX_START = 3;
const REMINDER_OPTIONS = ['20:00', '21:00', '22:00', '23:00'];

function describe(d: AbstinenceDraft): string {
  return d.type === 'limit' ? `maksimal ${d.limit_value} ${d.unit} per hari` : 'sama sekali tidak';
}

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [drafts, setDrafts] = useState<AbstinenceDraft[]>([]);
  const [showForm, setShowForm] = useState(true);
  const [reminder, setReminder] = useState('21:00');
  const [busy, setBusy] = useState(false);

  const commit = async () => {
    setBusy(true);
    try {
      await createAbstinences(drafts, todayLocal());
      await updateProfile({
        name: name.trim() || null,
        timezone: deviceTimeZone(),
        reminder_time: `${reminder}:00`,
        onboarded_at: new Date().toISOString(),
      });
      if (await ensureNotificationPermission()) await scheduleReminders(reminder, false);
      router.replace({ pathname: '/kebun', params: { tanam: '1' } });
    } catch (e) {
      Alert.alert('Gagal menyimpan', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Text style={{ color: colors.muted, fontWeight: '600' }}>Langkah {step + 1} dari 4</Text>

      {step === 0 && (
        <>
          <Title>Tumbuhkan kebun dari hal yang kamu tahan</Title>
          <Body>
            Setiap pantangan yang kamu jaga mengalirkan air ke kebun hidroponikmu. Melanggar membuat daun menguning,
            tapi akarnya tidak pernah mati.
          </Body>
          <Field label="Nama panggilan" value={name} onChangeText={setName} placeholder="contoh: Rico" />
          <Button title="Lanjut" onPress={() => setStep(1)} />
        </>
      )}

      {step === 1 && (
        <>
          <Title>Apa yang ingin kamu tahan?</Title>
          <Body muted>Mulai dengan 1 sampai {MAX_START} pantangan. Kamu bisa menambah lagi nanti.</Body>
          {drafts.map((d, i) => (
            <Card key={`${d.title}-${i}`} style={{ gap: space.xs }}>
              <Heading>{d.title}</Heading>
              <Body muted>{describe(d)}</Body>
              {d.if_then_plan && <Body muted>{d.if_then_plan}</Body>}
              <Button title="Hapus" variant="danger" onPress={() => setDrafts((cur) => cur.filter((_, j) => j !== i))} />
            </Card>
          ))}
          {showForm && drafts.length < MAX_START ? (
            <PantanganForm
              onSubmit={(d) => {
                setDrafts((cur) => [...cur, d]);
                setShowForm(false);
              }}
              onCancel={drafts.length > 0 ? () => setShowForm(false) : undefined}
            />
          ) : (
            drafts.length < MAX_START && (
              <Button title="Tambah pantangan lain" variant="secondary" onPress={() => setShowForm(true)} />
            )
          )}
          <Button title="Lanjut" disabled={drafts.length === 0} onPress={() => setStep(2)} />
          <Button title="Kembali" variant="ghost" onPress={() => setStep(0)} />
        </>
      )}

      {step === 2 && (
        <>
          <Title>Kapan kamu mau diingatkan?</Title>
          <Body muted>Satu pengingat setiap malam untuk check-in. Kalau lupa, ada susulan pukul 08.00 besok paginya.</Body>
          <Row wrap>
            {REMINDER_OPTIONS.map((t) => (
              <Chip key={t} label={t} selected={reminder === t} onPress={() => setReminder(t)} />
            ))}
          </Row>
          <Button title="Lanjut" onPress={() => setStep(3)} />
          <Button title="Kembali" variant="ghost" onPress={() => setStep(1)} />
        </>
      )}

      {step === 3 && (
        <>
          <Title>Siap menanam benih pertamamu?</Title>
          <Card>
            {drafts.map((d, i) => (
              <View key={i} style={{ gap: 2 }}>
                <Heading>{d.title}</Heading>
                <Body muted>{describe(d)}</Body>
              </View>
            ))}
            <Body muted>Pengingat setiap pukul {reminder}.</Body>
          </Card>
          <Body>Tanaman pertamamu adalah selada. Jaga pantanganmu sekitar 30 hari, dan kamu akan memanennya.</Body>
          <Button title="Aku berkomitmen" onPress={commit} loading={busy} />
          <Button title="Kembali" variant="ghost" onPress={() => setStep(2)} />
        </>
      )}
    </Screen>
  );
}
