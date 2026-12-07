import { AlertTriangle, TrendingUp } from 'lucide-react';
import { FACILITY_LABELS, WorkoutLog } from '../types';
import { formatTimestamp } from '../utils/dateUtils';

interface ProgressHistoryViewProps {
  logs: WorkoutLog[];
  loading: boolean;
  onGoToWorkouts: () => void;
}

export function ProgressHistoryView({ logs, loading, onGoToWorkouts }: ProgressHistoryViewProps) {
  const avgMoodShift =
    logs.length > 0
      ? (logs.reduce((acc, l) => acc + l.deltas.moodDelta, 0) / logs.length).toFixed(1)
      : '0.0';
  const avgPainShift =
    logs.length > 0
      ? (logs.reduce((acc, l) => acc + l.deltas.painDelta, 0) / logs.length).toFixed(1)
      : '0.0';
  const avgConfidenceShift =
    logs.length > 0
      ? Math.round(logs.reduce((acc, l) => acc + l.deltas.confidenceDelta, 0) / logs.length)
      : 0;
  const totalPoints = logs.reduce((acc, l) => acc + l.pointsAwarded, 0);

  return (
    <div className="space-y-6">
      {/* Personal Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E4E2DC] rounded-xl p-4">
          <span className="text-xs text-[#767D89]">Sessions Logged</span>
          <div className="font-mono-nums text-2xl font-bold text-[#111315] mt-1">
            {logs.length}
          </div>
        </div>
        <div className="bg-white border border-[#E4E2DC] rounded-xl p-4">
          <span className="text-xs text-[#767D89]">Avg Mood Change</span>
          <div className="font-mono-nums text-2xl font-bold text-[#15803D] mt-1">
            {Number(avgMoodShift) >= 0 ? `+${avgMoodShift}` : avgMoodShift}
          </div>
        </div>
        <div className="bg-white border border-[#E4E2DC] rounded-xl p-4">
          <span className="text-xs text-[#767D89]">Avg Pain Delta</span>
          <div className="font-mono-nums text-2xl font-bold text-[#111315] mt-1">
            {Number(avgPainShift) > 0 ? `+${avgPainShift}` : avgPainShift}
          </div>
        </div>
        <div className="bg-white border border-[#E4E2DC] rounded-xl p-4">
          <span className="text-xs text-[#767D89]">Avg Confidence Shift</span>
          <div className="font-mono-nums text-2xl font-bold text-[#C88A11] mt-1">
            {avgConfidenceShift >= 0 ? `+${avgConfidenceShift}%` : `${avgConfidenceShift}%`}
          </div>
        </div>
      </div>

      {/* History List */}
      <div className="bg-white border border-[#E4E2DC] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E2DC] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#C88A11]" />
            <h2 className="font-display text-base font-bold text-[#111315]">
              Before & After Training Logbook
            </h2>
          </div>
          <span className="font-mono-nums text-xs font-semibold text-[#4B515C]">
            {totalPoints} total pts
          </span>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-[#F8F7F4] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-[#4B515C]">
              You haven’t logged a training check-in yet. Pick a workout to record your first before-and-after readiness score.
            </p>
            <button
              type="button"
              onClick={onGoToWorkouts}
              className="px-4 py-2 bg-[#C88A11] text-white text-xs font-semibold rounded-lg hover:bg-[#AD750B] cursor-pointer"
            >
              Browse Workouts
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#E4E2DC]">
            {logs.map((log) => (
              <div key={log.id} className="p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-[#767D89] flex flex-wrap items-center gap-2">
                      <span className="font-mono-nums font-semibold text-[#111315]">
                        Week {log.weekNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{FACILITY_LABELS[log.facility]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimestamp(log.createdAt)}</span>
                    </div>
                    <h3 className="font-display font-semibold text-base text-[#111315] mt-0.5">
                      {log.workoutTitle}
                    </h3>
                  </div>

                  <div className="flex items-center gap-3 font-mono-nums text-xs shrink-0">
                    {log.pre.injuryFlagged && (
                      <span className="inline-flex items-center gap-1 text-[#B91C1C] font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Mod: {log.pre.injuryArea}
                      </span>
                    )}
                    <span className="font-bold text-[#111315]">+{log.pointsAwarded} pts</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3 rounded-lg bg-[#F8F7F4] text-xs font-mono-nums">
                  <div>
                    <span className="text-[#767D89] font-sans block">Mood (Pre → Post)</span>
                    <span className="font-semibold text-[#111315]">
                      {log.pre.mood} → {log.post.mood}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#767D89] font-sans block">Energy (Pre → Post)</span>
                    <span className="font-semibold text-[#111315]">
                      {log.pre.energy} → {log.post.energy}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#767D89] font-sans block">Pain (NRS-11)</span>
                    <span className="font-semibold text-[#111315]">
                      {log.pre.pain} → {log.post.pain}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#767D89] font-sans block">Confidence</span>
                    <span className="font-semibold text-[#111315]">
                      {log.pre.confidence}% → {log.post.confidence}%
                    </span>
                  </div>
                  <div>
                    <span className="text-[#767D89] font-sans block">Session RPE</span>
                    <span className="font-semibold text-[#111315]">{log.post.rpe} / 10</span>
                  </div>
                </div>

                {log.post.notes && (
                  <p className="text-xs text-[#4B515C] italic">“{log.post.notes}”</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
