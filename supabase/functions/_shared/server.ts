import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { foldDays, stageFor, type DayRecord } from './engine.ts';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function handle(fn: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    try {
      return await fn(req);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status);
      console.error(err);
      return json({ error: 'Terjadi kesalahan di server' }, 500);
    }
  };
}

export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function requireUser(req: Request, admin: SupabaseClient): Promise<string> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'Belum login');
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Sesi tidak valid');
  return data.user.id;
}

export function must<T>(result: { data: T | null; error: { message: string } | null }, context: string): T {
  if (result.error) throw new Error(`${context}: ${result.error.message}`);
  return result.data as T;
}

export interface GardenSnapshot {
  health: number;
  ab_mix_count: number;
  green_days_total: number;
  cycle: {
    id: string;
    plant_type: string;
    growth: number;
    growth_target: number;
    stage: string;
  } | null;
}

/**
 * Menghitung ulang kondisi kebun dari seluruh riwayat hari.
 * Dengan begitu check-in yang diubah sebelum dikunci selalu menghasilkan angka yang konsisten.
 */
export async function recomputeGarden(
  admin: SupabaseClient,
  userId: string,
): Promise<GardenSnapshot & { abMixHonored: string[] }> {
  const days = must(
    await admin
      .from('day_logs')
      .select('id, date, energy, color, ab_mix_used, health_after')
      .eq('user_id', userId)
      .order('date', { ascending: true }),
    'baca day_logs',
  ) as (DayRecord & { id: string; health_after: number })[];

  const state = foldDays(days.map((d) => ({ ...d, energy: Number(d.energy) })));

  must(
    await admin
      .from('profiles')
      .update({ health: state.health, ab_mix_count: state.abMix, green_days_total: state.greenDaysTotal })
      .eq('id', userId),
    'ubah profil',
  );

  for (const d of days) {
    const after = state.healthByDate[d.date];
    if (after !== undefined && after !== d.health_after) {
      must(await admin.from('day_logs').update({ health_after: after }).eq('id', d.id), 'ubah health_after');
    }
  }

  const cycle = must(
    await admin
      .from('plant_cycles')
      .select('id, plant_type, growth_target, start_offset')
      .eq('user_id', userId)
      .is('harvested_at', null)
      .maybeSingle(),
    'baca siklus aktif',
  ) as { id: string; plant_type: string; growth_target: number; start_offset: number } | null;

  let snapshotCycle: GardenSnapshot['cycle'] = null;
  if (cycle) {
    const growth = Math.max(0, Math.round((state.totalEnergy - Number(cycle.start_offset)) * 10_000) / 10_000);
    must(await admin.from('plant_cycles').update({ growth }).eq('id', cycle.id), 'ubah pertumbuhan');
    snapshotCycle = {
      id: cycle.id,
      plant_type: cycle.plant_type,
      growth,
      growth_target: Number(cycle.growth_target),
      stage: stageFor(cycle.plant_type, growth).current.key,
    };
  }

  return {
    health: state.health,
    ab_mix_count: state.abMix,
    green_days_total: state.greenDaysTotal,
    cycle: snapshotCycle,
    abMixHonored: state.abMixHonored,
  };
}
