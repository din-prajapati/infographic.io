# India "Tower Story" Template — Editable Layer Spec

> **Source:** two Gemini (Nano Banana Pro) mock-ups that had their text baked into the image.
> **Clean plates:** made locally, with no Ideogram call or any other API call (2026-12-14):
> - The baked text was removed by rebuilding the sky gradient from the clean edge columns.
> - The footer bar and logos were cropped off, along with the right-edge "ARTISTIC IMPRESSION" strip.
> - Plates are 768×1376, JPEG at quality 85, in `template-photo-inbox/in-launch/`:
>   - `clean-tower-story-a.jpg`: navy dusk sky, curved bronze balcony towers.
>   - `clean-tower-story-b.jpg`: bright blue sky, twin central towers.
>
> **Format:** 9:16 story / WhatsApp Status, 1080×1920 at export. Coordinates below use the 768×1376 plate.
> Every text layer is a normal editable text element. Every slot-bound layer fills from the listing or profile.

## Layers (top to bottom)

| # | Layer | Bound slot | Sample text (fictional) | Position (x, y, w) | Style |
|---|---|---|---|---|---|
| 1 | Project name | `property.name` | The Aurelia | 40, 36, 300 | Serif (Playfair Display / Cormorant), 44px, 2 lines, white, left |
| 2 | Name rule | none (shape) | none | 40, 150, 200 | 1px line, white at 60% |
| 3 | Locality | `property.location` | BANER, PUNE | 40, 160, 260 | Sans, 13px, uppercase, +0.3em tracking, white |
| 4 | Registration label | `agent.rera` (label from market `compliance.idLabel`) | RERA No. | 470, 36, 260 | Sans, 11px, white at 85%, right-aligned |
| 5 | Registration number | `agent.rera` | P52100000000 | 470, 52, 260 | Sans semibold, 18px, white, right |
| 6 | Registry website | none | maharera.maharashtra.gov.in | 470, 76, 260 | Sans, 10px, white at 75%, right |
| 7 | QR placeholder | none (image) | none (blank frame, "Replace with your QR") | 392, 36, 64×64 | White 1px frame |
| 8 | Headline | `property.headline` | GRANDEUR. / REDEFINED. | 64, 180, 640 | Serif, 58px, uppercase, white, centred, 2 lines, line-height 1.05 |
| 9 | Configuration chip | none (editable text) | 3 & 4 BHK SKY RESIDENCES | centred, 330, auto | Serif, 17px, uppercase, white; 1px white outline box, 10×18 padding |
| 10 | Footer bar | none (shape) | none | 0, 1290, 768×86 | Solid white |
| 11 | Logo | `brand.logo` | (your logo) | 24, 1304, 150×58 | Contain |
| 12 | Footer divider | none (shape) | none | 190, 1306, 1×54 | Grey #D0D0D0 |
| 13 | Location pin + text | `property.location` (short) | BANER | 400, 1318, 150 | Pin icon, plus serif 20px uppercase, brand colour |
| 14 | Phone icon + number | `agent.phone` | +91 98XXX XXXXX | 560, 1318, 190 | Phone icon, plus serif 20px, brand colour |
| 15 | Disclaimer | none | ARTISTIC IMPRESSION | 752, 1150, vertical | Sans 9px, white at 70%, rotated −90° |
| 16 | Hero photo | `property.heroImage` | clean plate A or B | 0, 0, 768×1290 | Cover, behind everything |

The palette follows the plate: on A, the text is white over navy; on B, it is white over blue. The footer accent is the brand colour, with a navy fallback of #1E3A6E.

## Do-not-copy notes (from the source mock-ups)

The mock-ups contained these items. None of them may appear in the template:
- **Real company names:** "Verve by **Kalpataru**" and "**JUSTO**". Both are real Indian real-estate brands.
- **Invented names:** "Apexa" and "Oritetel by Chandrarang".
- **Possibly real identifiers:** two MahaRERA-style numbers and two phone numbers.
- **The MahaRERA emblem**, which is a government mark.

Every sample above is a placeholder. The QR code is an empty frame the agent replaces with their own.
