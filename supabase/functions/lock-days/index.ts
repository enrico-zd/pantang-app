// Dipanggil Supabase Cron setiap jam (lihat supabase/cron.sql).
// Mengunci hari yang sudah lewat batas edit dan membuat hari merah bagi yang tidak check-in.
// Deploy dengan: supabase functions deploy lock-days --no-verify-jwt

import { addDays, isActiveOn, localDateParts, lockCutoff, type AbstinenceRule } from '../_shared/engine.ts';
import { adminClient, handle, HttpError, json, must, recomputeGarden } from '../_shared/server.ts';

const MAX_BACKFILL_DAYS = 60;

Deno.serve(
  handle(async (req) => {
    const secret = Deno.env.get('CRON_SECRET');
    if (!secret || req.headers.get('x-cron-secret') !== secret) throw new HttpError(401, 'Tidak diizinkan');

    const admin = adminClient();
    const profiles = must(
      await admin.from('profiles').select('id, timezone').not('onboarded_at', 'is', null),
      'baca profil',
    ) as { id: string; timezone: string }[];

    const now = new Date();
    let lockedDays = 0;
    let missedDays = 0;

    for (const profile of profiles) {
      const { date: today, hour } = localDateParts(now, profile.timezone);
      const cutoff = lockCutoff(today, hour);

      const rules = must(
        await admin
          .from('abstinences')
          .select('id, type, limit_value, active_days, starts_on, archived_at')
          .eq('user_id', profile.id),
        'baca pantangan',
      ) as AbstinenceRule[];
      if (rules.length === 0) continue;

      const logs = must(
        await admin
          .from('day_logs')
          .select('id, date, locked_at')
          .eq('user_id', profile.id)
          .lte('date', cutoff)
          .order('date', { ascending: true }),
        'baca day_logs',
      ) as { id: string; date: string; locked_at: string | null }[];

      const byDate = new Map(logs.map((l) => [l.date, l]));
      const lastLocked = logs.filter((l) => l.locked_at).map((l) => l.date).pop();
      const firstStart = rules.map((r) => r.starts_on).sort()[0];
      const candidates = [firstStart, addDays(cutoff, -MAX_BACKFILL_DAYS)];
      if (lastLocked) candidates.push(addDays(lastLocked, 1));
      let d = candidates.sort().pop()!;

      let changed = false;
      const lockedAt = now.toISOString();
      for (; d <= cutoff; d = addDays(d, 1)) {
        const log = byDate.get(d);
        if (log) {
          if (!log.locked_at) {
            must(await admin.from('day_logs').update({ locked_at: lockedAt }).eq('id', log.id), 'kunci hari');
            lockedDays += 1;
            changed = true;
          }
        } else if (rules.some((r) => isActiveOn(r, d))) {
          must(
            await admin.from('day_logs').insert({
              user_id: profile.id,
              date: d,
              energy: 0,
              color: 'red',
              checked_in: false,
              locked_at: lockedAt,
            }),
            'buat hari tanpa check-in',
          );
          missedDays += 1;
          changed = true;
        }
      }

      if (changed) await recomputeGarden(admin, profile.id);
    }

    return json({ users: profiles.length, locked_days: lockedDays, missed_days: missedDays });
  }),
);
