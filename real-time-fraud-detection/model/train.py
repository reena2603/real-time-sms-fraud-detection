"""
Train a TF-IDF classifier on real SMS fraud dataset.
Dataset: bongo_scam.csv

This script performs three evaluation procedures before finalising the model:
    1. 5-fold stratified cross-validation on both classifiers (mean +/- std F1).
    2. Vectorizer ablation: unigrams, unigrams+bigrams, unigrams+bigrams+trigrams.
    3. Confusion matrix + low-confidence (borderline) message analysis.

Outputs:
    - model.pkl                          (final pipeline + signals)
    - eval/cv_scores.csv                 (per-fold F1 for both classifiers)
    - eval/ablation.csv                  (ngram range vs F1)
    - eval/confusion_matrix.csv          (final model confusion matrix)
    - eval/borderline_messages.csv       (50 messages with score closest to 0.5)
    - eval/top_features.csv              (most predictive tokens, LR only)
    - eval/cv_boxplot.png                (per-fold F1 distribution)
    - eval/confusion_matrix.png          (heatmap)
    - eval/ablation_bar.png              (F1 per ngram configuration)
    - eval/score_distribution.png        (predicted probability histogram by class)

Run:
    python model/train.py
"""

import os
import pickle
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.pipeline import Pipeline
from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score
from sklearn.metrics import (
    classification_report,
    f1_score,
    confusion_matrix,
)

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
CSV_PATH = os.path.join(PROJECT_ROOT, "bongo_scam.csv")
MODEL_PATH = os.path.join(SCRIPT_DIR, "model.pkl")
EVAL_DIR = os.path.join(SCRIPT_DIR, "eval")
os.makedirs(EVAL_DIR, exist_ok=True)

RANDOM_STATE = 42
N_SPLITS = 5

# ---------------------------------------------------------------------------
# Load training data
# ---------------------------------------------------------------------------
print(f"Loading dataset from {CSV_PATH}...")
df = pd.read_csv(CSV_PATH)

df["Category"] = df["Category"].str.lower().str.strip()
df["label"] = df["Category"].apply(lambda x: 1 if x == "scam" else 0)
df = df.dropna(subset=["Sms"]).reset_index(drop=True)

texts = df["Sms"].tolist()
labels = df["label"].tolist()
y = np.array(labels)

print(f"Total messages: {len(df)}")
print(f"  Fraud (1):     {int(y.sum())}")
print(f"  Legitimate(0): {int((y == 0).sum())}")
print(f"  Class balance: {y.mean():.3f} positive rate")

# ---------------------------------------------------------------------------
# Fraud signal keywords (mixed EN/SW) - used for human-readable reasons in API
# ---------------------------------------------------------------------------
FRAUD_SIGNALS = [
    # English
    ("pin", "Requests your PIN — legitimate services never ask for this"),
    ("otp", "Mentions OTP in a suspicious context"),
    ("won", "Claims you have won a prize"),
    ("winner", "Claims you are a winner"),
    ("prize", "Mentions a prize or reward"),
    ("urgent", "Creates urgency to pressure immediate action"),
    ("suspend", "Threatens account suspension"),
    ("blocked", "Threatens account blocking"),
    ("verify", "Requests verification of sensitive details"),
    ("agent", "Directs you to share information with an 'agent'"),
    ("claim", "Asks you to claim funds in a suspicious way"),
    ("confirm.*pin", "Asks you to confirm your PIN"),
    ("share.*pin", "Asks you to share your PIN"),
    ("send.*pin", "Asks you to send your PIN"),
    ("expire", "Creates urgency around expiry"),
    ("click.*link", "Contains a suspicious link"),
    (r"bit\.ly", "Contains a shortened URL — common in phishing"),
    ("do not tell", "Instructs secrecy — a classic scam tactic"),
    ("lottery", "References lottery winnings"),
    ("lucky draw", "References a lucky draw"),
    # Swahili
    ("umeshinda", "Inadai umeshinda zawadi (claims you've won)"),
    ("bahati", "Inataja bahati / lottery"),
    ("zawadi", "Inataja zawadi (prize)"),
    ("namba ya siri", "Inaomba namba ya siri (asks for PIN)"),
    ("siri", "Inahimiza usiri (urges secrecy)"),
    ("tuma", "Inakuomba kutuma pesa (asks you to send money)"),
    ("thibitisha", "Inaomba uthibitishe taarifa (asks to confirm details)"),
    ("haraka", "Inaunda uharaka (creates urgency)"),
    ("freemason", "References a known scam trope (Freemason / illuminati)"),
    ("mchezo", "References gambling / game"),
]

# ---------------------------------------------------------------------------
# 1. K-FOLD CROSS-VALIDATION
# ---------------------------------------------------------------------------
print("\n" + "=" * 70)
print(f"STEP 1: {N_SPLITS}-fold stratified cross-validation")
print("=" * 70)


def make_lr_pipeline(ngram_range=(1, 2)):
    return Pipeline([
        ("tfidf", TfidfVectorizer(
            ngram_range=ngram_range,
            max_features=5000,
            sublinear_tf=True,
            min_df=2,
        )),
        ("clf", LogisticRegression(
            C=1.0, max_iter=1000, class_weight="balanced",
            random_state=RANDOM_STATE,
        )),
    ])


def make_rf_pipeline(ngram_range=(1, 2)):
    return Pipeline([
        ("tfidf", TfidfVectorizer(
            ngram_range=ngram_range,
            max_features=5000,
            sublinear_tf=True,
            min_df=2,
        )),
        ("clf", RandomForestClassifier(
            n_estimators=100, class_weight="balanced",
            random_state=RANDOM_STATE,
        )),
    ])


cv = StratifiedKFold(n_splits=N_SPLITS, shuffle=True, random_state=RANDOM_STATE)

cv_results = {}
for name, factory in [("LogisticRegression", make_lr_pipeline),
                      ("RandomForest", make_rf_pipeline)]:
    pipe = factory(ngram_range=(1, 2))
    scores = cross_val_score(pipe, texts, y, cv=cv, scoring="f1", n_jobs=1)
    cv_results[name] = scores
    print(f"  {name:20s}  F1 per fold: "
          f"{', '.join(f'{s:.4f}' for s in scores)}")
    print(f"  {' ' * 20}  mean = {scores.mean():.4f}  std = {scores.std():.4f}")

# Save CV scores
cv_df = pd.DataFrame(cv_results)
cv_df.index = [f"fold_{i+1}" for i in range(N_SPLITS)]
cv_df.loc["mean"] = cv_df.mean()
cv_df.loc["std"] = cv_df.iloc[:N_SPLITS].std()
cv_df.to_csv(os.path.join(EVAL_DIR, "cv_scores.csv"))

# Boxplot
fig, ax = plt.subplots(figsize=(7, 5))
ax.boxplot([cv_results["LogisticRegression"], cv_results["RandomForest"]],
           labels=["Logistic Regression", "Random Forest"])
ax.set_ylabel("F1 (fraud class)")
ax.set_title(f"{N_SPLITS}-fold CV F1 distribution")
ax.grid(axis="y", alpha=0.3)
fig.tight_layout()
fig.savefig(os.path.join(EVAL_DIR, "cv_boxplot.png"), dpi=150)
plt.close(fig)

# ---------------------------------------------------------------------------
# 2. VECTORIZER ABLATION (ngram range comparison)
# ---------------------------------------------------------------------------
print("\n" + "=" * 70)
print("STEP 2: Vectorizer ablation (ngram range)")
print("=" * 70)

NGRAM_CONFIGS = [
    ("unigrams",            (1, 1)),
    ("uni+bigrams",         (1, 2)),
    ("uni+bi+trigrams",     (1, 3)),
]

ablation_rows = []
for label_str, ngram_range in NGRAM_CONFIGS:
    for model_name, factory in [("LogisticRegression", make_lr_pipeline),
                                ("RandomForest", make_rf_pipeline)]:
        pipe = factory(ngram_range=ngram_range)
        scores = cross_val_score(pipe, texts, y, cv=cv, scoring="f1", n_jobs=1)
        row = {
            "ngram_range": label_str,
            "model": model_name,
            "f1_mean": scores.mean(),
            "f1_std": scores.std(),
        }
        ablation_rows.append(row)
        print(f"  {label_str:20s} {model_name:20s} "
              f"F1 = {scores.mean():.4f} ± {scores.std():.4f}")

ablation_df = pd.DataFrame(ablation_rows)
ablation_df.to_csv(os.path.join(EVAL_DIR, "ablation.csv"), index=False)

# Bar chart
fig, ax = plt.subplots(figsize=(8, 5))
x = np.arange(len(NGRAM_CONFIGS))
width = 0.35
lr_means = ablation_df[ablation_df["model"] == "LogisticRegression"]["f1_mean"].values
lr_stds = ablation_df[ablation_df["model"] == "LogisticRegression"]["f1_std"].values
rf_means = ablation_df[ablation_df["model"] == "RandomForest"]["f1_mean"].values
rf_stds = ablation_df[ablation_df["model"] == "RandomForest"]["f1_std"].values
ax.bar(x - width / 2, lr_means, width, yerr=lr_stds, label="Logistic Regression", capsize=4)
ax.bar(x + width / 2, rf_means, width, yerr=rf_stds, label="Random Forest", capsize=4)
ax.set_xticks(x)
ax.set_xticklabels([c[0] for c in NGRAM_CONFIGS])
ax.set_ylabel("F1 (fraud class), mean ± std over 5 folds")
ax.set_title("Vectorizer ablation: effect of n-gram range")
ax.set_ylim(0, 1.05)
ax.legend()
ax.grid(axis="y", alpha=0.3)
fig.tight_layout()
fig.savefig(os.path.join(EVAL_DIR, "ablation_bar.png"), dpi=150)
plt.close(fig)

# ---------------------------------------------------------------------------
# 3. FINAL MODEL: confusion matrix + error / borderline analysis
# ---------------------------------------------------------------------------
print("\n" + "=" * 70)
print("STEP 3: Final hold-out evaluation, confusion matrix, borderline analysis")
print("=" * 70)

# Pick the best (model, ngram) combination from ablation
best = ablation_df.loc[ablation_df["f1_mean"].idxmax()]
print(f"\nBest configuration from ablation: "
      f"{best['model']} with {best['ngram_range']} "
      f"(F1 = {best['f1_mean']:.4f} ± {best['f1_std']:.4f})")

best_ngram = dict(NGRAM_CONFIGS)[best["ngram_range"]]
if best["model"] == "LogisticRegression":
    best_pipeline = make_lr_pipeline(ngram_range=best_ngram)
else:
    best_pipeline = make_rf_pipeline(ngram_range=best_ngram)

# Hold-out split for the confusion matrix + borderline analysis
X_train, X_test, y_train, y_test, idx_train, idx_test = train_test_split(
    texts, y, np.arange(len(texts)),
    test_size=0.2, random_state=RANDOM_STATE, stratify=y,
)

best_pipeline.fit(X_train, y_train)
preds = best_pipeline.predict(X_test)
probs = best_pipeline.predict_proba(X_test)
classes = list(best_pipeline.classes_)
fraud_idx = classes.index(1)
fraud_probs = probs[:, fraud_idx]

print("\nClassification report on hold-out test set:")
print(classification_report(y_test, preds, target_names=["Legitimate", "Fraud"]))

# Confusion matrix
cm = confusion_matrix(y_test, preds, labels=[0, 1])
cm_df = pd.DataFrame(
    cm,
    index=["actual_legitimate", "actual_fraud"],
    columns=["pred_legitimate", "pred_fraud"],
)
cm_df.to_csv(os.path.join(EVAL_DIR, "confusion_matrix.csv"))
print("\nConfusion matrix:")
print(cm_df)

fig, ax = plt.subplots(figsize=(5, 4.5))
im = ax.imshow(cm, cmap="Blues")
ax.set_xticks([0, 1]); ax.set_yticks([0, 1])
ax.set_xticklabels(["Legitimate", "Fraud"])
ax.set_yticklabels(["Legitimate", "Fraud"])
ax.set_xlabel("Predicted"); ax.set_ylabel("Actual")
ax.set_title("Confusion matrix (hold-out test)")
for i in range(2):
    for j in range(2):
        ax.text(j, i, str(cm[i, j]),
                ha="center", va="center",
                color="white" if cm[i, j] > cm.max() / 2 else "black",
                fontsize=14)
fig.colorbar(im, ax=ax, fraction=0.046, pad=0.04)
fig.tight_layout()
fig.savefig(os.path.join(EVAL_DIR, "confusion_matrix.png"), dpi=150)
plt.close(fig)

# Borderline / low-confidence messages: lowest |score - 0.5|
margin = np.abs(fraud_probs - 0.5)
order = np.argsort(margin)[:50]

borderline_rows = []
for rank, local_i in enumerate(order, start=1):
    global_i = idx_test[local_i]
    borderline_rows.append({
        "rank": rank,
        "fraud_score": round(float(fraud_probs[local_i]), 4),
        "predicted": "fraud" if preds[local_i] == 1 else "legitimate",
        "actual": "fraud" if y_test[local_i] == 1 else "legitimate",
        "correct": bool(preds[local_i] == y_test[local_i]),
        "margin_from_0.5": round(float(margin[local_i]), 4),
        "message": texts[global_i],
    })
borderline_df = pd.DataFrame(borderline_rows)
borderline_df.to_csv(os.path.join(EVAL_DIR, "borderline_messages.csv"), index=False)

n_misclassified = int((preds != y_test).sum())
print(f"\nMisclassified messages on hold-out: {n_misclassified}")
print(f"Saved 50 lowest-margin (least confident) messages to "
      f"eval/borderline_messages.csv")

# Score distribution
fig, ax = plt.subplots(figsize=(8, 5))
ax.hist(fraud_probs[y_test == 0], bins=30, alpha=0.6, label="Legitimate (actual)")
ax.hist(fraud_probs[y_test == 1], bins=30, alpha=0.6, label="Fraud (actual)")
ax.axvline(0.5, color="red", linestyle="--", label="Decision boundary")
ax.set_xlabel("Predicted fraud probability")
ax.set_ylabel("Count")
ax.set_title("Predicted probability distribution by true class (hold-out)")
ax.legend()
ax.grid(axis="y", alpha=0.3)
fig.tight_layout()
fig.savefig(os.path.join(EVAL_DIR, "score_distribution.png"), dpi=150)
plt.close(fig)

# Top features — always train an interpretable LR on the same split for
# inspection, regardless of which model is deployed. RF feature importances
# are not signed (can't tell fraud-indicating from legit-indicating).
print("\nFitting auxiliary LR for feature interpretation...")
interp_pipeline = make_lr_pipeline(ngram_range=best_ngram)
interp_pipeline.fit(X_train, y_train)
vectorizer = interp_pipeline.named_steps["tfidf"]
clf = interp_pipeline.named_steps["clf"]
feature_names = np.array(vectorizer.get_feature_names_out())
coefs = clf.coef_[0]
top_fraud = np.argsort(coefs)[-30:][::-1]
top_legit = np.argsort(coefs)[:30]
feat_rows = []
for i in top_fraud:
    feat_rows.append({"token": feature_names[i],
                      "coef": float(coefs[i]),
                      "indicates": "fraud"})
for i in top_legit:
    feat_rows.append({"token": feature_names[i],
                      "coef": float(coefs[i]),
                      "indicates": "legitimate"})
pd.DataFrame(feat_rows).to_csv(
    os.path.join(EVAL_DIR, "top_features.csv"), index=False)
print("Saved top 30 fraud / top 30 legitimate tokens to eval/top_features.csv")

# ---------------------------------------------------------------------------
# Save final model — refit on full data for production use
# ---------------------------------------------------------------------------
print("\n" + "=" * 70)
print("Refitting best pipeline on full dataset and saving model.pkl")
print("=" * 70)

if best["model"] == "LogisticRegression":
    final_pipeline = make_lr_pipeline(ngram_range=best_ngram)
else:
    final_pipeline = make_rf_pipeline(ngram_range=best_ngram)

final_pipeline.fit(texts, y)

with open(MODEL_PATH, "wb") as f:
    pickle.dump({"pipeline": final_pipeline, "signals": FRAUD_SIGNALS}, f)

print(f"Model saved to {MODEL_PATH}")
print(f"Evaluation artefacts saved to {EVAL_DIR}/")
