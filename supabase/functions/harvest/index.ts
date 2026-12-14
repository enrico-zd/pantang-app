// POST /functions/v1/harvest
// Body: { next_plant: 'selada' | 'pakcoy' | 'stroberi' }

import { canHarvest, plantInfo, PLANTS, unlockedPlants } from '../_shared/engine.ts';
import { adminClient, handle, HttpError, json, must, recomputeGarden, requireUser } from '../_shared/server.ts';

Deno.serve(
  handle(async (req) => {
    if (req.method !== 'POST') throw new HttpError(405, 'Gunakan POST');
    const admin = adminClient();
    const userId = await requireUser(req, admin);
    const { next_plant } = (await req.json()) as { next_plant?: string };

    // Hitung ulang dulu supaya pertumbuhan dan kesehatan yang dipakai adalah yang terbaru.
    const garden = await recomputeGarden(admin, userId);
    const cycle = garden.cycle;
    if (!cycle) throw new HttpError(400, 'Tidak ada tanaman aktif');
    if (!canHarvest(cycle.growth, cycle.growth_target, garden.health)) {
      throw new HttpError(400, 'Tanaman belum bisa dipanen');
    }

    const harvested = must(
      await admin.from('plant_cycles').select('id', { count: 'exact' }).eq('user_id', userId).not('harvested_at', 'is', null),
      'hitung panen',
    ) as { id: string }[];
    const harvestCount = harvested.length + 1; // termasuk panen ini
    const next = next_plant && PLANTS[next_plant] ? next_plant : 'selada';
    if (!unlockedPlants(harvestCount).includes(next)) throw new HttpError(400, 'Tanaman ini belum terbuka');

    const current = must(
      await admin.from('plant_cycles').select('started_at, start_offset').eq('id', cycle.id).single(),
      'baca siklus',
    ) as { started_at: string; start_offset: number };

    const days = must(
      await admin
        .from('day_logs')
        .select('energy')
        .eq('user_id', userId)
        .gte('date', current.started_at.slice(0, 10)),
      'baca energi siklus',
    ) as { energy: number }[];
    const avg = days.length ? days.reduce((s, d) => s + Number(d.energy), 0) / days.length : null;

    must(
      await admin
        .from('plant_cycles')
        .update({
          harvested_at: new Date().toISOString(),
          growth: cycle.growth_target,
          avg_energy: avg === null ? null : Math.round(avg * 100) / 100,
        })
        .eq('id', cycle.id),
      'tandai panen',
    );

    must(
      await admin.from('plant_cycles').insert({
        user_id: userId,
        plant_type: next,
        growth_target: plantInfo(next).target,
        start_offset: Number(current.start_offset) + cycle.growth_target,
      }),
      'tanam siklus baru',
    );

    const after = await recomputeGarden(admin, userId);
    return json({ harvested: cycle.plant_type, garden: { ...after, abMixHonored: undefined } });
  }),
);
