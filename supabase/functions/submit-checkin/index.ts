// POST /functions/v1/submit-checkin
// Body: { date: 'YYYY-MM-DD', entries: [{ abstinence_id, kept?, actual_value?, proof_path?, note? }], use_ab_mix?: boolean }

import { computeDay, editableDates, localDateParts, type AbstinenceRule } from '../_shared/engine.ts';
import { adminClient, handle, HttpError, json, must, recomputeGarden, requireUser } from '../_shared/server.ts';

interface EntryInput {
  abstinence_id: string;
  kept?: boolean;
  actual_value?: number | null;
  proof_path?: string | null;
  note?: string | null;
}

Deno.serve(
  handle(async (req) => {
    if (req.method !== 'POST') throw new HttpError(405, 'Gunakan POST');
    const admin = adminClient();
    const userId = await requireUser(req, admin);

    const body = (await req.json()) as { date?: string; entries?: EntryInput[]; use_ab_mix?: boolean };
    const date = body.date ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, 'Tanggal tidak valid');
    const entries = Array.isArray(body.entries) ? body.entries : [];

    const profile = must(
      await admin.from('profiles').select('timezone').eq('id', userId).single(),
      'baca profil',
    ) as { timezone: string };
    const { date: today, hour } = localDateParts(new Date(), profile.timezone);
    if (!editableDates(today, hour).includes(date)) {
      throw new HttpError(400, 'Hari ini sudah tidak bisa diubah');
    }

    const existing = must(
      await admin.from('day_logs').select('id, locked_at').eq('user_id', userId).eq('date', date).maybeSingle(),
      'baca day_log',
    ) as { id: string; locked_at: string | null } | null;
    if (existing?.locked_at) throw new HttpError(400, 'Hari ini sudah dikunci');

    const rules = must(
      await admin
        .from('abstinences')
        .select('id, type, limit_value, active_days, starts_on, archived_at')
        .eq('user_id', userId),
      'baca pantangan',
    ) as AbstinenceRule[];

    const normalized = rules.map((r) => ({ ...r, limit_value: r.limit_value === null ? null : Number(r.limit_value) }));
    const result = computeDay(normalized, entries, date);
    if (!result) throw new HttpError(400, 'Tidak ada pantangan aktif pada tanggal ini');

    const log = must(
      await admin
        .from('day_logs')
        .upsert(
          {
            user_id: userId,
            date,
            energy: result.energy,
            color: result.color,
            ab_mix_used: result.color === 'red' && body.use_ab_mix === true,
            checked_in: true,
          },
          { onConflict: 'user_id,date' },
        )
        .select('id')
        .single(),
      'simpan day_log',
    ) as { id: string };

    must(await admin.from('check_ins').delete().eq('day_log_id', log.id), 'hapus check-in lama');

    const byId = new Map(entries.map((e) => [e.abstinence_id, e]));
    const rows = result.activeIds.map((id) => {
      const e = byId.get(id);
      const proof = e?.proof_path && e.proof_path.startsWith(`${userId}/`) ? e.proof_path : null;
      return {
        user_id: userId,
        day_log_id: log.id,
        abstinence_id: id,
        kept: result.keptIds.includes(id),
        actual_value: typeof e?.actual_value === 'number' ? e.actual_value : null,
        proof_path: proof,
        note: e?.note?.slice(0, 500) ?? null,
      };
    });
    must(await admin.from('check_ins').insert(rows), 'simpan check-in');

    const garden = await recomputeGarden(admin, userId);
    return json({
      date,
      energy: result.energy,
      color: result.color,
      ab_mix_applied: garden.abMixHonored.includes(date),
      garden: { ...garden, abMixHonored: undefined },
    });
  }),
);
