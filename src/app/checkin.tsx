import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { Body, Button, Card, Chip, Field, Heading, Loading, Row, Screen, Title } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { getDay, getProfile, listAbstinences, submitCheckin, uploadProof } from '@/lib/api';
import { editableDatesNow, relativeLabel, todayLocal } from '@/lib/dates';
import { computeDay, isActiveOn } from '@/lib/engine';
import type { Abstinence, CheckInEntryInput, Profile } from '@/lib/types';

interface Answer {
  kept: boolean | null;
  value: string;
  note: string;
  proofPath: string | null; // bukti yang sudah tersimpan
  newProof: { uri: string; mimeType?: string | null } | null;
}

const emptyAnswer: Answer = { kept: null, value: '', note: '', proofPath: null, newProof: null };

function parseValue(v: string): number | null {
  if (!v.trim()) return null;
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export default function CheckIn() {
  const params = useLocalSearchParams<{ date?: string }>();
  const date = params.date ?? todayLocal();
  const editable = editableDatesNow().includes(date);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [items, setItems] = useState<Abstinence[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([getProfile(), listAbstinences(true), getDay(date)])
      .then(([p, all, day]) => {
        setProfile(p);
        const active = all.filter((a) => isActiveOn(a, date));
        setItems(active);
        const initial: Record<string, Answer> = {};
        for (const a of active) {
          const prev = day?.check_ins?.find((c) => c.abstinence_id === a.id);
          initial[a.id] = prev
            ? {
                kept: prev.kept,
                value: prev.actual_value !== null ? String(prev.actual_value) : '',
                note: prev.note ?? '',
                proofPath: prev.proof_path,
                newProof: null,
              }
            : { ...emptyAnswer };
        }
        setAnswers(initial);
      })
      .catch((e: Error) => Alert.alert('Gagal memuat', e.message));
  }, [date]);

  if (!items || !profile) return <Loading />;

  const set = (id: string, patch: Partial<Answer>) =>
    setAnswers((cur) => ({ ...cur, [id]: { ...(cur[id] ?? emptyAnswer), ...patch } }));

  const pickProof = async (id: string, source: 'camera' | 'library') => {
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return Alert.alert('Izin kamera dibutuhkan untuk memotret bukti.');
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
    const result = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!result.canceled && result.assets?.[0]) {
      set(id, { newProof: { uri: result.assets[0].uri, mimeType: result.assets[0].mimeType } });
    }
  };

  const buildEntries = (): CheckInEntryInput[] =>
    items.map((a) => {
      const ans = answers[a.id] ?? emptyAnswer;
      return a.type === 'limit'
        ? { abstinence_id: a.id, actual_value: parseValue(ans.value), note: ans.note.trim() || null }
        : { abstinence_id: a.id, kept: ans.kept === true, note: ans.note.trim() || null };
    });

  const missing = items.filter((a) => {
    const ans = answers[a.id] ?? emptyAnswer;
    return a.type === 'limit' ? parseValue(ans.value) === null : ans.kept === null;
  });

  const send = async (useAbMix: boolean) => {
    setBusy(true);
    try {
      const entries = buildEntries();
      for (const entry of entries) {
        const ans = answers[entry.abstinence_id];
        if (ans?.newProof) {
          entry.proof_path = await uploadProof(date, entry.abstinence_id, ans.newProof.uri, ans.newProof.mimeType);
        } else if (ans?.proofPath) {
          entry.proof_path = ans.proofPath;
        }
      }
      const res = await submitCheckin({ date, entries, use_ab_mix: useAbMix });
      router.dismissTo({
        pathname: '/kebun',
        params: { siram: '1', color: res.color, ab: res.ab_mix_applied ? '1' : '0' },
      });
    } catch (e) {
      Alert.alert('Check-in gagal', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    if (missing.length > 0) {
      return Alert.alert('Belum lengkap', `Isi dulu: ${missing.map((m) => m.title).join(', ')}.`);
    }
    const preview = computeDay(items, buildEntries(), date);
    if (preview?.color === 'red' && profile.ab_mix_count > 0) {
      Alert.alert(
        'Pakai AB Mix?',
        `Hari ini merah. Kamu punya ${profile.ab_mix_count} botol AB Mix untuk menyelamatkan daunmu. Pelanggarannya tetap tercatat.`,
        [
          { text: 'Tidak', style: 'cancel', onPress: () => send(false) },
          { text: 'Pakai AB Mix', onPress: () => send(true) },
        ],
      );
      return;
    }
    send(false);
  };

  if (!editable) {
    return (
      <Screen>
        <Title>{relativeLabel(date)}</Title>
        <Body muted>Hari ini sudah tidak bisa diubah. Check-in kemarin hanya bisa sampai pukul 12.00.</Body>
        <Button title="Kembali ke kebun" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>{relativeLabel(date)}</Title>
      <Body muted>Laporkan dengan jujur. Kebun ini hanya untukmu.</Body>

      {items.map((a) => {
        const ans = answers[a.id] ?? emptyAnswer;
        const value = parseValue(ans.value);
        const withinLimit = value !== null && a.limit_value !== null && value <= a.limit_value;
        return (
          <Card key={a.id}>
            <Heading>{a.title}</Heading>
            {a.type === 'limit' && <Body muted>Batas: {a.limit_value} {a.unit} per hari</Body>}
            {a.if_then_plan && <Body muted style={{ fontStyle: 'italic' }}>{a.if_then_plan}</Body>}

            {a.type === 'total' ? (
              <Row>
                <Chip label="Terjaga" selected={ans.kept === true} onPress={() => set(a.id, { kept: true })} />
                <Chip label="Melanggar" selected={ans.kept === false} onPress={() => set(a.id, { kept: false })} />
              </Row>
            ) : (
              <View style={{ gap: space.xs }}>
                <Field
                  label={`Berapa ${a.unit ?? ''} hari ini?`}
                  value={ans.value}
                  onChangeText={(v) => set(a.id, { value: v })}
                  keyboardType="decimal-pad"
                  placeholder="0"
                />
                {value !== null && (
                  <Text style={{ color: withinLimit ? colors.green : colors.red, fontWeight: '600' }}>
                    {withinLimit ? 'Masih dalam batas' : 'Melewati batas'}
                  </Text>
                )}
              </View>
            )}

            {a.proof_type !== 'none' && (
              <View style={{ gap: space.sm }}>
                <Body muted>{a.proof_type === 'photo' ? 'Bukti foto (opsional)' : 'Screenshot screen time (opsional)'}</Body>
                <Row>
                  {a.proof_type === 'photo' && (
                    <Chip label="Kamera" onPress={() => pickProof(a.id, 'camera')} />
                  )}
                  <Chip label="Pilih dari galeri" onPress={() => pickProof(a.id, 'library')} />
                </Row>
                {ans.newProof ? (
                  <Image source={{ uri: ans.newProof.uri }} style={{ width: 96, height: 96, borderRadius: 8 }} />
                ) : ans.proofPath ? (
                  <Body muted>Bukti sudah tersimpan.</Body>
                ) : null}
              </View>
            )}

            <Field label="Catatan (opsional)" value={ans.note} onChangeText={(v) => set(a.id, { note: v })} />
          </Card>
        );
      })}

      <Button title="Siram kebun" onPress={submit} loading={busy} />
    </Screen>
  );
}
