# Crypto Cryptic
### Team: [The Cryptic Degens]
### Team Members: Suyashkumar Jain | Prit Panvalkar | Jatin Bamola
### Event: Echelon 2.0

**Crypto Cryptic** is a real-time narrative intelligence dashboard that identifies and quantifies the "hidden" narratives driving the crypto markets. It converts qualitative data from social media (Reddit), news sources (Google News, CoinDesk), and on-chain sentiment into actionable trading signals using a local LLM reasoning layer.

---

## 📈 Multi-Asset Intelligence
- **Supported Assets:** BTC, ETH, SOL, ADA, XRP, DOGE
- **Price Engine:** Real-time Binance API integration (90-day OHLCV)
- **Signal Logic:** Probabilistic BUY/SELL/HOLD signals based on narrative convergence and sentiment velocity.

---

## 🤖 Ollama Copilot (Qwen)
This project features a locally-hosted **Narrative Intelligence Assistant** powered by **Ollama (Qwen model)**. 
- **Grounded Mode:** Uses live system data (clusters, signals, conflicts) to provide data-backed answers.
- **Extended Mode:** Provides general crypto education and conceptual explanations.
- **Local Privacy:** All inference runs on your local machine via the Ollama API.

---

## 🚀 Setup Instructions

### Prerequisites
-   Node.js 18+ (Recommended: 20 or 22)
-   npm (comes with Node.js)
-   [Ollama installed](https://ollama.com/) with the `qwen3:8b` model pulled:
    ```bash
    ollama pull qwen3:8b
    ```

### Installation
1.  **Clone the repository:**
    ```bash
    git clone https://github.com/spod-codes/silver_narrative_intelligence.git
    cd silver-narrative-intelligence
    ```
    *(Note: The GitHub path may change once renamed to `crypto-cryptic`)*

2.  **Install Dependencies:**
    ```bash
    npm install
    ```

### Running Locally
To start the development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## ☁️ Deployment
This project is optimized for the **Cloudflare Edge/Node Runtime**.
- Ensure `nodejs_compat` is enabled in your Cloudflare Pages settings.
- Build Command: `npm run pages:build`
- Output Directory: `.vercel/output/static`

---

## 📊 Key Features
- **Narrative Lifecycle Tracking** (Emergence -> Acceleration -> Peak -> Decay)
- **Active Conflict Detection** (Identifying opposing market views)
- **Social Volume Heatmaps** (Tracking retail momentum)
- **Local AI Reasoning** (Synthesizing market noise into signals)
