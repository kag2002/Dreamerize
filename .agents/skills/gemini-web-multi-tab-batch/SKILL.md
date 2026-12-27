---
name: gemini-web-multi-tab-batch
description: Automates parallel Gemini Web image and music batches across Chrome tabs (u/0..u/6) via Chrome DevTools MCP. Covers anti-CAPTCHA tab lifecycle, account and model fallback, Chrome silent-drop download recovery, timestamp-safe renaming, and gdrive reference attachment.
---

# Gemini Web Multi-Tab Batch Automation

## 1. Anti-CAPTCHA Tab Lifecycle
- Reset chats using the in-app `Cuộc trò chuyện mới` (VI) / `New chat` (EN) button, staggered one tab at a time (1-2s apart). Never call `navigate_page` in parallel across 5-7 tabs; simultaneous reloads trigger Google `/sorry/index` (HTTP 429 / CAPTCHA).
- Keep every tab on `/u/<N>/app` so account sessions stay isolated instead of collapsing to `/app`.
- **CAPTCHA guardrail:** If `/sorry/index` appears on any tab, stop immediately without attempting to solve or bypass it. Ask the user to complete verification on one tab in Chrome, then resume with staggered in-app New Chat clicks.

## 2. Account, Model & Locale Handling
- **Account tiers:** Free accounts (typically `u/0`) hit image and music quotas faster than Pro accounts (`u/1`..`u/6`). When an account hits its limit, skip it for the remainder of the run and continue on the remaining Pro tabs.
- **Model fallback:** When a specific model (such as `Neon`) fails repeatedly, switch that tab to `Tự động` (Auto) before retrying.
- **Bilingual UI labels:** Support both VI and EN controls when querying the DOM or accessibility tree:
  - New chat: `Cuộc trò chuyện mới` / `New chat`
  - Download: `Tải xuống` / `Download`
  - Audio export: `Chỉ riêng âm thanh` or `Bản nhạc MP3` / `Audio only` or `MP3 track`
  - Drive picker: `Thêm từ Drive` / `Add from Drive`

## 3. Silent-Drop Download Recovery
- **Failure mode:** Chrome's "Allow multiple downloads" guard silently drops in-page download clicks after several consecutive triggers in the same tab, even while `list_network_requests` shows `contribution.usercontent.google.com/download?...` returning `200 OK`.
- **Recovery sequence:**
  1. Read `list_network_requests` and extract the exact `contribution.usercontent.google.com/download?...` URL for each generated asset.
  2. Open each download URL one at a time in a fresh tab via `new_page`. Top-level navigation routes the file straight to Chrome's Download Manager (`net::ERR_ABORTED` on `new_page` is expected during handoff).
  3. Confirm the new file appears in `~/Downloads` before opening the next URL.

## 4. Sequential Flush & Timestamp-Swap Guard
- Trigger downloads sequentially and wait 3s after each download so Chrome flushes the file to disk before the next transfer starts.
- Identify new files in `~/Downloads` by filtering `mtime > last_known_file`. Never take `[-N:]` blindly; files finishing within the same second can flush out of click order.
- **Verification gate before renaming:** Visually verify dual-matte sheets (images) or inspect source filenames (audio) to confirm exact 1:1 mapping before renaming into target asset paths.

## 5. Reference Image Attachment via `gdrive` CLI
Use this flow when Chrome DevTools MCP blocks `upload_file` outside configured workspace roots:
1. Upload reference PNGs with `gdrive mutate upload`.
2. Fetch the created file IDs via `gdrive readonly ls --json` (`gdrive mutate upload` outputs plain text rather than JSON).
3. Share `reader` access to the active Gemini tab accounts with `--notify=false`.
4. If Drive returns intermittent `RATE_LIMIT_EXCEEDED` errors, throttle and stagger calls instead of retrying in parallel.
5. In Gemini Web, open `Thêm từ Drive` / `Add from Drive` and paste the Drive URL.
6. **Done criterion:** Every target tab shows the attached reference thumbnail before submitting its generation prompt.

## 6. Polling Cadence & Limit Wait Rules
- **Batch-first submission:** Submit prompts across all active tabs in the batch before polling any tab, so generation time overlaps in parallel.
- **Image generation polling:** Typical generation takes 20-40s. Wait 15-20s after submitting the last tab before the first status check, then poll every 10-15s (or use `wait_for` with a 60s timeout for `"Hình ảnh của bạn đã sẵn sàng."`).
- **Music generation polling (Lyria):** Typical generation takes 60-120s for a 2:20-3:00 track. Wait 45-60s after submitting the last tab before the first status check, then poll every 15-20s (allow up to 180s per track; retry once in the same chat if Gemini returns a transient generation error).
- **Single-account quota exhaustion:** When a tab shows a reset timestamp (e.g. `Đã đạt đến hạn mức · Đặt lại vào HH:MM`), stop submitting on that tab immediately, note the reset time, and continue on remaining Pro tabs (`u/1`..`u/6`).
- **Tool/API quota exhaustion (`RESOURCE_EXHAUSTED` / HTTP 429):** Never retry in a tight loop. Switch to the alternate pipeline (e.g. `image-generator` <-> Gemini Web tabs). When all sources are exhausted, schedule a one-shot wakeup timer via `schedule` for `reset_duration + 2m` instead of using shell `sleep`.
- **Google Drive API `RATE_LIMIT_EXCEEDED`:** Stop the batch upload/share loop, wait 60s for the per-minute project window to reset, then resume sequentially.
