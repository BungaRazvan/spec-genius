"""Calls to AI providers. Each returns the model's reply as parsed JSON."""

import json
from typing import Any, Dict

import anthropic
import openai
from django.conf import settings

from accounts.models import AIProvider
from accounts.secret_box import SecretUnreadable, open_sealed

TIMEOUT_SECONDS = 90
MAX_OUTPUT_TOKENS = 16_000
DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-6"
# These take an effort level and can fall back to another model on a refusal.
_CURRENT_CLAUDE = (
    "claude-opus-5-6",
    "claude-opus-5-5",
    "claude-opus-5",
    "claude-sonnet-5-6",
    "claude-sonnet-5-5",
    "claude-fable-5-2",
    "claude-fable-5-1",
)


class AIError(Exception):
    """A message that is safe to show to the workspace."""


def is_available(kind: str) -> bool:
    return kind != AIProvider.Kind.OLLAMA or bool(settings.OLLAMA_BASE_URL)


def _key(config: AIProvider) -> str:
    try:
        return open_sealed(config.sealed_key)
    except SecretUnreadable as exc:
        raise AIError("The stored API key can no longer be read. Add it again.") from exc


def _anthropic_client(api_key: str):
    # base_url is fixed so that server environment variables cannot redirect keys.
    return anthropic.Anthropic(
        api_key=api_key,
        base_url="https://api.anthropic.com",
        timeout=TIMEOUT_SECONDS,
        max_retries=1,
    )


def _openai_client(kind: str, api_key: str):
    if kind == AIProvider.Kind.OLLAMA:
        if not settings.OLLAMA_BASE_URL:
            raise AIError("No local model server is set up.")

        return openai.OpenAI(
            api_key="ollama",
            base_url=settings.OLLAMA_BASE_URL,
            timeout=TIMEOUT_SECONDS,
            max_retries=0,
        )

    return openai.OpenAI(
        api_key=api_key,
        base_url="https://api.openai.com/v1",
        timeout=TIMEOUT_SECONDS,
        max_retries=1,
    )


def _explain(exc: Exception) -> AIError:
    """Provider errors in our own words; theirs can echo request details."""
    for sdk in (anthropic, openai):
        if isinstance(exc, (sdk.AuthenticationError, sdk.PermissionDeniedError)):
            return AIError("The provider rejected the API key.")
        if isinstance(exc, sdk.NotFoundError):
            return AIError("The provider does not know that model.")
        if isinstance(exc, sdk.RateLimitError):
            return AIError("The provider's rate limit or credit is used up.")
        if isinstance(exc, sdk.APITimeoutError):
            return AIError("The provider took too long to answer.")
        if isinstance(exc, sdk.APIConnectionError):
            return AIError("The provider could not be reached.")
        if isinstance(exc, sdk.APIStatusError):
            return AIError(f"The provider returned an error ({exc.status_code}).")

    return AIError("The provider request failed.")


def check_connection(kind: str, model: str, api_key: str) -> None:
    """Asks the provider about the model, which costs nothing."""
    try:
        if kind == AIProvider.Kind.ANTHROPIC:
            _anthropic_client(api_key).models.retrieve(model)
        else:
            _openai_client(kind, api_key).models.retrieve(model)
    except (anthropic.AnthropicError, openai.OpenAIError) as exc:
        raise _explain(exc) from exc


def _ask_claude(config: AIProvider, system: str, prompt: str, schema: dict) -> str:
    client = _anthropic_client(_key(config))
    request: Dict[str, Any] = {
        "model": config.model,
        "max_tokens": MAX_OUTPUT_TOKENS,
        "system": system,
        "messages": [{"role": "user", "content": prompt}],
        "output_config": {"format": {"type": "json_schema", "schema": schema}},
    }

    if config.model in _CURRENT_CLAUDE:
        request["output_config"]["effort"] = "low"
        response = client.beta.messages.create(
            betas=["server-side-fallback-2026-07-01"], fallbacks="default", **request
        )
    else:
        response = client.messages.create(**request)

    if response.stop_reason == "refusal":
        raise AIError("The model declined to generate this data.")

    if response.stop_reason != "end_turn":
        raise AIError("The model did not finish. Try fewer rows or fields.")

    return "".join(block.text for block in response.content if block.type == "text")


def _ask_openai(config: AIProvider, system: str, prompt: str, schema: dict) -> str:
    local = config.kind == AIProvider.Kind.OLLAMA
    client = _openai_client(config.kind, "" if local else _key(config))
    limit = "max_tokens" if local else "max_completion_tokens"
    response = client.chat.completions.create(
        model=config.model,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": prompt},
        ],
        response_format={
            "type": "json_schema",
            "json_schema": {"name": "rows", "strict": True, "schema": schema},
        },
        **{limit: MAX_OUTPUT_TOKENS},
    )
    choice = response.choices[0]

    if choice.finish_reason != "stop" or choice.message.refusal:
        raise AIError("The model did not finish or declined. Try fewer rows.")

    return choice.message.content or ""


def ask_for_json(config: AIProvider, system: str, prompt: str, schema: dict) -> Any:
    ask = _ask_claude if config.kind == AIProvider.Kind.ANTHROPIC else _ask_openai

    try:
        return json.loads(ask(config, system, prompt, schema))
    except (anthropic.AnthropicError, openai.OpenAIError) as exc:
        raise _explain(exc) from exc
    except (ValueError, IndexError) as exc:
        raise AIError("The model's answer could not be read.") from exc
