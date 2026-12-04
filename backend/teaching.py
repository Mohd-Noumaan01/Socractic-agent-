"""Rule-based teaching context and optional, curated understanding checks."""

import json
from functools import cache
from pathlib import Path
from typing import Literal

Topic = Literal["loops", "lists", "strings", "functions"]
Stage = Literal["introduction", "clarification", "hint", "understanding_check", "confirmation"]
STUCK = {"i'm stuck", "i am stuck", "i don't know", "give me a hint", "hint"}


def normalize(value):
    return " ".join(value.lower().replace("\u2019", "'").split()).rstrip(".!?")


@cache
def checks():
    items = json.loads((Path(__file__).resolve().parents[1] / "demo/checks.json").read_text(encoding="utf-8"))
    seen = set()
    for item in items:
        if item["id"] in seen or item["topic"] not in {"loops", "lists", "strings", "functions"}:
            raise ValueError("Invalid practice check configuration.")
        seen.add(item["id"])
        if item["answer"] not in {choice["id"] for choice in item["choices"]}:
            raise ValueError("Practice check answer is missing from its choices.")
    return items


def find_check(check_id):
    item = next((item for item in checks() if item["id"] == check_id), None)
    if item is None:
        raise ValueError("Unknown understanding check.")
    return item


def public_checks(topic):
    return [{key: item[key] for key in ("id", "topic", "concept", "prompt", "choices")}
            for item in checks() if item["topic"] == topic]


def grade(check_id, choice_id):
    item = find_check(check_id)
    if choice_id not in {choice["id"] for choice in item["choices"]}:
        raise ValueError("Choose one of the listed answers.")
    correct = choice_id == item["answer"]
    return {"check_id": item["id"], "topic": item["topic"], "concept": item["concept"],
            "choice_id": choice_id, "correct": correct,
            "feedback": item["correctFeedback"] if correct else item["incorrectFeedback"],
            "stage": "confirmation" if correct else "clarification"}


def teaching_state(messages, topic, assessment=None):
    text = normalize(messages[-1]["content"])
    result = grade(assessment["check_id"], assessment["choice_id"]) if assessment else None
    concept = next((item["id"] for item in checks() if item["topic"] == topic
                    and any(word in text for word in item["keywords"])), None)
    hints = sum(message["role"] == "user" and normalize(message["content"]) in STUCK for message in messages)
    if text in STUCK:
        stage = "hint"
    elif len(messages) == 1:
        stage = "introduction"
    elif result and result["correct"] and text in {"thanks", "thank you", "got it", "okay", "ok", "yes"}:
        stage = "confirmation"
    else:
        stage = "clarification"
    return {"topic": topic, "stage": stage, "hint_count": hints,
            "concept_id": concept or (result["check_id"] if result else None)}


def teaching_instruction(topic, state, assessment=None):
    goals = {
        "introduction": "Introduce the selected topic in clear language and ask one helpful guiding question.",
        "clarification": "Clarify the student's specific question or attempt; address the point of confusion without assuming mastery.",
        "hint": "Offer a more specific hint than earlier hints, then ask one small reasoning question.",
        "confirmation": "Acknowledge the successful practice check and explain the key idea briefly. Invite a next question.",
    }
    context = (f"\n\n## Selected topic: {topic.title()}\n"
               "Use this topic to resolve references such as 'this' or 'explain more'. "
               "It is a starting context, not a reason to reject other Python questions.\n"
               f"Teaching stage: {state['stage']}. Prior/requested hints: {state['hint_count']}.\n"
               + goals[state["stage"]]
               + "\nUnderstanding checks are optional and opened by the student. Do not automatically start a quiz. "
               "A stage label guides the next teaching action; it is not proof of student mastery.")
    if assessment:
        result = grade(assessment["check_id"], assessment["choice_id"])
        item = find_check(assessment["check_id"])
        choice = next(choice["label"] for choice in item["choices"] if choice["id"] == assessment["choice_id"])
        context += (f"\nMost recent optional check: {item['prompt']}\nStudent selected: {choice}\n"
                    f"Result: {'correct' if result['correct'] else 'needs review'}. {result['feedback']}")
    return context
