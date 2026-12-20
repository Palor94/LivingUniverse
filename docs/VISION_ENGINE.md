# Vision engine for tag / sort / auto-canon

**Rule (owner, 2026-11-10; replaces the 2026-11-06 gpt-6.1-sol lock):** each job uses the model
best suited to it (local or cloud) by measured quality, cost, privacy and whether the provider
allows the task. A change of model for a job is benchmarked and recorded in `DECISIONS.md`;
results keep model/method/version in provenance. Never reword a request to get around a refusal.

## Engines (current choice per job)

2026-11-24: owner requested **JoyCaption + WD Tagger** as supplementary local
tools. Pinned CPU runtime, finite local plans, immutable reports and workshop
result display are described in [Local media analysis](LOCAL_MEDIA_ANALYSIS.md).
These observations do not replace Luna's scene-caption contract, classify activities
from WD ratings, assign identities or change canon. Local installation and real-model
validation status must be checked separately; software tests are not a content benchmark.
Both models are installed and a finite 3/3 local catalogue smoke run completed and
imported as observations after backup. CPU captions took 61–64 seconds each. Public
controls exposed confident mistakes; no adult-content accuracy gate is validated.

Quality follow-up (2026-11-23): default still-image prompt is now
`scene-caption-v3`, with an explicit shirtless enum and separate immutable caption
overlays preserving all human figure bindings. Luna remains the default; two
separately measured Sol controls resolve two difficult sample images without
enabling a live fallback. Details, 36-case retrieval evaluation, 659 passing tests,
cost ledger and limitations: [caption quality report](CAPTION_QUALITY_2026-11-23.md).

2026-11-23 owner selection: still-image Hungarian descriptions now use **GPT-6 Luna**
through `run-vision-tag.mjs`, retaining the existing bilingual `world-v1` contract.
The separately owner-approved 10-image pilot completed 10/10 without errors:
usage-based estimate $0.01275 before cached-input discount, under its $0.10 cap.
Visual caption review found the main scenes/actions broadly consistent, with
generic wording and unconfirmed standing in some cropped views. All ten were
imported as unapproved proposals after verified backup; the media director can
read their Hungarian descriptions. This convenience sample does not establish
general accuracy or suitability for explicit-activity content, and no full-library
backfill has run. See the 2026-11-23 decision and local pilot review. Existing Sol reports retain their
original provenance; video analysis and identity methods stay on their existing
settings. No automatic import, background queue or paid run is enabled by this change.
At Standard $0.10/$0.50 per million input/output tokens, the existing 10k-input /
8192-output allowance estimates $0.005096/image ($2.67540/525; $3.03212/595),
excluding tax. Image tokens are estimated, so this is not a provider billing cap.
Source: https://developers.openai.com/api/docs/models/gpt-6-luna (checked 2026-11-23).
Before paid use, freeze the selected images, show the estimate and obtain explicit
upload/cost acknowledgement. Benchmark results must be recorded before treating
Luna quality as validated. Refusals and uncertain paid outcomes never trigger retries.

| Job | Provider | Model ID | API | Output | Why |
| --- | --- | --- | --- | --- | --- |
| **Still-image descriptions/tagging** (scene, people regions, camera, reference coverage, bilingual labels) | OpenAI | `gpt-6-luna` | `POST https://api.openai.com/v1/responses` | `world-v1` JSON (`app/world-v1-contract.json`) | owner-selected for cost; live quality benchmark pending |
| **Video content level** | OpenAI | `gpt-6.1-sol` | same | `world-v1` per still (`app/run-video-analysis.mjs`) | same contract as pictures |
| **Character identity – face** | local | InsightFace buffalo_l (SCRFD det_10g + ArcFace w600k_r50) | `app/local-identity.mjs` (offline) | cosine similarity per offered character | OpenAI refused identity matching (40/40, 2026-11-10); local benchmark: 82% hits, 0/38 false alarms at 0.30–0.35 |
| **Character identity – body** | local | DINOv2-small (interim) | same | cosine similarity | weak without person boxes; a better person re-ID model is an open choice |
| ~~Identity sort via cloud~~ | OpenAI | `gpt-6.1-sol` identity-v1 | kept for reference | | refused by the provider; not used |
| **Auto-canon** | chosen identity method + local gates | n/a | writes only via existing `saveCanon` / crop approve shape | immutable machine-attributed revision | gates unset until owner lock-in |
| **Explicit snapshot anatomy count** (informational) | local | NudeNet v3.4 `640m.onnx` (YOLOv8m, AGPL-3.0, sha256 `04fe3d77…34eb`) | `app/anatomy-check.mjs` (offline) | exposed-penis count (score ≥ 0.25 for ok/fewer, ≥ 0.35 for extra; nested boxes merged) per Seedream variant vs. the two men in the scene: ok / fewer / extra | owner-approved install 2026-12-01; 14-picture local benchmark: 10 of 12 two-man explicit pictures read as one organ, matching the merged/missing penises seen by eye |
| **Explicit snapshot anatomy repair** | Sogni | `dark_beast_krea2_identity_edit_v1_2` + LoRA `krea2-mystic-x-v4` 0.5 (guide), then `seedream-5-5-uncensored` (final) | `app/anatomy-repair.mjs` | genital region only, pasted back through a feathered circle; outside pixels unchanged | trials A–H 2026-12-01 (DECISIONS); method `anatomy-region-chain-v2`; ≈ $0.093 a variant |

2026-11-22: separate quality-review workflow (`app/identity-quality.mjs`, Identity page) measures face and body independently, using the installed models, exact current approved-reference hashes/crops and an explicit per-person visible-body scope. Its body method is `local-dinov2-small-crop-letterbox-v1`: aspect-preserving input, never an automatic identity verdict. Old running identity methods and thresholds are unchanged. Human face/body output reviews are separate, attributed and never canon promotion. A changed source/reference/revision invalidates pending review.

Bounded local benchmark (12 approved body references selected, 11 usable; original-source duplicates excluded): 7 positive and 47 negative pairs. At similarity 0.8, hit rate 0.286 and false-alarm rate 0.085; at 0.9, no hits. This sample does **not** establish reliable body identity or anatomical proportions. No threshold is selected and no auto-canon gate is enabled. Private report: `%LOCALAPPDATA%/LivingUniverse/reports/body-quality-2026-11-22.json`. A stronger body method and a larger reviewed benchmark remain open; a new model installation requires separate owner authorization.

Settings for tagging match the already-approved library plan: `image_detail: high`, `reasoning_effort: medium`, `max_output_tokens: 8192`, `result_contract: world-v1`. Env key: `OPENAI_API_KEY` (app process only; never Git / MCP tunnel).

Why this stack: the collection already has a paused/partial **Sol world-v1** tagging contract and review UI. Reusing it avoids a second incompatible label schema. Grok remains fine for chat/MCP; it is **not** the catalogue tagger here.

## Video sampling (owner lock 2026-11-07)

Videos are not sent as continuous streams. Extract stills at **1 frame every
4 seconds** (e.g. 15 s → about 4 frames; 30 s → about 8). Also keep the **last
frame** when it is not already on that grid. Tag each extracted still with the
same world-v1 contract as ordinary pictures. Cap and provenance must record
source `media_id`, timestamps, and frame hashes.

Auto-canon from video frames stays **off by default** (prefer clear still
references). Generation-plan folders remain excluded.

Stills are extracted for free in the creator's browser (Kezdőlap › Helyi
médiaelemzés, `app/media-signals.mjs`), at most 12 per video, spread over long
videos. The paid step is `app/run-video-analysis.mjs` (`--estimate` first;
`--trial` with all three acks and `--max-usd`). `--plan minimal` sends only the
first, last and most different stills (about one per 6 s: 15 s → 3, 30 s → 5);
the default `lock` sends every saved still. Videos longer than 35 s are skipped
(owner decision 2026-11-10). Measured 2026-11-10 on the 390
videos: lock ≈ 1,924 stills ≈ $39; minimal ≈ 1,279 stills ≈ $26 (≈ $0.0205 per
still from the real usage of 1,376 tagged pictures, cached input at $0.10/M).

## Excluded from categorize / sort / auto-canon

Drawn **generation plans and idea sheets** under
`20_SHARED_MEDIA/Unassigned/Generation plans, ideas` are creator planning
material (`planning_only`). They stay in the library, but by default they are:

- omitted from **Needs sorting** (desktop + mobile)
- skipped by the vision trial CLI (opt-in only with `--include-plans`)
- skipped by character-sorting suggestions
- never eligible for machine auto-canon

They may still be browsed in the media library and filtered in AI-javaslatok as
`generation_plan`. Move other drawings/illustrations into that folder if they
should get the same treatment.

## How pictures are tagged

One paid call per image (JPEG/PNG, ≤20 MiB):

1. Send the image + fixed world-v1 prompt/schema (no biographies, no character names, no admin notes).
2. Model returns bilingual observations: background, tags, `scene_details.participants` `p1…p8` with optional normalized regions, activities/roles, camera enums, per-person face/body reference usefulness, content class.
3. Local `reviewRaw` validation rejects malformed JSON.
4. Results are proposals for **AI-javaslatok / world-review**. Accepting them still does not write visual canon.

Taxonomy mapping (angle / framing / clothing / …) stays a later apply step from accepted world fields onto `/api/taxonomy/apply`. World tags are the source of truth for this engine.

## How sorting and approval work

1. **Tag pass** finds people and crops (regions).
2. **Identity pass** sends the target image plus up to four **approved** face/body reference images per candidate character (1–5 candidates). Model returns per-participant `match` / `unknown` / `abstain` with separate face and body verdicts.
3. **Sort**: a `match` may create a depiction suggestion / assignment path (not implemented as a live batch writer in this commit’s CLI).
4. **Auto-canon**: only character-bound crops; whole multi-person frames never promote. Gates in `app/auto-canon-gates.mjs` / `docs/AUTO_CANON.md`:
   - writer disabled by default
   - numeric gates unset until benchmark lock-in
   - require existing approved face **and** body refs before machine appends more (human bootstrap)
   - abstain on overlap, missing region, or face/body failure for the requested role

## Cost (order of magnitude)

Using Sol Standard short-context list prices ($2 / $10 per 1M input/output) and the plan’s ~10k input-token/image allowance:

- Tagging alone ≈ **$0.10–$0.30 per image** depending on reasoning/output (prior live sample was ~$0.02–$0.03 early; richer world-v1 ran higher).
- Full library (~1400 images) tagging ≈ **~$30–$45** (prior owner budget was **$35** total local cap for the Sol run).
- Identity pass adds roughly **2–5×** image tokens when references are attached → budget separately before enabling.

Always run `--estimate` before `--trial`. No automatic retry after uncertain/failed paid calls.

## Operator commands

Reports must stay **outside OneDrive**.

```text
node app/run-vision-tag.mjs --estimate --config <local-config.json> --report <local\estimate.json> --limit 20 --max-usd 5

node app/run-vision-tag.mjs --trial --config <local-config.json> --report <local\trial.json> --limit 3 --max-usd 2 --ack-upload --ack-cost --ack-adult
```

Config needs absolute `database` and `mediaRoot` / `media_root`. Optional `auto_canon.writer_enabled` / `numeric_gates` stay off until you lock numbers after a held-out benchmark.

## Code map

- `app/vision-engine.mjs` — Sol world-v1 tag call + cost estimate
- `app/vision-identity.mjs` — identity-v1 compare call
- `app/auto-canon-gates.mjs` — promote/abstain policy
- `app/run-vision-tag.mjs` — estimate/trial CLI
- `app/world-v1-contract.json` — prompt + JSON schema extracted from the 2026-10-31 plan
- Import/review of full library runs remains `app/import-world-review.mjs` + world-review UI

## Still required before unattended full-library approve

1. Resume or rebuild the private world-library runner for the bulk Sol queue (previous runner lived outside this Git tree).
2. Held-out identity benchmark; owner locks numeric gates.
3. Explicit `writer_enabled: true` in local auto-canon config.
4. Separate cost ack for identity+canon traffic.

## Identity at work (2026-11-12)

The face method above now runs inside the app (view **Arcazonosság**, `app/identity-suggest.mjs`):
suggestions of who is in a picture, likely wrong links, and a consistency check of approved face
references. Suggestion thresholds: top score ≥ 0.50 (0.35 until the 2026-11-12 gate benchmark) and a 0.05 lead over the next character; a
reference "stands out" below 0.25 mean agreement with the character's other face references;
references of two characters closer than 0.45 are flagged as easy to confuse. These are review
aids, not auto-canon gates, which stay unset. Body similarity is not used here (still weak).

## Gate benchmark (2026-11-12)

`app/run-identity-gates-benchmark.mjs` (read-only, cached embeddings, report in
`%LOCALAPPDATA%\LivingUniverse\reports`). 59 usable approved face references of 30 characters;
1,274 pictures scanned (1,831 faces, 7 unreadable). Test sets: references leave-one-out (48),
one-face pictures linked to one character with references (397), and one-face pictures linked
to a character without any face reference (288, "unknown": any acceptance is wrong).

| Top score / lead | Linked: accepted (wrong) | Unknown: wrongly accepted | Wrong share of all accepted |
| --- | --- | --- | --- |
| 0.35 / 0.05 | 372/397 (0) | 75/288 | ≈ 17 % |
| 0.50 / 0.05 | 338/397 (0) | 28/288 | ≈ 8 % |
| 0.55 / 0.05 | 311/397 (0) | 13/288 | ≈ 4 % |
| 0.60 / 0.05 | 274/397 (0) | 3/288 | ≈ 1 % |
| 0.65 / 0.10 | 228/397 (0) | 1/288 | ≈ 0.4 % |
| 0.70 / 0.10 | 169/397 (0) | 1/288 | ≈ 0.6 % |

Same-person reference pairs: median 0.61 (lowest tenth below 0.13, i.e. some references disagree);
different-person pairs: median 0.05, 99th percentile 0.34, highest 0.67 (Dezső–Pákozdi). The
real risk is not confusing two known characters but taking an unknown face for a known one.
Linked pictures carry image-level links, so their "0 wrong" is an upper bound on quality, not proof.

## 2026-11-23: Next offline body-shape candidate

Owner approved the recommended SAM 3D Body ViT-H local trial and raised public downloads to 5 GB. This is a source/preflight candidate, not a live identity-method switch. Pinned source and cumulative artifact ledger stay in AppData; no private uploads, training, automatic identity passes or canon writes. The owner submitted the gated Hugging Face request; the authenticated page says Meta review is pending. Core CUDA transfers must be ported and CPU compatibility measured on this Windows/integrated-AMD host before a bounded reference trial. Existing face/body methods stay in place. Exact scope, source hash and blockers: [review](CONVERSATION_MODEL_REVIEW_2026-11-23.md), `ops/sam3d-body-plan.mjs`.

Later same-day status: owner reported acceptance and the authenticated page confirmed “You have been granted access to this model.” Weight revision pinned to f7f4ba4f67739e297f291639afb7c59041745367; model.ckpt expected SHA-256 3b1cb897f4bbd977bf81cbb0b30780a9582681ac642ee112865790ceb4d66056 from the file's displayed pointer details. Browser download-event handling timed out even for the 1.49 KB config. Normal-link/regular-browser recovery did not produce a verified artifact. Checkpoint/assets destination directories now exist in local AppData. No weights loaded or private images processed. Runtime preparation also stopped at a public portable-Python download timeout; its reservation is retained. The 5 GB ledger conservatively reserves possible transfers; do not duplicate/resume downloads without reconciling existing files and that ledger. Access is no longer the blocker; artifact transfer and CPU validation remain open.

Runtime follow-up: the first portable-Python transfer aborted at 18,906,428 measured bytes. After the owner's request to retry, a longer bounded public-download attempt succeeded: CPython 3.11.18+20261110, 25,470,122 bytes, GitHub vendor asset SHA-256 f31751f4a8483f5ac7cd77ad83f8dfb80d9f2a7245bff1585e27516c777fb46f verified. Actual failed-transfer bytes remain charged in the ledger. Runtime is local `runtime-python311/python.exe`. A separate `cpu-source-v1` copy preserves original vendor source and replaces five `.cuda()` calls plus three explicit batch transfers with the model's device. Original/patched hashes and required CPU/float32/body-only/no-detector settings are recorded in `local-cpu-patch.json`; both edited Python files parse under the actual 3.11 runtime. This is syntax validation only: no PyTorch inference dependency install, weights, private images, shape benchmark, identity result or live pipeline switch is implied. Verified weight files and real CPU smoke/benchmark work remain necessary.
