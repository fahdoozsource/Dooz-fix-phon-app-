# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **VerifiedFix Integrity**: A `VerifiedFix` document must contain bounded hardware/repair fields only (no PII), a non-empty `steps` list (`1 <= size <= 12`, string elements), `isPublicKnowledge == true`, `resolvedCount >= 1`, `authorId == request.auth.uid` on create, and server timestamps (`request.time`).
2. **DiagnosticSession Ownership & Terminal Locking**: A `DiagnosticSession` document belongs strictly to `ownerId == request.auth.uid`. Once `outcome` transitions from `'in_progress'` to `'resolved'` or `'not_resolved'`, the document enters a terminal state and cannot be modified further.
3. **Strict Path & Schema Enforcement**: All document IDs (`fixId`, `sessionId`) must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all string fields enforce explicit `.size()` bounds matching `firebase-blueprint.json`, and shadow/extra keys are rejected via `hasOnly`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create (`verified_fixes`)**: Anonymous write to `verified_fixes` -> `PERMISSION_DENIED`.
2. **Unverified Email Write (`verified_fixes`)**: Signed-in user with `email_verified: false` creating a fix -> `PERMISSION_DENIED`.
3. **Identity Spoofing (`verified_fixes`)**: User A sets `authorId` to User B's UID -> `PERMISSION_DENIED`.
4. **Shadow Field Injection (`verified_fixes`)**: Valid payload plus ghost field `isOfficial: true` -> `PERMISSION_DENIED`.
5. **Resource Poisoning / Oversized ID**: `fixId` > 128 chars or containing `$` / `/` -> `PERMISSION_DENIED`.
6. **Oversized String Payload**: `faultDescription` > 400 chars -> `PERMISSION_DENIED`.
7. **Empty or Unbounded Array (`steps`)**: `steps: []` or `steps` with > 12 items or non-string first item -> `PERMISSION_DENIED`.
8. **Timestamp Forgery**: Client sets `createdAt` to a past timestamp instead of `request.time` -> `PERMISSION_DENIED`.
9. **Cross-Owner Session Read (`diagnostic_sessions`)**: User B attempts `get` or `list` on User A's session -> `PERMISSION_DENIED`.
10. **Blanket List Without Public Gate (`verified_fixes`)**: Unconstrained query for `isPublicKnowledge == false` -> `PERMISSION_DENIED`.
11. **Terminal State Bypass (`diagnostic_sessions`)**: Owner tries to mutate a session whose existing `outcome` is `'resolved'` -> `PERMISSION_DENIED`.
12. **Immortal Field Mutation**: User attempts to overwrite `authorId` or `createdAt` during an update -> `PERMISSION_DENIED`.
