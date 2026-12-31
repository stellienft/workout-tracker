-- Optional trainer-prescribed starting load for a template exercise.
-- When set, the workout logger pre-fills every set with this weight (and the
-- fixed rep target), so a member can just tick each set off.
alter table public.workout_template_exercises
  add column if not exists target_weight_kg numeric;

comment on column public.workout_template_exercises.target_weight_kg is
  'Optional starting load (kg) a trainer prescribes. When set, the workout logger pre-fills each set with this weight and the fixed rep target.';
