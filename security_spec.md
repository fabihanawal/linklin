# LinkPulse Mini — Firestore Security Specification

## Bootstrapped Admin Identity
- Primary Admin Gmail: `tayebkjl@gmail.com` (strictly requiring `request.auth.token.email_verified == true`)
- Secondary Admins: Any UID present in `/admins/{uid}` (writeable exclusively by existing admins)

## Data Invariants
1. Default-deny catch-all closes every undefined path.
2. `/links/{slug}` allows public single-document `get` solely so `/r/:slug` can resolve a 302 redirect; `list`, `create`, `update`, and `delete` require `isAdmin()`.
3. `/links/{slug}` `destinationUrl` must begin with `http://` or `https://`; `slug` must match the document ID and `^[a-z0-9][a-z0-9_-]{0,59}$`; `ownerUid` and `createdAt` are immutable on update.
4. `/visits/{visitId}` contains zero raw IP or PII fields. Public `create` is allowed only when `isDemo == false`, `timestamp == request.time`, the target `/links/{linkSlug}` exists and has `status == 'active'`, and all fields pass strict type/size/key validation. `read` and `delete` require `isAdmin()`; `update` is always denied.
5. `/shareEvents/{eventId}` is strictly `isAdmin()` for all operations and requires the referenced `/links/{linkSlug}` to exist on creation.
6. `/users/{userId}` isolates user email/profile PII strictly to the owning user or admin, and forbids role/privilege fields.
7. `/admins/{userId}` cannot be self-created or modified by non-admin users.

## Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated `list` on `/links`
2. Unauthenticated `create` on `/links/evil` with `destinationUrl: "javascript:alert(1)"`
3. Unverified email spoofing `email: "tayebkjl@gmail.com", email_verified: false` reading `/visits`
4. Non-admin signed-in user writing `/admins/{theirUid}` with `{ role: "admin" }`
5. Non-admin signed-in user reading another user's `/users/{otherUid}`
6. Shadow field injection on `/links/promo` with extra field `{ isVerified: true }`
7. Public `/visits/{id}` creation with `isDemo: true`
8. Public `/visits/{id}` creation referencing a non-existent or paused `linkSlug`
9. Public `/visits/{id}` creation with a spoofed client timestamp (`timestamp != request.time`)
10. Update on `/links/promo` attempting to modify immutable `ownerUid` or `createdAt`
11. Update on `/visits/{id}` attempting to alter `platform` or `visitorHash`
12. Non-admin or unauthenticated `create` / `list` on `/shareEvents`
