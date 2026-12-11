# Deploy Inderaloka Digital State 4.5.2 to Vercel (Windows Terminal)

This static application must be deployed from the folder that directly contains `index.html`, `app.js`, `core.js`, `sw.js`, `assets/`, `data/` and `vercel.json`. Do not run the command from a previous 4.1/4.2/4.3/4.4 folder.

## 1. Extract and verify the correct project root

Extract `Inderaloka-Digital-State-4.5.2-First-Party-Cloud-Client.zip`. Open PowerShell in the extracted folder named `inderaloka-digital-state-4.5.2`:

```powershell
cd "$HOME\Downloads\inderaloka-digital-state-4.5.2"
Get-Location
Test-Path .\index.html
Test-Path .\app.js
Test-Path .\sw.js
Test-Path .\vercel.json
Get-Content .\package.json
```

The four `Test-Path` commands must return `True`, and `package.json` must show version `4.5.2`.

## 2. Run tests

```powershell
npm test
```

The output should finish with `serviceWorkerDeployChecks` passed and version `4.5.2`.

## 3. Link to the correct existing Vercel project

Use the Vercel project that owns your production domain (specifically `inderaloka-ds.vercel.app`). Do not accidentally create or deploy to a separate project for an old version.

```powershell
npx vercel login
npx vercel link
```

When asked, select the same account/team and the existing InderaMaya/Inderaloka production project. If Vercel says an existing `.vercel` link is for another project, stop and relink to the intended production project.

## 4. Check the Root Directory in Vercel

In Vercel Dashboard → intended project → Settings → Build and Deployment:

- Framework Preset: `Other`
- Root Directory: `.` (the project root you are deploying)
- Build Command: empty / no build command
- Install Command: empty / no install command
- Output Directory: `.`

If the Vercel project is connected to Git and its Root Directory points to an old nested version folder, correct it before redeploying. Root Directory settings apply to subsequent deployments.

## 5. Deploy a fresh production deployment

From the same folder verified in Step 1:

```powershell
npx vercel deploy --force --prod
```

`--force` bypasses Vercel's build cache. It does not correct a wrong project link or wrong Root Directory; those must already be correct.

## 6. Verify that production serves the 4.5.2 files

Replace the URL with your actual production domain:

```powershell
$site = "https://inderaloka-ds.vercel.app"
(Invoke-WebRequest "$site/sw.js" -UseBasicParsing).Content | Select-String "4.5.2"
(Invoke-WebRequest "$site/index.html" -UseBasicParsing).Content | Select-String "IDS 4.5.2"
(Invoke-WebRequest "$site/app.js" -UseBasicParsing).Content | Select-String "Audit gaya rasmi"
(Invoke-WebRequest "$site/core.js" -UseBasicParsing).Content | Select-String "4.5.2"
```

All four responses must show version 4.5.2 or the audit text. If any returns old content, the domain is still serving another deployment or Vercel is building from a different root directory.

## 7. Remove old browser service-worker caches once

After the new 4.5.2 deployment is live, open the production site in Edge/Chrome. Open Developer Tools → Console and run:

```javascript
(async()=>{
  const regs=await navigator.serviceWorker.getRegistrations();
  await Promise.all(regs.map(r=>r.unregister()));
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith('inderaloka-')).map(k=>caches.delete(k)));
  console.log('Inderaloka service workers and old caches removed. Reloading…');
  location.reload();
})();
```

This removes Inderaloka service workers and Cache Storage entries for this site. It does **not** clear `localStorage`, so the local simulation records are preserved. Do not use the browser's broad “Clear all site data” option unless you have exported a backup first.

## 8. Important: Audit Gaya Rasmi button

The audit button is now visible to all roles. Only the simulated **Pentadbir** role can edit the profiles from the audit results. If the page is in read-only mode, use the role selector in the top bar and select `Pentadbir`.

## Why the previous build appeared to alternate versions

The 4.5.0 service worker used a cache-first fetch handler. If a cached `index.html`, `app.js` or CSS file existed, it was returned without checking Vercel for a newer deployment. The cache name was fixed at 4.5.0, so deploying new JavaScript without changing the service-worker script did not guarantee a new worker install. This could combine an old app shell with newer assets or preserve an older app after an ordinary refresh.

4.5.2 changes this to network-first, forces service-worker updates, cleans old Inderaloka cache names, disables HTTP caching for the static app shell and reloads once when the new worker takes control.

## Vercel references

- https://vercel.com/docs/cli/deploy
- https://vercel.com/docs/cli/deploying-from-cli
- https://vercel.com/docs/builds/configure-a-build


## Version 4.5.2 — First-party cloud client

The Supabase client adapter is served from the same origin as the portal. Confirm that `supabase-client.js` returns HTTP 200 and that the Network panel contains no request to `cdn.jsdelivr.net/npm/@supabase/supabase-js`. Cross-device updates are detected through six-second snapshot revision polling, not a Realtime WebSocket.

Production URL: `https://inderaloka-ds.vercel.app`.
