---
title: Findings — US-EDIT-070 spike, provenance metadata in exported files
type: findings
tags: [orion, spike, ai, imagery, provenance, c2pa]
updated: 2026-12-16
---

# Findings — US-EDIT-070: provenance metadata (Content Credentials) in exported files

> **Spike time used:** ~1.5h of 4h · **Proof code:** local branch `spike/c2pa-export-metadata` (commit `766bb2b`, not
> pushed — this build session may push only the milestone branch). The same change is attached as
> [`spike-provenance.patch`](./spike-provenance.patch) for review. Nothing here is merged.
> **Source:** [ADR-007](../../../../../decisions/ADR-007-ai-imagery-and-listings.md) §4.3 (disclosure that survives label removal)

## 1. Where exports happen today (AC1 c)

- **Every V3 export is rendered in the browser.** `client/src/lib/canvasExport.ts` `exportCanvasToImage` draws the
  elements onto an HTML canvas and returns `canvas.toDataURL()`. Both buttons go through it: Review & export
  (`V3ExportReview.tsx`, via `prepareReviewedPng`) and plain Export (`downloadCanvas`). Thumbnails use it too
  (`{ thumbnail: true }`).
- **PNG only.** V3 has no PDF export (US-EDIT-066 noted the same). JPG exists as a parameter but no V3 button uses it.
- **The server never sees the exported file.** Nothing is uploaded on download.
- **What moving signing to the server would change:** the browser would have to upload the finished PNG (one
  POST per export, 0.1–5 MB), the API would sign it and send it back, and the download would wait for that round
  trip. The server would also become the place that holds the signing key, and every export would become a logged
  server event. The upside is that the server could attach the audit id and the label state at export time to the
  signed manifest. Re-rendering the design on the server (headless) is a larger change and is not needed for signing.

## 2. Option (a) — unsigned IPTC/XMP written in the browser (AC1 a, AC2)

**What it is:** one XMP packet in the PNG (`iTXt` chunk `XML:com.adobe.xmp`, placed right after `IHDR`) with:

| Field | Value |
|---|---|
| `Iptc4xmpExt:DigitalSourceType` | `http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia` (a design that combines an AI image with other content). `trainedAlgorithmicMedia` is kept for a file that is only a generated image. |
| `xmp:CreatorTool` | `Buildographic` (no provider or model name — ADR-006 rule 9) |
| `dc:description` | Plain words per label kind, e.g. "Contains an illustrative image made with AI. It is not a photo of the actual property." |

**Trigger:** any visible image with an `aiLabel`, **whether the visible label is on or off** — that is the point of
§4.3: removing the chip does not remove the metadata. A design with no AI image gets nothing. Thumbnails get nothing.

**Proof (AC2, TC-EDIT-070-01):** the real V3 editor in Chromium (mocked API, US-EDIT-066 e2e) exported a PNG through
Review & export; `exiftool` reads it:

```text
$ exiftool -G1 -XMP:all ai-export.png
[XMP-iptcExt]   Digital Source Type             : http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia
[XMP-xmp]       Creator Tool                    : Buildographic
[XMP-dc]        Description                     : Contains an illustrative image made with AI. It is not a photo of the actual property.

$ exiftool -G1 -a -s ai-export.png | grep -iE "ideogram|openai|gemini|gpt|model"   # → no output (exit 1)
```

Chunks in the file: `IHDR 13 · iTXt 775 · IDAT … · IEND 0` — the packet adds **775 bytes**; the PNG still decodes
(Pillow `Image.open().load()` → 640 × 480).

**TC-EDIT-070-02:** a plain export with no AI image (US-EDIT-031 TC-06 export) → `exiftool -XMP:all` prints **no
tags** (0 lines).

**Code size:** ~100 lines, pure (bytes in, bytes out), no dependency: CRC-32 + one chunk insert + `atob/btoa` around
the data URL, and a two-line hook in `exportCanvasToImage` after `toDataURL`.

**Limits:**
- **Unsigned:** anyone can edit or delete it (`exiftool -XMP:all= file.png`). It is evidence of what Buildographic
  wrote, not proof against tampering.
- **Stripped by many platforms:** chat apps and most social networks re-encode uploads and drop XMP (not tested in this
  spike — treat as likely). Listing portals vary.
- **PNG only** today. JPEG would need an APP1 XMP segment (similar size of work); PDF would need its own XMP stream
  when a PDF export exists.

## 3. Option (b) — signed Content Credentials (C2PA) on the server (AC1 b)

- **Library:** `@contentauth/c2pa-node` (the unscoped `c2pa-node` package is deprecated). It signs PNG and JPEG
  buffers, needs Node.js 22+ (the repo already pins `>=22 <23`), and is a pre-release with an API that may change.
- **Certificate:** since 1 January 2026, validators trust the official **C2PA Trust List**. The Interim Trust List is
  frozen. To get a Claim Signing Certificate that validators show as trusted, the product must go through the **C2PA
  Conformance Program** (evaluation + legal onboarding; there is a queue). The C2PA publishes **no price**: each
  certificate authority sets its own. SSL.com advertises a free tier (one Level 1 claim signing certificate for a
  year, plus a few thousand trusted timestamps) for products with a conformance record. DigiCert and others sell
  commercial plans. **Cost to budget: the conformance effort and timeline, more than the certificate** — to be
  confirmed with the CA before committing.
- **Self-signed alternative:** signing with our own certificate works technically, but public verifiers show the
  credential as from an unknown/untrusted signer — weak as evidence and confusing to a buyer who checks it.
- **Where the key would live:** never in the browser. On the API: a cloud KMS / HSM-backed key (sign via the KMS
  API, private key never exported), or at minimum an encrypted Railway secret loaded only by the signing service.
  Rotation and revocation follow the CA's rules. The certificate's subject names Buildographic, so a leaked key could
  sign anything as us — this is a real operational commitment.
- **What it gives over (a):** tamper-evident (any edit breaks the signature), verifiable on public sites
  (contentcredentials.org/verify), a manifest that can carry the same `DigitalSourceType` assertion plus
  "created by Buildographic" and the time. It is still **removable**: stripping the manifest leaves an unsigned file.
  It survives platforms only where they keep or re-attach Content Credentials.
- **Needs:** the server-side export round trip described in §1.

## 4. Comparison

| | (a) Unsigned XMP in the browser | (b) Signed C2PA on the server |
|---|---|---|
| Effort | S — ~100 lines, no dependency, no infra | L — conformance program, CA onboarding, KMS key, upload round trip, new endpoint, ops |
| Cost | none | conformance effort + CA terms (free tier exists after conformance) + KMS |
| Tamper-evident | no | yes |
| Removable | yes | yes (strip manifest) |
| Readable by | exiftool, Adobe tools, most metadata readers | C2PA verifiers, Adobe, some platforms |
| Survives label removal | yes | yes |
| Privacy | no ids or names in the file | manifest should carry no personal data either; same rule |
| Time to ship | days | months (queue) |

## 5. Recommendation (AC3)

**Ship option (a) now, as a small follow-up story; plan option (b) only when there is a reason that needs a signed
credential (a portal or regulator asking for C2PA, or a dispute where tamper evidence matters).**

Reasons: (a) is cheap, private and needs no key; it makes §4.3 true for every PNG that leaves the editor, including
after the agent removes the label; and the IPTC `DigitalSourceType` is the same vocabulary C2PA uses, so moving to
(b) later is additive. (b) is the right end state for evidence, but its cost is organisational (conformance, keys,
uploads), not code, and none of it is needed to disclose. The audit record (US-EDIT-065) remains the primary evidence.

**Open points for the owner / BL-72 lawyer:** whether unsigned metadata adds anything to the agent-responsibility
position in India; whether to state in the Terms that exports carry this metadata.

## 6. Follow-up story stub (if approved)

> **US-EDIT-07x — AI provenance metadata in exported PNGs** · Size **S** · Depends on US-EDIT-066
>
> *As* Buildographic, *I want* every exported file that contains an AI image to say so in its metadata, *so that*
> disclosure survives removal of the visible label.
>
> - **AC1:** A PNG export (Review & export and Export) of a design with any visible `aiLabel` image — label on or off —
>   carries XMP `Iptc4xmpExt:DigitalSourceType` = `compositeWithTrainedAlgorithmicMedia`, `xmp:CreatorTool` =
>   `Buildographic` and a plain-language `dc:description` per label kind; `exiftool` reads all three.
> - **AC2:** No provider, model, user, organization, audit or listing value is written. A design with no AI image and
>   every thumbnail carry no AI metadata.
> - **AC3:** The file still decodes in browsers and the export e2e PNG checks stay green; the packet adds < 2 KB.
> - **AC4:** The `exported` audit event (US-EDIT-066) records `provenance: 'xmp'` in `meta`.
> - **Out of scope:** signing (C2PA), JPEG/PDF, invisible watermarking.
> - **Files:** `client/src/lib/exportProvenance.ts` (new, from the spike), `client/src/lib/canvasExport.ts`,
>   `client/src/components/editor/v3/AiImageLabel.tsx` (meta), unit tests for the chunk writer, one e2e that reads the
>   XMP back from a downloaded PNG.

## Sources

- [C2PA — Getting a signing certificate (CAI open-source docs)](https://opensource.contentauthenticity.org/docs/signing/get-cert)
- [C2PA FAQ](https://www.c2pa.org/faq) · [Content Credentials Deployment Guidance (C2PA, 2026)](https://c2pa.org/wp-content/uploads/sites/33/2026/07/Content-Credentials-Deployment-Guidance.pdf)
- [SSL.com — C2PA claim signing certificates](https://www.ssl.com/c2pa/) · [SSL.com free tier](https://www.ssl.com/free) · [How to submit to the C2PA Conformance Program](https://www.ssl.com/article/how-to-submit-to-the-c2pa-conformance-program/)
- [DigiCert — why C2PA signing requires more than an SDK](https://www.digicert.com/blog/why-c2pa-signing-requires-more-than-an-sdk)
- [C2PA Node.js library docs](https://opensource.contentauthenticity.org/docs/c2pa-node) · [`@contentauth/c2pa-node` README](https://cdn.jsdelivr.net/npm/@contentauth/c2pa-node@0.6.0/README.md)
- IPTC Digital Source Type vocabulary: `http://cv.iptc.org/newscodes/digitalsourcetype/`
