TC-EDIT-068-09 — FAIL; 2026-12-16; branch `feat/edit/m-15-ai-design-without-photo` at `7d15d6d1`.
Exactly ONE Generate click and ONE generations POST; no retry or second generation. Stopped on failure.
Step 7 PASS: photo-first Upload / Generate choice; zero generation requests before choosing and submitting.
Step 8 PASS: Exterior / Villa / Modern / 2 storeys; Garden and Covered parking; exact pool notice and acknowledgement visible.
Request: `quality:standard`, `orientation:landscape`, `illustrativeProperty.acknowledged:true`, no `photoReference`; note “Evening light, warm and calm, with a swimming pool”.
Step 9 FAIL: Ideogram `image:api:error` at 10:50:59 UTC: `socket hang up` after 19,888 ms; generation failed after 20,201 ms with “Failed to generate image”.
Generation `cmxq0es2f0009gpjslz7p4c2s`: exactly one Infographic, `imageKind:illustrative-property`, `composition:background`, status failed; no images returned, so visual inspection, three labelled options, Keep/Undo/Redo and PNG export were not testable.
Audit `cmxq0eslu000agpjsigovyeee`: exactly one generated-property audit; requested answers, original note, `leftOutFeatures:["pool"]`, terms `2026-07-08`; one acknowledged event with labelOn true.
Usage `cmxq0f96s000cgpjsc6n7qxlv`: exactly one row, source generation, actionId ai-design, tier standard, outcome failed; no note/answer fields; `providerCalled:false`, `providerCostUsd:0` (recorded ledger cost; provider billing unverified).
Credits: initial grant 30, no charge/refund rows, remaining 30; the ledger's priced `credits:10` is not a charge.
Step 10 NOT RUN: no generated image to remove a label from; no exported or label-removed event. No PNG download.
Screenshots (deviceScaleFactor 2): [photo-first](07-photo-first.png), [before Generate](08-before-generate.png).
Environment: approved isolated Neon `tc-068-09`; fresh test account/property, country IN, 8 existing templates; no top-up/seed; API Prisma generated. Process-only unused Google/OpenAI placeholders supplied for boot; no application changes.
Owner cleanup: delete Neon branch `tc-068-09` in Neon console → Branches → ⋯ → Delete.
