# Programme registration setup

The new programme catalogue and registration endpoint are separate from the academic admissions flow. The stable programme link is /programmes.html?event=tibyan-madrasa-2027. The form fails closed unless explicitly approved and connected to a dedicated private sheet.

## Before opening registration

1. An authorized adult institutional organizer confirms dates, eligibility, the stated use of the information, guardian verification process, and retention/deletion arrangements.
2. The official institutional account creates a **new private spreadsheet**. Do not reuse the admissions spreadsheet. Create a tab named **TIBYAN Madrasa 2027**. Put the following exact column names in row 1 (A:M):
   Registration ID | Submitted at (UTC) | Programme | Student name | Age at programme start | Birth-date eligibility | Madrasa | Parent or guardian | Guardian mobile | Correspondence address | Guardian consent | District | State
3. Share only with the authorized named adult owner, designated adult organizers as editors, and the website service account as editor. Do not enable public, group, or domain access. Configure the institutional owner's email and any additional approved editors to match the sheet ACL exactly.
4. In the existing Vercel project, set production environment variables:
   - JAMIA_PROGRAMME_SHEET_ID: new spreadsheet ID
   - JAMIA_PROGRAMME_OWNER_EMAIL: authorized adult institutional owner
   - JAMIA_PROGRAMME_APPROVED_EDITORS: comma-separated named additional adult editors (optional; omit the owner and service account)
   - JAMIA_PROGRAMME_WIF_PROVIDER and JAMIA_PROGRAMME_SERVICE_ACCOUNT: optional dedicated Google workload identity settings. If omitted, the existing JAMIA_ADMISSION_WIF_PROVIDER and JAMIA_ADMISSION_SERVICE_ACCOUNT identity settings are used, but the admissions sheet is explicitly rejected.
   - JAMIA_PROGRAMME_OPEN_IDS: comma-separated approved event IDs. Leave unset until the owner has approved opening.
5. Deploy; verify the private permission check and sheet header. With authorized staff, submit a fictional test registration, verify exactly one row and the confirmation reference, then remove that synthetic row. Confirm desktop/mobile rendering, error paths, and eligibility boundaries before distributing the QR. No real child data should be used for testing. Do not distribute the registration QR until live registration and the privacy process are verified.

## Future programmes

Add a record to lib/programme-catalog.mjs with a unique stable ID, title, format, dates, cutoff, prizes, art and a separate sheet tab with the same header. The catalogue and existing page automatically list it. For events with different eligibility or field requirements, adapt the form and validation deliberately before enabling that event. Opening and closing are controlled by JAMIA_PROGRAMME_OPEN_IDS; the API also stops accepting submissions after the event end date. The registration date is not inferred from the competition schedule.

Only derived age and cutoff confirmation are written; the exact birth date is not stored in the sheet. No documents, photos or payment data are collected. No participant data is exposed by the public API. The endpoint uses a same-origin check, bounded input, per-instance rate limiting, a per-attempt ID and RAW sheet writes. A request failure is not reported as a successful registration. Distributed rate limiting and exact-once storage guarantees are not provided by this basic Sheets integration.
