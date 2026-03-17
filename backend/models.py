import os
import anthropic
import asyncio
from typing import Optional

# Lazy clients
_anthropic_client = None
_openai_client = None

def get_anthropic():
    global _anthropic_client
    if _anthropic_client is None:
        _anthropic_client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
    return _anthropic_client

def get_openai():
    global _openai_client
    try:
        from openai import OpenAI
        if _openai_client is None:
            _openai_client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
        return _openai_client
    except ImportError:
        raise RuntimeError("openai package not installed")


async def run_model(model_id: str, prompt: str) -> str:
    loop = asyncio.get_event_loop()

    if model_id in ("claude-haiku", "claude-sonnet"):
        model_name = "claude-haiku-4-5-20251001" if model_id == "claude-haiku" else "claude-sonnet-4-6"
        def _call():
            client = get_anthropic()
            msg = client.messages.create(
                model=model_name,
                max_tokens=1024,
                messages=[{"role": "user", "content": prompt}]
            )
            return msg.content[0].text
        return await loop.run_in_executor(None, _call)

    elif model_id in ("gpt-3.5-turbo", "gpt-4o-mini"):
        def _call():
            client = get_openai()
            resp = client.chat.completions.create(
                model=model_id,
                messages=[{"role": "user", "content": prompt}],
                max_tokens=1024
            )
            return resp.choices[0].message.content
        return await loop.run_in_executor(None, _call)

    elif model_id == "gemini-flash":
        def _call():
            import google.generativeai as genai
            genai.configure(api_key=os.getenv("GOOGLE_API_KEY"))
            model = genai.GenerativeModel("gemini-1.5-flash")
            resp = model.generate_content(prompt)
            return resp.text
        return await loop.run_in_executor(None, _call)

    else:
        raise ValueError(f"Unknown model: {model_id}")
