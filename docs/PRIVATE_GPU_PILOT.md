# Private GPU pilot: Pákozdi and Palor LoRAs

Owner, 2026-12-02: "train Pákozdi and Palor", "and yes" (to the pilot plan), "dont delete the server
until after the deliberation because maybe i want to keep using it". Nothing in this plan has run yet.

## Goal

Find out whether a rented GPU with open models makes better explicit scenes than the current Sogni
pictures (Seedream 5.5 Uncensored, $0.09 each). Quality comes from control, not from the host:

- a LoRA for each man, trained on his own checked pictures (identity);
- exact pose control from the local position library (`app/pose-library.mjs`), instead of a hint image;
- a touch-up pass for genitals, hands and faces on the same server.

## Host

RunPod, a datacenter ("Secure Cloud") pod with a network volume, so files stay when the pod is stopped.
Vast.ai is the cheaper alternative (marketplace of hosts; use verified datacenter hosts only). Picture
quality is the same on both: the same GPU and models give the same result.

Before paying, the owner asks the host's support whether private generation of legal adult images of
fictional adult men is allowed on rented machines (a 2026 guide says both restrict "obscene" content).

## Cost

- RTX 4090: about $0.34/hour on RunPod's community tier, about $0.89 on its secure tier. RTX 5090: about $1.19/hour (Nov 2026).
- Training: about 25–35 minutes per LoRA on a 4090, so well under $1 each.
- Pilot cap: **$10 in total** (training both LoRAs plus the test pictures). The owner adds the credit; nothing is
  charged beyond what is in the account.
- While the stopped server is kept: only the network volume's storage is billed (check the host's storage price).

## What is uploaded

Only the two training sets, built locally by `ops/lora-dataset.mjs`:

| Set | Pictures | Folder |
|---|---|---|
| Pákozdi (`pkzdi man`) | 40: 17 approved references, 23 face-verified | `%LOCALAPPDATA%\LivingUniverse\lora-training\pakozdi` |
| Palor (`plrlu man`) | 22: 3 approved references, 19 face-verified | `%LOCALAPPDATA%\LivingUniverse\lora-training\palor` |

Every picture is face-verified with the local identity method (gate 0.65, margin 0.10), cropped to the
man alone, upright, and listed with its source media ID and fingerprints in `manifest.json`. Nothing from
the Downloads folder or other people's media is uploaded; the position library sends only stick figures.

## Steps

1. **Owner:** create the host account, ask support, add credit, create an API key and save it on this PC
   (encrypted to the Windows account; the key is never typed into the chat):
   `Read-Host "RunPod API key" -AsSecureString | ConvertFrom-SecureString | Set-Content "$env:LOCALAPPDATA\LivingUniverse\desktop-catalogue\runpod-key.dpapi"`
2. Start one GPU pod with a network volume; install ComfyUI and the kohya training scripts there.
3. Download the base model on the server (an SDXL photo-real, male-focused explicit checkpoint; SDXL has
   the most mature pose control and LoRA tooling). Nothing large is downloaded to this PC.
4. Upload the two training sets; train one LoRA each (SDXL, rank 32, about 1,500 steps, a copy saved every
   few epochs to pick the best).
5. Bring the LoRAs home to `%LOCALAPPDATA%\LivingUniverse\lora-models` (derived assets: never canon,
   never in Git or OneDrive), with a training record (base model, settings, set fingerprints).
6. Test pictures: Pákozdi's bedroom acts (anal and oral, Palor giving and receiving) with both LoRAs,
   pose control from the position library and a touch-up pass; compare with the Sogni pictures; run the
   local identity check (0.65) on each result.
7. **Stop the pod, do not delete it.** The owner decides whether to keep it.

## Not decided yet

- Connecting the server to the game as a provider (manifests, approvals, GPU minutes as cost).
- A comic-book style model or LoRA for the rooms and the men together.
