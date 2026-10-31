# US-PROP-002 browser verification - 2026-10-31

Performed by Opus (claude-opus-5-5) using Claude in Chrome after the user signed in. The orchestrator served and verified the source builds. Current build: 409762c; pre-002 baseline: 2df36dd, whose client tree is identical to milestone 8d41493. The same localhost:5000 origin retained the user's login. No credentials/storage were read by the browser tester.

## Result and limits

- AC5 PASS: actual RightSidebar Quick Generate and AIChatBox Send handlers include rent/month when set, and omit both keys when undefined. New field values were set through a disclosed in-memory Zustand fixture because their visible controls belong to US-PROP-007.
- AC6 PASS: actual legacy raw request bodies match the real pre-002 frontend byte-for-byte under identical fixture inputs, including a fixed synthetic conversation id. Sidebar 227 UTF-8 bytes; chat 250 bytes. Root independently compared captured raw strings and field contracts with exit 0; no parsing/re-serialization was used for equality.
- Gate 1 PASS: npm run check exit 0; npm run test:unit exit 0 (928 backend + 375 client tests passed; one existing client skip). Logs: root .agent-logs/prop-002-browser-check.log and prop-002-browser-unit.log.
- Desktop dark controls: checked and visible. Light appearance: rendered using a per-tab DOM class fixture, with contrast findings recorded below; no functional theme-switch UI was tested.
- Gate 2 full coverage is INCOMPLETE: a genuine 375px viewport could not be produced. Chrome resize reported success but measured innerWidth stayed 1536. Mobile needs a supported responsive viewport/manual check before claiming full visual verification. The normal-text Quick Generate contrast reported below also needs assessment.
- Targeted browser sender scenarios passed with network interception. The repository-wide Playwright E2E suite was not run; no full Gate 3 pass is claimed. No paid-provider generation success is claimed.
- POST generation calls returned a controlled in-memory 503; conversation writes were intercepted with conv-browser-qa. Reported paid generation calls and actual conversation writes = 0. No design saved.
- Browser wrappers and per-tab fixtures were restored; only dedicated test tabs were closed. Current PROP-002 build restored after baseline comparison; local API health HTTP 200. No baseline server remains.
- Screenshot identifiers below are Chrome tool references, not exported image artifacts.

## Findings to track separately

1. Existing currency-token bug confirmed on both builds: chat text containing Browser QA produces currencyToken QA, while the sidebar produces Rs. No source fix made in this verification.
2. Light Premium label reported at about 1.3:1 contrast; pre-existing status is unconfirmed because baseline appearance was not measured. Quick Generate white text reported at about 3.6:1. These observations do not establish a full accessibility pass.
3. Current screenshot did not show a sidebar error within about two seconds of the intentional 503, while the baseline did show a toast. This is inconclusive timing evidence; no error-display regression is asserted.

## Current-build sender report

# US-PROP-002 browser QA report: AC5 senders and AC6 omission (localhost:5000)

**Verdict:** Both senders put `transaction:"rent"` and `rentalPeriod:"month"` into the request when those fields are set, and leave both keys out when they're unset. The AC6 byte-identical comparison against the pre-002 build hasn't run yet; it waits for the next invocation. No paid requests were sent (0).

## Connection and build
- **Browser:** Claude in Chrome connected. I used one tab that the session created for me, and closed it at the end. No tabs of yours were touched.
- **URL:** `http://localhost:5000/editor`, the US-PROP-002 build at `409762c`. I did not visit localhost:5002.
- **Sign-in:** the editor loaded signed in ("Untitled Design"). I never read cookies, storage or tokens.
- **Conditions:** dark appearance. Orientation was landscape (the default desktop icon). Model was Standard (`ideogram-turbo`). Agent tab left empty (`agent:{}`). Brand was "None". Viewport 1536×639.

## Test fixtures and interception
- **Request capture:** I installed an in-memory wrapper on fetch and XHR before clicking anything.
  - POSTs to `/infographics/generations` were recorded (raw body only) and answered with a 503 `{message:'Browser QA capture only; generation intentionally not submitted'}`.
  - POSTs to `/conversations` were answered with a fake conversation `{id:'conv-browser-qa'}`. No message-write calls happened.
  - Anything looking like extract, compose or regenerate would also have been blocked; none happened.
- **Did anything leak?** Chrome's network log for `/api/` shows only GET `/payments/subscription` and GET `/conversations`. There were no generation POSTs and no conversation writes.
- **Rent/month fixture:** set with `await import('/src/hooks/usePropertyStore.ts')` then `usePropertyStore.getState().setProperty({transaction:'rent', rentalPeriod:'month'})`. This is in-memory only; there is no UI control for these fields yet (US-PROP-007).
- **Unset fixture:** `setProperty({transaction: undefined, rentalPeriod: undefined})`. The keys stay on the store object with undefined values.

## Inputs to repeat exactly for the baseline run
- **Property tab, typed into the visible fields:**
  - Headline `Browser QA Listing`
  - Price `Rs. 50,000`
  - Address `Bandra West, Mumbai`
  - Property type left at the default, Residential
- **Chat:** open "Describe listing", click the new-conversation (+) icon, type `Browser QA Listing in Bandra West, Mumbai at Rs. 50,000`, click Send.
- **Order:** Quick Generate, then chat (set run). Unset the fields. Quick Generate again, then (+) new conversation, then chat (unset run).

## Scenarios
| # | Scenario | Result |
|---|---|---|
| 1 | Desktop visuals | **Dark: PASS** (screenshots `ss_8208dmz9o`, `ss_4563hzw7r`, `ss_5008oim6u`, `ss_7270mv0ac`). No clipping, invisible text or blocking overlays on the Quick Generate button or the chat input and Send button. **Light: BLOCKED.** The editor has no theme control in the page or its accessibility tree, and I didn't change settings anywhere else. |
| 2 | Quick Generate (right sidebar), rent/month | **PASS.** Body 1 below. |
| 3 | Chat Send, rent/month | **PASS.** Body 2 below. The handler was the real one: the console stack points to `handleGenerate` at `AIChatBox.tsx:513`. |
| 4 | Both senders, fields unset | **PASS (omission only).** Bodies 3 and 4 below have neither key. |
| 5 | AC6 byte-identical baseline | **PENDING** until the next invocation. |
| 6 | Mobile 375px | **BLOCKED.** `resize_window` reported success, but the page width stayed at 1536 (the window is likely maximised). I restored the window to 1536×816. |

## The four raw request bodies (verbatim)
1. Quick Generate, set (`ss_1316995kn`):
`{"prompt":"residential property. at Bandra West, Mumbai. listed at Rs. 50,000","headline":"Browser QA Listing","variations":3,"model":"ideogram-turbo","orientation":"landscape","locale":"en-IN","currencyToken":"Rs.","transaction":"rent","rentalPeriod":"month","agent":{}}`
2. Chat, set (`ss_7270mv0ac`):
`{"prompt":"Browser QA Listing in Bandra West, Mumbai at Rs. 50,000","conversationId":"conv-browser-qa","variations":3,"model":"ideogram-turbo","orientation":"landscape","locale":"en-IN","currencyToken":"QA","transaction":"rent","rentalPeriod":"month","headline":"Browser QA Listing","agent":{}}`
3. Quick Generate, unset (`ss_65489zotl`):
`{"prompt":"residential property. at Bandra West, Mumbai. listed at Rs. 50,000","headline":"Browser QA Listing","variations":3,"model":"ideogram-turbo","orientation":"landscape","locale":"en-IN","currencyToken":"Rs.","agent":{}}`
4. Chat, unset (`ss_79137ug6n`):
`{"prompt":"Browser QA Listing in Bandra West, Mumbai at Rs. 50,000","conversationId":"conv-browser-qa","variations":3,"model":"ideogram-turbo","orientation":"landscape","locale":"en-IN","currencyToken":"QA","headline":"Browser QA Listing","agent":{}}`

The conversation-create body sent both times was `{"title":"Browser QA Listing in Bandra West, Mumbai at Rs. 5...","propertyType":"residential","priceRange":"mid"}`. The fake reply gave the chat the same `conversationId` both times, so the two chat bodies can be compared directly.

## Things I noticed
- **Chat picks the wrong currency:** the chat request sends `currencyToken:"QA"`, apparently taken from the word "QA" in the listing text. The right sidebar correctly sends `"Rs."`. This looks like an existing currency-detection bug, not part of PROP-002; check whether the baseline shows the same. Keep the chat text identical in the baseline run either way.
- **Quick Generate gives no visible error:** after the 503 there was no message on screen within about 2 seconds, and nothing in the console. The chat does show a red "Error: …" bubble.
- **Sidebar tab change:** the sidebar was on the Agent tab instead of Property in the last screenshot (`ss_2963tpif6`). I didn't click it, and I didn't track down the cause.

## Console errors
The only errors were the two expected "Generation error: ApiError: Browser QA capture only…" entries from `AIChatBox.tsx:513`, caused by my capture. No other relevant errors.

## Cleanup
- Original fetch and XHR were put back (checked).
- `resetProperty()` was called, so headline, price and address are empty again; this matches the empty fields at the start.
- No design was saved. No real conversation writes. My tab is closed.

## Still open
- AC6 byte-identical comparison against the pre-002 build at the same origin (next invocation).
- Light-appearance visual check.
- Mobile 375px visual check.
- US-PROP-005's gallery and version checks after the merge and seed refresh stay deferred; I didn't test 005.

## Independent baseline capture and byte comparison

Both senders on the pre-PROP-002 baseline send bodies identical byte-for-byte to the current-build strings. The baseline also sends `currencyToken:"QA"` for the chat, so that defect existed before PROP-002.

**Baseline:** `http://localhost:5000/editor` (the orchestrator says this is the 2df36dd worktree on `feat/prop/us-prop-001-backend`; I did not check the build identity from inside the browser).

**Page state:** I was signed in with no login prompt. The editor loaded "Untitled Design" in dark mode on the default landscape canvas. Brand was "None Selected", the model was Standard and all Agent fields were empty. Property fields were Residential, Headline `Browser QA Listing`, Price `Rs. 50,000` and Address `Bandra West, Mumbai`. Beds and baths were 0 and every other field was empty or unchecked. I entered everything through the visible controls, then checked the values in the page.

**Capture setup:** I put in-memory wrappers on fetch and XHR before clicking anything. A self-test returned the 503 message for a generation call and `{"id":"conv-browser-qa"}` for a conversation create. I cleared the self-test entries before the real run.

**Screenshots:** `ss_4616ja27n` (Design tab, Brand None), `ss_0035hlmms` (Property tab), `ss_6220eq40q` (empty Agent tab), `ss_2402q74pa` (Quick Generate showing the 503 toast), `ss_5928wimlc` (Describe panel with Standard and landscape), `ss_8436mxoyc` (message typed), `ss_6434zhpj6` (after Send, showing the 503 error), `ss_4603bw9l9` (chat history, no QA entry).

**Sidebar sender** (clicked the real Quick Generate button) — `POST /api/v1/infographics/generations` via fetch:
```
{"prompt":"residential property. at Bandra West, Mumbai. listed at Rs. 50,000","headline":"Browser QA Listing","variations":3,"model":"ideogram-turbo","orientation":"landscape","locale":"en-IN","currencyToken":"Rs.","agent":{}}
```
**PASS:** strict `===` is true. Both strings are 227 characters and 227 UTF-8 bytes, with no differing byte.

**Chat sender** (clicked +, typed the text, clicked the real Send) — `POST /api/v1/infographics/generations` via fetch:
```
{"prompt":"Browser QA Listing in Bandra West, Mumbai at Rs. 50,000","conversationId":"conv-browser-qa","variations":3,"model":"ideogram-turbo","orientation":"landscape","locale":"en-IN","currencyToken":"QA","headline":"Browser QA Listing","agent":{}}
```
**PASS:** strict `===` is true. Both strings are 250 characters and 250 UTF-8 bytes, with no differing byte.

I compared the raw captured strings as they were, with no parsing, re-serialising or key sorting. The fixture matched on the first try, so no retry was needed.

**currencyToken:** The baseline chat sender sends `"currencyToken":"QA"` for the same input text. The likely cause is "QA" in the typed text, though I did not confirm that. The sidebar sends `"Rs."`. I left the defect and the input unchanged.

**No real calls went out:**
- **Generation:** both generation calls were intercepted and given the 503. Nothing reached a paid provider.
- **Conversation create:** the Send click's `POST /api/v1/conversations` was intercepted with the fake id. The app sent `{"title":"Browser QA Listing in Bandra West, Mumbai at Rs. 5...","propertyType":"residential","priceRange":"mid"}`.
- **Message writes:** none were attempted.
- **Calls let through:** health, payments/subscription, and three requests to `/api/v1/conversations`. These cannot have been POSTs, because my wrapper caught every POST to that path. The browser's resource log doesn't show the method, but they behave like reading the conversation list.
- **History check:** the list in chat history, refreshed from the server afterwards, has no "Browser QA" conversation.
- **Saves:** I clicked no save button.

**Cleanup:**
- **Wrappers:** fetch, XHR open and XHR send are back to the originals (fetch is native again) and the capture object is deleted.
- **Property fields:** I cleared Headline, Price and Address through the visible controls rather than calling a store reset function. All fields now read empty, or 0 for beds and baths.
- **Tab:** I closed only my own tab (1892899960); Chrome then removed the empty tab group.

**Failures / remaining work:**
- **Slow first load:** the editor rendered a blank page and one screenshot timed out until it had loaded. This had no effect on the results.
- **Remaining work:** light-mode and mobile checks still need doing on the restored PROP-002 build, as the orchestrator planned.

## Appearance report

**Light appearance: PASS with one contrast issue. Dark appearance: PASS. Mobile: BLOCKED.**

**Connection:** I used one dedicated tab at `http://localhost:5000/editor`, titled "Buildographic - AI Infographic Generator". The build is the one you said was restored (409762c); the page itself doesn't show the commit, so I didn't confirm it. The page loaded with root class `dark`.

**Light: PASS, using a DOM fixture.** The editor has no theme or appearance control: neither the accessibility tree nor a search for theme, appearance, dark or light buttons found one. So I didn't test a theme-switch UI. Instead I saved the root class (`dark`), then removed `dark` and added `light` in the test tab only. I didn't touch localStorage.
- **Screenshots:** ss_7676it6kl (Property top), ss_1377y72nu (Price through Description), ss_3596uwd5s (chat with draft text, Send hovered), ss_9841ju5a6 (Property bottom).
- **Property fields:** labels, required asterisks, placeholders, steppers and checkboxes are all readable. Nothing clipped or overlapping.
- **Quick Generate:** white text on rgb(12,136,237), about 3.6:1. Its hover state is visible.
- **Chat input:** text rgb(20,18,11) and placeholder rgb(129,125,116) on rgb(248,248,246), both readable.
- **Send button:** grey and disabled when the input is empty. With text it turns into a blue circle with a white arrow, which stays visible on hover.
- **Issue:** the chat's "Premium" chip is rgba(250,204,21,0.5) on near-white, about 1.3:1, so it's barely visible. That chip probably predates US-PROP-002; I didn't check the baseline.

**Dark: PASS.** I switched back through the same fixture.
- **Screenshots:** ss_7448rqh5o (Property panel, Quick Generate hovered) and ss_1614vu969 (chat with draft text, Send hovered).
- All fields, Quick Generate, the chat input and Send are visible. The Premium chip is readable here. No clipping or overlap.

**Mobile: BLOCKED.** Before resizing, the viewport was 1536×639 (window 1536×816 at 0,0). `resize_window` to 375×812 reported success, but the viewport stayed at 1536×639, as in the earlier pass, so the window is probably maximized. My tools can't open the DevTools device toolbar. I didn't fake a mobile view by scaling or narrowing a wrapper. A real 375px check needs you to open the device toolbar manually (Ctrl+Shift+M in DevTools).

**Controls I checked:** I found no transaction or rental-period controls in the Property panel or the chat. I checked Quick Generate and the chat Send button. If "both sender controls" means some other control, that wasn't covered.

**Errors:** no console errors after I started logging. That began after page load, so load-time errors weren't captured.

**Cleanup:** the root class was back to `dark`, matching the original. The chat draft was cleared (input value confirmed empty) and the chat closed. The window size never changed, so there was nothing to restore. I closed my test tab.

**Paid or mutation requests:** none intended. I didn't save, send, generate, extract, compose or refresh seeds. Network logging also started late, so I listed the page's API calls from the browser's timing data instead. There were two at load time: `/api/v1/health` and `/api/v1/conversations`. That data doesn't show the HTTP method, so I can't confirm they were read-only.

**Scope:** PROP-005 has no visual component changes, and its post-merge seed and gallery checks are still deferred.
