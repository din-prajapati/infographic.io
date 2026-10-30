# US-PROP-005 independent Opus review

Date: 2026-10-30. Model: claude-opus-5-5. Static review of the story contract, full diff and complete changed source supplied by the orchestrator. Tools disabled; reviewer ran no checks.

**US-PROP-005 independent review (static, from supplied source and diff; I ran nothing)**

**BLOCKING**
- None.

**NON-BLOCKING**
1. `designs.service.ts:52-53`: a `PUT` can overwrite `sourceTemplateId` and `sourceTemplateVersion` with any valid value, so provenance is mutable, not write-once. The story wants designs to remember where they came from. Suggest `existingCanvasDesign.sourceTemplateX ?? designDto.sourceTemplateX` (set-once), or record the decision explicitly.
2. `create-design.dto.ts:32-35`: `sourceTemplateId` has no `@MaxLength` and no existence check. The id is client-asserted and unverified, which is acceptable for this story, but US-EDIT-022 and kits must not trust it as proof. Add `@MaxLength(64)` or similar.
3. `seed-premium-templates.ts:347`: `version ?? 1` then `+ 1` does no type check. A stored non-integer (for example `"3"`) would yield `"31"`. Only the seed writes this field today. Suggest `Number.isInteger(v) && v >= 1 ? v : 1`.
4. `seed-premium-templates.ts:347-348`: every `--refresh` bumps the version even when content is unchanged. Re-running is not idempotent for `version`. This is intended per AC2, but the runbook should warn operators against repeat runs.
5. `seed-premium-templates.ts:486`: the summary line is static text, not per-run counts or versions. It weakly meets T2's "summary shows both".
6. `designs.service.ts:229-230` vs `:183-184`: for the same curated row, `findOne` returns raw `version`/`proven` (possibly undefined) while the gallery returns `?? 1` / `?? false`. Apply the same defaults in `findOne` for `aiModel: 'canvas-template'` rows.
7. Seed tests: if `main()` rejects, its `.catch` calls `process.exit(1)` inside the vitest worker, which gives opaque failures. Consider stubbing `process.exit`.

**MISSING TESTS**
- `PUT` with explicit new provenance: the intended override (or set-once) behavior is not asserted.
- `null` for `sourceTemplateId`/`sourceTemplateVersion` returns 400 (`ValidateIf` semantics differ from `@IsOptional`).
- Nested `canvasData: { proven: true, version: 99 }` is not surfaced as canonical `canvasDesign.proven`/`version`, at the service and gallery level.
- The refresh test named "…without rewriting user-design provenance" has no user/`canvas-editor` row in the fixture. Add one and assert it is never passed to `update`.
- Controller-level `POST`/`PUT /api/v1/canvas-templates` with the global pipe is unit-untested (covered only by the reported manual HTTP check).

**AC / scope**
- AC1, AC4, AC5, AC6 and AC7 are met in code and unit tests. AC2 and AC3 are met in code; their live-data parts stay deferred.
- Only the five scoped files are touched. No Prisma migration and no `Template` model change, so 002 migration history is safe.
- New DTO fields are optional and response fields are additive, so the change is backward compatible.

**Deferred (must stay unchecked)**
- `MANUAL-005-REFRESH`, `MANUAL-005-SEEDED`, and the T6 post-merge refresh on dev/staging then production.
- The TC-01/-03 refresh-dependent evidence. AC2 and AC3 are correctly left unchecked.

**SECURITY VERDICT: PASS**
- Top-level `proven`/`version` are rejected by the whitelist, and `save()` never reads them from the DTO. On create they are absent; on update they come only from the existing row.
- Updates are scoped by `userId`, so users cannot `PUT` curated rows.
- Nested values remain inside `canvasData` and never reach canonical fields.
- Seed writes are scoped to system-user `canvas-template` rows by id.

**VERDICT: APPROVE.** Addressing non-blocking items 1 and 2 before US-EDIT-022 is recommended. Merge and Done still require the deferred seed verification.
