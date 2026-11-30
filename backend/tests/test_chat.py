"""Provider and persistence boundaries of one Rapper chat turn."""
import sys
import unittest
from contextlib import nullcontext
from dataclasses import replace
from pathlib import Path
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.ai import generate_ai_reply
from app.config import load_settings


class ChatTests(unittest.TestCase):
    def setUp(self):
        self.settings = replace(load_settings(), openai_api_key="test")
        self.memory = Mock()
        previous = {"id": "m1", "timestamp": "2026-01-01", "role": "user", "content": "PostgreSQL"}
        self.memory.search_conversation.return_value = {"messages": [previous]}
        self.memory.query_conversation.return_value = {"messages": [previous]}
        memory = patch("app.ai.project_memory", return_value=nullcontext((self.memory, "")))
        self.open_memory = memory.start()
        self.addCleanup(memory.stop)
        provider = patch("app.ai._call_openai", return_value="Ответ")
        self.provider = provider.start()
        self.addCleanup(provider.stop)

    def ask(self):
        return generate_ai_reply(
            self.settings, "ChatGPT", "Как проверить модель?", project_id="board-a", session_id="chat-b",
            agent={"title": "ML Engineer", "body": "Учти горизонт прогноза"},
            skills=[{"title": "Validation", "body": "Проверь утечку"}],
            context_cards=[{"title": "План", "snippet": "данные до понедельника"}],
        )

    def test_context_and_raw_turn_have_distinct_contents(self):
        reply = self.ask()
        self.assertEqual(reply["memoryCount"], 1)
        self.open_memory.assert_called_once_with(self.settings, "board-a")
        self.memory.search_conversation.assert_called_once_with("Как проверить модель?", limit=4)
        _, instructions, messages = self.provider.call_args.args
        for fragment in ("Проверь утечку", "Учти горизонт прогноза", "данные до понедельника", "PostgreSQL"):
            self.assertIn(fragment, instructions)
        self.assertEqual(messages, [{"role": "user", "content": "Как проверить модель?"}])
        self.memory.add_conversation.assert_called_once_with(
            session_id="chat-b", messages=[*messages, {"role": "assistant", "content": "Ответ"}],
        )

    def test_failure_of_memory_does_not_replace_generation(self):
        self.memory.search_conversation.side_effect = ConnectionError()
        self.memory.add_conversation.side_effect = ConnectionError()
        reply = self.ask()
        self.assertEqual(reply["text"], "Ответ")
        self.assertIn("прочитать", reply["memoryNotice"])
        self.assertIn("сохранить", reply["memoryNotice"])

    def test_no_memory_write_after_provider_failure(self):
        self.provider.side_effect = TimeoutError()
        self.assertEqual(self.ask()["liveProvider"], "unavailable")
        self.memory.add_conversation.assert_not_called()
