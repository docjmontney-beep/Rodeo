# Security Specification & Payload-First TDD

## 1. Core Data Invariants
1. **Owner-Only Profile & PII Isolation**: A user's `users/{uid}` document (containing email and real display name) is readable and writable only by that `uid` or an authorized HEART Lab researcher (`isResearcher()`).
2. **Zero Self-Assigned Privileges**: Athletes creating or updating `users/{uid}` cannot set or escalate `role` to `"researcher"` unless they already pass `isResearcher()`.
3. **Coach/Researcher Curriculum Governance**: Only `isResearcher()` accounts may create, edit, or delete documents in `workouts/{workoutId}`.
4. **Atomic & Scoped Log Integrity**: A `workoutLogs/{logId}` entry must reference an existing `workouts/{workoutId}` document, bind `uid == request.auth.uid`, enforce bounded NRS-11 (`0-10`), mood (`1-5`), RPE (`1-10`), and confidence (`0-100`) ranges, and use server-verified `createdAt == request.time`.
5. **De-Identified Leaderboard Integrity**: `leaderboardEntries/{uid}` never stores email or private contact info, and athletes can only write to their own `uid` entry within bounded point increments (`<= 250` points per update) and valid week counters.

## 2. "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Field Injection on Profile Create**: `{ ...validProfile, isVerifiedAdmin: true }` -> Blocked by `hasOnly(...)`.
2. **Self-Assigned Researcher Role**: Athlete creates `users/{uid}` with `role: "researcher"` -> Blocked by `role == 'athlete'` guard.
3. **Role Escalation Update**: Athlete updates `users/{uid}` changing `role` from `"athlete"` to `"researcher"` -> Blocked by `affectedKeys().hasOnly(...)` excluding `role`.
4. **PII Cross-Read**: Athlete A calls `get` on `users/{athleteB}` -> Blocked by `isOwner(userId) || isResearcher()`.
5. **Unverified Email Write**: Token with `email == 'jlmontney@mail.fhsu.edu'` and `email_verified == false` tries to write `workouts/{id}` -> Blocked by `email_verified == true`.
6. **Athlete Workout Tampering**: Athlete attempts to `create` or `update` `workouts/{id}` -> Blocked by `isResearcher()`.
7. **Orphaned Workout Log**: Athlete logs a session referencing nonexistent `workoutId: "fake_id_999"` -> Blocked by `exists(/databases/$(database)/documents/workouts/$(data.workoutId))`.
8. **Spoofed Log Ownership**: Athlete A submits `workoutLogs/{id}` with `uid: "athleteB"` -> Blocked by `data.uid == request.auth.uid`.
9. **Client Timestamp Tampering**: Submitting `createdAt` set to a past date instead of `request.time` -> Blocked by `data.createdAt == request.time`.
10. **Out-of-Bounds Pain / Score Poisoning**: Submitting `pre.pain: 99` or `pointsAwarded: 50000` -> Blocked by numeric range checks.
11. **1MB String / ID Poisoning**: Document ID `{logId}` > 128 chars or containing `/` / `$` -> Blocked by `isValidId(logId)`.
12. **Unscoped List Scraping**: Athlete attempts `list` on `workoutLogs` without `where('uid', '==', auth.uid)` -> Blocked by `allow list: if isResearcher() || (isVerified() && resource.data.uid == request.auth.uid)`.
