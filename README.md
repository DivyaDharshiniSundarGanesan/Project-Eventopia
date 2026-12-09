# EVENTOPIA – Feature 16 & 17 Upgrade

This folder contains the existing EVENTOPIA front-end with the AI Event Assistant and Local Storage CRUD feature pack integrated.

## Run locally
1. Keep `index.html`, `style.css`, `script.js`, and `enhancements.js` in the same folder.
2. Open `index.html` in Chrome, or publish the folder to GitHub Pages.
3. Data is stored in the browser's Local Storage for the current site origin/browser.

## Feature 16 – AI Event Assistant
- Floating assistant on the existing page. Offline mode is the default and needs no API or internet connection.
- Quick prompts, typing indicator, chat history, and Clear chat.
- Open **Data & settings → AI settings** to optionally choose AI proxy mode and enter your HTTPS proxy URL.
- The browser sends only the user message (maximum 2,000 characters) and a short summary of events, registrations, teams, and submissions. The browser never contains an API key.
- If the proxy is unavailable, the assistant falls back to offline guidance.

### Optional Cloudflare Worker
1. Create a Cloudflare Worker and deploy `worker.js`.
2. Add Worker secret `OPENAI_API_KEY` using Cloudflare's Secrets settings. Do not put the key in HTML or JavaScript.
3. Set Worker variable `ALLOWED_ORIGIN` to `https://divyadharshinisundarganesan.github.io` (or your exact custom site origin).
4. Optionally set `AI_PROXY_MODEL`.
5. Copy the deployed Worker HTTPS URL into **Data & settings → AI settings**, then choose **AI proxy**.

The Worker checks the Origin header against the configured site origin and responds to preflight requests. For production, also add rate limiting and usage controls in Cloudflare.

## Feature 17 – CRUD
Open **Data & settings** in the top bar. The manager supports create/read/update/delete for events, hackathon ideas, problem statements, teams, registrations, and project submissions, plus profile create/read/update/delete. Records receive IDs and timestamps. Lists support search, sort, and available status/mode filters. Deletion is confirmed. Problem statements can be saved/unsaved; registrations can be cancelled; submissions can be withdrawn.

The manager also supports Export all JSON, Import JSON, and Reset demo data. Import replaces the current local collections after confirmation.

## Important prototype limitations
- This is a browser-only prototype. Local Storage is per browser/device and is not a shared database. Organizer permissions/authentication and cross-student synchronization require a real backend.
- A configured AI proxy is an external service and requires internet access. Offline assistant mode remains available without it.
- The Worker is an example proxy, not a complete production security layer; configure rate limits, billing limits, and abuse protection before public deployment.
