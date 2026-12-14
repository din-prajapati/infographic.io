---
title: Terms of Service update — listing compliance, AI imagery and service defects (DRAFT)
type: legal-draft
tags: [legal, terms, compliance, ai-imagery]
updated: 2026-12-14
status: draft — needs owner review and review by a lawyer qualified in India before it goes live
---

# Terms of Service update — DRAFT for review

> **Not legal advice.** This draft was written to cover product risks we know about. It must be reviewed by a lawyer
> qualified in Indian law (consumer protection, IT Act, RERA advertising rules) before it is published. Some limits
> on liability may not be enforceable against consumers in India, whatever the Terms say.

**Live file:** `client/src/data/legal/terms.json` (rendered at `/terms`, effective date 8 July 2026)
**Why:** Canva Listings and similar tools put advertising compliance on the agent and the brokerage. We do the same,
and we also cover listing facts, AI-altered or generated images, and defects we do not know about yet.

---

## 1. What the current Terms already cover

| Section | Covers | Gap |
|---|---|---|
| AI-Generated Content | Outputs may be inaccurate; user reviews before publishing | Says nothing about property advertising, photos or listing facts |
| Acceptable Use | Unlawful use, infringement, scraping | No ban on misleading property advertising or impersonation |
| Disclaimer of Warranties | "As is", "as available" | Does not name errors, bugs, sync or export defects |
| Limitation of Liability | No indirect damages; cap = 3 months' fees | Does not name lost deals, fines or listing-service penalties |
| Indemnity | User indemnifies for misuse, breach, supplied content | Does not name advertising claims or altered images |

---

## 2. Proposed changes

### 2.1 Description of Service — add one paragraph

> Buildographic is a design tool. We are not a real estate broker, agent, advertiser, listing service or legal adviser,
> and we do not review, approve or verify your designs, your listings or your advertising for compliance with any
> law, regulation, code or listing-service rule.

### 2.2 New section — "Your Listings and Advertising Compliance" (after Acceptable Use)

> **You are the advertiser.** Every design you create, download, print, share or publish is your advertising, and you
> (and, where applicable, your brokerage) are solely responsible for it.
>
> Before you use any design, you must:
>
> - check that every listing fact in it — price, area, rooms, address, status, availability, contact details,
>   registration or licence numbers — is correct and current, whether you typed it, pasted it, imported it or it was
>   filled in, linked, extracted, translated or suggested by the service;
> - make sure it complies with every law, regulation, code and rule that applies to you, including real estate
>   regulatory requirements (for example, any requirement to show a RERA registration number), consumer protection
>   and advertising rules, fair housing and anti-discrimination rules, and the rules of any listing service, portal
>   or brokerage you advertise through;
> - complete any review or approval your brokerage, a listing service or a regulator requires.
>
> Features that keep facts in step with your Listing (such as linked fields, autofill or templates that show listing
> status) are conveniences. They can fail, lag or show an older value, and they do not replace your own check.

### 2.3 New section — "Photos, Edited Images and AI-Generated Images" (after the new 2.2 section)

> **Your photos.** You must own, or have permission to use, every photo, logo, headshot and other material you upload,
> including the consent of any identifiable person shown in it.
>
> **Edited and generated images.** The service may let you edit images (for example: re-centre, brighten, remove a
> background, upscale, change the sky or time of day, remove an object or stage a room) or generate new images and
> backgrounds. You must not use them to misrepresent a property, including by adding, removing or changing permanent
> features, views, condition, surroundings or anything else a buyer or tenant would rely on.
>
> **Disclosure is your responsibility.** Where a law, regulator, listing service or brokerage requires you to disclose
> that an image is edited, virtually staged or AI-generated, or to show the unedited original, you must do so. Labels
> the service adds (such as "Digitally enhanced" or "Illustrative image") and warnings in Review & export are aids
> only. They may not appear in every case, and they do not make a design compliant. Do not remove a label where
> disclosure is required.
>
> **People and identity.** You must not use the service to create an image of a real, identifiable person without their
> consent, or to present a generated person, face, logo or brand as a real agent, brokerage or company.
>
> **We may restrict.** We may refuse, limit or remove a feature, request or output that we believe could misrepresent a
> property or a person, with or without notice.

### 2.4 Acceptable Use — add three bullets

> - Create or publish advertising that is false, misleading or deceptive, including misrepresenting a property's
>   price, features, condition, location or availability
> - Impersonate any person, agent, brokerage, developer or organisation, or use their name, likeness or branding
>   without permission
> - Use the service to discriminate against any person in the sale or rental of property

### 2.5 AI-Generated Content — replace the paragraph

> Outputs are produced with the help of third-party AI services and automated rules. They may be inaccurate,
> incomplete, inconsistent between attempts, or not what you asked for, and they may contain text, objects or details
> that were not in your input. You are responsible for reviewing every output before you use it. Buildographic does not
> guarantee the accuracy, completeness, legality or fitness for any purpose of any output, and does not guarantee that
> an output is unique or free of third-party rights.

### 2.6 Disclaimer of Warranties — add a second paragraph

> Without limiting the above, we do not warrant that the service will be uninterrupted, timely, secure or error-free,
> that defects will be corrected, or that designs, listing data, saved work or exports will be preserved, synchronised,
> rendered or printed exactly as shown on screen. Features labelled beta, preview or new may change or be withdrawn.
> Keep your own copies of anything important. We rely on third-party providers (for AI, hosting, storage, payments and
> email) and are not responsible for their outages or errors.

### 2.7 Limitation of Liability — add a paragraph before the cap

> In particular, and to the maximum extent permitted by law, we are not liable for any loss of sale, commission, deal,
> client, booking or business opportunity; for any fine, penalty, sanction, takedown or disciplinary action by a
> regulator, listing service, portal or brokerage; or for any claim by a buyer, tenant or other third party, arising
> from a design, listing fact, image or output you used or published, including where it was caused by an error, bug or
> defect in the service.

### 2.8 Indemnity — extend the list

> … content or data you supply, **any design, advertising or image you publish or distribute, any failure to make a
> disclosure required of you,** or your violation of applicable law …

### 2.9 Credits — add to Subscription and Billing (check against the Refund Policy first)

> Credits are spent when an AI action completes. Credits are not refunded because you do not like a result, and a
> completed action is not refunded because you later discard it. If an action fails because of a fault on our side,
> the credits for that action are not charged or are returned, as described in our Refund Policy.

### 2.10 Housekeeping

- Bump `effectiveDate` and notify users by email or in-app 14–30 days before it takes effect (the Terms' own
  "Changes" section requires notice for material changes).
- Show the new compliance summary once in the product: a one-time acknowledgement before the first export, download
  or share ("You're responsible for checking facts and advertising rules before you publish"), recorded with the
  Terms version accepted.
- Keep Review & export's checklist wording consistent with section 2.3.

---

## 3. Questions for the lawyer

1. How much of 2.7 and the 3-month cap is enforceable against a solo agent who may count as a consumer under the
   Consumer Protection Act, 2019 (unfair contract terms)?
2. RERA advertising rules by state: is there anything the tool itself must do (e.g. block export without a RERA number
   on project advertising), or is a user obligation enough?
3. Rules on edited or AI-generated property photos in India (ASCI code, state RERA guidance); any disclosure wording we
   should standardise for the "Digitally enhanced" and "Illustrative image" labels.
4. Is a click-through acknowledgement at first export enough to bind existing users to the new sections?
5. IT Act intermediary obligations, if any, once users can generate images (grievance officer, takedown timelines).

---

## 4. Product items this draft depends on

| Clause | Needs in product | Where |
|---|---|---|
| 2.3 labels | "Digitally enhanced" / "Illustrative image" tags | M-EDIT-14, pending the owner's AI imagery rule (ADR-007, not written) |
| 2.3 "we may restrict" | Assistant refusals for misleading requests | Assistant router (exists for facts; extend for imagery) |
| 2.10 acknowledgement | One-time export acknowledgement + Terms version recorded | New story (not yet planned) |
| 2.9 credits | Charge on success, refund on failure | Done (ADR-006, M-PAY-07) |

*Draft created: 2026-12-14 · not published*
