# Mononote Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/users/{userId}` and `/users/{userId}/notes/{noteId}` belongs strictly to `request.auth.uid == userId` with verified email (`request.auth.token.email_verified == true`).
2. **Master Gate**: A note in `/users/{userId}/notes/{noteId}` cannot be created unless the parent `/users/{userId}` document exists and has `ownerId == request.auth.uid`.
3. **Immutable Identity & Creation Time**: `ownerId`, `id`, and `createdAt` cannot be modified after creation.
4. **Server-Side Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. **Bounded Payloads**: `title <= 300`, `content <= 20000`, `summary <= 1000`, `tags <= 10` items, `checklist <= 100` items, and document IDs match `^[a-zA-Z0-9_\-]+$` up to 128 chars.
6. **Immutable Galaxy Sync Logs**: Every record in `/users/{userId}/galaxyLogs/{logId}` belongs strictly to `request.auth.uid == userId`, is validated by `isValidGalaxyLog` (`summary <= 1000`, `commitSha <= 64`, `snapshotContent <= 50000`, `nodeCount` in `0..500`, `createdAt == request.time`), and cannot be updated (`allow update: if false`).

## 2. Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated read or write on `/users/u1/notes/n1` -> `PERMISSION_DENIED`.
2. Unverified email (`email_verified: false`) writing to `/users/u1/notes/n1` -> `PERMISSION_DENIED`.
3. Cross-user read/list (`u2` reading `/users/u1/notes`) -> `PERMISSION_DENIED`.
4. Cross-user write (`u2` writing `/users/u1/notes/n1` with `ownerId: "u1"`) -> `PERMISSION_DENIED`.
5. Identity spoofing (`u1` writing `/users/u1/notes/n1` with `ownerId: "u2"`) -> `PERMISSION_DENIED`.
6. Shadow/ghost field injection (`isAdmin: true` in note create or update) -> `PERMISSION_DENIED`.
7. Malformed path ID (`noteId = "bad/../../id"` or >128 chars) -> `PERMISSION_DENIED`.
8. Oversized content string (`content.size() > 20000`) -> `PERMISSION_DENIED`.
9. Unbounded tags list (`tags.size() > 10`) -> `PERMISSION_DENIED`.
10. Client-forged timestamps (`createdAt` or `updatedAt` != `request.time`) -> `PERMISSION_DENIED`.
11. Mutating immutable `createdAt` or `ownerId` during note update -> `PERMISSION_DENIED`.
12. Blanket user listing (`list` on `/users`) -> `PERMISSION_DENIED`.
13. Mutating an existing `/users/u1/galaxyLogs/g1` document -> `PERMISSION_DENIED`.
14. Oversized `snapshotContent > 50000` or invalid `action` in `/users/u1/galaxyLogs/g1` -> `PERMISSION_DENIED`.
