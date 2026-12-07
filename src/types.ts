export type EventGroup = 'roping' | 'roughstock' | 'dismounting' | 'speed';

export type WorkoutEventScope = 'all' | EventGroup;

export type FacilityType = 'tfc' | 'rodeo_facility' | 'team_challenge';

export type DifficultyTrack = 'easy' | 'hard' | 'standard';

export type DisplayPreference = 'alias' | 'nickname' | 'fullName';

export type UserRole = 'athlete' | 'researcher';

export interface ExerciseItem {
  id: string;
  name: string;
  sets: string;
  repsOrTime: string;
  rodeoWhy: string;
  muscles: string;
  partnerCue: string;
  easyMod: string;
  hardMod: string;
  videoUrl: string;
  formCues: string[];
}

export interface Workout {
  id: string;
  weekNumber: number;
  facility: FacilityType;
  eventGroup: WorkoutEventScope;
  difficulty: DifficultyTrack;
  title: string;
  focusSummary: string;
  estimatedMinutes: number;
  exercises: ExerciseItem[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PreCheckIn {
  mood: number; // 1 - 5
  energy: number; // 1 - 5
  pain: number; // 0 - 10 (NRS-11)
  soreness: number; // 0 - 10
  confidence: number; // 0 - 100
  injuryFlagged: boolean;
  injuryArea: string;
  injuryNotes: string;
}

export interface PostCheckIn {
  mood: number; // 1 - 5
  energy: number; // 1 - 5
  pain: number; // 0 - 10
  soreness: number; // 0 - 10
  rpe: number; // 1 - 10
  fatigueImpact: number; // 1 - 5 (affect on arena practice)
  confidence: number; // 0 - 100
  notes: string;
}

export interface CheckInDeltas {
  moodDelta: number;
  energyDelta: number;
  painDelta: number;
  confidenceDelta: number;
}

export interface WorkoutLog {
  id: string;
  uid: string;
  participantId: string;
  eventGroup: EventGroup;
  workoutId: string;
  workoutTitle: string;
  facility: FacilityType;
  weekNumber: number;
  difficultyUsed: DifficultyTrack;
  pre: PreCheckIn;
  post: PostCheckIn;
  deltas: CheckInDeltas;
  completedExercisesCount: number;
  pointsAwarded: number;
  isChallengeBonus: boolean;
  createdAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  participantId: string;
  alias: string;
  displayPreference: DisplayPreference;
  primaryEvents: string;
  eventGroup: EventGroup;
  preferredDifficulty: 'easy' | 'hard';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaderboardEntry {
  uid: string;
  publicLabel: string;
  eventGroup: EventGroup;
  totalPoints: number;
  workoutPoints: number;
  challengePoints: number;
  sessionsCompleted: number;
  currentStreak: number;
  weeklySessions: number;
  lastWeekKey: string;
  updatedAt?: unknown;
}

export const EVENT_GROUP_LABELS: Record<EventGroup, string> = {
  roping: 'Roping',
  roughstock: 'Roughstock',
  dismounting: 'Dismounting',
  speed: 'Speed (Barrels)',
};

export const FACILITY_LABELS: Record<FacilityType, string> = {
  tfc: 'Tiger Fitness Center',
  rodeo_facility: 'Rodeo Facility / Barn',
  team_challenge: 'Weekly Team Challenge',
};

export const DIFFICULTY_LABELS: Record<DifficultyTrack, string> = {
  easy: 'Easy / Regression',
  hard: 'Hard / Progression',
  standard: 'Standard Team',
};
