import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from './supabase';
import type {
  Abstinence,
  AbstinenceDraft,
  CheckInEntryInput,
  DayLog,
  PlantCycle,
  Profile,
  SubmitResult,
} from './types';

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

function normalizeAbstinence(a: Abstinence): Abstinence {
  return { ...a, limit_value: num(a.limit_value) };
}

function normalizeDay(d: DayLog): DayLog {
  return {
    ...d,
    energy: Number(d.energy),
    check_ins: d.check_ins?.map((c) => ({ ...c, actual_value: num(c.actual_value) })),
  };
}

function normalizeCycle(c: PlantCycle): PlantCycle {
  return { ...c, growth: Number(c.growth), growth_target: Number(c.growth_target), avg_energy: num(c.avg_energy) };
}

async function invoke<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null);
      throw new Error(payload?.error ?? 'Permintaan gagal');
    }
    throw new Error(error.message);
  }
  return data as T;
}

// ---------------------------------------------------------------------------

export async function getUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Belum login');
  return id;
}

export async function getProfile(): Promise<Profile> {
  const id = await getUserId();
  return check(await supabase.from('profiles').select('*').eq('id', id).single()) as Profile;
}

export async function updateProfile(
  patch: Partial<Pick<Profile, 'name' | 'timezone' | 'reminder_time' | 'onboarded_at'>>,
): Promise<void> {
  const id = await getUserId();
  check(await supabase.from('profiles').update(patch).eq('id', id));
}

export async function listAbstinences(includeArchived = false): Promise<Abstinence[]> {
  let q = supabase.from('abstinences').select('*').order('created_at', { ascending: true });
  if (!includeArchived) q = q.is('archived_at', null);
  return (check(await q) as Abstinence[]).map(normalizeAbstinence);
}

export async function createAbstinences(drafts: AbstinenceDraft[], startsOn: string): Promise<void> {
  const rows = drafts.map((d) => ({ ...d, starts_on: startsOn }));
  check(await supabase.from('abstinences').insert(rows));
}

export async function archiveAbstinence(id: string): Promise<void> {
  check(await supabase.from('abstinences').update({ archived_at: new Date().toISOString() }).eq('id', id));
}

export async function getActiveCycle(): Promise<PlantCycle | null> {
  const data = check(
    await supabase.from('plant_cycles').select('*').is('harvested_at', null).maybeSingle(),
  ) as PlantCycle | null;
  return data ? normalizeCycle(data) : null;
}

export async function listHarvests(): Promise<PlantCycle[]> {
  const rows = check(
    await supabase
      .from('plant_cycles')
      .select('*')
      .not('harvested_at', 'is', null)
      .order('harvested_at', { ascending: false }),
  ) as PlantCycle[];
  return rows.map(normalizeCycle);
}

export async function getRecentDays(limit = 7): Promise<DayLog[]> {
  const rows = check(
    await supabase.from('day_logs').select('*').order('date', { ascending: false }).limit(limit),
  ) as DayLog[];
  return rows.map(normalizeDay);
}

export async function getDay(date: string): Promise<DayLog | null> {
  const row = check(
    await supabase.from('day_logs').select('*, check_ins(*)').eq('date', date).maybeSingle(),
  ) as DayLog | null;
  return row ? normalizeDay(row) : null;
}

export async function uploadProof(
  date: string,
  abstinenceId: string,
  uri: string,
  mimeType?: string | null,
): Promise<string> {
  const userId = await getUserId();
  const ext = mimeType === 'image/png' ? 'png' : 'jpg';
  const path = `${userId}/${date}/${abstinenceId}-${Date.now()}.${ext}`;
  const body = await fetch(uri).then((r) => r.arrayBuffer());
  check(
    await supabase.storage
      .from('proofs')
      .upload(path, body, { contentType: mimeType ?? 'image/jpeg', upsert: true }),
  );
  return path;
}

export async function getProofUrl(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from('proofs').createSignedUrl(path, 60 * 10);
  return data?.signedUrl ?? null;
}

export function submitCheckin(input: {
  date: string;
  entries: CheckInEntryInput[];
  use_ab_mix: boolean;
}): Promise<SubmitResult> {
  return invoke<SubmitResult>('submit-checkin', { ...input });
}

export function harvest(nextPlant: string): Promise<{ harvested: string }> {
  return invoke('harvest', { next_plant: nextPlant });
}
