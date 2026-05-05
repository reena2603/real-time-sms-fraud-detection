# 🛡️ SMS Fraud Detection API — Mobile Money Tanzania 🇹🇿

Welcome to the **SMS Fraud Detection API**! This backend machine learning service protects Tanzanian mobile money users (M-Pesa, Tigo Pesa, Airtel Money) from SMS-based fraud in real time. 🚀

## ✨ Features
- 🧠 **Machine Learning Analytics**: Classifies SMS messages as `fraud` or `legitimate` using an advanced classification pipeline natively trained on a Swahili SMS dataset.
- ⚡ **FastAPI Backend**: A lightning-fast, high-performance API endpoint that analyzes text payloads synchronously.
- 🔍 **Human-Readable Explanations**: Uses targeted fraud keyword extraction (like PIN requests, OTP mentions, or fake prize alerts) to give contextual reasons behind flagged activities.
- 🐳 **Docker Ready**: Effortlessly run the backend through Docker natively.

---

## 🚀 Getting Started

### 1️⃣ Train the Model
Before running the API, you must build the `model.pkl` cache by running the training script on the dataset:
```bash
python model/train.py
```

### 2️⃣ Run Locally (Without Docker) 💻
You can start the backend by running:
```bash
uvicorn app.main:app --reload
```
And access the graphical API documentation at: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

### 3️⃣ Run via Docker (For Testing) 🐳
Spin up the service seamlessly using Docker Compose:
```bash
docker-compose up --build
```
The API will be deployed and mapped to port `8000`.

---

## 📌 Endpoint Usage
### `POST /analyse`
Submit an SMS to receive fraud risk indicators and probabilities.

**Request:**
```json
{
  "message": "Congratulations! You have won TZS 500,000. Call now to claim your prize. Do not tell anyone.",
  "sender": "0747878264"
}
```

**Response:**
```json
{
  "score": 0.8402,
  "label": "fraud",
  "risk_level": "high",
  "reasons": [
    "Claims you have won a prize",
    "Mentions a prize or reward",
    "Instructs secrecy — a classic scam tactic"
  ],
  "message_preview": "Congratulations! You have won TZS 500,000. Call n..."
}
```

---
🛠️ *Built with Python, Pandas, Scikit-Learn, and FastAPI.*
