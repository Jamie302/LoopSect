# Security Specification — LoopCast Studio Firestore Rules

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every path not explicitly allowed returns `PERMISSION_DENIED`.
2. **Owner-Only PII Isolation (`/users/{userId}`)**: `email` is PII. Only `request.auth.uid == userId` can `get`, `create`, or `update` their own profile. `list` and `delete` are denied.
3. **Immutable Identity & Timestamps**: `uid`, `email`, `provider`, and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must equal `request.time`.
4. **No Self-Assigned Roles or Ghost Fields**: `keys().hasOnly(...)` rejects unexpected fields such as `role`, `isAdmin`, or `verified`.
5. **Path & Size Hardening**: `userId` and `data.uid` must match `^[a-zA-Z0-9_\-]+$` and stay `<= 128` characters. Every string enforces a `.size()` limit.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated read**: `GET /users/userA` with `auth = null`.
2. **Cross-user PII read**: `GET /users/userA` with `auth.uid = "userB"`.
3. **Collection scraping (`list`)**: `LIST /users` with `auth.uid = "userA"`.
4. **Identity spoofing on create**: `CREATE /users/userA` with `data.uid = "userB"`.
5. **Shadow field privilege escalation**: `CREATE /users/userA` including `isAdmin: true`.
6. **Role injection on update**: `UPDATE /users/userA` adding `role: "admin"`.
7. **Immutable email hijack**: `UPDATE /users/userA` changing `email: "attacker@evil.com"`.
8. **Immutable provider spoof**: `UPDATE /users/userA` changing `provider: "google"`.
9. **Client-forged timestamp**: `CREATE /users/userA` with `createdAt = "2020-01-01T00:00:00Z"`.
10. **ID poisoning**: `CREATE /users/<150-char-junk>` with invalid characters/size.
11. **Value poisoning (oversized displayName)**: `UPDATE /users/userA` with `displayName` of 500 chars.
12. **Unauthorized delete**: `DELETE /users/userA` by any user.

## 3. Red Team Audit Summary
- **Shadow Update Test**: Blocked by `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(['displayName', 'channelName', 'photoURL', 'updatedAt'])` on update.
- **Email Spoofing Test**: Authorization never trusts `request.auth.token.email`; ownership checks strictly compare `request.auth.uid == userId`.
- **PII Blanket Test**: No `allow read: if isSignedIn();` anywhere. Only `isOwner(userId)` can `get` `/users/{userId}`.
- **Query Trust Test**: No `allow list` rule is enabled on `/users`.
- **Value Poisoning Test**: `isValidUserProfile(incoming())` wraps both `create` and `update`.
