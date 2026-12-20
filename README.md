# Marriage Biodata Builder

The public entry point is hosted on GitHub Pages. The Google sign-in flow, editor, and access records belong to a separate Cloudflare Worker and private D1 database. The Pages workflow publishes only the four allowlisted landing assets.

## Editor

Each section supports adding and deleting subsections with a heading and text. The reset button clears the draft and photos after confirmation. Photos and text are processed in the current browser tab. Use Print / Save PDF to export your biodata.

## Enable the hosted editor

1. Create a Cloudflare D1 database named `biodata-access` and choose the Worker’s HTTPS origin. Copy `wrangler.example.toml` to `wrangler.production.toml` and set the database ID and editor origin.
2. In Google Cloud, configure a Web application OAuth client for the service. Register exactly `https://<editor-origin>/auth/google/callback` as the redirect URI, and set the public client ID in your Wrangler config. Configure External access and complete any Google consent-screen publication steps before allowing general visitors.
3. Apply the schema and put the Google client secret directly into the Worker’s secret store. Run the following from the repository root.

   ```sh
   npx wrangler d1 execute biodata-access --remote --file backend/schema.sql --config wrangler.production.toml
   npx wrangler secret put GOOGLE_CLIENT_SECRET --config wrangler.production.toml
   npx wrangler deploy --config wrangler.production.toml
   ```

4. Verify that the Worker redirects unauthenticated editor requests to sign-in. Sign in with a permitted Google account, confirm a single access log row, and verify that signing out invalidates the session. Then set `editorOrigin` in `public/deployment.json` to the exact Worker HTTPS origin and publish the Pages update.

## Access records

The Worker records one entry per successful sign-in. D1 stores the verified email, the connecting IP supplied by Cloudflare, and the sign-in time as UTC Unix seconds. The scheduled hourly cleanup expires records after 30 days. Keep D1 access restricted to authorized operators. The app provides no log endpoint, and the Worker does not log request contents or tokens.

Keep production credentials out of source control. Review your privacy notice, user contact process, and provider retention settings before enabling public sign-in.
