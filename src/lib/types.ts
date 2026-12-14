import type { AbstinenceType, DayColor } from './engine';

export type ProofType = 'screenshot' | 'photo' | 'none';

export interface Profile {
  id: string;
  name: string | null;
  timezone: string;
  reminder_time: string; // "21:00:00"
  theme: string;
  onboarded_at: string | null;
  health: number;
  ab_mix_count: number;
  green_days_total: number;
}

export interface Abstinence {
  id: string;
  title: string;
  type: AbstinenceType;
  limit_value: number | null;
  unit: string | null;
  active_days: number[];
  if_then_plan: string | null;
  proof_type: ProofType;
  starts_on: string;
  archived_at: string | null;
}

export type AbstinenceDraft = Omit<Abstinence, 'id' | 'starts_on' | 'archived_at'>;

export interface CheckIn {
  abstinence_id: string;
  kept: boolean;
  actual_value: number | null;
  proof_path: string | null;
  note: string | null;
}

export interface DayLog {
  id: string;
  date: string;
  energy: number;
  color: DayColor;
  ab_mix_used: boolean;
  health_after: number;
  checked_in: boolean;
  locked_at: string | null;
  check_ins?: CheckIn[];
}

export interface PlantCycle {
  id: string;
  plant_type: string;
  growth_target: number;
  growth: number;
  started_at: string;
  harvested_at: string | null;
  avg_energy: number | null;
}

export interface CheckInEntryInput {
  abstinence_id: string;
  kept?: boolean;
  actual_value?: number | null;
  proof_path?: string | null;
  note?: string | null;
}

export interface SubmitResult {
  date: string;
  energy: number;
  color: DayColor;
  ab_mix_applied: boolean;
  garden: {
    health: number;
    ab_mix_count: number;
    green_days_total: number;
    cycle: { plant_type: string; growth: number; growth_target: number; stage: string } | null;
  };
}
