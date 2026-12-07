import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Pause,
  Play,
  PlayCircle,
  RotateCcw,
  Timer,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DifficultyTrack,
  EVENT_GROUP_LABELS,
  ExerciseItem,
  FACILITY_LABELS,
  LeaderboardEntry,
  UserProfile,
  Workout,
  WorkoutLog,
} from '../types';
import { getIsoWeekKey, getPreviousIsoWeekKey } from '../utils/dateUtils';
import { VideoCoachModal } from './VideoCoachModal';

interface CheckInSessionFlowProps {
  profile: UserProfile;
  workouts: Workout[];
  initialWorkout: Workout | null;
  onCancel: () => void;
  onCompleted: (savedLog: WorkoutLog) => void;
}

const MOOD_LABELS = [
  { val: 1, label: 'Drained' },
  { val: 2, label: 'Low' },
  { val: 3, label: 'Steady' },
  { val: 4, label: 'Good' },
  { val: 5, label: 'Dialed In' },
];

const ENERGY_LABELS = [
  { val: 1, label: 'Exhausted' },
  { val: 2, label: 'Tired' },
  { val: 3, label: 'Moderate' },
  { val: 4, label: 'Ready' },
  { val: 5, label: 'Peak' },
];

const INJURY_AREAS = [
  'Lower Back',
  'Knees',
  'Hips / Groin',
  'Shoulder',
  'Wrist / Forearm',
  'Ankle / Foot',
  'Neck',
  'Other',
];

export function CheckInSessionFlow({
  profile,
  workouts,
  initialWorkout,
  onCancel,
  onCompleted,
}: CheckInSessionFlowProps) {
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string>(
    initialWorkout?.id || workouts[0]?.id || ''
  );
  const selectedWorkout = workouts.find((w) => w.id === selectedWorkoutId) || initialWorkout || workouts[0] || null;

  const [step, setStep] = useState<'pre' | 'active' | 'post'>('pre');
  const [difficultyUsed, setDifficultyUsed] = useState<DifficultyTrack>(
    selectedWorkout?.difficulty === 'standard' ? 'standard' : profile.preferredDifficulty
  );

  // Pre-workout state
  const [preMood, setPreMood] = useState(3);
  const [preEnergy, setPreEnergy] = useState(3);
  const [prePain, setPrePain] = useState(2);
  const [preSoreness, setPreSoreness] = useState(3);
  const [preConfidence, setPreConfidence] = useState(75);
  const [injuryFlagged, setInjuryFlagged] = useState(false);
  const [injuryArea, setInjuryArea] = useState('Lower Back');
  const [injuryNotes, setInjuryNotes] = useState('');

  // Active workout state
  const [completedExIds, setCompletedExIds] = useState<Record<string, boolean>>({});
  const [activeVideoEx, setActiveVideoEx] = useState<ExerciseItem | null>(null);
  const [timerSeconds, setTimerSeconds] = useState(30);
  const [timerRemaining, setTimerRemaining] = useState(30);
  const [timerRunning, setTimerRunning] = useState(false);

  // Post-workout state
  const [postMood, setPostMood] = useState(4);
  const [postEnergy, setPostEnergy] = useState(4);
  const [postPain, setPostPain] = useState(2);
  const [postSoreness, setPostSoreness] = useState(4);
  const [rpe, setRpe] = useState(7);
  const [fatigueImpact, setFatigueImpact] = useState(2);
  const [postConfidence, setPostConfidence] = useState(85);
  const [postNotes, setPostNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setTimerRemaining((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning]);

  useEffect(() => {
    if (selectedWorkout) {
      setDifficultyUsed(
        selectedWorkout.difficulty === 'standard' ? 'standard' : profile.preferredDifficulty
      );
      setCompletedExIds({});
    }
  }, [selectedWorkoutId, selectedWorkout, profile.preferredDifficulty]);

  function handleInjuryToggle(checked: boolean) {
    setInjuryFlagged(checked);
    if (checked) {
      setDifficultyUsed('easy');
    }
  }

  function applyTimerPreset(secs: number) {
    setTimerRunning(false);
    setTimerSeconds(secs);
    setTimerRemaining(secs);
  }

  function toggleExercise(exId: string) {
    setCompletedExIds((prev) => ({ ...prev, [exId]: !prev[exId] }));
  }

  function startPostStep() {
    setPostMood(Math.min(5, preMood + 1));
    setPostPain(prePain);
    setPostConfidence(Math.min(100, preConfidence + 5));
    setStep('post');
  }

  if (!selectedWorkout) {
    return (
      <div className="bg-white border border-[#E4E2DC] rounded-xl p-8 text-center space-y-4">
        <p className="text-sm text-[#4B515C]">
          No workouts are available in the library yet. Once your HEART Lab researcher loads the curriculum, you can check in here.
        </p>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-xs font-semibold border border-[#E4E2DC] rounded-lg hover:bg-[#F8F7F4] cursor-pointer"
        >
          Back to Overview
        </button>
      </div>
    );
  }

  const completedCount = selectedWorkout.exercises.filter((ex) => completedExIds[ex.id]).length;
  const allCompleted = completedCount === selectedWorkout.exercises.length && selectedWorkout.exercises.length > 0;
  const isChallenge = selectedWorkout.facility === 'team_challenge';
  const basePoints = isChallenge ? 75 : 50;
  const completionBonus = allCompleted ? 25 : 0;
  const totalPointsEarned = Math.min(250, basePoints + completionBonus);

  const moodDelta = postMood - preMood;
  const energyDelta = postEnergy - preEnergy;
  const painDelta = postPain - prePain;
  const confidenceDelta = postConfidence - preConfidence;

  function computePublicLabel(): string {
    if (profile.displayPreference === 'fullName') return profile.displayName.slice(0, 80);
    if (profile.displayPreference === 'nickname') return profile.alias.slice(0, 80);
    return profile.participantId.slice(0, 80);
  }

  async function handleSubmitSession(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedWorkout) return;
    setSubmitting(true);
    setErrorMsg(null);

    const logId = `log_${profile.uid.slice(0, 8)}_${Date.now()}`;
    const logRef = doc(db, 'workoutLogs', logId);
    const lbRef = doc(db, 'leaderboardEntries', profile.uid);

    const currentWeekKey = getIsoWeekKey();
    const prevWeekKey = getPreviousIsoWeekKey();

    try {
      let existingLb: LeaderboardEntry | null = null;
      try {
        const snap = await getDoc(lbRef);
        if (snap.exists()) {
          existingLb = snap.data() as LeaderboardEntry;
        }
      } catch (readErr) {
        handleFirestoreError(readErr, OperationType.GET, `leaderboardEntries/${profile.uid}`);
      }

      let nextWeeklySessions = 1;
      let nextStreak = 1;
      if (existingLb) {
        if (existingLb.lastWeekKey === currentWeekKey) {
          nextWeeklySessions = Math.min(30, (existingLb.weeklySessions || 0) + 1);
          nextStreak = Math.max(1, existingLb.currentStreak || 1);
        } else if (existingLb.lastWeekKey === prevWeekKey) {
          nextWeeklySessions = 1;
          nextStreak = Math.min(365, (existingLb.currentStreak || 0) + 1);
        } else {
          nextWeeklySessions = 1;
          nextStreak = 1;
        }
      }

      const logPayload: WorkoutLog = {
        id: logId,
        uid: profile.uid,
        participantId: profile.participantId,
        eventGroup: profile.eventGroup,
        workoutId: selectedWorkout.id,
        workoutTitle: selectedWorkout.title.slice(0, 140),
        facility: selectedWorkout.facility,
        weekNumber: selectedWorkout.weekNumber,
        difficultyUsed,
        pre: {
          mood: preMood,
          energy: preEnergy,
          pain: prePain,
          soreness: preSoreness,
          confidence: preConfidence,
          injuryFlagged,
          injuryArea: injuryFlagged ? injuryArea.slice(0, 80) : '',
          injuryNotes: injuryFlagged ? injuryNotes.trim().slice(0, 400) : '',
        },
        post: {
          mood: postMood,
          energy: postEnergy,
          pain: postPain,
          soreness: postSoreness,
          rpe,
          fatigueImpact,
          confidence: postConfidence,
          notes: postNotes.trim().slice(0, 500),
        },
        deltas: {
          moodDelta,
          energyDelta,
          painDelta,
          confidenceDelta,
        },
        completedExercisesCount: completedCount,
        pointsAwarded: totalPointsEarned,
        isChallengeBonus: isChallenge,
      };

      const batch = writeBatch(db);
      batch.set(logRef, {
        ...logPayload,
        createdAt: serverTimestamp(),
      });

      const prevTotal = existingLb?.totalPoints || 0;
      const prevWorkoutPts = existingLb?.workoutPoints || 0;
      const prevChallengePts = existingLb?.challengePoints || 0;
      const prevSessions = existingLb?.sessionsCompleted || 0;

      batch.set(lbRef, {
        uid: profile.uid,
        publicLabel: computePublicLabel(),
        eventGroup: profile.eventGroup,
        totalPoints: Math.min(100000, prevTotal + totalPointsEarned),
        workoutPoints: Math.min(100000, prevWorkoutPts + (isChallenge ? 0 : totalPointsEarned)),
        challengePoints: Math.min(100000, prevChallengePts + (isChallenge ? totalPointsEarned : 0)),
        sessionsCompleted: Math.min(5000, prevSessions + 1),
        currentStreak: nextStreak,
        weeklySessions: nextWeeklySessions,
        lastWeekKey: currentWeekKey,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      onCompleted(logPayload);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, `workoutLogs/${logId}`);
      } catch (wrapped) {
        setErrorMsg(wrapped instanceof Error ? wrapped.message : 'Unable to save workout log.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header & Step Progress */}
      <div className="bg-white border border-[#E4E2DC] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B515C] hover:text-[#111315] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Exit Session
          </button>
          <span className="text-xs font-mono-nums text-[#767D89]">
            Participant {profile.participantId} · {EVENT_GROUP_LABELS[profile.eventGroup]}
          </span>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { key: 'pre', label: '1. Before Check-In' },
            { key: 'active', label: '2. Workout & Video' },
            { key: 'post', label: '3. After Check-In' },
          ].map((item) => (
            <div
              key={item.key}
              className={`py-2 px-3 rounded-lg text-xs font-semibold text-center border ${
                step === item.key
                  ? 'bg-[#111315] text-white border-[#111315]'
                  : 'bg-[#F8F7F4] text-[#767D89] border-[#E4E2DC]'
              }`}
            >
              {item.label}
            </div>
          ))}
        </div>

        {/* Workout Selector */}
        {step === 'pre' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#111315] mb-1">
                Selected Workout
              </label>
              <select
                value={selectedWorkout.id}
                onChange={(e) => setSelectedWorkoutId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#C88A11]"
              >
                {workouts.map((w) => (
                  <option key={w.id} value={w.id}>
                    Wk {w.weekNumber} · {w.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111315] mb-1">
                Session Track
              </label>
              <select
                value={difficultyUsed}
                onChange={(e) => setDifficultyUsed(e.target.value as DifficultyTrack)}
                className="w-full px-3 py-2 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#C88A11]"
              >
                <option value="easy">Easy / Regression</option>
                <option value="standard">Standard Team</option>
                <option value="hard">Hard / Progression</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-xl text-sm text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {/* STEP 1: PRE-WORKOUT */}
      {step === 'pre' && (
        <div className="bg-white border border-[#E4E2DC] rounded-xl p-5 sm:p-6 space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold text-[#111315]">
              How Does Your Body Feel Before Training?
            </h2>
            <p className="text-xs text-[#4B515C] mt-1">
              {FACILITY_LABELS[selectedWorkout.facility]} · Week {selectedWorkout.weekNumber}
            </p>
          </div>

          {/* Mood 1-5 */}
          <div>
            <label className="block text-xs font-semibold text-[#111315] mb-2">
              Pre-Workout Feeling / Readiness (1–5)
            </label>
            <div className="grid grid-cols-5 gap-2">
              {MOOD_LABELS.map((m) => (
                <button
                  key={m.val}
                  type="button"
                  onClick={() => setPreMood(m.val)}
                  className={`py-2.5 px-1.5 rounded-lg border text-center transition-colors cursor-pointer min-h-[44px] ${
                    preMood === m.val
                      ? 'border-[#C88A11] bg-[#FEF7E6] text-[#111315]'
                      : 'border-[#E4E2DC] bg-white text-[#4B515C] hover:border-[#C88A11]/50'
                  }`}
                >
                  <div className="font-mono-nums text-sm font-bold">{m.val}</div>
                  <div className="text-[11px] truncate">{m.label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Energy 1-5 */}
          <div>
            <label className="block text-xs font-semibold text-[#111315] mb-2">
              Pre-Workout Energy Level (1–5)
            </label>
            <div className="grid grid-cols-5 gap-2">
              {ENERGY_LABELS.map((item) => (
                <button
                  key={item.val}
                  type="button"
                  onClick={() => setPreEnergy(item.val)}
                  className={`py-2.5 px-1.5 rounded-lg border text-center transition-colors cursor-pointer min-h-[44px] ${
                    preEnergy === item.val
                      ? 'border-[#C88A11] bg-[#FEF7E6] text-[#111315]'
                      : 'border-[#E4E2DC] bg-white text-[#4B515C] hover:border-[#C88A11]/50'
                  }`}
                >
                  <div className="font-mono-nums text-sm font-bold">{item.val}</div>
                  <div className="text-[11px] truncate">{item.label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Pain & Soreness Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="p-4 rounded-lg bg-[#F8F7F4] border border-[#E4E2DC] space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#111315]">
                  NRS-11 Current Pain (0–10)
                </label>
                <span className="font-mono-nums text-sm font-bold text-[#111315]">
                  {prePain} / 10
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                value={prePain}
                onChange={(e) => setPrePain(Number(e.target.value))}
                className="w-full accent-[#C88A11]"
              />
              <div className="flex justify-between text-[11px] text-[#767D89]">
                <span>0 No Pain</span>
                <span>10 Worst Pain</span>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[#F8F7F4] border border-[#E4E2DC] space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#111315]">
                  Muscle Soreness (0–10)
                </label>
                <span className="font-mono-nums text-sm font-bold text-[#111315]">
                  {preSoreness} / 10
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                value={preSoreness}
                onChange={(e) => setPreSoreness(Number(e.target.value))}
                className="w-full accent-[#C88A11]"
              />
              <div className="flex justify-between text-[11px] text-[#767D89]">
                <span>0 Fresh</span>
                <span>10 Extremely Sore</span>
              </div>
            </div>
          </div>

          {/* Self-Efficacy / Confidence */}
          <div className="p-4 rounded-lg bg-[#F8F7F4] border border-[#E4E2DC] space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#111315]">
                Physical Confidence / Self-Efficacy (0–100%)
              </label>
              <span className="font-mono-nums text-sm font-bold text-[#111315]">
                {preConfidence}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={preConfidence}
              onChange={(e) => setPreConfidence(Number(e.target.value))}
              className="w-full accent-[#C88A11]"
            />
          </div>

          {/* Injury / Modification Flag */}
          <div className="p-4 rounded-lg border border-[#E4E2DC] space-y-3">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={injuryFlagged}
                onChange={(e) => handleInjuryToggle(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#B91C1C]"
              />
              <div>
                <span className="text-sm font-semibold text-[#111315]">
                  Flag Pain or Request Exercise Modification
                </span>
                <p className="text-xs text-[#4B515C] mt-0.5">
                  Automatically switches workout guidance to Easy / Regression alternatives and alerts HEART Lab staff.
                </p>
              </div>
            </label>

            {injuryFlagged && (
              <div className="pt-2 space-y-3 border-t border-[#E4E2DC]">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#B91C1C]">
                  <AlertTriangle className="w-4 h-4" />
                  Modification active: follow Easy variations and stop any movement causing sharp pain.
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#111315] mb-1">
                      Body Area
                    </label>
                    <select
                      value={injuryArea}
                      onChange={(e) => setInjuryArea(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
                    >
                      {INJURY_AREAS.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#111315] mb-1">
                      Brief Pain Trigger Note
                    </label>
                    <input
                      type="text"
                      value={injuryNotes}
                      onChange={(e) => setInjuryNotes(e.target.value)}
                      placeholder="e.g. Tight lower back after roping practice"
                      maxLength={400}
                      className="w-full px-3 py-2 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setStep('active')}
            className="w-full py-3 px-5 bg-[#C88A11] hover:bg-[#AD750B] text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer min-h-[44px]"
          >
            <span>Begin Workout Session</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* STEP 2: ACTIVE WORKOUT & TIMER */}
      {step === 'active' && (
        <div className="space-y-4">
          {/* Isometric / Rest Timer */}
          <div className="bg-white border border-[#E4E2DC] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Timer className="w-5 h-5 text-[#C88A11]" />
              <div>
                <p className="text-xs font-semibold text-[#111315]">Hold & Rest Timer</p>
                <p className="font-mono-nums text-2xl font-bold text-[#111315]">
                  00:{String(timerRemaining).padStart(2, '0')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[20, 30, 45, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => applyTimerPreset(sec)}
                  className={`px-2.5 py-1.5 text-xs font-mono-nums font-semibold rounded-md border cursor-pointer ${
                    timerSeconds === sec
                      ? 'border-[#C88A11] bg-[#FEF7E6] text-[#111315]'
                      : 'border-[#E4E2DC] bg-[#F8F7F4] text-[#4B515C]'
                  }`}
                >
                  {sec}s
                </button>
              ))}

              <button
                type="button"
                onClick={() => setTimerRunning((prev) => !prev)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#111315] text-white rounded-md cursor-pointer"
              >
                {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {timerRunning ? 'Pause' : 'Start'}
              </button>

              <button
                type="button"
                onClick={() => applyTimerPreset(timerSeconds)}
                aria-label="Reset timer"
                className="p-1.5 border border-[#E4E2DC] rounded-md text-[#4B515C] hover:text-[#111315] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Exercise Checklist */}
          <div className="bg-white border border-[#E4E2DC] rounded-xl divide-y divide-[#E4E2DC]">
            <div className="p-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-[#111315]">
                  {selectedWorkout.title}
                </h2>
                <p className="text-xs text-[#767D89] mt-0.5">
                  Track: {difficultyUsed === 'easy' ? 'Easy / Modification' : difficultyUsed === 'hard' ? 'Hard / Progression' : 'Standard Team'}
                </p>
              </div>
              <span className="font-mono-nums text-xs font-semibold text-[#111315]">
                {completedCount} / {selectedWorkout.exercises.length} done
              </span>
            </div>

            {selectedWorkout.exercises.map((ex) => {
              const isDone = Boolean(completedExIds[ex.id]);
              return (
                <div key={ex.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleExercise(ex.id)}
                      className="flex items-start gap-3 text-left flex-1 cursor-pointer"
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-5 h-5 text-[#767D89] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className={`text-sm font-semibold ${isDone ? 'line-through text-[#767D89]' : 'text-[#111315]'}`}>
                          {ex.name}
                        </div>
                        <div className="text-xs font-mono-nums text-[#4B515C]">
                          {ex.sets} sets × {ex.repsOrTime} · {ex.muscles}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveVideoEx(ex)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#E4E2DC] rounded-lg hover:border-[#C88A11] shrink-0 cursor-pointer"
                    >
                      <PlayCircle className="w-3.5 h-3.5 text-[#C88A11]" />
                      Demo
                    </button>
                  </div>

                  <div className="pl-8 text-xs text-[#4B515C] space-y-1">
                    <p>
                      <span className="font-semibold text-[#111315]">
                        {difficultyUsed === 'easy' ? 'Easy Cue: ' : difficultyUsed === 'hard' ? 'Hard Cue: ' : 'Form Cue: '}
                      </span>
                      {difficultyUsed === 'easy'
                        ? ex.easyMod
                        : difficultyUsed === 'hard'
                          ? ex.hardMod
                          : ex.rodeoWhy}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStep('pre')}
              className="px-4 py-3 text-xs font-semibold border border-[#E4E2DC] bg-white rounded-lg hover:bg-[#F8F7F4] cursor-pointer min-h-[44px]"
            >
              Back
            </button>
            <button
              type="button"
              onClick={startPostStep}
              className="flex-1 py-3 px-5 bg-[#C88A11] hover:bg-[#AD750B] text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer min-h-[44px]"
            >
              <span>Finish & Log Post-Workout Check-In</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: POST-WORKOUT CHECK-IN */}
      {step === 'post' && (
        <form onSubmit={handleSubmitSession} className="bg-white border border-[#E4E2DC] rounded-xl p-5 sm:p-6 space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold text-[#111315]">
              How Do You Feel After Training?
            </h2>
            <p className="text-xs text-[#4B515C] mt-1">
              Compare your post-session readiness and record your training effort (RPE).
            </p>
          </div>

          {/* Post Mood */}
          <div>
            <label className="block text-xs font-semibold text-[#111315] mb-2">
              Post-Workout Feeling (1–5)
            </label>
            <div className="grid grid-cols-5 gap-2">
              {MOOD_LABELS.map((m) => (
                <button
                  key={m.val}
                  type="button"
                  onClick={() => setPostMood(m.val)}
                  className={`py-2.5 px-1.5 rounded-lg border text-center transition-colors cursor-pointer min-h-[44px] ${
                    postMood === m.val
                      ? 'border-[#C88A11] bg-[#FEF7E6] text-[#111315]'
                      : 'border-[#E4E2DC] bg-white text-[#4B515C]'
                  }`}
                >
                  <div className="font-mono-nums text-sm font-bold">{m.val}</div>
                  <div className="text-[11px] truncate">{m.label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Post Energy */}
          <div>
            <label className="block text-xs font-semibold text-[#111315] mb-2">
              Post-Workout Energy (1–5)
            </label>
            <div className="grid grid-cols-5 gap-2">
              {ENERGY_LABELS.map((item) => (
                <button
                  key={item.val}
                  type="button"
                  onClick={() => setPostEnergy(item.val)}
                  className={`py-2.5 px-1.5 rounded-lg border text-center transition-colors cursor-pointer min-h-[44px] ${
                    postEnergy === item.val
                      ? 'border-[#C88A11] bg-[#FEF7E6] text-[#111315]'
                      : 'border-[#E4E2DC] bg-white text-[#4B515C]'
                  }`}
                >
                  <div className="font-mono-nums text-sm font-bold">{item.val}</div>
                  <div className="text-[11px] truncate">{item.label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Post Pain, Soreness, RPE, Fatigue Impact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-[#F8F7F4] border border-[#E4E2DC] space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span>Post-Workout Pain (0–10)</span>
                <span className="font-mono-nums">{postPain} / 10</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                value={postPain}
                onChange={(e) => setPostPain(Number(e.target.value))}
                className="w-full accent-[#C88A11]"
              />
            </div>

            <div className="p-4 rounded-lg bg-[#F8F7F4] border border-[#E4E2DC] space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span>Post-Workout Soreness (0–10)</span>
                <span className="font-mono-nums">{postSoreness} / 10</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                value={postSoreness}
                onChange={(e) => setPostSoreness(Number(e.target.value))}
                className="w-full accent-[#C88A11]"
              />
            </div>

            <div className="p-4 rounded-lg bg-[#F8F7F4] border border-[#E4E2DC] space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span>Session RPE Effort (1–10)</span>
                <span className="font-mono-nums">{rpe} / 10</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={rpe}
                onChange={(e) => setRpe(Number(e.target.value))}
                className="w-full accent-[#C88A11]"
              />
              <div className="flex justify-between text-[11px] text-[#767D89]">
                <span>1 Very Light</span>
                <span>10 Max Effort</span>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[#F8F7F4] border border-[#E4E2DC] space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span>Arena Practice Fatigue Impact (1–5)</span>
                <span className="font-mono-nums">{fatigueImpact} / 5</span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                value={fatigueImpact}
                onChange={(e) => setFatigueImpact(Number(e.target.value))}
                className="w-full accent-[#C88A11]"
              />
              <div className="flex justify-between text-[11px] text-[#767D89]">
                <span>1 No Interference</span>
                <span>5 Heavy Fatigue</span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#F8F7F4] border border-[#E4E2DC] space-y-2">
            <div className="flex justify-between text-xs font-semibold">
              <span>Post-Workout Physical Confidence (0–100%)</span>
              <span className="font-mono-nums">{postConfidence}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={postConfidence}
              onChange={(e) => setPostConfidence(Number(e.target.value))}
              className="w-full accent-[#C88A11]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#111315] mb-1.5">
              Optional Session Notes (Form wins, PRs, or soreness cues)
            </label>
            <textarea
              value={postNotes}
              onChange={(e) => setPostNotes(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="e.g. Copenhagen plank felt strong; stayed in Easy track on lunges."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#C88A11]"
            />
          </div>

          {/* Live Before vs After Delta Summary */}
          <div className="p-4 rounded-lg bg-[#FEF7E6] border border-[#F3DFB1] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#926206]">
                Session Before vs. After Delta
              </span>
              <span className="font-mono-nums text-xs font-bold text-[#111315]">
                +{totalPointsEarned} pts earned
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono-nums">
              <div>
                <span className="text-[#767D89] font-sans block">Mood</span>
                <span className="font-bold text-[#111315]">
                  {moodDelta >= 0 ? `+${moodDelta}` : moodDelta}
                </span>
              </div>
              <div>
                <span className="text-[#767D89] font-sans block">Energy</span>
                <span className="font-bold text-[#111315]">
                  {energyDelta >= 0 ? `+${energyDelta}` : energyDelta}
                </span>
              </div>
              <div>
                <span className="text-[#767D89] font-sans block">Pain</span>
                <span className="font-bold text-[#111315]">
                  {painDelta > 0 ? `+${painDelta}` : painDelta}
                </span>
              </div>
              <div>
                <span className="text-[#767D89] font-sans block">Confidence</span>
                <span className="font-bold text-[#111315]">
                  {confidenceDelta >= 0 ? `+${confidenceDelta}%` : `${confidenceDelta}%`}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStep('active')}
              className="px-4 py-3 text-xs font-semibold border border-[#E4E2DC] rounded-lg hover:bg-[#F8F7F4] cursor-pointer min-h-[44px]"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-3 px-5 bg-[#111315] hover:bg-[#262A2F] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
            >
              {submitting ? 'Saving Check-In...' : `Submit Check-In & Claim +${totalPointsEarned} Points`}
            </button>
          </div>
        </form>
      )}

      {activeVideoEx && (
        <VideoCoachModal
          exercise={activeVideoEx}
          workoutTitle={selectedWorkout.title}
          isResearcher={profile.role === 'researcher'}
          onClose={() => setActiveVideoEx(null)}
        />
      )}
    </div>
  );
}
