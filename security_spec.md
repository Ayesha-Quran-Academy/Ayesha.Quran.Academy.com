# Security Specification — Ayesha Quran Academy

## Data Invariants
1. **User Profile & RBAC Integrity**: A user document at `/users/{userId}` can only be created by the matching authenticated user (`request.auth.uid == userId`) with `role == "user"` and `disabled == false`. Users can never assign themselves `role: "admin"` or clear `disabled: true`.
2. **PII Isolation**: Email addresses in `/users/{userId}` can only be read by the account owner or an active verified admin. Collection listing on `/users` is strictly limited to active admins.
3. **Catalog Immutability for Non-Admins**: Documents in `/books/{bookId}` can be read publicly for the `/library` catalog, but `create`, `update`, and `delete` are strictly restricted to active admins with valid URL, category, language, and bounded field lengths.
4. **Bookmark & Progress Ownership**: Every document under `/users/{userId}/bookmarks/{bookmarkId}` and `/users/{userId}/progress/{progressId}` belongs exclusively to `userId` and can only be read or written by that active, non-disabled user (`request.auth.uid == userId && incoming().userId == userId`).
5. **Report Isolation**: Error reports under `/quranReports/{reportId}` can be created with `status: "open"`, valid bounds, and server timestamp, and can only be read, updated, or deleted by admins.
6. **Trial Booking PII Isolation**: Free trial bookings under `/trialBookings/{bookingId}` can be created publicly with strict schema bounds (`status: "new"`, `createdAt == request.time`, valid phone digits & email), and can only be read, listed, updated (`status` only), or deleted by signed-in active admins.

## Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. **Self-Admin Escalation on Signup**: `create /users/attacker` with `{ uid: "attacker", name: "Attacker", email: "a@example.com", role: "admin", disabled: false, createdAt: serverTimestamp, updatedAt: serverTimestamp }`.
2. **Self-Admin Escalation on Update**: `update /users/user1` by `user1` changing `{ role: "admin", updatedAt: serverTimestamp }`.
3. **Self-Unban Attack**: `update /users/user1` by disabled `user1` changing `{ disabled: false, updatedAt: serverTimestamp }`.
4. **PII Scraping**: `list /users` or `get /users/otherUser` by a non-admin authenticated user.
5. **Shadow Ghost Field on User**: `create /users/user1` with extra field `isSuperUser: true`.
6. **Non-Admin Book Upload**: `create /books/book1` by a regular user (`role: "user"`).
7. **Unverified Spoofed Admin Write**: `create /books/book1` with `email: "seddingmy24@gmail.com"` and `email_verified: false` (without `users/{uid}.role == "admin"`).
8. **Malicious Book URL Scheme**: `create /books/book1` by admin with `fileUrl: "javascript:alert(1)"`.
9. **Cross-User Bookmark Theft**: `get /users/victim/bookmarks/bm1` or `list /users/victim/bookmarks` by `attacker`.
10. **Bookmark UID Spoofing**: `create /users/attacker/bookmarks/bm1` with `userId: "victim"`.
11. **ID Poisoning Attack**: `create /books/${"a".repeat(200)}` (exceeds 128-char regex ID guard).
12. **Timestamp Backdating**: `create /quranReports/rep1` with client-forged `createdAt` instead of `request.time`.
