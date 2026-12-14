import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { Body, Button, Card, Field, Screen, Title } from '@/components/ui';
import { colors } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendCode = async () => {
    const value = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(value)) return setError('Masukkan alamat email yang valid.');
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithOtp({ email: value, options: { shouldCreateUser: true } });
    setBusy(false);
    if (err) return setError(err.message);
    setEmail(value);
    setSent(true);
  };

  const verify = async () => {
    if (code.trim().length < 6) return setError('Kodenya terdiri dari 6 angka.');
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
    setBusy(false);
    if (err) return setError('Kode salah atau sudah kedaluwarsa.');
    router.replace('/');
  };

  return (
    <Screen>
      <Title>Pantangan</Title>
      <Body muted>Di sini kamu tidak diukur dari apa yang kamu lakukan, tapi dari apa yang berhasil kamu tahan.</Body>
      <Card>
        {!sent ? (
          <>
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="nama@email.com"
            />
            <Button title="Kirim kode masuk" onPress={sendCode} loading={busy} />
          </>
        ) : (
          <>
            <Body>Kode 6 angka sudah dikirim ke {email}.</Body>
            <Field
              label="Kode"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="123456"
            />
            <Button title="Masuk" onPress={verify} loading={busy} />
            <Button title="Ganti email" variant="ghost" onPress={() => { setSent(false); setCode(''); }} />
          </>
        )}
        {error && <Text style={{ color: colors.red }}>{error}</Text>}
      </Card>
    </Screen>
  );
}
