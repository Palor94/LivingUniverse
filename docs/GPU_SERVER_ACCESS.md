# Private GPU server: access for other agents (Codex)

Owner request 2026-12-03: "give me every details codex needs to reach the server". Background, cost
and what may be uploaded: `docs/PRIVATE_GPU_PILOT.md`. No secret is written here or anywhere in Git.

## The server

- Provider: Vast.ai, on the owner's account. Instance id `63767761` (recorded in
  `%LOCALAPPDATA%\LivingUniverse\gpu\instance.json`).
- GPU: RTX PRO 6000 Blackwell Server Edition, 96 GB. Disk 100 GB (16 GB used on 2026-12-03).
- Price: about $1.77 per hour **while running**. A stopped server keeps its disk and costs only the
  small storage fee. Owner rule: auto start and stop, keep the stopped server, never destroy it.
- Image: `pytorch/pytorch:2.9.1-cuda12.8-cudnn9-runtime`, user `root`.
- SSH address on 2026-12-03: `ssh7.vast.ai`, port `22242`. **The port can change after a stop and
  start**, so always read it from `node ops/gpu-server.mjs status`.

## Keys (both readable only by the owner's Windows account)

- SSH private key: `%LOCALAPPDATA%\LivingUniverse\keys\vast_ed25519` (its public half is on the
  Vast account). Known hosts: `%LOCALAPPDATA%\LivingUniverse\keys\known_hosts`.
- Vast API key: `%LOCALAPPDATA%\LivingUniverse\desktop-catalogue\vast-key.dpapi`, encrypted with
  Windows DPAPI. `ops/vast-gpu.mjs` decrypts it in memory through PowerShell; it only works as the
  owner's Windows user. Never print, copy, log or commit either key.

## Control tool (run from the repository root)

```
node ops/gpu-server.mjs status                 # state, price, current ssh host:port
node ops/gpu-server.mjs start | stop           # stop keeps the disk; nothing here deletes
node ops/gpu-server.mjs wait                   # waits until it is running and the GPU answers
node ops/gpu-server.mjs ssh "<command>"        # run a command on the server
node ops/gpu-server.mjs put <local> <remote>   # scp -r up
node ops/gpu-server.mjs get <remote> <local>   # scp -r down
```

In Git Bash set `MSYS_NO_PATHCONV=1` first, or remote paths such as `/workspace/out` get rewritten
into Windows paths. PowerShell needs nothing extra.

Plain SSH from PowerShell, if needed (read the port from `status` first):

```
ssh -i "$env:LOCALAPPDATA\LivingUniverse\keys\vast_ed25519" -o UserKnownHostsFile="$env:LOCALAPPDATA\LivingUniverse\keys\known_hosts" -p <port> root@<host>
```

## ComfyUI

### Play snapshots

For a clothed conversation, the snapshot dialog offers Krea 2 with the private adapters,
the configured Sogni still model (currently Seedream 5.5), and Seedance 2.5 video via
Sogni/BytePlus. Selecting a model does not submit a job. For video, choose a previously
placed still from the same line. The estimate uses the frame count and output settings
without uploading the image. Review the frame, prompt and five-minute price quote before
approving. Submission rechecks the source hash and price. The five-second 720p clip is
linked to both participants and the line. The source image stays in the catalogue.
Seedance does not start Vast.ai. Access and billing depend on the Sogni account.

On the Windows desktop, open a conversation photograph order and choose **Saját GPU · Krea 2**.
Opening the dialog reads pricing only. The labelled paid button approves one 1536 × 1024 image.
The displayed estimate includes ten minutes and a transfer allowance. It is not a billing cap.
The regular Sogni button remains independent. There is no automatic provider fallback.

This path supports clothed two-person conversations with matching adapters for both current
canon revisions. Since 2026-12-03 it also supports explicit two-person scenes (sex, undressing,
afterwards): `app/gpu-explicit.mjs` draws the act with the SNOFS LoRA, then redraws each face with that
man’s own adapter (Impact Pack face detailer). The description comes from the tracked act and postures only.
Before submitting it checks that the server has every node and file; the estimate covers fifteen minutes. The local adapter index lives under
`%LOCALAPPDATA%\LivingUniverse\lora-models\krea2-identity-v1`. Optional `snapshot_defaults`
maps training keys to workflow stems. Each workflow and adapter must be indexed. The service
derives a short description from local scene cues and sends a ComfyUI graph with separate
left and right masked passes. It sends neither raw dialogue nor reference images. Position,
clothes, location and resemblance are approximate. No output promotes canon.

The catalogue starts only the recorded instance and records ownership under
`%LOCALAPPDATA%\LivingUniverse\gpu\snapshot-power.json`. After the job it checks GPU processes
and the ComfyUI queue before requesting Stop. It rechecks every minute while the desktop
catalogue runs, including after a restart. Leave the catalogue running until shutdown is
confirmed. If connectivity fails or the catalogue is closed, check the Vast console.
An already running instance remains under manual control. A submitted job with an uncertain
outcome is never automatically resubmitted. Check ComfyUI history before placing a new order.

### Manual connection

The Windows desktop catalogue exposes the recorded instance under **Képműhely → Saját GPU**.
Use **Frissítés** to check its state. Power controls open the Vast.ai console. Starting
the instance incurs charges. Once running, **Csatlakozás a ComfyUI-hoz** opens an SSH
forward on a dynamically assigned loopback port, starts the installed ComfyUI service
if needed, and checks its version and GPU. Open the resulting link in the same Windows
session. Reconnect after a catalogue restart or a change of SSH endpoint.

Opening this tab does not submit a generation, transfer references, or start a rental.
Closing the tab leaves the server running. Stop the instance in Vast.ai when idle and
verify its stopped state. The retained disk continues to incur storage costs.
The manual SSH method below is also available.

- Listens on the server's `127.0.0.1:8188` only; it is not open to the internet.
- Open it through an SSH tunnel, then browse to `http://localhost:<local port>`:
  `ssh -N -L 8189:127.0.0.1:8188 -i <key> -o UserKnownHostsFile=<known_hosts> -p <port> root@<host>`
  (local 8188 may already be taken by Claude's tunnel; any free local port works).
- It does **not** start by itself after a stop and start. Start it with:
  `cd /workspace && nohup python ComfyUI/main.py --listen 127.0.0.1 --port 8188 > comfy.log 2>&1 &`

## Layout on the server

| Path | What |
|---|---|
| `/workspace/ComfyUI` | ComfyUI 0.47, Impact Pack and Subpack in `custom_nodes` |
| `/workspace/ComfyUI/models/checkpoints` | `pornworks_badboys_v05.safetensors` (SDXL) |
| `/workspace/ComfyUI/models/vae` | `sdxl_vae_fp16fix.safetensors` |
| `/workspace/ComfyUI/models/controlnet` | `openpose_sdxl_xinsir.safetensors` |
| `/workspace/ComfyUI/models/loras` | `pkzdi_v1` (Pákozdi, trigger `pkzdi man`), `plrlu_v1` (Palor, trigger `plrlu man`), epochs 2/4/6 of Pákozdi, `gay_nsfw_sdxl` |
| `/workspace/ComfyUI/models/ultralytics/bbox` | `face_yolov8m.pt`, `hand_yolov8s.pt` |
| `/workspace/loras` | the trained LoRAs (derived assets, never canon) |
| `/workspace/train` | training pictures and captions (private; never copy elsewhere) |
| `/workspace/sd-scripts`, `/workspace/venv-kohya` | kohya trainer and its venv |
| `/workspace/ops/gpu` | copies of `ops/gpu/*` (`gen.py`, job files, `train-lora.sh`, `setup.sh`) |
| `/workspace/out` | generated pictures, `<job name>_<seed>.png` |
| `/workspace/*.log` | `setup`, `train`, `gen`, `fix`, `comfy` logs |

Make pictures: `python ops/gpu/gen.py ops/gpu/<jobs>.json` in `/workspace` (job format at the top of
`ops/gpu/gen.py`). Check them locally: download to
`%LOCALAPPDATA%\LivingUniverse\gpu\results\<run>` and run `node ops/gpu/check-results.mjs <folder>`
(face match against the approved faces, penis count).

## Rules (AGENTS.md and owner decisions)

- Billing runs while the server is on. Starting it, training and other paid work need the owner's
  OK with an estimate; stop it when the work is done. No automatic retry of a failed paid step.
- Do not upload more of the owner's collection than the owner approved (`docs/PRIVATE_GPU_PILOT.md`,
  "What is uploaded"). Do not install new models without the owner's OK.
- Results, LoRAs, keys and training pictures stay out of Git and out of OneDrive.
- One worker at a time: check `ps -eo args | grep -E "gen.py|train"` on the server before starting
  a job, so two agents do not fight over the GPU.

## State on 2026-12-03

Running and idle, waiting for the owner's decision on a realistic-model test and a retrain with
better naked training pictures (about $2.50). Pilot results: `%LOCALAPPDATA%\LivingUniverse\gpu\results\pilot-20261203`.
