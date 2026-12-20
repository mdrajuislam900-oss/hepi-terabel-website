# Hepi Terabel Security Specification

## 1. Data Invariants
- Collection `/distributor_applications/{applicationId}` stores PII (name, mobile number, email, city/area, business experience).
- Document IDs must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
- Any visitor may `create` an application ONLY if all 9 required fields are present, no extra shadow fields exist, every string conforms to its blueprint length and regex constraints, `status == 'pending'`, `source == 'landing_page'`, and `createdAt == updatedAt == request.time`.
- Only a verified administrator (`mdrajuislam900@gmail.com` with `email_verified == true` or a document under `/admins/{uid}`) may `get`, `list`, `update`, or `delete` distributor applications.
- Terminal states (`approved`, `rejected`) cannot be overwritten except by a verified admin; non-admin updates are unconditionally denied.
- `/admins/{adminId}` and `/test/{docId}` are locked down (no client writes; `/test/connection` allows read-only connectivity verification).

## 2. Dirty Dozen Attack Payloads (All Must Fail with `PERMISSION_DENIED`)
1. Shadow field injection on create (`{ ...valid, isAdmin: true }`).
2. Self-approved status on create (`{ ...valid, status: 'approved' }`).
3. Invalid mobile number (`{ ...valid, mobileNumber: '12345' }`).
4. Malformed email (`{ ...valid, email: 'not-an-email' }`).
5. Oversized `businessExperience` (> 600 chars).
6. Oversized `fullName` (> 100 chars) or empty string (`''`).
7. Spoofed client timestamp (`createdAt: '2020-01-01T00:00:00Z'`).
8. Invalid `source` value (`source: 'api_bypass'`).
9. Poisoned document ID (`applicationId` with spaces, slashes, or > 128 chars).
10. Anonymous or non-admin `get`/`list` attempt on `/distributor_applications`.
11. Unverified admin email spoof (`email: 'mdrajuislam900@gmail.com'`, `email_verified: false`).
12. Non-admin `update` or `delete` on an existing application.
