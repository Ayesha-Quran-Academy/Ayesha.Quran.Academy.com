export interface SecurityAuditCase {
  name: string;
  operation: string;
  path: string;
  expectedOutcome: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_SECURITY_CASES: SecurityAuditCase[] = [
  {
    name: 'Self-Admin Escalation on Signup',
    operation: 'create',
    path: '/users/attacker',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'User create rule requires incoming().role == "user".',
  },
  {
    name: 'Self-Admin Escalation on Update',
    operation: 'update',
    path: '/users/user1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Non-admin update affectedKeys().hasOnly(["name", "updatedAt"]) rejects role changes.',
  },
  {
    name: 'Self-Unban Attack',
    operation: 'update',
    path: '/users/user1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Disabled users fail isNotDisabled() and cannot alter disabled field.',
  },
  {
    name: 'PII Scraping',
    operation: 'list',
    path: '/users',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Listing /users is strictly limited to isAdmin().',
  },
  {
    name: 'Shadow Ghost Field on User',
    operation: 'create',
    path: '/users/user1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isValidUserProfile enforces keys().hasOnly(...) on all fields.',
  },
  {
    name: 'Non-Admin Book Upload',
    operation: 'create',
    path: '/books/book1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Creating /books documents requires isAdmin().',
  },
  {
    name: 'Unverified Spoofed Admin Write',
    operation: 'create',
    path: '/books/book1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Admin email check strictly requires request.auth.token.email_verified == true.',
  },
  {
    name: 'Malicious Book URL Scheme',
    operation: 'create',
    path: '/books/book1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isHttpsUrl(data.fileUrl) rejects javascript: and data: URLs.',
  },
  {
    name: 'Cross-User Bookmark Theft',
    operation: 'list',
    path: '/users/victim/bookmarks',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Bookmark reads require isOwner(userId) and resource.data.userId == request.auth.uid.',
  },
  {
    name: 'Bookmark UID Spoofing',
    operation: 'create',
    path: '/users/attacker/bookmarks/bm1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isValidBookmark enforces data.userId == userId == request.auth.uid.',
  },
  {
    name: 'ID Poisoning Attack',
    operation: 'create',
    path: '/books/' + 'a'.repeat(200),
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isValidId(bookId) caps document ID length at 128 chars with alphanumeric regex.',
  },
  {
    name: 'Timestamp Backdating',
    operation: 'create',
    path: '/quranReports/rep1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Report create strictly enforces incoming().createdAt == request.time.',
  },
  {
    name: 'Trial Booking PII Scraping by Non-Admin',
    operation: 'list',
    path: '/trialBookings',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Reading or listing /trialBookings is strictly limited to isAdmin().',
  },
  {
    name: 'Trial Booking Status Spoofing on Create',
    operation: 'create',
    path: '/trialBookings/booking1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Public create enforces incoming().status == "new" and isValidTrialBooking().',
  },
];
