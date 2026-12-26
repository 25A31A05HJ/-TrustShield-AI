<div align="center">

# 🛡️ TrustShield AI 🛡️

### 🎭 DeepFake Hunter &nbsp;➕&nbsp; 🎙️ VoiceGuard

**🔍 Verify the face. 👂 Verify the voice. 🧠 Then decide.**

## 🌐 [🚀 LIVE DEMO – CLICK HERE 🚀](https://resonant-valkyrie-12fef3.netlify.app)

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Netlify](https://img.shields.io/badge/Netlify-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)

🔒 **Your files never leave your device** &nbsp;•&nbsp; ⚡ **No build step** &nbsp;•&nbsp; 🔑 **No API keys**

</div>

---

## 📚 Table of Contents

🚨 [The Problem](#-the-problem) • ✨ [Features](#-features) • 🧭 [How It Works](#-how-it-works) • 🔬 [Detection Signals](#-detection-signals) • 🚀 [Quick Start](#-quick-start) • 🌍 [Deploy](#-deploy-on-netlify) • 🗂️ [Structure](#️-project-structure) • ⚠️ [Limitations](#️-limitations) • 🔮 [Roadmap](#-roadmap) • 👩‍💻 [Developer](#-developer)

---

## 🚨 The Problem

> 📞 *"This is your bank manager, share the OTP immediately or account blocked."*

🤖 AI can imitate faces and voices. 😰 A video call or a phone call is no longer proof of identity. TrustShield AI brings two problem statements into **one app**:

| 🎭 DeepFake Hunter | 🎙️ VoiceGuard |
|---|---|
| 🖼️ Detect manipulated faces and videos | 📤 Analyse voice recordings |
| 🪪 Identify suspicious KYC videos | 🤖 Detect synthetic voice manipulation |
| 👁️ Analyse facial inconsistencies | 🕵️ Identify impersonation patterns |
| 💯 Give authenticity confidence scores | 🧾 Provide evidence for human review |

---

## ✨ Features

| | Feature | What it does |
|:-:|---|---|
| 🔐 | **Login** | Create an account or jump in with the demo button |
| 🌌 | **Animated backgrounds** | Neural networks, sound waves, scan grids and hexagons |
| 🖼️ | **Photo & video check** | Finds 68 facial landmarks and scores authenticity |
| 🎬 | **Two engines, one upload** | A video's face *and* soundtrack are both checked |
| 📷 | **Live KYC** | Random 😉 blink, ⬅️ left, ➡️ right and 😮 open-mouth challenges |
| 🎤 | **Voice check** | Upload or record, with optional genuine-sample comparison |
| 💬 | **Scam-phrase detector** | Highlights 🔑 OTP requests, ⏰ urgency and 🚔 threats |
| 📋 | **Evidence report** | Combined risk, reviewer decision, 🖨️ print and ⬇️ JSON export |
| 📱 | **Responsive** | Works on 💻 laptop and 📱 phone screens |

---

## 🧭 How It Works

```mermaid
flowchart LR
    A[📥 Photo / Video / Camera] --> B[🎭 DeepFake Hunter]
    C[🎙️ Voice / Caller's words] --> D[🛡️ VoiceGuard]
    A -. 🔊 soundtrack .-> D
    B --> E[📋 Evidence Report]
    D --> E
    E --> F{🧑‍⚖️ Human Review}
    F --> G[✅ Approve]
    F --> H[❌ Reject]
    F --> I[🔺 Escalate]
```

### 🚦 Reading the score

| 💯 Authenticity | Meaning |
|:-:|---|
| 🟢 **70 – 100** | No strong warning signs |
| 🟡 **45 – 69** | Needs human review |
| 🔴 **0 – 44** | Suspicious |

---

## 🔬 Detection Signals

<details>
<summary>🎭 <b>Face & video signals</b> (click to open)</summary>

<br>

- 🔍 Face vs surroundings sharpness
- 🧴 Skin texture
- 🎨 Skin colour consistency
- 🫨 Face shape stability over time
- 💡 Lighting flicker on the face
- 👁️ Natural blinking
- 🖼️ Face visibility and number of people

</details>

<details>
<summary>🎙️ <b>Voice signals</b> (click to open)</summary>

<br>

- 🎵 Pitch variation
- 〰️ Micro pitch jitter
- 🔊 Loudness shimmer
- 🤫 Background noise
- 📶 Frequency range
- ⏸️ Pause rhythm

</details>

---

## 🚀 Quick Start

```bash
# 📂 open a terminal inside the project folder, then:
# 🖥️ start a local server
python -m http.server 8000
```

🌐 Open **http://localhost:8000**

> 💡 **Tip:** double-clicking `index.html` will not load the face model. Use a server.

---

## 🗂️ Project Structure

```text
📦 trustshield
 ┣ 🔐 index.html          → login page
 ┣ 🏠 app.html            → main application
 ┣ ⚙️ netlify.toml        → hosting settings
 ┣ 📂 css
 ┃ ┗ 🎨 style.css
 ┣ 📂 js
 ┃ ┣ 🔑 auth.js           → sign up and sign in
 ┃ ┣ 🌌 bg.js             → animated backgrounds
 ┃ ┣ 🧮 common.js         → scoring and result cards
 ┃ ┣ 🎭 face.js           → DeepFake Hunter + Live KYC
 ┃ ┣ 🎙️ voice.js          → VoiceGuard + scam phrases
 ┃ ┗ 🧭 app.js            → pages and report
 ┗ 📂 vendor              → 🤖 face-api.js and models
```

---

## ⚠️ Limitations

🧪 This is a **screening prototype**, not proof of fraud.

- 📏 Scores come from hand-set rules, not a trained deepfake classifier
- 📊 Accuracy has not been measured on a labelled dataset
- 🤖 A computer-generated speech sample scored **84**, so fake voices can pass
- 🌑 Poor light, noise or compression can cause false alarms
- 🔓 The login is a demo: accounts stay in your browser

🧑‍⚖️ **A human should always make the final decision.**

---

## 🔮 Roadmap

- [ ] 🧠 Train a face classifier on FaceForensics++
- [ ] 🗣️ Train a voice classifier on ASVspoof
- [ ] 📈 Measure precision, recall and false alarms
- [ ] 🔐 Add a secure backend and real authentication
- [ ] 🇮🇳 Support more Indian languages

---

## 🙏 Credits

🤖 Face detection uses [face-api](https://github.com/vladmandic/face-api) (MIT licence, included in `vendor/`).

---

## 👩‍💻 Developer

<div align="center">

### 🌟 VEERA PURNIMA VENKATA 🌟

🎓 B.Tech Computer Science Engineering &nbsp;•&nbsp; 🏫 Pragati Engineering College

⭐ **If you like this project, give it a star!** ⭐

</div>
