# Website administration setup

The private editor is available at `/admin.html`. It is not linked from public pages and is marked `noindex,nofollow`.

## Required environment variables

- `JAMIA_ADMIN_PASSWORD`: administrator password.
- `JAMIA_ADMIN_SESSION_SECRET`: random long secret used to sign the administrator session.

For durable production storage:

- `JAMIA_CMS_BLOB_URL`: public URL of the CMS JSON blob.
- `JAMIA_CMS_BLOB_TOKEN` or `BLOB_READ_WRITE_TOKEN`: token with read/write access.
- `JAMIA_CMS_BLOB_PATH` (optional): blob pathname, defaults to `jamia-cms.json`.

The editor uploads images to `cms/images/` in the same Vercel Blob store. Local development writes CMS content to `frontend/jamia-cms.json` and uploaded images to `frontend/uploads/`.
