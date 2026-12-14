import { describe, expect, it } from 'vitest';

import {
  addDays,
  canHarvest,
  computeDay,
  editableDates,
  foldDays,
  isActiveOn,
  localDateParts,
  lockCutoff,
  stageFor,
  unlockedPlants,
  type AbstinenceRule,
  type DayRecord,
} from '../supabase/functions/_shared/engine';

const allDays = [0, 1, 2, 3, 4, 5, 6];
const game: AbstinenceRule = {
  id: 'game',
  type: 'limit',
  limit_value: 2,
  active_days: allDays,
  starts_on: '2026-12-01',
  archived_at: null,
};
const food: AbstinenceRule = {
  id: 'food',
  type: 'total',
  limit_value: null,
  active_days: allDays,
  starts_on: '2026-12-01',
  archived_at: null,
};

const day = (date: string, color: DayRecord['color'], energy?: number, ab = false): DayRecord => ({
  date,
  color,
  energy: energy ?? (color === 'green' ? 1 : color === 'yellow' ? 0.5 : 0),
  ab_mix_used: ab,
});

function run(start: string, colors: DayRecord['color'][]): DayRecord[] {
  return colors.map((c, i) => day(addDays(start, i), c));
}

describe('tanggal', () => {
  it('menambah hari melewati batas bulan dan tahun', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('membaca tanggal dan jam lokal Jakarta', () => {
    // 2026-12-14 18:30 UTC = 2026-12-15 01:30 WIB
    expect(localDateParts(new Date('2026-12-14T18:30:00Z'), 'Asia/Jakarta')).toEqual({ date: '2026-12-15', hour: 1 });
  });

  it('kemarin hanya bisa diubah sebelum pukul 12.00', () => {
    expect(editableDates('2026-12-15', 9)).toEqual(['2026-12-15', '2026-12-14']);
    expect(editableDates('2026-12-15', 12)).toEqual(['2026-12-15']);
    expect(lockCutoff('2026-12-15', 9)).toBe('2026-12-13');
    expect(lockCutoff('2026-12-15', 13)).toBe('2026-12-14');
  });
});

describe('energi harian', () => {
  it('pantangan batas dipatuhi jika nilai tidak melewati batas', () => {
    const r = computeDay([game], [{ abstinence_id: 'game', actual_value: 2 }], '2026-12-14');
    expect(r?.color).toBe('green');
    const r2 = computeDay([game], [{ abstinence_id: 'game', actual_value: 2.5 }], '2026-12-14');
    expect(r2?.color).toBe('red');
  });

  it('energi adalah persentase pantangan aktif yang dipatuhi', () => {
    const r = computeDay(
      [game, food],
      [
        { abstinence_id: 'game', actual_value: 1 },
        { abstinence_id: 'food', kept: false },
      ],
      '2026-12-14',
    );
    expect(r?.energy).toBe(0.5);
    expect(r?.color).toBe('yellow');
  });

  it('pantangan yang tidak dilaporkan dihitung tidak dipatuhi', () => {
    const r = computeDay([game, food], [{ abstinence_id: 'food', kept: true }], '2026-12-14');
    expect(r?.energy).toBe(0.5);
  });

  it('mengabaikan pantangan di luar hari aktif, sebelum mulai, atau sudah diarsipkan', () => {
    const weekdays: AbstinenceRule = { ...food, id: 'wd', active_days: [1, 2, 3, 4, 5] };
    expect(isActiveOn(weekdays, '2026-12-13')).toBe(false); // Minggu
    expect(isActiveOn(weekdays, '2026-12-14')).toBe(true); // Senin
    expect(isActiveOn({ ...food, starts_on: '2026-12-20' }, '2026-12-14')).toBe(false);
    expect(isActiveOn({ ...food, archived_at: '2026-12-14T02:00:00Z' }, '2026-12-14')).toBe(false);
    expect(computeDay([weekdays], [], '2026-12-13')).toBeNull();
  });
});

describe('kesehatan dan AB Mix', () => {
  it('5 hari merah berturut-turut membuat semua daun gugur', () => {
    expect(foldDays(run('2026-12-01', ['red', 'red', 'red', 'red', 'red'])).health).toBe(0);
  });

  it('satu hari merah langsung tertutup oleh hari hijau berikutnya', () => {
    expect(foldDays(run('2026-12-01', ['green', 'red', 'green'])).health).toBe(5);
  });

  it('hari kuning tidak mengubah kesehatan', () => {
    expect(foldDays(run('2026-12-01', ['red', 'yellow', 'yellow'])).health).toBe(4);
  });

  it('kesehatan pulih satu tingkat per hari hijau', () => {
    const s = foldDays(run('2026-12-01', ['red', 'red', 'red', 'red', 'red', 'green', 'green']));
    expect(s.health).toBe(2);
  });

  it('memberi 1 AB Mix setiap 7 hari hijau, maksimal 2', () => {
    const greens = Array<DayRecord['color']>(21).fill('green');
    expect(foldDays(run('2026-12-01', greens.slice(0, 6))).abMix).toBe(0);
    expect(foldDays(run('2026-12-01', greens.slice(0, 7))).abMix).toBe(1);
    expect(foldDays(run('2026-12-01', greens)).abMix).toBe(2);
  });

  it('AB Mix menyelamatkan hari merah hanya jika tersedia', () => {
    const days = run('2026-12-01', Array(7).fill('green'));
    days.push(day('2026-12-08', 'red', 0, true));
    days.push(day('2026-12-09', 'red', 0, true));
    const s = foldDays(days);
    expect(s.abMixHonored).toEqual(['2026-12-08']);
    expect(s.abMix).toBe(0);
    expect(s.health).toBe(4);
  });

  it('total energi dijumlahkan dari seluruh hari', () => {
    expect(foldDays(run('2026-12-01', ['green', 'yellow', 'red'])).totalEnergy).toBe(1.5);
  });
});

describe('tanaman', () => {
  it('tahap tumbuh selada mengikuti ambang 3, 7, 14, 30', () => {
    expect(stageFor('selada', 0).current.key).toBe('semai');
    expect(stageFor('selada', 3).current.key).toBe('tunas');
    expect(stageFor('selada', 13.5).current.key).toBe('pindah');
    expect(stageFor('selada', 30).current.key).toBe('panen');
    expect(stageFor('selada', 30).next).toBeNull();
  });

  it('stroberi berbunga di 30 dan siap panen di 66', () => {
    expect(stageFor('stroberi', 30).current.key).toBe('bunga');
    expect(stageFor('stroberi', 66).current.key).toBe('panen');
  });

  it('panen butuh target tercapai dan kesehatan minimal 3', () => {
    expect(canHarvest(30, 30, 3)).toBe(true);
    expect(canHarvest(30, 30, 2)).toBe(false);
    expect(canHarvest(29, 30, 5)).toBe(false);
  });

  it('stroberi terbuka setelah panen pertama', () => {
    expect(unlockedPlants(0)).toEqual(['selada', 'pakcoy']);
    expect(unlockedPlants(1)).toContain('stroberi');
  });
});
