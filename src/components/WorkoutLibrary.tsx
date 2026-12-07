import { useMemo, useState } from 'react';
import { PlayCircle, Search, Clock, Dumbbell, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  EVENT_GROUP_LABELS,
  ExerciseItem,
  FACILITY_LABELS,
  FacilityType,
  Workout,
  WorkoutEventScope,
} from '../types';
import { VideoCoachModal } from './VideoCoachModal';

interface WorkoutLibraryProps {
  workouts: Workout[];
  loading: boolean;
  isResearcher: boolean;
  defaultEventGroup: WorkoutEventScope;
  onStartWorkout: (workout: Workout) => void;
  onSeedCurriculum?: () => Promise<void>;
  onUpdateExerciseVideo?: (workoutId: string, exerciseId: string, newUrl: string) => Promise<void>;
}

export function WorkoutLibrary({
  workouts,
  loading,
  isResearcher,
  defaultEventGroup,
  onStartWorkout,
  onSeedCurriculum,
  onUpdateExerciseVideo,
}: WorkoutLibraryProps) {
  const [selectedWeek, setSelectedWeek] = useState<number | 'all'>('all');
  const [facilityFilter, setFacilityFilter] = useState<FacilityType | 'all'>('all');
  const [eventFilter, setEventFilter] = useState<WorkoutEventScope | 'mine'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<{ workout: Workout; exercise: ExerciseItem } | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const filteredWorkouts = useMemo(() => {
    return workouts
      .filter((w) => {
        if (selectedWeek !== 'all' && w.weekNumber !== selectedWeek) return false;
        if (facilityFilter !== 'all' && w.facility !== facilityFilter) return false;
        if (eventFilter === 'mine') {
          if (w.eventGroup !== 'all' && w.eventGroup !== defaultEventGroup) return false;
        } else if (eventFilter !== 'all' && w.eventGroup !== eventFilter) {
          return false;
        }
        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase();
          const matchTitle = w.title.toLowerCase().includes(q) || w.focusSummary.toLowerCase().includes(q);
          const matchEx = w.exercises.some(
            (ex) => ex.name.toLowerCase().includes(q) || ex.muscles.toLowerCase().includes(q)
          );
          if (!matchTitle && !matchEx) return false;
        }
        return true;
      })
      .sort((a, b) => a.weekNumber - b.weekNumber);
  }, [workouts, selectedWeek, facilityFilter, eventFilter, defaultEventGroup, searchTerm]);

  async function handleSeedClick() {
    if (!onSeedCurriculum) return;
    setSeeding(true);
    try {
      await onSeedCurriculum();
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Facility Context Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            key: 'tfc' as FacilityType,
            title: 'Tiger Fitness Center',
            subtitle: 'On-Your-Own Strength · Easy & Hard Tracks',
            img: '/src/assets/images/facility_weight_room_1796665294221.jpg',
            alt: 'Collegiate strength training weight room',
          },
          {
            key: 'rodeo_facility' as FacilityType,
            title: 'Rodeo Facility / Barn',
            subtitle: 'Event Breakouts · Roping, Roughstock, Dismount, Speed',
            img: '/src/assets/images/roping_practice_barn_1796665294724.jpg',
            alt: 'Coiled lariat ropes and dummy inside rodeo practice barn',
          },
          {
            key: 'team_challenge' as FacilityType,
            title: 'Weekly Team Challenges',
            subtitle: '5–10 Min Partner Relays & Combine Competitions',
            img: '/src/assets/images/roughstock_conditioning_1796665295355.jpg',
            alt: 'Sandbags, battle ropes, and medicine balls for rodeo conditioning',
          },
        ].map((card) => {
          const isActive = facilityFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setFacilityFilter(isActive ? 'all' : card.key)}
              className={`group text-left rounded-xl overflow-hidden border transition-colors cursor-pointer bg-white ${
                isActive ? 'border-[#C88A11]' : 'border-[#E4E2DC] hover:border-[#C88A11]/60'
              }`}
            >
              <div className="h-32 w-full bg-[#111315] relative overflow-hidden">
                {!imgErrors[card.key] ? (
                  <img
                    src={card.img}
                    alt={card.alt}
                    referrerPolicy="no-referrer"
                    onError={() => setImgErrors((prev) => ({ ...prev, [card.key]: true }))}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#23272E] to-[#111315] flex items-center justify-center">
                    <Dumbbell className="w-6 h-6 text-[#C88A11]" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex flex-col justify-end p-4">
                  <span className="text-white font-display font-semibold text-base">
                    {card.title}
                  </span>
                </div>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-2">
                <span className="text-xs text-[#4B515C] truncate">{card.subtitle}</span>
                <span className="text-xs font-semibold text-[#C88A11] whitespace-nowrap shrink-0">
                  {isActive ? 'Filtered' : 'Filter'}
                </span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Filter Toolbar */}
      <section className="bg-white border border-[#E4E2DC] rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Week Segmented Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
            <button
              type="button"
              onClick={() => setSelectedWeek('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedWeek === 'all'
                  ? 'bg-[#111315] text-white'
                  : 'bg-[#F8F7F4] text-[#4B515C] hover:text-[#111315]'
              }`}
            >
              All Weeks
            </button>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((wk) => (
              <button
                key={wk}
                type="button"
                onClick={() => setSelectedWeek(wk)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer font-mono-nums ${
                  selectedWeek === wk
                    ? 'bg-[#111315] text-white'
                    : 'bg-[#F8F7F4] text-[#4B515C] hover:text-[#111315]'
                }`}
              >
                Wk {wk}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by event group"
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value as WorkoutEventScope | 'mine')}
              className="px-3 py-2 text-xs font-medium bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#C88A11]"
            >
              <option value="all">All Event Groups</option>
              <option value="mine">Recommended for My Event</option>
              <option value="roping">Roping</option>
              <option value="roughstock">Roughstock</option>
              <option value="dismounting">Dismounting</option>
              <option value="speed">Speed (Barrels)</option>
            </select>

            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-[#767D89] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search exercise or muscle..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#C88A11]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Workouts List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-white border border-[#E4E2DC] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : workouts.length === 0 ? (
        <div className="bg-white border border-[#E4E2DC] rounded-xl p-8 text-center space-y-4">
          <Dumbbell className="w-8 h-8 text-[#C88A11] mx-auto" />
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="font-display text-lg font-bold text-[#111315]">
              8-Week Rodeo Curriculum Not Loaded Yet
            </h3>
            <p className="text-sm text-[#4B515C]">
              {isResearcher
                ? 'Load the pre-built FHSU Rodeo HEART Lab workouts (TFC Easy/Hard, Barn Breakouts, and Weekly Challenges) into the database in one click.'
                : 'Your HEART Lab researcher or coach has not published the workout curriculum yet. Check back shortly.'}
            </p>
          </div>
          {isResearcher && onSeedCurriculum && (
            <button
              type="button"
              onClick={handleSeedClick}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C88A11] hover:bg-[#AD750B] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              {seeding ? 'Loading 8-Week Curriculum...' : 'Load 8-Week FHSU Rodeo Curriculum'}
            </button>
          )}
        </div>
      ) : filteredWorkouts.length === 0 ? (
        <div className="bg-white border border-[#E4E2DC] rounded-xl p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#111315]">No workouts match your current filters.</p>
          <button
            type="button"
            onClick={() => {
              setSelectedWeek('all');
              setFacilityFilter('all');
              setEventFilter('all');
              setSearchTerm('');
            }}
            className="px-4 py-2 text-xs font-semibold border border-[#E4E2DC] rounded-lg hover:bg-[#F8F7F4] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredWorkouts.map((workout) => {
            const isExpanded = expandedId === workout.id;
            const videoCount = workout.exercises.filter((ex) => Boolean(ex.videoUrl?.trim())).length;

            return (
              <article
                key={workout.id}
                className="bg-white border border-[#E4E2DC] rounded-xl overflow-hidden"
              >
                <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#767D89]">
                      <span className="font-mono-nums font-semibold text-[#111315]">
                        Week {workout.weekNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{FACILITY_LABELS[workout.facility]}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {workout.eventGroup === 'all'
                          ? 'Full Team'
                          : EVENT_GROUP_LABELS[workout.eventGroup]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{DIFFICULTY_LABELS[workout.difficulty]}</span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-[#111315]">
                      {workout.title}
                    </h3>
                    <p className="text-sm text-[#4B515C] leading-relaxed max-w-3xl">
                      {workout.focusSummary}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#767D89] font-mono-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {workout.estimatedMinutes} min
                      </span>
                      <span>{workout.exercises.length} exercises</span>
                      <span>{videoCount} coach videos attached</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : workout.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold border border-[#E4E2DC] text-[#111315] rounded-lg hover:bg-[#F8F7F4] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
                    >
                      <span>{isExpanded ? 'Hide Exercises' : 'View Exercises & Videos'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartWorkout(workout)}
                      className="inline-flex items-center justify-center px-4 py-2.5 text-xs font-semibold bg-[#C88A11] hover:bg-[#AD750B] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
                    >
                      Start Check-In
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-[#E4E2DC] divide-y divide-[#E4E2DC] bg-[#F8F7F4]/60">
                    {workout.exercises.map((ex, idx) => (
                      <div
                        key={ex.id}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-nums text-xs text-[#767D89]">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <span className="text-sm font-semibold text-[#111315]">{ex.name}</span>
                            <span className="text-xs font-mono-nums text-[#4B515C]">
                              · {ex.sets} × {ex.repsOrTime}
                            </span>
                          </div>
                          <p className="text-xs text-[#4B515C] leading-relaxed">
                            <span className="font-semibold text-[#111315]">The Why: </span>
                            {ex.rodeoWhy}
                          </p>
                          <p className="text-[11px] text-[#767D89]">
                            Target: {ex.muscles}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveVideo({ workout, exercise: ex })}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-[#E4E2DC] text-[#111315] rounded-lg hover:border-[#C88A11] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                        >
                          <PlayCircle className="w-4 h-4 text-[#C88A11]" />
                          <span>{ex.videoUrl ? 'Watch Video' : 'Form & Video'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {activeVideo && (
        <VideoCoachModal
          exercise={activeVideo.exercise}
          workoutTitle={activeVideo.workout.title}
          isResearcher={isResearcher}
          onClose={() => setActiveVideo(null)}
          onUpdateVideoUrl={
            onUpdateExerciseVideo
              ? async (exerciseId, newUrl) => {
                  await onUpdateExerciseVideo(activeVideo.workout.id, exerciseId, newUrl);
                  setActiveVideo((prev) =>
                    prev
                      ? {
                          ...prev,
                          exercise: { ...prev.exercise, videoUrl: newUrl },
                        }
                      : null
                  );
                }
              : undefined
          }
        />
      )}
    </div>
  );
}
