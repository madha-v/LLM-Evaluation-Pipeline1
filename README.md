<<<<<<< HEAD
# 🔬 LLM Evaluation Pipeline

A full-stack app to test prompts across multiple LLMs and score outputs on **Accuracy**, **Relevance**, and **Tone** using Claude as the judge.

---

## 🛠️ Tech Stack

| Layer     | Tech                              |
|-----------|-----------------------------------|
| Backend   | Python · FastAPI · Anthropic SDK  |
| Scoring   | Claude Haiku (as LLM-judge)       |
| Frontend  | React · Recharts · Lucide         |
| Models    | Claude (Opus/Sonnet/Haiku) + GPT (4o/mini/3.5) |

---

## 🚀 How to Run

### Prerequisites
- Python 3.10+
- Node.js 18+
- API keys: Anthropic (required), OpenAI (optional)

---

### Step 1 — Clone / Extract the project
```bash
cd llm-eval-pipeline
```

### Step 2 — Set up the Backend
```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate it
# On macOS/Linux:
source venv/bin/activate
# On Windows:
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Set your API keys
cp .env.example .env
# Edit .env and add your keys:
# ANTHROPIC_API_KEY=sk-ant-...
# OPENAI_API_KEY=sk-...  (optional, only needed for GPT models)
```

### Step 3 — Start the Backend
```bash
# Make sure you're in the backend/ folder with venv activated
uvicorn main:app --reload --port 8000
```
Backend runs at: http://localhost:8000
API docs at: http://localhost:8000/docs

### Step 4 — Set up the Frontend
Open a new terminal:
```bash
cd frontend
npm install
```

### Step 5 — Start the Frontend
```bash
npm start
```
Frontend runs at: http://localhost:3000

---

## 📖 Usage

1. Open http://localhost:3000
2. Enter a **Prompt** (required)
3. Optionally add **Context** and **Expected Output**
4. Select one or more models to compare
5. Click **Run Evaluation**
6. View scores, outputs, radar chart, and bar chart

---

## 🔑 API Keys

| Key                  | Where to get it                        | Required?                  |
|----------------------|----------------------------------------|----------------------------|
| ANTHROPIC_API_KEY    | https://console.anthropic.com          | ✅ Yes (also used as judge) |
| OPENAI_API_KEY       | https://platform.openai.com/api-keys   | Only for GPT models        |

---

## 📡 API Endpoints

| Method | Endpoint         | Description                          |
|--------|------------------|--------------------------------------|
| GET    | /                | Health check                         |
| GET    | /models          | List all supported models            |
| POST   | /evaluate        | Run evaluation on a single prompt    |
| POST   | /batch-evaluate  | Evaluate multiple prompts at once    |

### Example API call
```bash
curl -X POST http://localhost:8000/evaluate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Explain recursion in simple terms",
    "models": ["claude-sonnet-4-6", "gpt-4o-mini"],
    "expected_output": "A function that calls itself"
  }'
```

---

## 📁 Project Structure
```
llm-eval-pipeline/
├── backend/
│   ├── main.py           # FastAPI app + scoring logic
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── App.js        # Main React app
│   │   └── App.css       # Styles
│   ├── public/index.html
│   └── package.json
└── README.md
```
=======

>>>>>>> 6c3d3f360fcdfa35615a644913210eadfd70906c
