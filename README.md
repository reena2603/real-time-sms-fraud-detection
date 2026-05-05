# Real Time SMS Fraud Detection in Mobile Money Services in Tanzania


## Project overview

A real-time SMS fraud detection system designed for Tanzanian mobile money users. The system uses natural language processing and supervised machine learning to classify incoming SMS messages — written in code-mixed Swahili and English — as fraudulent or legitimate, and provides human-readable reasons for each classification.

The project consists of two main components:

- **Backend** — a Python FastAPI service that hosts the trained classifier and exposes a REST endpoint for SMS analysis.
- **Frontend** — an Android client that intercepts incoming SMS messages, queries the backend, and warns the user when fraud is detected.

## Repository structure
real-time-sms-fraud-detection/
├── real-time-fraud-detetction/        # FastAPI classification service
├── ReenawareSecurity/       # Android SMS client
└── README.md      

Each subfolder contains its own README with detailed setup instructions.

## How the system works

1. The Android client receives an incoming SMS
2. The message text is sent to the backend API at `POST /analyse`
3. The backend's classifier (TF-IDF + Random Forest, trained on the BongoScam dataset) returns a fraud probability, a categorical risk band, and a list of human-readable reasons
4. The client displays a warning to the user if the message is classified as fraud

The backend is deployed on Railway and is reachable at the URL configured in the Android client.

## Dataset

The backend is trained on the **BongoScam** dataset (Henry Le, 2024), a publicly available labelled corpus of 1,508 Tanzanian SMS messages curated for SMS-fraud research.
