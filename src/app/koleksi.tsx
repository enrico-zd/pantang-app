import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { Body, Card, Heading, Loading, Screen } from '@/components/ui';
import { listHarvests } from '@/lib/api';
import { formatDate } from '@/lib/dates';
import { plantInfo } from '@/lib/engine';
import type { PlantCycle } from '@/lib/types';

export default function Koleksi() {
  const [harvests, setHarvests] = useState<PlantCycle[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      listHarvests()
        .then(setHarvests)
        .catch((e: Error) => Alert.alert('Gagal memuat koleksi', e.message));
    }, []),
  );

  if (!harvests) return <Loading />;

  if (harvests.length === 0) {
    return (
      <Screen>
        <Heading>Belum ada panen</Heading>
        <Body muted>Setiap panen akan tercatat di sini, lengkap dengan berapa lama kamu menahan diri.</Body>
      </Screen>
    );
  }

  return (
    <Screen>
      <Body muted>{harvests.length} kali panen. Setiap kartu adalah bukti bahwa kamu pernah berhasil.</Body>
      {harvests.map((h) => (
        <Card key={h.id} style={{ gap: 4 }}>
          <Heading>{plantInfo(h.plant_type).label}</Heading>
          <Body muted>
            {formatDate(h.started_at.slice(0, 10))} sampai {formatDate((h.harvested_at ?? h.started_at).slice(0, 10))}
          </Body>
          {h.avg_energy !== null && <Body muted>Rata-rata pantangan terjaga: {Math.round(h.avg_energy * 100)}%</Body>}
        </Card>
      ))}
    </Screen>
  );
}
