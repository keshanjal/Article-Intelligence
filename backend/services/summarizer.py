import os
from dotenv import load_dotenv
from groq import AsyncGroq
from schemas import SummaryOutput

load_dotenv()

client = AsyncGroq(api_key=os.getenv("GROQ_API_KEY"))

# Strict Mode supported models: openai/gpt-oss-20b, openai/gpt-oss-120b, qwen/qwen3.8-27b
SUMMARY_MODEL = os.getenv("GROQ_SUMMARY_MODEL", "openai/gpt-oss-20b")
CHAT_MODEL = os.getenv("GROQ_CHAT_MODEL", "openai/gpt-oss-20b")


def _enforce_strict_json_schema(schema: dict) -> dict:
    """Recursively ensure every object node meets Groq Strict Mode constraints."""
    if isinstance(schema, dict):
        if schema.get("type") == "object" and "properties" in schema:
            schema["additionalProperties"] = False
            schema["required"] = list(schema["properties"].keys())
        for value in schema.values():
            _enforce_strict_json_schema(value)
    elif isinstance(schema, list):
        for item in schema:
            _enforce_strict_json_schema(item)
    return schema


SUMMARY_JSON_SCHEMA = _enforce_strict_json_schema(SummaryOutput.model_json_schema())


class SummarizerService:
    @staticmethod
    async def process_summary(
        text: str,
        target_language: str = "English",
        length_format: str = "Short",
        reading_level: str = "General Public",
    ) -> str:
        length_rules = {
            "Short": "Keep the summary concise (1-2 short paragraphs or 4-5 tight bullet points).",
            "Detailed": "Provide a thorough, multi-section Markdown breakdown covering all main arguments and evidence.",
            "Key points": "Format the summary exclusively as crisp, high-signal Markdown bullet points.",
        }
        level_rules = {
            "Elementary": "Use simple everyday language and short sentences easy for a young student to grasp.",
            "General Public": "Use clear, accessible journalistic prose without unnecessary jargon.",
            "Academic": "Use precise analytical terminology suitable for researchers and domain specialists.",
        }

        system_prompt = (
            "You are Article Intelligence, an accurate multilingual analytical engine. "
            "Base every statement strictly on the provided source text—never invent facts, numbers, or claims. "
            f"Write ALL output fields (summary, sentiment, tone, and key_terms) in {target_language}. "
            f"{length_rules.get(length_format, length_rules['Short'])} "
            f"{level_rules.get(reading_level, level_rules['General Public'])}"
        )

        response = await client.chat.completions.create(
            model=SUMMARY_MODEL,
            temperature=0.2,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Analyze and summarize the following text:\n\n{text}"},
            ],
            response_format={
                "type": "json_schema",
                "json_schema": {
                    "name": "article_intelligence_summary",
                    "strict": True,
                    "schema": SUMMARY_JSON_SCHEMA,
                },
            },
        )

        raw_content = response.choices[0].message.content
        validated = SummaryOutput.model_validate_json(raw_content)
        return validated.model_dump_json()

    @staticmethod
    async def chat_with_article(
        article_text: str,
        question: str,
        target_language: str = "English",
    ) -> str:
        system_prompt = (
            "You are a grounded document Q&A assistant. "
            "Answer the user's question using ONLY facts explicitly present in the provided article. "
            "If the article does not contain the answer, clearly state that the information is not stated in the source text. "
            f"Respond in {target_language} using clean Markdown."
        )

        response = await client.chat.completions.create(
            model=CHAT_MODEL,
            temperature=0.2,
            messages=[
                {"role": "system", "content": system_prompt},
                {
                    "role": "user",
                    "content": f"Article:\n{article_text}\n\nQuestion: {question}",
                },
            ],
        )
        return response.choices[0].message.content.strip()