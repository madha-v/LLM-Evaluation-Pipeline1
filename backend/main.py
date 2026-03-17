from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import anthropic
import openai
import time
import re
import os
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="LLM Evaluation Pipeline", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class EvalRequest(BaseModel):
    prompt: str
    models: List[str]
    expected_output: Optional[str] = None
    context: Optional[str] = None

class ModelResult(BaseModel):
    model: str
    provider: str
    output: str
    latency_ms: float
    token_count: int
    scores: dict
    error: Optional[str] = None

class EvalResponse(BaseModel):
    prompt: str
    results: List[ModelResult]
    winner: Optional[str] = None

def call_anthropic(model: str, prompt: str, context: str = ""):
    client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
    messages = []
    if context:
        messages.append({"role": "user", "content": f"Context: {context}\n\n{prompt}"})
    else:
        messages.append({"role": "user", "content": prompt})
    start = time.time()
    response = client.messages.create(model=model, max_tokens=1024, messages=messages)
    latency = (time.time() - start) * 1000
    text = response.content[0].text
    tokens = response.usage.input_tokens + response.usage.output_tokens
    return text, latency, tokens

def call_openai(model: str, prompt: str, context: str = ""):
    client = openai.OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
    content = f"Context: {context}\n\n{prompt}" if context else prompt
    start = time.time()
    response = client.chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": content}],
        max_tokens=1024
    )
    latency = (time.time() - start) * 1000
    text = response.choices[0].message.content
    tokens = response.usage.total_tokens
    return text, latency, tokens

def score_with_claude(output: str, prompt: str, expected: str = "") -> dict:
    client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
    judge_prompt = f"""You are an expert LLM evaluator. Score the following AI response on three dimensions.

ORIGINAL PROMPT:
{prompt}

AI RESPONSE:
{output}

{"EXPECTED/REFERENCE OUTPUT:" + expected if expected else ""}

Score each dimension from 0 to 10 and provide a brief reason.

Respond ONLY in this exact format:
ACCURACY: <score>/10 | <reason>
RELEVANCE: <score>/10 | <reason>
TONE: <score>/10 | <reason>
OVERALL: <score>/10 | <summary>"""

    response = client.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=512,
        messages=[{"role": "user", "content": judge_prompt}]
    )
    raw = response.content[0].text
    scores = {}
    for line in raw.strip().split("\n"):
        match = re.match(r"(\w+):\s*(\d+(?:\.\d+)?)/10\s*\|\s*(.+)", line)
        if match:
            key = match.group(1).lower()
            scores[key] = {"score": float(match.group(2)), "reason": match.group(3).strip()}
    for key in ["accuracy", "relevance", "tone", "overall"]:
        if key not in scores:
            scores[key] = {"score": 5.0, "reason": "Could not parse score"}
    return scores

SUPPORTED_MODELS = {
    "claude-opus-4-6": "anthropic",
    "claude-sonnet-4-6": "anthropic",
    "claude-haiku-4-5-20251001": "anthropic",
    "gpt-4o": "openai",
    "gpt-4o-mini": "openai",
    "gpt-3.5-turbo": "openai",
}

@app.get("/")
def root():
    return {"message": "LLM Evaluation Pipeline API", "version": "1.0.0"}

@app.get("/models")
def get_models():
    return {"models": [{"id": k, "provider": v} for k, v in SUPPORTED_MODELS.items()]}

@app.post("/evaluate", response_model=EvalResponse)
def evaluate(req: EvalRequest):
    results = []
    for model_id in req.models:
        if model_id not in SUPPORTED_MODELS:
            results.append(ModelResult(
                model=model_id, provider="unknown", output="", latency_ms=0,
                token_count=0, scores={}, error=f"Model '{model_id}' not supported."
            ))
            continue
        provider = SUPPORTED_MODELS[model_id]
        try:
            if provider == "anthropic":
                if not os.getenv("ANTHROPIC_API_KEY"):
                    raise ValueError("ANTHROPIC_API_KEY not set")
                output, latency, tokens = call_anthropic(model_id, req.prompt, req.context or "")
            elif provider == "openai":
                if not os.getenv("OPENAI_API_KEY"):
                    raise ValueError("OPENAI_API_KEY not set")
                output, latency, tokens = call_openai(model_id, req.prompt, req.context or "")
            else:
                raise ValueError(f"Unknown provider: {provider}")
            scores = score_with_claude(output, req.prompt, req.expected_output or "")
            results.append(ModelResult(
                model=model_id, provider=provider, output=output,
                latency_ms=round(latency, 2), token_count=tokens, scores=scores
            ))
        except Exception as e:
            results.append(ModelResult(
                model=model_id, provider=provider, output="", latency_ms=0,
                token_count=0, scores={}, error=str(e)
            ))
    winner = None
    best_score = -1
    for r in results:
        if r.scores and "overall" in r.scores:
            s = r.scores["overall"]["score"]
            if s > best_score:
                best_score = s
                winner = r.model
    return EvalResponse(prompt=req.prompt, results=results, winner=winner)

@app.post("/batch-evaluate")
def batch_evaluate(requests: List[EvalRequest]):
    return [evaluate(req) for req in requests]
