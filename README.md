# AINA TERMINAL / EGANIS TECH LIBRARY

This is the AINA TERMINAL retrofit build. The existing splash screen uses the supplied Aina sprite and supplied desktop/mobile backgrounds. The library begins with the 18 X-post records collected for this project, plus the comparison posters present in the provided prototype archive.

## Netlify setup

1. Configure the Netlify project to publish this directory and deploy the repository root.
2. In **Project configuration �� Environment variables**, add `TENDER_ADMIN_PASSWORD` and `TENDER_ADMIN_SECRET`. Mark both secret and include the Functions scope. Use a strong password and a separate random secret of at least 32 characters.
3. Deploy after setting both values. The environment values are read by the server function; they are not embedded in browser code.
4. Open `/admin` and sign in. The `Import X-post archive` action copies the bundled X records into persistent Netlify Blobs without replacing existing records.

The site stays public and visitors do not need accounts. Draft records and their uploaded files require the administrator token. Only published records appear in the public API. A prompt marked `Reconstructed / unverified` cannot be published; compare it with its original X post and change its verification status before publishing.

## Included capabilities

- Search, TECH A/B/C filters, detail view, prompt copy, and individual `/tender/<id>` URLs.
- Static X-post collection with source links and comparison images.
- Admin create/edit, draft/publish, tags, prompt provenance, version history, and image/video upload.
- Netlify Blobs stores for persistent tender records and uploaded media.
- Netlify Edge Function metadata for X/Twitter previews on individual tender URLs.

## Limits and follow-up

- The upload endpoint accepts one image or video per upload, up to 4 MB. Upload additional media by editing the record again.
- The admin password and signing secret must be configured in Netlify before the admin API can be used.
- The build is committed to `raichir184-hash/AINA-Web-Terminal`. The existing Netlify site still needs its Git provider connection switched to this repository before it can deploy automatically.

