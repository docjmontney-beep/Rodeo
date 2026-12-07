import { useState } from 'react';
import {
  AlertTriangle,
  Download,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
  Video,
} from 'lucide-react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DifficultyTrack,
  EVENT_GROUP_LABELS,
  ExerciseItem,
  FACILITY_LABELS,
  FacilityType,
  UserProfile,
  Workout,
  WorkoutEventScope,
  WorkoutLog,
} from '../types';
import { exportResearchCsv } from '../utils/csvExport';
import { formatTimestamp } from '../utils/dateUtils';
import { isSafeHttpUrl } from '../utils/videoUtils';

interface ResearcherConsoleProps {
  profile: UserProfile;
  workouts: Workout[];
  allLogs: WorkoutLog[];
  rosterUsers: UserProfile[];
  onSeedCurriculum: () => Promise<void>;
  onRefreshResearchData: () => Promise<void>;
}

export function ResearcherConsole({
  profile,
  workouts,
  allLogs,
  rosterUsers,
  onSeedCurriculum,
  onRefreshResearchData,
}: ResearcherConsoleProps) {
  const [tab, setTab] = useState<'analytics' | 'flags' | 'builder' | 'roster'>('analytics');
  const [seeding, setSeeding] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Workout builder state
  const [weekNumber, setWeekNumber] = useState(1);
  const [facility, setFacility] = useState<FacilityType>('tfc');
  const [eventGroup, setEventGroup] = useState<WorkoutEventScope>('all');
  const [difficulty, setDifficulty] = useState<DifficultyTrack>('standard');
  const [title, setTitle] = useState('');
  const [focusSummary, setFocusSummary] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState(40);
  const [exercises, setExercises] = useState<ExerciseItem[]>([
    {
      id: `ex_${Date.now()}`,
      name: '',
      sets: '3',
      repsOrTime: '8-10 reps',
      muscles: '',
      rodeoWhy: '',
      partnerCue: 'Partner checks posture and counts clean reps.',
      easyMod: 'Reduce load or range of motion.',
      hardMod: 'Add pause or increase resistance.',
      videoUrl: '',
      formCues: ['Brace core before initiating movement', 'Control eccentric lowering'],
    },
  ]);
  const [savingWorkout, setSavingWorkout] = useState(false);

  // Inline video URL updates for existing workouts
  const [videoDrafts, setVideoDrafts] = useState<Record<string, string>>({});
  const [savingVideoKey, setSavingVideoKey] = useState<string | null>(null);

  const flaggedLogs = allLogs.filter((l) => l.pre.injuryFlagged);
  const avgPainDelta =
    allLogs.length > 0
      ? (allLogs.reduce((sum, l) => sum + l.deltas.painDelta, 0) / allLogs.length).toFixed(2)
      : '0.00';
  const avgMoodDelta =
    allLogs.length > 0
      ? (allLogs.reduce((sum, l) => sum + l.deltas.moodDelta, 0) / allLogs.length).toFixed(2)
      : '0.00';
  const avgConfidenceDelta =
    allLogs.length > 0
      ? Math.round(allLogs.reduce((sum, l) => sum + l.deltas.confidenceDelta, 0) / allLogs.length)
      : 0;

  async function handleSeed() {
    setSeeding(true);
    setStatusMsg(null);
    try {
      await onSeedCurriculum();
      setStatusMsg('8-week FHSU Rodeo HEART Lab curriculum synced to Firestore.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to seed curriculum.');
    } finally {
      setSeeding(false);
    }
  }

  function addExerciseRow() {
    setExercises((prev) => [
      ...prev,
      {
        id: `ex_${Date.now()}_${prev.length}`,
        name: '',
        sets: '3',
        repsOrTime: '10 reps',
        muscles: '',
        rodeoWhy: '',
        partnerCue: 'Partner checks posture and spots safely.',
        easyMod: 'Use lighter resistance or partial range.',
        hardMod: 'Increase resistance or tempo.',
        videoUrl: '',
        formCues: ['Maintain neutral spine alignment'],
      },
    ]);
  }

  function updateExerciseField(idx: number, field: keyof ExerciseItem, value: string) {
    setExercises((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  }

  function removeExerciseRow(idx: number) {
    if (exercises.length <= 1) return;
    setExercises((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleCreateWorkout(e: React.FormEvent) {
    e.preventDefault();
    const cleanExercises = exercises
      .filter((ex) => ex.name.trim())
      .slice(0, 20)
      .map((ex, idx) => ({
        ...ex,
        id: ex.id || `ex_${Date.now()}_${idx}`,
        name: ex.name.trim().slice(0, 100),
        muscles: (ex.muscles.trim() || 'Full Body Stability').slice(0, 120),
        rodeoWhy: (ex.rodeoWhy.trim() || 'Supports rodeo strength and injury resilience.').slice(0, 300),
        videoUrl: isSafeHttpUrl(ex.videoUrl) ? ex.videoUrl.trim().slice(0, 300) : '',
      }));

    if (!title.trim() || !focusSummary.trim() || cleanExercises.length === 0) {
      setStatusMsg('Please provide a workout title, focus summary, and at least one exercise.');
      return;
    }

    setSavingWorkout(true);
    setStatusMsg(null);
    const workoutId = `wk${weekNumber}_${facility}_${Date.now()}`;
    const ref = doc(db, 'workouts', workoutId);

    try {
      await setDoc(ref, {
        id: workoutId,
        weekNumber,
        facility,
        eventGroup,
        difficulty,
        title: title.trim().slice(0, 140),
        focusSummary: focusSummary.trim().slice(0, 500),
        estimatedMinutes: Math.max(5, Math.min(180, Number(estimatedMinutes) || 35)),
        exercises: cleanExercises,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setFocusSummary('');
      setStatusMsg('New workout published to the team library.');
      await onRefreshResearchData();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `workouts/${workoutId}`);
    } finally {
      setSavingWorkout(false);
    }
  }

  async function handleSaveExerciseVideo(workout: Workout, exerciseId: string) {
    const key = `${workout.id}::${exerciseId}`;
    const draftUrl = (videoDrafts[key] ?? '').trim();
    if (draftUrl && !isSafeHttpUrl(draftUrl)) {
      setStatusMsg('Video link must begin with https:// or http://');
      return;
    }

    setSavingVideoKey(key);
    setStatusMsg(null);
    try {
      const updatedExercises = workout.exercises.map((ex) =>
        ex.id === exerciseId ? { ...ex, videoUrl: draftUrl } : ex
      );
      await updateDoc(doc(db, 'workouts', workout.id), {
        exercises: updatedExercises,
        updatedAt: serverTimestamp(),
      });
      setStatusMsg('Exercise instructional video updated.');
      await onRefreshResearchData();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workouts/${workout.id}`);
    } finally {
      setSavingVideoKey(null);
    }
  }

  async function handleDeleteWorkout(workoutId: string) {
    try {
      await deleteDoc(doc(db, 'workouts', workoutId));
      setStatusMsg('Workout removed from library.');
      await onRefreshResearchData();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `workouts/${workoutId}`);
    }
  }

  async function handlePromoteToResearcher(targetUser: UserProfile) {
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'admins', targetUser.uid), {
        uid: targetUser.uid,
        name: targetUser.displayName.slice(0, 100),
        roleLabel: 'researcher',
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', targetUser.uid), {
        role: 'researcher',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setStatusMsg(`${targetUser.displayName} granted Researcher & Coach access.`);
      await onRefreshResearchData();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `admins/${targetUser.uid}`);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="bg-white border border-[#E4E2DC] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#767D89]">
            HEART Lab Investigator & Coaching Console
          </p>
          <h2 className="font-display text-xl font-bold text-[#111315]">
            Study Adherence, Pain Flags & Video Curriculum
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSeed}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border border-[#E4E2DC] bg-[#F8F7F4] hover:border-[#C88A11] text-[#111315] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C88A11]" />
            {seeding ? 'Syncing...' : 'Sync 8-Week Curriculum'}
          </button>

          <button
            type="button"
            onClick={() => exportResearchCsv(allLogs)}
            disabled={allLogs.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#111315] hover:bg-[#262A2F] text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export De-Identified CSV ({allLogs.length})
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3.5 bg-[#FEF7E6] border border-[#F3DFB1] rounded-xl text-xs font-medium text-[#111315]">
          {statusMsg}
        </div>
      )}

      {/* Sub-Navigation */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { id: 'analytics' as const, label: 'Pre/Post Analytics' },
          { id: 'flags' as const, label: `Pain Flags (${flaggedLogs.length})` },
          { id: 'builder' as const, label: 'Workouts & Videos' },
          { id: 'roster' as const, label: `Roster (${rosterUsers.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`py-2.5 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-[#111315] text-white border-[#111315]'
                : 'bg-white text-[#4B515C] border-[#E4E2DC] hover:text-[#111315]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ANALYTICS */}
      {tab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E4E2DC] rounded-xl p-4">
              <span className="text-xs text-[#767D89]">Total Check-Ins</span>
              <div className="font-mono-nums text-2xl font-bold text-[#111315] mt-1">
                {allLogs.length}
              </div>
            </div>
            <div className="bg-white border border-[#E4E2DC] rounded-xl p-4">
              <span className="text-xs text-[#767D89]">Avg Pre→Post Mood</span>
              <div className="font-mono-nums text-2xl font-bold text-[#15803D] mt-1">
                {Number(avgMoodDelta) >= 0 ? `+${avgMoodDelta}` : avgMoodDelta}
              </div>
            </div>
            <div className="bg-white border border-[#E4E2DC] rounded-xl p-4">
              <span className="text-xs text-[#767D89]">Avg Pre→Post Pain</span>
              <div className="font-mono-nums text-2xl font-bold text-[#111315] mt-1">
                {Number(avgPainDelta) > 0 ? `+${avgPainDelta}` : avgPainDelta}
              </div>
            </div>
            <div className="bg-white border border-[#E4E2DC] rounded-xl p-4">
              <span className="text-xs text-[#767D89]">Avg Confidence Gain</span>
              <div className="font-mono-nums text-2xl font-bold text-[#C88A11] mt-1">
                {avgConfidenceDelta >= 0 ? `+${avgConfidenceDelta}%` : `${avgConfidenceDelta}%`}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E4E2DC] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E2DC]">
              <h3 className="font-display text-base font-bold text-[#111315]">
                Recent De-Identified Check-In Logs
              </h3>
            </div>
            {allLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#4B515C]">
                No athlete check-ins have been recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8F7F4] border-b border-[#E4E2DC] text-[#767D89]">
                      <th className="py-3 px-4">Participant ID</th>
                      <th className="py-3 px-4">Event Group</th>
                      <th className="py-3 px-4">Workout</th>
                      <th className="py-3 px-4 text-right">Mood Δ</th>
                      <th className="py-3 px-4 text-right">Pain (Pre→Post)</th>
                      <th className="py-3 px-4 text-right">RPE</th>
                      <th className="py-3 px-4 text-right">Logged</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E2DC]">
                    {allLogs.slice(0, 25).map((log) => (
                      <tr key={log.id} className="hover:bg-[#F8F7F4]/60">
                        <td className="py-3 px-4 font-mono-nums font-semibold text-[#111315]">
                          {log.participantId}
                        </td>
                        <td className="py-3 px-4 text-[#4B515C]">
                          {EVENT_GROUP_LABELS[log.eventGroup]}
                        </td>
                        <td className="py-3 px-4 text-[#111315] max-w-xs truncate">
                          Wk {log.weekNumber} · {log.workoutTitle}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-nums">
                          {log.deltas.moodDelta >= 0 ? `+${log.deltas.moodDelta}` : log.deltas.moodDelta}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-nums">
                          {log.pre.pain} → {log.post.pain}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-nums">{log.post.rpe}/10</td>
                        <td className="py-3 px-4 text-right text-[#767D89]">
                          {formatTimestamp(log.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: INJURY & MODIFICATION FLAGS */}
      {tab === 'flags' && (
        <div className="bg-white border border-[#E4E2DC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E2DC] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#B91C1C]" />
            <h3 className="font-display text-base font-bold text-[#111315]">
              Pain & Modification Alert Queue
            </h3>
          </div>
          {flaggedLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4B515C]">
              No pain or modification flags reported yet.
            </div>
          ) : (
            <div className="divide-y divide-[#E4E2DC]">
              {flaggedLogs.map((log) => (
                <div key={log.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-[#111315]">
                      <span className="font-mono-nums">{log.participantId}</span>
                      <span className="mx-2 text-[#767D89]">·</span>
                      <span>{EVENT_GROUP_LABELS[log.eventGroup]}</span>
                      <span className="mx-2 text-[#767D89]">·</span>
                      <span className="text-[#B91C1C]">{log.pre.injuryArea}</span>
                    </div>
                    <span className="text-xs font-mono-nums text-[#767D89]">
                      {formatTimestamp(log.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[#4B515C]">
                    Session: {log.workoutTitle} ({log.difficultyUsed} track) · Pain Pre {log.pre.pain}/10 → Post {log.post.pain}/10
                  </p>
                  {log.pre.injuryNotes && (
                    <p className="text-xs text-[#111315] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-2.5">
                      Athlete Note: {log.pre.injuryNotes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: WORKOUT & VIDEO BUILDER */}
      {tab === 'builder' && (
        <div className="space-y-6">
          {/* Create Workout Form */}
          <form onSubmit={handleCreateWorkout} className="bg-white border border-[#E4E2DC] rounded-xl p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-[#111315]">
              Add New Workout & Video Coaching Sheet
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Week</label>
                <select
                  value={weekNumber}
                  onChange={(e) => setWeekNumber(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((w) => (
                    <option key={w} value={w}>
                      Week {w}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Facility</label>
                <select
                  value={facility}
                  onChange={(e) => setFacility(e.target.value as FacilityType)}
                  className="w-full px-3 py-2 text-xs bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
                >
                  {(Object.keys(FACILITY_LABELS) as FacilityType[]).map((f) => (
                    <option key={f} value={f}>
                      {FACILITY_LABELS[f]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Event Group</label>
                <select
                  value={eventGroup}
                  onChange={(e) => setEventGroup(e.target.value as WorkoutEventScope)}
                  className="w-full px-3 py-2 text-xs bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
                >
                  <option value="all">Full Team</option>
                  <option value="roping">Roping</option>
                  <option value="roughstock">Roughstock</option>
                  <option value="dismounting">Dismounting</option>
                  <option value="speed">Speed (Barrels)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Track</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyTrack)}
                  className="w-full px-3 py-2 text-xs bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
                >
                  <option value="standard">Standard Team</option>
                  <option value="easy">Easy / Regression</option>
                  <option value="hard">Hard / Progression</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold mb-1">Workout Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Week 2 Barn: Calf Roping Footwork & Grip"
                  required
                  className="w-full px-3 py-2 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Est. Minutes</label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={estimatedMinutes}
                  onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono-nums bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Focus Summary</label>
              <input
                type="text"
                value={focusSummary}
                onChange={(e) => setFocusSummary(e.target.value)}
                placeholder="Brief summary of physical goals and rodeo transfer..."
                required
                className="w-full px-3 py-2 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
              />
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#111315]">Exercises & Video Links</span>
                <button
                  type="button"
                  onClick={addExerciseRow}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C88A11] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Exercise
                </button>
              </div>

              {exercises.map((ex, idx) => (
                <div key={ex.id} className="p-3.5 rounded-lg bg-[#F8F7F4] border border-[#E4E2DC] space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={ex.name}
                      onChange={(e) => updateExerciseField(idx, 'name', e.target.value)}
                      placeholder="Exercise name"
                      className="sm:col-span-2 px-3 py-2 text-xs bg-white border border-[#E4E2DC] rounded-lg"
                    />
                    <input
                      type="text"
                      value={ex.sets}
                      onChange={(e) => updateExerciseField(idx, 'sets', e.target.value)}
                      placeholder="Sets (e.g. 3)"
                      className="px-3 py-2 text-xs bg-white border border-[#E4E2DC] rounded-lg"
                    />
                    <input
                      type="text"
                      value={ex.repsOrTime}
                      onChange={(e) => updateExerciseField(idx, 'repsOrTime', e.target.value)}
                      placeholder="Reps/Time (e.g. 10 reps)"
                      className="px-3 py-2 text-xs bg-white border border-[#E4E2DC] rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={ex.rodeoWhy}
                      onChange={(e) => updateExerciseField(idx, 'rodeoWhy', e.target.value)}
                      placeholder="The Why (Rodeo transfer)"
                      className="px-3 py-2 text-xs bg-white border border-[#E4E2DC] rounded-lg"
                    />
                    <input
                      type="url"
                      value={ex.videoUrl}
                      onChange={(e) => updateExerciseField(idx, 'videoUrl', e.target.value)}
                      placeholder="YouTube or instructional video URL"
                      className="px-3 py-2 text-xs bg-white border border-[#E4E2DC] rounded-lg"
                    />
                  </div>
                  {exercises.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeExerciseRow(idx)}
                      className="text-[11px] text-[#B91C1C] hover:underline cursor-pointer"
                    >
                      Remove Exercise
                    </button>
                  )}
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={savingWorkout}
              className="px-5 py-2.5 bg-[#C88A11] hover:bg-[#AD750B] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingWorkout ? 'Publishing...' : 'Publish Workout'}
            </button>
          </form>

          {/* Existing Workouts Quick Video Link Manager */}
          <div className="bg-white border border-[#E4E2DC] rounded-xl divide-y divide-[#E4E2DC]">
            <div className="px-5 py-4">
              <h3 className="font-display text-base font-bold text-[#111315]">
                Attach Coaching Videos to Existing Workouts ({workouts.length})
              </h3>
            </div>
            {workouts.map((w) => (
              <div key={w.id} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-mono-nums text-[#767D89]">
                      Week {w.weekNumber} · {FACILITY_LABELS[w.facility]}
                    </span>
                    <h4 className="font-semibold text-sm text-[#111315]">{w.title}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteWorkout(w.id)}
                    aria-label={`Delete ${w.title}`}
                    className="p-2 text-[#767D89] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  {w.exercises.map((ex) => {
                    const key = `${w.id}::${ex.id}`;
                    const currentVal = videoDrafts[key] ?? ex.videoUrl ?? '';
                    return (
                      <div key={ex.id} className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                        <span className="sm:w-56 font-medium text-[#111315] truncate">
                          {ex.name}
                        </span>
                        <input
                          type="url"
                          value={currentVal}
                          onChange={(e) =>
                            setVideoDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          placeholder="Paste YouTube video link..."
                          className="flex-1 px-3 py-1.5 bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveExerciseVideo(w, ex.id)}
                          disabled={savingVideoKey === key}
                          className="inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-[#111315] text-white rounded-lg hover:bg-[#262A2F] cursor-pointer whitespace-nowrap"
                        >
                          <Video className="w-3 h-3" />
                          {savingVideoKey === key ? 'Saving...' : 'Save URL'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: ROSTER & ROLES */}
      {tab === 'roster' && (
        <div className="bg-white border border-[#E4E2DC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E2DC]">
            <h3 className="font-display text-base font-bold text-[#111315]">
              Enrolled Athletes & HEART Lab Staff
            </h3>
            <p className="text-xs text-[#4B515C] mt-0.5">
              Promote student researchers or assistant coaches so they can upload videos and export research logs.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F7F4] border-b border-[#E4E2DC] text-[#767D89]">
                  <th className="py-3 px-4">Participant ID</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Event Group</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4 text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E2DC]">
                {rosterUsers.map((u) => (
                  <tr key={u.uid} className="hover:bg-[#F8F7F4]/60">
                    <td className="py-3 px-4 font-mono-nums font-semibold">{u.participantId}</td>
                    <td className="py-3 px-4 text-[#111315] font-medium">{u.displayName}</td>
                    <td className="py-3 px-4 text-[#4B515C]">
                      {EVENT_GROUP_LABELS[u.eventGroup]}
                    </td>
                    <td className="py-3 px-4 capitalize text-[#111315]">{u.role}</td>
                    <td className="py-3 px-4 text-right">
                      {u.role === 'athlete' ? (
                        <button
                          type="button"
                          onClick={() => handlePromoteToResearcher(u)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-[#E4E2DC] rounded-lg hover:border-[#C88A11] cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          Grant Coach/Researcher
                        </button>
                      ) : (
                        <span className="text-[#15803D] font-semibold">Researcher / Coach</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
