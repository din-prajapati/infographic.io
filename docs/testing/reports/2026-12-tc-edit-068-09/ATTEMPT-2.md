TC-EDIT-068-09 — FAIL / STALLED; 2026-12-16; additional attempt explicitly authorized by the owner after the first failure.
Exactly ONE additional Generate click / generations POST (two total across both separately authorized attempts); no third generation.
Step 7 PASS: saved listing has no photos; photo-first choice shown; no POST before submission.
Step 8 PASS: Exterior / Villa / Modern / storeys 2 / Garden + Covered parking; original note, pool omission notice and exact acknowledgement shown.
Request: Standard tier, landscape, illustrativeProperty acknowledged true, no photoReference; note “Evening light, warm and calm, with a swimming pool”.
Step 9 FAIL: generation `cmxq1dn0s0001gpvgmvfkm9y5` remained processing for over seven minutes; no result options appeared (expected approximately two minutes).
Ideogram logs: three image:api:ok events at 11:17:54–55 UTC; gen:image:ok reports variations 3 in 8,069 ms; this attempt passed provider generation.
Subsequent storage warnings at 11:18:21 and 11:18:27 UTC: R2_BUCKET_NAME unset for image-v2 and image-v0; no warning/completion for image-v1 before shutdown around 11:25 UTC.
Code observation: uploadAndFallback fetches each provider image and its body without an explicit timeout; Promise.all waits for all images before persistence. A pending image download is the suspected stall; exact network cause unconfirmed.
DB: second illustrative-property/background Infographic remains processing; audit `cmxq1dn9p0002gpvgo8t3vj7u` contains requested answers, original note, leftOutFeatures ["pool"], terms 2026-07-08, acknowledged/labelOn true.
Billing snapshot: no usage ledger row for attempt two and no charge/refund rows; 30-credit grant remains. Provider generation succeeded, so actual provider cost is UNVERIFIED, not $0; application ledger has no cost for this attempt.
Step 9 remainder / Step 10 NOT RUN: no previews to inspect or Keep/Undo/Redo, no PNG export, no label removal/export events; no image-content assessment possible.
Screenshots at deviceScaleFactor 2: [photo-first](attempt-2-07-photo-first.png), [before Generate](attempt-2-08-before-generate.png), [stalled processing](attempt-2-09-processing-delayed.png).
Dev servers stopped; no application/DB status repair performed; owner should delete isolated Neon branch tc-068-09 after reviewing evidence.
