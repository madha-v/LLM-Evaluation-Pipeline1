import os
import json
import re
import asyncio
import anthropic
from typing import List, Optional, Dict

EVAL_PROMPT = """You are an expert LLM evaluator. Score the following model response on a scale of 1-10 for each criterion.

ORIGINAL PROMPT:
{prompt}

MODEL RESPONSE:
{response}

{reference_section}

CRITERIA TO EVALUATE:
{criteria_list}

Return ONLY a valid JSON object with each criterion as a key and a float score (1.0-10.0) as the value.
Example: {{"accuracy": 8.5, "relevance": 9.0, "tone": 7.5, "clarity": 8.0}}

Scoring guidelines:
- accuracy: Is the information factually correct and complete?
- relevance: Does the response directly address the prompt?
- tone: Is the tone appropriate, helpful, and professional?
- clarity: Is the response clear, well-structured, and easy to understand?
- conciseness: Is the response appropriately concise without omitting key info?
- creativity: Does the response show creative thinking where appropriate?

Return ONLY the JSON object, no explanation."""


async def evaluate_response(
    prompt: str,
    response: str,
    reference: Optional[str],
    criteria: List[str],
    model_name: str
) -> Dict[str, float]:
    if not response or not response.strip():
        return {c: 0.0 for c in criteria}

    reference_section = ""
    if reference:
        reference_section = f"\nREFERENCE ANSWER (for accuracy comparison):\n{reference}\n"

    criteria_list = "\n".join([f"- {c}" for c in criteria])

    eval_prompt = EVAL_PROMPT.format(
        prompt=prompt,
        response=response[:3000],
        reference_section=reference_section,
        criteria_list=criteria_list
    )

    loop = asyncio.get_event_loop()

    def _call():
        client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
        msg = client.messages.create(
            model="claude-haiku-4-5-20251001",
            max_tokens=256,
            messages=[{"role": "user", "content": eval_prompt}]
        )
        return msg.content[0].text

    try:
        raw = await loop.run_in_executor(None, _call)
        # Extract JSON
        match = re.search(r'\{[^{}]+\}', raw, re.DOTALL)
        if match:
            scores = json.loads(match.group())
            # Ensure all criteria present and clamp to 1-10
            result = {}
            for c in criteria:
                val = float(scores.get(c, 5.0))
                result[c] = max(1.0, min(10.0, val))
            return result
        else:
            return {c: 5.0 for c in criteria}
    except Exception as e:
        print(f"Evaluator error: {e}")
        return {c: 5.0 for c in criteria}
