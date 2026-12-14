import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { PantanganForm } from '@/components/PantanganForm';
import { Body, Button, Card, Chip, Heading, Loading, Row, Screen } from '@/components/ui';
import { archiveAbstinence, createAbstinences, getProfile, listAbstinences, updateProfile } from '@/lib/api';
import { addDays } from '@/lib/engine';
import { DAY_INITIALS, todayLocal } from '@/lib/dates';
import { cancelAllReminders, ensureNotificationPermission, scheduleReminders } from '@/lib/notifications';
import { supabase } from '@/lib/supabase';
import type { Abstinence, Profile } from '@/lib/types';

const REMINDER_OPTIONS = ['20:00', '21:00', '22:00', '23:00'];

function describeDays(days: number[]): string {
  if (days.length === 7) return 'Setiap hari';
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d)).map((d) => DAY_INITIALS[d]).join(' ');
}

export default function Pantangan() {
  const [items, setItems] = useState<Abstinence[] | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const [list, p] = await Promise.all([listAbstinences(), getProfile()]);
    setItems(list);
    setProfile(p);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().catch((e: Error) => Alert.alert('Gagal memuat', e.message));
    }, [load]),
  );

  if (!items || !profile) return <Loading />;

  const reminder = profile.reminder_time.slice(0, 5);

  const archive = (a: Abstinence) =>
    Alert.alert('Arsipkan pantangan?', `"${a.title}" tidak akan dihitung lagi mulai hari ini. Riwayatnya tetap tersimpan.`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Arsipkan',
        style: 'destructive',
        onPress: async () => {
          await archiveAbstinence(a.id);
          await load();
        },
      },
    ]);

  const changeReminder = async (t: string) => {
    await updateProfile({ reminder_time: `${t}:00` });
    if (await ensureNotificationPermission()) await scheduleReminders(t, false);
    await load();
  };

  const signOut = async () => {
    await cancelAllReminders();
    await supabase.auth.signOut();
    router.replace('/login');
  };

  return (
    <Screen>
      {items.map((a) => (
        <Card key={a.id} style={{ gap: 4 }}>
          <Heading>{a.title}</Heading>
          <Body muted>
            {a.type === 'limit' ? `Maksimal ${a.limit_value} ${a.unit} per hari` : 'Sama sekali tidak'} · {describeDays(a.active_days)}
          </Body>
          {a.if_then_plan && <Body muted style={{ fontStyle: 'italic' }}>{a.if_then_plan}</Body>}
          {a.starts_on > todayLocal() && <Body muted>Mulai berlaku besok.</Body>}
          <Button title="Arsipkan" variant="danger" onPress={() => archive(a)} />
        </Card>
      ))}

      {adding ? (
        <PantanganForm
          submitLabel="Simpan (mulai besok)"
          onCancel={() => setAdding(false)}
          onSubmit={async (draft) => {
            try {
              await createAbstinences([draft], addDays(todayLocal(), 1));
              setAdding(false);
              await load();
            } catch (e) {
              Alert.alert('Gagal menyimpan', (e as Error).message);
            }
          }}
        />
      ) : (
        <Button title="Tambah pantangan" variant="secondary" onPress={() => setAdding(true)} />
      )}

      <Card>
        <Heading>Pengingat check-in</Heading>
        <Row wrap>
          {REMINDER_OPTIONS.map((t) => (
            <Chip key={t} label={t} selected={reminder === t} onPress={() => changeReminder(t)} />
          ))}
        </Row>
      </Card>

      <Button title="Keluar" variant="ghost" onPress={signOut} />
    </Screen>
  );
}
