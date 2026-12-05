# TempoFlow Personal Mobility (v2)

**Latest release:** Read [LIVE_SETUP.md](LIVE_SETUP.md) first. It supersedes the older installation and feature descriptions below. Adds local saved places, one recurring commute, optional shared reports, hazard-aware route comparisons, and an optional background push service requiring Supabase, Web Push keys and a scheduler. No live cloud or notification end-to-end test has been performed.

# TempoFlow — mobility intelligence for Cupertino

A research prototype for choosing departure windows and exploring traffic-demand interventions for school, work, and other peak travel. Historical traffic evidence is combined with a locally trained traffic-count model and explicit, adjustable travel-time assumptions. No live traffic, route-specific ETA, or measured holiday forecast is claimed.

## Quick start
Requires Node.js 18+; no npm dependencies, keys, accounts, database, or tracking.

```sh
npm run dev
```
Open the localhost address printed in the terminal (normally http://localhost:5173). Alternatively open `TempoFlow_Offline.html` in a browser (all assets and model are embedded). The offline version is a generated snapshot; regenerate after edits with `python make_offline.py`.

```sh
npm test
npm run build
npm run preview
```
The static production output is `dist/`. Create a **new** Vercel project (not CivicFix), or deploy the folder using `npx vercel --prod` and select a new project. Build command `npm run build`, output `dist`, framework Other. No environment variables.

## Product walkthrough
- **Departure planner:** choose corridor, AM/PM, observed/model replay, scenario, preferred departure, arrival deadline and baseline trip duration. Compare feasible departure slots by shortest commute, closest preferred time, latest feasible departure, or a compromise within two minutes of the fastest modeled commute. School, work, holiday and off-peak multipliers are explicit user scenarios, not learned calendar effects. Use current navigation information for real travel.
- **Traffic intelligence:** inspect the real historical intersection counts and model replay. First two counts are known calibration; bins 3–8 are inferred; any later bins are observed only.
- **City simulator / intervention studio:** select one of four study intersections from an interactive offline schematic (one Cupertino site, three regional comparison sites), and choose commute, school, work, holiday or off-peak scenario. Compare five policies against common demand and capacity: baseline, staggering, mode shift, capacity increase, and combined staggering plus mode shift. Replay modeled queues by interval and inspect detailed demand/queue plots. The recommendation minimizes queue vehicle-minutes plus 15 minutes of displacement per shifted trip among operational options; construction is excluded. Mode-switch inconvenience and policy costs are not modeled. Adjustable value-of-time and gasoline idling equivalents are illustrative, not actual savings or emissions. Every shifted original trip moves at most one 15-minute interval. The map is schematic; external OpenStreetMap search is optional.
- **AI Lab:** see validation metrics, sources, six model configurations and live count-model inference. Download the exact data and model.

## Reproduce training
```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python train.py
npm test
npm run build
python make_offline.py
```
`train.py` reads `data/observations.csv` and regenerates `data/model.json` and `model-data.js`. All supervised targets are observed traffic counts. Ridge, random forest and gradient boosting configurations are selected by leave-one-training-location-out validation; Cupertino is held out and supplies two calibration counts per session only. See MODEL_CARD.md and data/SOURCES.md.

## File guide
`engine.mjs` — inference, departure selection, queue model, optimizer; `app.js` — interface; `train.py` — model fitting and evaluation; `tests/` — automated logic and parity tests; `data/` — exact observations, trained model and provenance. `DEMO_SCRIPT.md` and `One_Page_Report.pdf` are submission aids.

## GitHub submission
Create a new public repository named `TempoFlow`. From this directory:
```sh
git init
git add .
git commit -m "TempoFlow hackathon prototype"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/TempoFlow.git
git push -u origin main
```
Replace the placeholder with your repository address. Do not commit credentials. Check the public URL in a private browser window and test a clean clone.

## Pilot and responsible use
A city pilot needs measured multiweek speed/travel times, traffic counts, school schedules, holiday labels, real capacity estimates and validation on unseen dates and corridors. Recruit voluntary participants via schools and employers; compare pre/post travel time and queues. Avoid tracking home addresses or individual travel histories. Do not recommend unlawful drop-off locations or guarantee arrival/safety. This is not an official city service. The city simulator is illustrative; no measured congestion reduction is claimed.

## Live traffic edition — TomTom
The new **Live journey planner** is the default workspace when served over HTTP. The original Departure Planner, Traffic Intelligence, City Simulator, and AI Lab remain available. Live routing is car-only; the city simulator still uses historical counts and explicitly hypothetical capacity/demand assumptions.

### Local setup (Node 18+)
1. Copy `.env.example` to `.env.local` (or create `.env.local` yourself).
2. Set `TOMTOM_API_KEY` to your TomTom API key. Do not prefix this with `VITE_` or share it. Enable the Routing API (Orbis v2), Search API, and Traffic API products on the key. Some accounts may need access to classic Search/Traffic endpoints as well.
3. `npm test`, `npm run build`, then `npm run dev`. Open the localhost URL printed in the terminal. Use the browser interface; the standalone HTML intentionally has no live traffic mode.
4. Search for two public landmarks, select one result for each, then click **Compare routes now**. For future comparisons choose a Pacific-time travel date and a window no longer than three hours, and click **Find better departure times**. Use a future date and compare the four strategies. Click **Enable traffic colors** and **Refresh local speeds & incidents** to request traffic layers and the nearest-road speed snapshot.
5. If a product returns 401/403, check permissions in MyTomTom. If traffic tiles fail, route calculations and the separate historical tools still work. Don't substitute simulated values into a live result.

### Vercel
Link the new folder to your existing TempoFlow Vercel project (not CivicFix). Add a sensitive server-side environment variable `TOMTOM_API_KEY` in Settings → Environment Variables for Production (and Preview if needed), then `npx vercel --prod`. The static build goes to `dist/`; `api/traffic.js` exposes the shared server handler. Do not upload `.env.local`. The proxy restricts upstream calls to fixed TomTom services, bounds to the Bay Area, caps the number of sampled departure times, rejects cross-origin POSTs, and includes best-effort per-instance rate limits. These limits are not a distributed quota or authentication system; before public deployment, review provider usage, terms, restrictions, and add durable rate limiting/authentication or deployment protection if appropriate. Monitor quota. No background polling is performed.

### How the live layer works
- TomTom Orbis v2 Calculate Route: traffic-aware routes and available alternatives, distance, provider-estimated duration and traffic delay. Future times are provider estimates, not measurements or our learned model's predictions.
- TomTom Search v2: explicit landmark searches; choose a result rather than silently using the first match.
- Traffic Flow v4: optional raster traffic overlay and nearest-road speed/free-flow speed; Traffic Incidents v5: current incidents near the map center. The app labels missing feed data as unavailable, not zero congestion. Map base © OpenStreetMap contributors; traffic © TomTom. Live map depends on external Leaflet and tile services.
- TempoFlow's own departure optimization compares up to ten future sample times against the arrival deadline plus a user buffer. It returns separate fastest, balanced (within two minutes of fastest), closest, and latest feasible options. Results are limited to the successful samples. No route is guaranteed on time or safe.
- Existing Ridge Regression model is unchanged. Speed samples are not vehicle counts and cannot calibrate the count model or city simulator without additional data. There is no ongoing tracking or automated collection of trip data; search and selected coordinates go to TomTom when requested. Prefer public landmarks and review the provider's privacy policy before use.

API documentation: https://docs.tomtom.com/routing-api/documentation/tomtom-orbis-maps/v2/calculate-route ; https://docs.tomtom.com/search-api/documentation/search-service/fuzzy-search ; https://docs.tomtom.com/traffic-api/documentation/tomtom-maps/v1/traffic-flow/flow-segment-data ; https://docs.tomtom.com/traffic-api/documentation/tomtom-maps/v1/traffic-flow/raster-flow-tiles ; https://docs.tomtom.com/traffic-api/documentation/tomtom-maps/v1/traffic-incidents/incident-details .
