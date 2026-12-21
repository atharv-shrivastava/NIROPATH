# Medical Document Management

## Architecture

The feature uses private server routes under `/api/documents`. Uploads are validated and hashed before server-side storage. PostgreSQL stores document metadata and processing jobs when `DATABASE_URL` is configured. The current local development storage adapter persists original files under `.niropath-data/documents` and metadata under `.niropath-data/medical-documents.json`.

The storage implementation is behind `document-storage.ts`, allowing an external private object store to replace the local adapter without changing document-processing code.

## Database

Migration `db/migrations/003_medical_document_management.sql` extends the existing tables from migration 001:

- `medical_documents`
- `document_pages`
- `document_processing_jobs`
- `extracted_fields`

Apply migration 003 only after migrations 001 and 002. The application does not automatically run migrations.

## Storage

Supported formats are PDF, JPG, JPEG, PNG and WEBP. Files are limited to 15 MB. Storage is private and original files are served only through authorized API routes.

Local storage is suitable for a single development/restart environment. It is not durable across ephemeral production deployments. Configure `DATABASE_URL` and replace or implement the storage adapter with a managed private object store for production.

## Environment

- `DATABASE_URL`: optional Neon/PostgreSQL connection string.
- `DOCUMENT_STORAGE_ROOT`: reserved configuration name for future configured storage adapters.
- `GEMINI_API_KEY`: not used for document binary processing in this feature.

No credentials are exposed to the browser.

## API

- `GET /api/documents`
- `POST /api/documents/upload`
- `GET /api/documents/[id]`
- `PATCH /api/documents/[id]`
- `DELETE /api/documents/[id]`
- `GET /api/documents/[id]/file`
- `GET /api/documents/[id]/pages`
- `POST /api/documents/[id]/retry`
- `GET /api/documents/[id]/processing-status`

## Lifecycle

`UPLOADED -> VALIDATING -> STORED -> QUEUED -> PROCESSING -> PROCESSED`

This feature creates processing jobs and retries. OCR is not run, so no fake extracted fields or medical findings are displayed. The local implementation does not perform a real OCR state transition beyond `QUEUED`.

## Duplicate detection

Uploads are SHA-256 hashed independently of filename. Identical content is detected within the signed-in user's document collection. An exact duplicate is rejected unless retaining a separate copy is explicitly enabled.

## Security

Document routes use the existing fictional demo authentication cookie. Real deployment requires the documented production identity provider, authorization middleware, CSRF protection and server-side RBAC/ABAC. Cross-user access is prevented in database and local adapters by owner filtering.

The file route sets private/no-store headers and never returns the storage object key or credentials.

## Testing

Run:

```powershell
pnpm run test:run
pnpm run typecheck
pnpm run lint
pnpm run build
```

Use an isolated document storage directory and test database. Destructive tests must not run against production patient data.

## Known limitations

- No external object-store adapter is configured in this repository.
- Local filesystem storage is not suitable for multi-instance/serverless production deployments.
- PDF page rendering depends on the browser and no custom PDF navigation is implemented.
- OCR, extracted fields and AI medical findings are intentionally pending.
- The existing demo authentication is not production identity security.

# Production OCR and AI Vision Extraction

Feature 3 adds migration `db/migrations/004_medical_document_extraction.sql` and provider-independent OCR under `src/lib/medical-ocr/`.

## Processing

- Digital PDF text is extracted with pdf.js where extractable text is available.
- Images and low-text pages can use Tesseract preprocessing and OCR.
- Gemini Vision is used only after explicit UI/API authorization.
- Extracted fields preserve the original name, raw value, unit, reference range, source page and extraction method.
- Suspicious or low-quality values remain unconfirmed and require manual review.

## Endpoints

- `POST /api/documents/[id]/process`
- `GET /api/documents/[id]/extracted-fields`
- `PATCH /api/documents/[id]/extracted-fields`
- `GET /api/documents/[id]/pages`

## Review

Corrections are stored separately through `corrected_raw_value`, `corrected_unit`, `corrected_reference_range`, `review_timestamp` and `reviewed_by`. Original values remain in the existing extraction columns.

## External processing

The document UI includes an explicit Gemini Vision authorization checkbox. Set `GEMINI_API_KEY` on the server to enable it. Never configure the key as a `NEXT_PUBLIC_*` variable.
