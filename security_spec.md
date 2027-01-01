# Security Spec — Inkline Cloud Sync

## Data Invariants
1. Every document lives strictly under `/users/{userId}` and can only be read, listed, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` (with `email_verified == true` for writes).
2. Private profile PII (`email`, `displayName`, `photoURL`) is never readable by any other authenticated or anonymous user.
3. `ownerId` and `projectId` must match the path wildcards and `request.auth.uid`, and are immutable after creation.
4. Subcollection records (`/scenes/{sceneId}` and `/assets/{assetId}`) can only be created when the parent project document exists and belongs to `request.auth.uid`.
5. Every string, list, and numeric payload is strictly bounded (`isValidId`, `.size()`, numeric ranges) and uses server timestamps (`request.time`).
6. No unknown or shadow fields are accepted (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly` on update).

## The "Dirty Dozen" Attack Payloads (All MUST Return PERMISSION_DENIED)
1. Cross-user project read: User B requests `get /users/userA/projects/proj-1`.
2. Cross-user profile PII read: User B requests `get /users/userA`.
3. Unverified email write: User A with `email_verified: false` writes `/users/userA/projects/proj-1`.
4. Owner spoofing on create: User A creates `/users/userA/projects/proj-1` with `ownerId: "userB"`.
5. Shadow field injection on create: User A creates `/users/userA/projects/proj-1` with extra `isAdmin: true`.
6. Owner mutation on update: User A updates `/users/userA/projects/proj-1` changing `ownerId`.
7. Client timestamp forgery: User A creates `/users/userA/projects/proj-1` with `createdAt: "2020-01-01T00:00:00Z"`.
8. Oversized ID poisoning: User A creates `/users/userA/projects/<200-char-id>`.
9. Orphaned scene create: User A creates `/users/userA/projects/missing/scenes/scene-1` when parent project doesn't exist.
10. Project ID mismatch: User A creates `/users/userA/projects/proj-1/scenes/scene-1` with `projectId: "proj-2"`.
11. Asset chunk overflow: User A creates `/users/userA/projects/proj-1/assets/chunk-1` with `data.size() > 720000`.
12. Unbounded sceneOrder array: User A creates `/users/userA/projects/proj-1` with 200 items in `sceneOrder`.
