# JoyCaption and WD Tagger

Owner requested both tools on 2026-11-24. They provide supplementary local
observations; they do not replace the current Luna scene-caption task or the
face/body identity methods. No provider fallback is added.

## In the application

Open **Képműhely → Javaslatok → JoyCaption + WD Tagger · helyi elemzés**.
The page lists the exact next pictures. The analysis button starts at most three
of those pictures, shows progress, then displays English captions, original WD
tags and rating scores. The optional plan button creates commands for an operator.
Merely opening the page never starts inference. Another batch needs another click.

Results require review. WD's `general`, `sensitive`, `questionable` and `explicit`
scores are retained separately, not converted into Living Universe content levels.
A rating is not proof of an act, clothing coverage, age or consent. WD's pretrained
character-name classes are suppressed: they cannot identify catalogue characters.
Tags retain their model's English vocabulary; captions are English. No untranslated
caption is placed in the Hungarian description field.

If captioning fails or refuses, completed WD tags remain separately available with
a visible partial-result status. No rewritten prompt, retry or substitute model runs.

The existing image review can still be used to set catalogue labels/content. Local
observations do not count as completing the existing paid caption task.

## Pinned installation

Everything downloaded lives in `%LOCALAPPDATA%/LivingUniverse/vision-caption-local`,
outside Git and OneDrive. Source code lives in `app/` and `ops/`. Existing CPU
`onnxruntime-node` 1.22.0 and `sharp` from `vision-local/node` are reused.

- Caption: upstream `fancyfeast/llama-joycaption-beta-one-hf-llava`, community
  Q4_K_M conversion from `cinnabrad/llama-joycaption-beta-one-hf-llava-mmproj-gguf`,
  revision `ac4397064c13d6695566ed8e01ffaefe09b0d29e`; separate F16 projector.
- Runtime: KoboldCpp `v1.125.1`, Windows `koboldcpp-nocuda.exe`.
- Tagger: `SmilingWolf/wd-eva02-large-tagger-v3`, revision
  `b25b82a03f7282e41aa2f257a52c7583b710bd1c`; ONNX and its exact CSV label order.

`ops/local-media-models.mjs` pins sizes and SHA-256 hashes for all five artifacts,
7,152,456,706 bytes total. Existing files must verify; mismatches never overwrite.
Partial public downloads require an explicit installer invocation to resume.

```powershell
node ops/local-media-models.mjs --install
node app/run-local-media-analysis.mjs --status
```

The upstream JoyCaption code is Apache-2.0; its Llama/SigLIP components and model
artifacts require checking their own terms when distributing or deploying elsewhere.
WD's model card specifies Apache-2.0. KoboldCpp is a separate executable, not copied
into the application. This integration does not redistribute any weights or binaries.

## Inference and data boundaries

A finite plan freezes catalogue IDs, relative paths, byte hashes, models, prompt and
settings. The CLI supports 1–25 explicitly selected still images; the desktop button
is capped at three. Local availability, path boundaries, symlinks, file size and exact
bytes are checked. Recheck ownership and bytes before inference and after captioning.
Generation plans are excluded. No automatic retry or changed prompt after refusal.

WD runs first, with EXIF rotation, white alpha compositing, centered square padding,
448-pixel cubic resize, BGR channels, float32 0–255 values in NHWC order. General-tag
threshold 0.35 is a retrieval cutoff, **not a locally validated accuracy gate**.
Release WD before starting JoyCaption to limit peak memory on the 16 GB host.

JoyCaption runs in CPU mode, four threads, 2048-token context, at most 256 output
tokens. A temporary KoboldCpp process binds only to `127.0.0.1:5011`; it is stopped
after the batch, including failure. A global local lock prevents concurrent batches.
No cloud fallback, private-image upload, billed API, training or collection backfill.
CPU inference can be slow and memory constrained on this AMD integrated-graphics PC.

Immutable reports include both model revisions/hashes, prompt hash, image hashes,
scores and timing. Reports/logs are private local files. Completed/unfinished runs
are never silently resumed. An interrupted lock needs operator inspection before
removal; do not delete a lock belonging to a still-running process.

## Import, backup and removal

The existing `import-vision-tag.mjs` recognizes local reports. Preview first, then
apply; application runs do that step locally after completion. A verified SQLite
backup precedes import. Results use the existing `media_scene_captions` table and
its export/restore support. They never reset a reviewed source document, figure
bindings, accepted roles, original caption, references or canon. Stale sources and
retired media cannot receive a local overlay.

The local adapter stores an unknown content level and empty Hungarian description,
so the unvalidated result cannot silently enter the media director as an approved
scene description. The workshop displays the separately attributed English caption
and tag scores. Disable local runs simply by not starting another batch; existing
cloud tagging, identity and generation settings are independent.

## Validation

Software checks cover CSV quoting, category-4 identity suppression, score validity,
frozen selection, changed bytes, path escapes, unavailable IDs, cross-process locks,
source-preserving imports, idempotence, export validity and workshop plan/result
routes. Real model inference and reviewed content accuracy are separate checks;
passing those software tests does not establish adult-scene accuracy or reliable
identity matching.

2026-11-24 verification: all five artifacts installed and hash-verified. Full
Windows suite: 747/747; the final selection guard also passed the focused route
and boundary checks. Public dog smoke ran both engines: WD identified dog/text,
but its breed tag was wrong; JoyCaption returned a caption in 60.955 seconds,
with invented snow/date details. These are observed limitations, not an accuracy
benchmark.

A finite three-image local catalogue run (existing shirtless/nude/explicit
classifications) completed 3/3 and imported 3/3 after verified backup. Caption
times were 64.086, 62.726 and 60.584 seconds. The complete job took about four
minutes including setup. Before/after hashes of canon, review documents,
depictions and character rows matched; SQLite integrity was `ok`. All outputs
remain reviewable supplementary suggestions; adult-scene accuracy is unvalidated.

Sources: [JoyCaption](https://github.com/fpgaminer/joycaption),
[upstream model](https://huggingface.co/fancyfeast/llama-joycaption-beta-one-hf-llava),
[quantized artifacts](https://huggingface.co/cinnabrad/llama-joycaption-beta-one-hf-llava-mmproj-gguf),
[WD model](https://huggingface.co/SmilingWolf/wd-eva02-large-tagger-v3),
[WD reference preprocessing](https://huggingface.co/spaces/SmilingWolf/wd-tagger/blob/main/app.py),
[KoboldCpp release](https://github.com/LostRuins/koboldcpp/releases/tag/v1.125.1).
