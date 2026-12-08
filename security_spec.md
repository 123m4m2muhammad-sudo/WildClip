# AIClip Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. A UserProfile document at `/users/{userId}` can only be read, created, or updated by `request.auth.uid == userId` with a verified email (`request.auth.token.email_verified == true`). No user listing is permitted.
2. User PII (`email`) is strictly isolated in `/users/{userId}/private/{docId}` and is readable/writable solely by the owner (`request.auth.uid == userId`).
3. A Project document at `/projects/{projectId}` must always have `ownerId == request.auth.uid`, valid regex ID matching `^[a-zA-Z0-9_\-]+$`, bounded arrays (`transcriptSegments.size() <= 500`), bounded strings, and server-verified timestamps (`request.time`).
4. `allow list` on `/projects` explicitly requires `resource.data.ownerId == request.auth.uid`.
5. A Clip document at `/projects/{projectId}/clips/{clipId}` cannot exist without an existing parent Project owned by `request.auth.uid` (verified via `get()`), and `clip.projectId == projectId` and `clip.ownerId == request.auth.uid`.
6. Immutable fields (`id`, `ownerId`, `projectId`, `createdAt`) cannot be altered on update.

## 2. The "Dirty Dozen" Payloads
1. Unauthenticated read of `/projects/proj_1`: Must return `PERMISSION_DENIED`.
2. Unauthenticated write to `/users/user_1`: Must return `PERMISSION_DENIED`.
3. Cross-user read of `/users/other_uid/private/profile`: Must return `PERMISSION_DENIED`.
4. Blanket `list` query on `/projects` without `ownerId == uid`: Must return `PERMISSION_DENIED`.
5. Identity spoofing on Project create (`ownerId: "victim_uid"` while authenticated as `"attacker_uid"`): Must return `PERMISSION_DENIED`.
6. Shadow field injection on Project create (`isVerified: true` or `role: "admin"`): Must return `PERMISSION_DENIED`.
7. Unverified email write (`email_verified: false`): Must return `PERMISSION_DENIED`.
8. Resource/ID poisoning (`projectId` > 128 chars or containing `../`): Must return `PERMISSION_DENIED`.
9. Client-spoofed timestamp (`createdAt: Timestamp(2020-01-01)` != `request.time`): Must return `PERMISSION_DENIED`.
10. Orphaned Clip write under a non-existent or another user's `/projects/other_proj/clips/clip_1`: Must return `PERMISSION_DENIED`.
11. Immutable `ownerId` mutation on Project update: Must return `PERMISSION_DENIED`.
12. Unbounded array poisoning (`transcriptSegments` with 501 items or invalid types): Must return `PERMISSION_DENIED`.
