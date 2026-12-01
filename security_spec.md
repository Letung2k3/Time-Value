# Cadence Security Specification (Payload-First Security TDD)

## 1. Data Invariants

1. **Verified User Isolation**: Every read and write requires an authenticated user with `request.auth.token.email_verified == true`. No user can read, list, create, update, or delete another user's profile, skills, or practice sessions.
2. **Relational Parent Ownership**: A `PracticeSession` cannot be created unless its referenced `/skills/{skillId}` document exists and has `ownerId == request.auth.uid`.
3. **Atomic Time Accounting**: Creating a `PracticeSession` must atomically increment the parent skill's `loggedMinutes` by the exact `durationMinutes` in the same Firestore batch (`getAfter(...)`).
4. **Strict Schema & Bounds**: Every document enforces exact `hasAll` and `hasOnly` keys, string length limits, regex ID validation (`^[a-zA-Z0-9_\-]+$`), enum constraints, and server-side timestamps (`request.time`).
5. **Immutable Identity & Audit Trail**: `uid`, `ownerId`, and `createdAt` can never be modified after creation. `PracticeSession` documents are immutable once logged (cannot be updated).

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Malicious Payload / Operation | Expected Result |
|---|---------------|-------------|-------------------------------|-----------------|
| 1 | Unverified Email Spoof | `/skills/skill-1` (create) | Valid skill payload with `email_verified: false` | `PERMISSION_DENIED` |
| 2 | Identity Spoofing | `/skills/skill-2` (create) | `{ ownerId: "victim_uid", name: "Piano", ... }` | `PERMISSION_DENIED` |
| 3 | Shadow Field Injection | `/skills/skill-3` (create) | Valid skill payload + `{ isAdmin: true }` | `PERMISSION_DENIED` |
| 4 | ID Poisoning (Oversized ID) | `/skills/<200-char-id>` (create) | Valid skill payload with 200-char document ID | `PERMISSION_DENIED` |
| 5 | Client Timestamp Forgery | `/skills/skill-4` (create) | Valid skill payload with client-forged `createdAt` != `request.time` | `PERMISSION_DENIED` |
| 6 | Initial Logged Time Inflation | `/skills/skill-5` (create) | Valid skill payload with `loggedMinutes: 9999` instead of `0` | `PERMISSION_DENIED` |
| 7 | Orphaned Session Creation | `/sessions/sess-1` (create) | `{ skillId: "nonexistent_skill", durationMinutes: 25, ... }` | `PERMISSION_DENIED` |
| 8 | Cross-User Session Attachment | `/sessions/sess-2` (create) | `{ ownerId: attackerUid, skillId: victimSkillId, ... }` | `PERMISSION_DENIED` |
| 9 | Unsynced Atomic Session Write | `/sessions/sess-3` (create) | Create session without updating parent skill `loggedMinutes` in same batch | `PERMISSION_DENIED` |
| 10 | Owner Hijack on Update | `/skills/skill-1` (update) | Update `ownerId` to another UID | `PERMISSION_DENIED` |
| 11 | Value Poisoning on Whitelisted Key | `/skills/skill-1` (update) | Update `name` to a 500-char string or boolean | `PERMISSION_DENIED` |
| 12 | Cross-User Collection Scraping | `/skills` (list) | Unfiltered `list` query without `where('ownerId', '==', uid)` | `PERMISSION_DENIED` |
