import os
import pickle
import re
from contextlib import asynccontextmanager
from fastapi import FastAPI
from pydantic import BaseModel

# Global state for ML
ml_models = {}

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load the ML model
    model_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "model", "model.pkl")
    if os.path.exists(model_path):
        with open(model_path, "rb") as f:
            data = pickle.load(f)
            ml_models["pipeline"] = data.get("pipeline")
            ml_models["signals"] = data.get("signals", [])
        print(f"Loaded ML model successfully from {model_path}.")
    else:
        print(f"Warning: model.pkl not found at {model_path}. Please train your model first.")
        ml_models["pipeline"] = None
        ml_models["signals"] = []

    yield
    # Clean up resources
    ml_models.clear()

app = FastAPI(title="SMS Fraud Detection API", lifespan=lifespan)

class SMSRequest(BaseModel):
    message: str
    sender: str

@app.post("/analyse")
async def analyse_sms(request: SMSRequest):
    pipeline = ml_models.get("pipeline")
    signals = ml_models.get("signals", [])
    
    if not pipeline:
        return {"error": "Machine learning model is not loaded."}
        
    text = request.message
    
    # Predict probabilities. Returns array of arrays: [[prob_class_0, prob_class_1]]
    probabilities = pipeline.predict_proba([text])[0]
    
    # Locate output index of "1" (which signifies scam/fraud)
    classes = list(pipeline.classes_)
    fraud_idx = classes.index(1) if 1 in classes else 1
    
    score = float(probabilities[fraud_idx])
    
    # Label thresholds based on specification
    if score >= 0.7:
        risk_level = "high"
        label = "fraud"
    elif score >= 0.4:
        risk_level = "medium"
        label = "safeguarded"  # Medium risk classification
    else:
        risk_level = "low"
        label = "legitimate"
        
    # Strictly enforce binary label as "fraud" if probability > 0.5
    if score > 0.5:
        label = "fraud"
    else:
        label = "legitimate"
    
    # Generate human-readable reasons from the regex keyword signals 
    reasons = []
    text_lower = text.lower()
    for pattern, explanation in signals:
        if re.search(pattern.lower(), text_lower):
            reasons.append(explanation)
            
    # Message preview
    preview_length = 50
    message_preview = text[:preview_length] + "..." if len(text) > preview_length else text
    
    return {
        "score": round(score, 4),
        "label": label,
        "risk_level": risk_level,
        "reasons": reasons,
        "message_preview": message_preview
    }
