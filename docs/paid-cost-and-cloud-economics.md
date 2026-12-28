# Code Motion — Paid Starter Cost & Cloud Unit Economics Model

> **Baseline:** Measured from workspace telemetry (`projects/` — 48 local projects, 37 with `narration.json`), FX rate **34.5 THB/USD** ([`studio/lib/cost.ts`](../studio/lib/cost.ts)), and the commercialization plan in [`ROADMAP.md`](../ROADMAP.md).

---

## 1. ข้อมูลฐานจริงของโปรเจกต์ (Workspace Telemetry)

| ภาษา | จำนวนโปรเจกต์ | สัดส่วนจริง | ตัวอักษรเฉลี่ย / คลิป | ความยาวเฉลี่ย / คลิป | เฟรมเฉลี่ย @ 60 fps |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **ภาษาไทย (TH)** | 25 | **68%** | **1,012 chars** | **104 วิ** (~1.73 นาที) | 6,240 frames |
| **ภาษาอังกฤษ (EN)** | 12 | **32%** | **623 chars** | **49 วิ** (~0.82 นาที) | 2,940 frames |
| **รวมทั้งหมด** | **37** *(48 รวมไม่มีบท)* | **100%** | **878 chars** | **86 วิ** (~1.43 นาที) | 5,160 frames |

> คลิปภาษาไทย (เช่น ซีรีส์เล่าเรื่อง `isan-*`, `saphan-nam-*`) ยาวกว่าคลิปภาษาอังกฤษ ~2.1 เท่า (104 วิ vs 49 วิ) และมีตัวอักษรมากกว่า ~1.6 เท่า การแยกใช้ **Paxa Labs / Gemini TTS** สำหรับไทย และ **ElevenLabs** สำหรับอังกฤษ จึงช่วยคุมต้นทุนได้ดีมาก

---

## 2. ประมาณการต้นทุนรายเดือนตามจำนวนคลิป × สัดส่วน ไทย / อังกฤษ

### สมมติฐาน 2 สูตร Paid Starter (รัน Render Local)
* **เผื่อเจนเสียงซ้ำ (Regen Buffer):** `1.2×` ของจำนวนตัวอักษรจริง
* **สูตร Lean Paid Starter:**
  * **TTS:** ไทย = Paxa Refill (`$0.01/1K chars`, เติม $10 ใช้ได้ ~1M chars) · อังกฤษ = ElevenLabs Flash 0.5× บนแผน Starter (`$6/mo` = 60K Flash chars) / Creator (`$22/mo` = 242K Flash chars)
  * **LLM:** Gemini 2.5 Flash API (`$0.30/1M in`, `$2.50/1M out` ≈ `$0.056/คลิป`)
  * **Music:** Procedural Web Audio / ACE-Step Local (`$0`)
  * **Storage & Social:** Cloudflare R2 (ฟรี 10 GB แรก, เกิน `$0.015/GB-mo`, Zero Egress) + X API PAYG (`$0.015/โพสต์` แบบไม่ใส่ URL)
* **สูตร Pro Commercial Starter:**
  * **TTS:** ไทย = Paxa Starter (`$6/mo`) · อังกฤษ = ElevenLabs v2/v3 1.0× บน Starter (`$6/mo` = 30K chars) / Creator (`$22/mo` = 121K chars)
  * **LLM:** Blended Claude Sonnet / Gemini Pro API (`$3/1M in`, `$15/1M out` ≈ `$0.405/คลิป`)
  * **Music:** Suno Pro (`$10/mo` Commercial rights)
  * **Storage & Social:** Cloudflare R2 + X API PAYG

### ต้นทุนผันแปรต่อ 1 คลิป (รวมเผื่อเจนเสียง 1.2× + เพลง Lyria 25% ใน Lean / 100% ใน Pro)

| ภาษา & สูตร | TTS | LLM | Music | Local Render | X Post | รวม / คลิป (USD) | รวม / คลิป (THB) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **TH — Lean Paid** | $0.012 | $0.056 | $0.052 *(25% Lyria)* | $0.031 | $0.015 | **$0.166** | **~5.7 บ.** |
| **TH — Pro Commercial** | $0.012 | $0.405 | $0.208 *(100% Lyria)* | $0.031 | $0.015 | **$0.671** | **~23.2 บ.** |
| **EN — Lean Paid** | $0.075 *(EL Flash)* | $0.056 | $0.025 *(25% Lyria)* | $0.015 | $0.015 | **$0.184** | **~6.4 บ.** |
| **EN — Pro Commercial** | $0.150 *(EL v2/v3)* | $0.405 | $0.098 *(100% Lyria)* | $0.015 | $0.015 | **$0.682** | **~23.5 บ.** |

### ตารางงบรายเดือนตามปริมาณงาน × สัดส่วนภาษา (Local Render)

| สัดส่วนภาษา | จำนวนคลิป/เดือน | สัดส่วน (TH / EN) | ตัวอักษรรวม (TH / EN) | **Lean Paid / เดือน** | **Pro Commercial / เดือน** |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **100% ไทย** | 15 คลิป | 15 / 0 | 18K / 0 | **$2.06** *(~71 บ.)* | **$22.30** *(~769 บ.)* |
| | 30 คลิป | 30 / 0 | 36K / 0 | **$3.12** *(~107 บ.)* | **$28.60** *(~987 บ.)* |
| | 60 คลิป | 60 / 0 | 73K / 0 | **$5.40** *(~186 บ.)* | **$41.37** *(~1,427 บ.)* |
| | 120 คลิป | 120 / 0 | 146K / 0 | **$10.42** *(~359 บ.)* | **$66.90** *(~2,308 บ.)* |
| **70% TH / 30% EN** *(ตรงกับปัจจุบัน)* | 15 คลิป | 11 / 4 | 13K / 3K | **$8.06** *(~278 บ.)* | **$28.30** *(~976 บ.)* |
| | **30 คลิป** | **21 / 9** | **26K / 7K** | **$9.11** *(~314 บ.)* | **$34.60** *(~1,194 บ.)* |
| | 60 คลิป | 42 / 18 | 51K / 13K | **$11.40** *(~393 บ.)* | **$47.37** *(~1,634 บ.)* |
| | 120 คลิป | 84 / 36 | 102K / 27K | **$15.98** *(~551 บ.)* | **$72.90** *(~2,515 บ.)* |
| **30% TH / 70% EN** *(ขยาย Global)* | 15 คลิป | 5 / 10 | 6K / 7K | **$8.06** *(~278 บ.)* | **$28.30** *(~976 บ.)* |
| | 30 คลิป | 9 / 21 | 11K / 16K | **$9.11** *(~314 บ.)* | **$34.60** *(~1,194 บ.)* |
| | 60 คลิป | 18 / 42 | 22K / 31K | **$11.40** *(~393 บ.)* | **$63.37** *(~2,186 บ.)* |
| | 120 คลิป | 36 / 84 | 44K / 63K | **$31.96** *(~1,103 บ.)* | **$88.90** *(~3,067 บ.)* |
| **100% อังกฤษ** | 15 คลิป | 0 / 15 | 0 / 11K | **$7.06** *(~243 บ.)* | **$22.30** *(~769 บ.)* |
| | 30 คลิป | 0 / 30 | 0 / 22K | **$8.12** *(~280 บ.)* | **$28.60** *(~987 บ.)* |
| | 60 คลิป | 0 / 60 | 0 / 45K | **$10.40** *(~359 บ.)* | **$57.37** *(~1,979 บ.)* |
| | 120 คลิป | 0 / 120 | 0 / 90K | **$30.96** *(~1,068 บ.)* | **$82.90** *(~2,860 บ.)* |

**ข้อสังเกตสำคัญ:**
1. **จุดกระโดดของ ElevenLabs:** ที่สัดส่วน 70% TH / 30% EN แม้ทำถึง **120 คลิป/เดือน** (36 คลิปอังกฤษ = 27K chars) ก็ยังอยู่ในโควตา **ElevenLabs Starter ($6/เดือน)** ได้พอดี แต่หากขยายเป็น 70–100% EN ที่ 60–120 คลิป จะต้องอัปเกรดเป็น **Creator ($22/เดือน)**
2. **ตัวแปรที่กินงบมากที่สุดคือ LLM (ไม่ใช่ TTS):** ในสูตร Pro Commercial ที่ 60–120 คลิป ค่า LLM คิดเป็น **~55%–65%** ของงบทั้งหมด การใช้ Gemini 2.5 Flash สำหรับขั้นตอน Draft / Caption / Social metadata และเก็บ Sonnet/Pro ไว้เฉพาะการเขียน `visuals.js` จะลดต้นทุนรวมได้เกือบครึ่ง

---

## 3. Unit Economics + Pricing & Credit Margin (Code Motion Cloud)

อ้างอิงโครงสร้างราคาจาก [`ROADMAP.md`](../ROADMAP.md) โดยมีเป้าหมาย **Gross Margin 65%–75%** และป้องกันการขาดทุนจาก Power Users ด้วยระบบ **Weighted Credit Meter**

### 3.1 โครงสร้าง Credit & Burn Rate Card
* **มูลค่าอ้างอิง:** `1 Credit = $0.05` (แพ็ก Top-Up ขาย `100 Credits = $5`, `500 Credits = $22`, `2,000 Credits = $80`)
* **หลักการป้องกัน Arbitrage:** ตัดเครดิตตามน้ำหนักต้นทุนจริงของ Provider (อิงจาก `studio/lib/cost.ts`) ทำให้ **ทุก Action มี Gross Margin ขั้นต่ำ ≥ 60%**

| Action / Resource | Raw COGS | เครดิตที่ตัด | มูลค่าขาย (Retail) | Gross Margin |
| :--- | :---: | :---: | :---: | :---: |
| Generate Script + Visuals (**Gemini 2.5 Flash**) | ~$0.056 | **3 credits** | $0.15 | **63%** |
| Generate Script + Visuals (**Claude Sonnet / Pro**) | ~$0.405 | **20 credits** | $1.00 | **60%** |
| Voiceover — **Paxa Labs / Gemini Paid** (ต่อ 1K chars) | $0.010–$0.015 | **1 credit** | $0.05 | **70%–80%** |
| Voiceover — **ElevenLabs Flash/Turbo** (ต่อ 1K chars) | ~$0.100 | **5 credits** | $0.25 | **60%** |
| Voiceover — **ElevenLabs v2/v3** (ต่อ 1K chars) | ~$0.200 | **10 credits** | $0.50 | **60%** |
| Music — **Procedural Web Audio** | $0.000 | **0 credits** | $0.00 | **100%** |
| Music — **Gemini Lyria** (ต่อ 1 นาที) | $0.120 | **6 credits** | $0.30 | **60%** |
| Music — **ElevenLabs Music** (ต่อ 1 นาที) | $0.400 | **20 credits** | $1.00 | **60%** |
| Cloud Render — **1080p 60fps** (ต่อ 1 นาทีวิดีโอ) | ~$0.03–$0.04 | **2 credits** | $0.10 | **60%–70%** |

### 3.2 การทดสอบ Worst-Case Margin Floor ต่อแพ็กเกจ (กรณีลูกค้าใช้เครดิตเต็ม 100% เมื่อเปิด Phase 2 Hosted MCP)

> **Phase 1 (Local Pro) vs Phase 2 (Bundled MCP Credits):** ใน Phase 1 ลูกค้า **Solo Pro ($39/ด.)** และ **Agency ($99/ด.)** รัน render และ BYO-key บนเครื่องตัวเอง ทำให้ต้นทุนผันแปรของระบบมีเพียง Cloudflare Worker KV (~$0–$5/ด.) ส่วนเมื่อถึงเกณฑ์ Phase 2 (2+ agency pilots หรือ $1,000+ MRR) ลูกค้าเดิมจะได้โควตาเครดิต Hosted MCP (`300` / `1,200` credits) อัตโนมัติภายใต้กรอบ Margin ด้านล่าง

| แพ็กเกจ | ราคา/เดือน | Credits ที่แถม *(Phase 2)* | Direct Stripe TH Fee (~4.5% buffer) | Max COGS *(ถ้าใช้ 100% ตัวแพงสุด)* | Worst-Case Gross Profit | Worst-Case Margin | Normal Margin *(ใช้จริง ~65%)* |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Solo Pro (1 seat)** | **$39** | 300 credits *(~20 คลิป)* | $1.76 | $6.00 | **$31.24** | **80.1%** | **~85.5%** |
| **Agency (up to 3 seats)** | **$99** | 1,200 credits *(~80 คลิป)* | $4.46 | $24.00 | **$70.54** | **71.3%** | **~79.0%** |
| **Enterprise / API** | **$499** | 7,500 credits *(~500 คลิป)* | $22.46 | $150.00 | **$326.54** | **65.4%** | **~76.0%** |

### 3.3 งบกำไร-ขาดทุนจำลอง (P&L) ที่ 10 / 50 / 200 ลูกค้าจ่ายเงิน

**สมมติฐาน:**
* **Blended Cloud COGS / คลิป:** `$0.338` (~11.7 บ./คลิป — ผสม 70% Flash / 30% Pro LLM, 50% Paxa/Gemini / 50% ElevenLabs, 30% Lyria, Render Worker + R2)
* **Top-Up Credits Revenue:** คิดเพิ่ม +15% ของ Subscription MRR
* **Active Utilization เฉลี่ย:** 65% ของโควตา (Solo Pro ~13 คลิป/ด., Agency ~52 คลิป/ด., Enterprise ~300 คลิป/ด.)
* **Payment Processing Fee:** 4.5% buffer via **Direct Stripe (Thailand)** (บัตรไทย/ต่างประเทศ + FX buffer; หมายเหตุ: Lemon Squeezy ปิดรับร้านใหม่ พ.ย. 2026 และยุติบริการ มี.ค. 2027 จึงไม่นำมาใช้)

| รายการ | **10 ลูกค้า (Phase 1 / Early)** | **50 ลูกค้า (Phase 2 Beta)** | **200 ลูกค้า (Scale)** |
| :--- | :---: | :---: | :---: |
| **สัดส่วนลูกค้า** *(Solo Pro $39 / Agency $99 / Ent $499)* | 8 / 2 / 0 | 35 / 13 / 2 | 135 / 55 / 10 |
| **Subscription MRR** | $510 | $3,650 | $15,700 |
| **Top-Up Credits (+15%)** | $77 | $548 | $2,355 |
| **รวมรายได้ (Total MRR)** | **$587** *(~20,252 บ.)* | **$4,198** *(~144,831 บ.)* | **$18,055** *(~622,898 บ.)* |
| **Blended ARPU** | $58.7 / ราย | $84.0 / ราย | $90.3 / ราย |
| **ปริมาณ Render รวม/เดือน** | ~295 คลิป | ~2,391 คลิป | ~10,486 คลิป |
| **(-) Direct Stripe TH Fees (4.5%)** | -$26 | -$189 | -$812 |
| **(-) Variable API COGS (LLM+TTS+Music+R2)** | -$88 | -$712 | -$3,123 |
| **(-) Cloud Infra + Render Workers + DB** | -$15 *(CF Worker + R2/VPS)* | -$70 *(Playwright VPS Pool + DB)* | -$235 *(Multi-worker + Managed DB)* |
| **Gross Profit** | **$458** | **$3,227** | **$13,885** |
| **Gross Margin (%)** | **78.0%** | **76.9%** | **76.9%** |
| **(-) Ops Tools (Domain, Email, Sentry)** | -$5 | -$25 | -$60 |
| **(-) Remotion License** *(ถ้าใช้แทน Playwright)* | $0 *(ฟรีสำหรับ ≤ 3 คน)* | -$100 *(หรือ $0 บน Playwright+ffmpeg)* | -$105 *(หรือ $0 บน Playwright+ffmpeg)* |
| **Net Operating Profit (Playwright+ffmpeg)** | **$453 / ด.** *(~15,629 บ.)* | **$3,202 / ด.** *(~110,469 บ.)* | **$13,825 / ด.** *(~476,963 บ.)* |
| **Net Operating Profit (รวม Remotion License)** | **$453 / ด.** *(77.2%)* | **$3,102 / ด.** *(73.9%)* | **$13,720 / ด.** *(76.0%)* |

### 3.4 จุดคุ้มทุน (Break-Even Point) & Thai Agency 48h Pilot Sprint Economics
* **Phase 1 Worker Gate (CF Free/Paid $0–$5/ด.):** **1 ลูกค้า Solo Pro ($39)** คุ้มค่า Infra ทันที
* **Cloud Beta Minimum (Fixed ~$20/ด.):** ต้องการแค่ **1 ลูกค้า Solo Pro ($39)** หรือ **1 Agency ($99)**
* **Production Starter (Fixed ~$95/ด. + API buffer):** ต้องการ **3–4 ลูกค้า Solo Pro** หรือ **1–2 ลูกค้า Agency**

#### ต้นทุนจริงของแพ็กเกจ Thai Agency 48-Hour Pilot Sprint (฿15,000)
* **ส่งมอบ:** **12–18 คลิปโฆษณา** (3 Hooks × 2–3 Ratios across 2 Angles) + `review.html` + `ad-copy.csv` (ชำระผ่าน **PromptPay / โอนธนาคารไทย** — ค่าธรรมเนียม 0%)
* **ต้นทุนผันแปรสำหรับ 18 คลิป (30–45 วิ/คลิป):**
  * **TTS (6 สูตรเสียงหลัก = 3 Hooks × 2 Angles):** ~฿3 – ฿45 (`Paxa Labs` ~฿3–5 หรือ `ElevenLabs v3` ~฿40)
  * **LLM Copy/Script + Variant Planning:** ~฿5 – ฿55 (`Gemini 2.5 Flash` ~฿5 หรือ `Claude Sonnet` ~฿55)
  * **Music & Local Render (60 fps CPU/Electricity):** ~฿0 – ฿40 (`Procedural` ฿0 / `Lyria` ~฿30 + ไฟ Local ~฿10)
  * **รวม COGS ทั้งสปรินต์ 18 คลิป:** **~฿15 – ฿140** *(เผื่อเรนเดอร์แก้ซ้ำ 2× ยังไม่เกิน **฿300**)*
* **กำไรขั้นต้น (Gross Margin ก่อนค่าเวลา Setup):** **฿14,700+ (>98%)** และหากผลงานชนะ Ad เดิมของลูกค้า ลูกค้านำ **฿15,000** มาหักเป็นเครดิตเดือนแรกของ Retainer (**฿35,000 – ฿50,000/เดือน**)

---

## 4. Default Paid Starter Rate Card ใน Studio & CLI

ค่า default ใน [`studio/lib/cost.ts`](../studio/lib/cost.ts) และ 1-click presets (`COST_RATE_PRESETS` ใน [`studio/lib/types.ts`](../studio/lib/types.ts)) ถูกตั้งค่าให้ตรงกับแพ็กเกจ Paid Starter:

| รายการ | Paid Starter (Default) | Preset: Lean | Preset: Free / Local |
| :--- | :---: | :---: | :---: |
| `elevenlabsPer1kChars` | **$0.20** *(Flash/Turbo 0.5× = $0.10)* | $0.20 | $0.20 |
| `paxaPer1kChars` | **$0.01** | $0.01 | $0.00 |
| `geminiPer1kChars` | **$0.015** | $0.015 | $0.00 |
| `sunoPerTrack` / `lyriaPerMin` | **$0.05** / **$0.12** | $0.05 / $0.12 | $0 / $0 |
| `aiInputPer1MTokens` / `aiOutputPer1MTokens` | **$3.00** / **$15.00** | **$0.30** / **$2.50** | $0 / $0 |
| `renderPer1kFrames` | **$0.005** | $0.005 | $0.00 |

### คำสั่ง CLI สำหรับคำนวณและอัปเดต `cost.json`
```bash
cd examples/tutorial

# ดูสรุปต้นทุนทุกวิดีโอในสกุลเงิน USD หรือ THB
bun run cost --currency THB

# ดูเฉพาะค่า API ที่จ่ายจริง (ตัดค่า AI est และ Local Render ออก)
bun run cost --api-only --currency THB

# อัปเดตไฟล์ cost.json ในทุกโปรเจกต์ตาม Rate Card ล่าสุด
bun run cost --backfill
```
