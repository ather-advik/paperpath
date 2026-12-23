# Static deployment

PaperPath builds to `dist/`. The Vercel project root is the standalone PaperPath repository. `vercel.json` selects the Vite framework, lockfile install and static output, and applies the same security policy as the local build. The service-worker URL is configured to revalidate. The app uses in-memory views under the root URL and has no server-side routes.

After approval and deployment, check the following from an empty browser context.

1. Open the verified HTTPS URL. Check response headers on the document, the service-worker script, the OCR worker and the PDF worker. Confirm the service-worker script revalidates.
2. Import a local PNG and a single-page PDF, choose a source-linked field, make a correction and download both HTML and JSON. Confirm all worker and runtime asset requests are same-origin.
3. In the same open tab, warm the OCR runtime, switch the browser offline and import a local JPG. Confirm the build replacement activates on a subsequent online visit. Do not interpret this as a cold offline reload test.
4. Check the reader at narrow widths and 200% text. Open both current benchmark downloads and compare their contents with the committed artifacts.
5. Record the HTTPS URL, release commit, date, actual browser and results. If a release check fails, restore the last verified deployment or leave the release unpublished.

For `_headers`-compatible hosts the build already emits a manifest. Check the selected host's behavior before relying on either configuration. [Vercel configuration](https://vercel.com/docs/project-configuration/vercel-json)
