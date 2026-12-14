import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { Body, Button, Screen, Title } from '@/components/ui';
import { Loading } from '@/components/ui';
import { getProfile } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { Profile } from '@/lib/types';

export default function Index() {
  const { session, loading } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!session) return;
    setError(null);
    getProfile()
      .then(setProfile)
      .catch((e: Error) => setError(e.message));
  }, [session, attempt]);

  if (loading) return <Loading />;
  if (!session) return <Redirect href="/login" />;
  if (error) {
    return (
      <Screen>
        <Title>Gagal memuat profil</Title>
        <Body muted>{error}</Body>
        <Button title="Coba lagi" onPress={() => setAttempt((n) => n + 1)} />
      </Screen>
    );
  }
  if (!profile) return <Loading />;
  if (!profile.onboarded_at) return <Redirect href="/onboarding" />;
  return <Redirect href="/kebun" />;
}
