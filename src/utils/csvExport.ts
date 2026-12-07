import { WorkoutLog } from '../types';

function escapeCsvCell(value: string | number | boolean): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportResearchCsv(logs: WorkoutLog[]): void {
  const headers = [
    'log_id',
    'participant_id',
    'event_group',
    'week_number',
    'facility',
    'workout_title',
    'difficulty_used',
    'pre_mood_1_5',
    'pre_energy_1_5',
    'pre_pain_nrs11',
    'pre_soreness_0_10',
    'pre_confidence_pct',
    'injury_flagged',
    'injury_area',
    'post_mood_1_5',
    'post_energy_1_5',
    'post_pain_nrs11',
    'post_soreness_0_10',
    'session_rpe_1_10',
    'fatigue_impact_1_5',
    'post_confidence_pct',
    'delta_mood',
    'delta_energy',
    'delta_pain',
    'delta_confidence',
    'completed_exercises',
    'points_awarded',
    'challenge_bonus',
    'logged_at',
  ];

  const rows = logs.map((log) => {
    let loggedAt = '';
    if (
      log.createdAt &&
      typeof log.createdAt === 'object' &&
      'toDate' in log.createdAt &&
      typeof (log.createdAt as { toDate: () => Date }).toDate === 'function'
    ) {
      loggedAt = (log.createdAt as { toDate: () => Date }).toDate().toISOString();
    }

    return [
      log.id,
      log.participantId,
      log.eventGroup,
      log.weekNumber,
      log.facility,
      log.workoutTitle,
      log.difficultyUsed,
      log.pre.mood,
      log.pre.energy,
      log.pre.pain,
      log.pre.soreness,
      log.pre.confidence,
      log.pre.injuryFlagged,
      log.pre.injuryArea,
      log.post.mood,
      log.post.energy,
      log.post.pain,
      log.post.soreness,
      log.post.rpe,
      log.post.fatigueImpact,
      log.post.confidence,
      log.deltas.moodDelta,
      log.deltas.energyDelta,
      log.deltas.painDelta,
      log.deltas.confidenceDelta,
      log.completedExercisesCount,
      log.pointsAwarded,
      log.isChallengeBonus,
      loggedAt,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `fhsu_rodeo_heart_lab_logs_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
