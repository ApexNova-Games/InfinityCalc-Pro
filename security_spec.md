# InfinityCalc Pro — Firestore Security Spec (Phase 0)

## 1. Data Invariants
1. **Default Deny**: No path is accessible unless explicitly matched and allowed.
2. **Verified Identity**: Every read and write requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Strict Owner Isolation (PII)**: `users/{userId}/private/{docId}` (`profile` and `preferences`) and `users/{userId}/history/{entryId}` are strictly accessible only when `request.auth.uid == userId` and `ownerId == request.auth.uid`.
4. **No Privilege Escalation**: Neither `profile` nor `preferences` permits `role`, `isAdmin`, `proUnlocked`, or any unknown ghost field (`hasOnly` enforced).
5. **No API Keys / Blobs in Firestore**: BYOK keys and custom uploaded wallpaper images remain strictly local in the browser.
6. **Immutable Metadata & Server Timestamps**: `ownerId` and `createdAt` cannot change on update; `createdAt == request.time` on create and `updatedAt == request.time` on update.
7. **Compact History Bounds**: Every string field has strict `.size()` limits (`expression <= 240`, `previewDigits <= 240`, `displayName <= 60`, `statusBio <= 120`, `photoUrl <= 500`, `id <= 128`).

## 2. "Dirty Dozen" Attack Payloads (All MUST fail with PERMISSION_DENIED)
1. **Unauthenticated read** of `/users/alice/private/profile`.
2. **Unverified email** (`email_verified: false`) writing `/users/alice/private/profile`.
3. **Cross-user read** where Bob (`uid: bob`) reads `/users/alice/private/profile`.
4. **Cross-user list** where Bob queries `/users/alice/history`.
5. **Owner spoofing** where Bob creates `/users/bob/history/h1` with `ownerId: "alice"`.
6. **Ghost privilege field** adding `proUnlocked: true` or `isAdmin: true` to `/users/alice/private/profile`.
7. **Shadow update** adding `extraField: "hack"` on update to `/users/alice/private/preferences`.
8. **ID poisoning** creating `/users/alice/history/<150-char-id-with-spaces>`.
9. **Value poisoning** updating `expression` to a 10,000-character string or non-string (`123`).
10. **Timestamp spoofing** passing a client-fabricated `createdAt` instead of `request.time`.
11. **Immutability bypass** modifying `ownerId` or `createdAt` on an existing `history` document.
12. **Blanket private list** attempting to list `/users/alice/private` without owner match.
