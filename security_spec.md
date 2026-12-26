# Caminos Firestore Security Specification

## Data Invariants
1. Every document lives strictly under `/users/{userId}` and can only be read, listed, created, updated, or deleted by the authenticated, email-verified user where `request.auth.uid == userId`.
2. Every document contains an immutable `ownerId` matching `request.auth.uid` and `userId`.
3. All IDs match `^[a-zA-Z0-9_\\-]+$` and are at most 128 characters.
4. No unexpected "shadow fields" are permitted on create or update (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).
5. All timestamps (`createdAt`, `updatedAt`) match `request.time` on creation/update; `createdAt` is immutable after creation.
6. Every string enforces explicit `.size()` boundaries synced with `firebase-blueprint.json`.
7. Savings balance is non-negative (`>= 0`) and transactions have strictly positive `amount` (`> 0`).
8. Movie ratings are bounded between `0` and `10`.
9. Saved link URLs must start with `https://` or `http://`. Photo `imageUrl` must start with `https://`, `http://`, or `data:image/`.
10. When a photo specifies a non-empty `albumId`, the referenced album must exist under the same user.
11. Every savings transaction must reference an existing `pocketId` under the same user (using `existsAfter` / `exists` so batched creates remain atomic).

## Dirty Dozen Adversarial Payloads
1. **Cross-user read**: Authenticated user `alice` tries to read `/users/bob/notes/note1` -> DENIED.
2. **Identity spoofing**: `alice` creates `/users/alice/notes/note1` with `ownerId: "bob"` -> DENIED.
3. **Unverified email write**: User with `email_verified: false` tries to create a pocket -> DENIED.
4. **Shadow field injection**: `alice` creates `/users/alice/notes/note1` with extra field `isAdmin: true` -> DENIED.
5. **Path ID poisoning**: `alice` creates `/users/alice/albums/bad!id$space` -> DENIED.
6. **Timestamp spoofing**: `alice` sets `createdAt` to a client past timestamp instead of `request.time` -> DENIED.
7. **Immutable field tampering**: `alice` updates `ownerId` or `createdAt` on an existing movie -> DENIED.
8. **Invalid value type / bounds**: `alice` sets movie `rating: 99` or `rating: "great"` -> DENIED.
9. **XSS / dangerous URL**: `alice` saves link with `url: "javascript:alert(1)"` -> DENIED.
10. **Negative savings amount**: `alice` creates `pocketTx` with `amount: -50000` -> DENIED.
11. **Oversized string payload**: `alice` creates a note with 50,000 characters in `content` -> DENIED.
12. **Orphaned album reference**: `alice` creates a photo referencing non-existent `albumId: "missing123"` -> DENIED.
