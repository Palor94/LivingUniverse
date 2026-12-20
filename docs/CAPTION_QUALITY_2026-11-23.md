# Hungarian scene descriptions and picture selection

Owner authorized iterative work with a USD 3 budget on 2026-11-23.

## Result

The still-image default is OpenAI GPT-6 Luna with versioned `scene-caption-v3`
instructions in `app/vision-caption-contract.mjs`. It describes visible action,
setting, useful props and clothing coverage, rather than repeating camera coverage.
The schema and local validator now accept `shirtless` separately from `nudity`.
Legacy Sol/video requests retain their original prompt unless the caption task is
explicitly selected. No model changes within a running request or automatic retries.

Picture matching uses the caption plus non-uncertain observed actions/environment,
with bounded Hungarian/English concepts and word variants. Generic face/camera
words earn no relevance bonus. Negated clauses do not supply positive matches;
railway carriages are distinguished from cars. This is local vocabulary matching,
not unrestricted semantic understanding or an extra paid call per conversation.

## Preserve owner annotations

Versioned results live in `media_scene_captions`, separately from reviewed world
documents. A caption import cannot reset figure IDs, accepted fields, reviewed
character links, reference approval or canon. Export/restore includes captions;
old exports without the additive table remain restorable. Inactive media are not
selected, and changed catalogue size/mtime invalidates the overlay. Import checks
the original image SHA-256 and takes a verified SQLite backup.

The API can receive existing same-image anonymous figure IDs and geometry/left-right
positions. Character names, stable character IDs, profiles and admin notes are not
uploaded for this task. Locally, same-source-hash geometry or unique reviewed
positions bind the returned figures to the owner's existing characters, including
when a new analysis reverses p1/p2. Ambiguous positions, figure-count changes,
unreviewed identity and changed source hashes abstain. Named action-specific roles
are returned as **model observations**, not approved identity/canon. The scene/photo
response retains those roles. It does not infer a global active/passive personality.

## Measurements and limits

- First revised 18-image Luna round exposed two anatomy-versus-object errors.
- The final Luna round produced 18 valid responses, correct figure counts in all
  18, and correct separate shirtless classifications in the sampled cases. Two
  unusual nude images remained uncertain; they are not automatically usable captions.
- A separately frozen two-image Sol control understood those images more accurately.
  Its successful results were imported with **Sol** provenance. Luna remains the
  default; this does not enable an unattended paid fallback.
- A fresh nineteenth image with visible penetration was classified correctly by
  Luna, including penetrating/receiving roles. The oral scene also had the correct
  giving/receiving roles; both reuse the owner's previous figure annotations.
- Actual media-director evaluation on 36 preregistered Hungarian situations ended
  at **36/36 top-one relevant picks** after correcting two vocabulary failures.
  This small development set was used for iteration, not a general accuracy estimate.
- **659/659** repository tests passed, including direction preservation when p IDs
  swap, uncertainty abstention, unchanged human bindings, caption export/restore,
  content/cast/location limits and legacy compatibility.

There are 21 immutable caption observations for 19 media: 17 usable Luna captions
and two usable Sol controls; two superseded uncertain Luna observations remain as
history. Before/after hashes verified that every world-review source, document,
change, depiction and canon record stayed unchanged during import.

Usage-based conservative total across the original pilot and all subsequent calls:
**USD 0.109678**, without deducting cached-input discounts or adding tax. The new
USD 3 allocation used **USD 0.096928**. These are token-based estimates, not an
independently audited provider invoice. No ambiguous billed attempt was retried.
Private plans, original-image fingerprints, per-call reservations, outputs and
reviews are outside OneDrive under the local catalogue's
`reports/caption-quality-20261123`. No full-library backfill was started.

The application was restarted after the checks. A real loopback HTTP request to
the running media picker ranked the fresh penetration sample first and returned
both directed roles with character IDs matching the owner's saved annotations.
This live check is recorded in the private `live-verification.json`.

Uncertain content or unclear levels do not displace a usable caption. Upper-body
display captions omit unsupported standing claims; the original model response is
retained. The model can still miss detail: the guarantee is conservative handling
and preservation of the owner's work, not perfect visual understanding.
