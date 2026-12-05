"""Allowlisted tools with request-local state; progress is committed only by the client on success."""

import json
from functools import cache
from pathlib import Path
from typing import Annotated, Literal

from google.genai import types
from pydantic import BaseModel, ConfigDict, Field

from backend.decisions import TeachingDecision
from backend.provider import TutorUnavailableError
from backend.teaching import checks, find_check, grade, public_checks

ConceptId = Literal['loops-stop', 'loops-repeat', 'lists-index', 'lists-update',
                    'strings-transform', 'strings-length', 'functions-return', 'functions-input']


class StrictArgs(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True)


class ConceptArgs(StrictArgs):
    concept_id: ConceptId


class GradeArgs(StrictArgs):
    check_id: ConceptId
    choice_id: Literal['a', 'b', 'c']


class ProgressArgs(StrictArgs):
    check_id: ConceptId


class SelectPractice(StrictArgs):
    intent: Literal['select']
    avoid_ids: list[ConceptId] = Field(default_factory=list, max_length=8)


class SubmitPractice(GradeArgs):
    intent: Literal['submit']


Practice = Annotated[SelectPractice | SubmitPractice, Field(discriminator='intent')]


@cache
def concepts():
    items = json.loads((Path(__file__).resolve().parents[1] / 'demo/concepts.json').read_text(encoding='utf-8'))
    catalog = {item['id']: item for item in checks()}
    if not isinstance(items, list) or len(items) != len(catalog) or {item['id'] for item in items} != set(catalog):
        raise ValueError('Lesson concepts must match the curated check catalog.')
    if any(not isinstance(item.get(key), str) or not item[key].strip() for item in items
           for key in ('explanation', 'code', 'misconception')):
        raise ValueError('Lesson content is incomplete.')
    return {item['id']: {**item, 'topic': catalog[item['id']]['topic'], 'concept': catalog[item['id']]['concept']} for item in items}


def tool_failure(code='invalid_tool'):
    messages = {
        'invalid_tool': 'The tutor requested an invalid teaching operation. Please retry.',
        'agent_limit': 'The tutor reached its step limit before finishing. Please retry or narrow your question.',
        'agent_timeout': 'The tutor took too long to finish its teaching steps. Please retry.',
    }
    return TutorUnavailableError('Bounded agent operation failed', code=code, public_message=messages[code])


TOOL_SPECS = {
    'lookup_concept': (ConceptArgs, 'Retrieve trusted Python lesson notes and an example for a catalog concept.'),
    'select_check': (ConceptArgs, 'Select one permitted optional check after the student explicitly opens a check. Returns its prompt and choices, never the answer key.'),
    'grade_check': (GradeArgs, 'Grade exactly the submitted check and choice against the curated answer key. Never invent a student answer.'),
    'record_progress': (ProgressArgs, 'Stage the current graded check as practice evidence. Requires grade_check first. No mastery or arbitrary scores can be supplied.'),
    'finish_teaching': (TeachingDecision, 'Finish this turn with a reply, teaching action and concept. Call alone, after any required check selection or grading and progress recording.'),
}


class TeachingTools:
    def __init__(self, topic, practice=None):
        self.topic = topic
        self.practice = practice
        self.selected = None
        self.graded = None
        self.events = []
        self.used = []
        self.seen = set()
        self.allowed = {'lookup_concept', 'finish_teaching'}
        if practice and practice['intent'] == 'select':
            self.allowed.add('select_check')
        if practice and practice['intent'] == 'submit':
            self.allowed.update({'grade_check', 'record_progress'})
        candidates = public_checks(topic)
        avoid = practice.get('avoid_ids', []) if practice and practice['intent'] == 'select' else []
        self.candidates = [item for item in candidates if item['id'] not in avoid] or candidates

    def declarations(self):
        return [types.Tool(function_declarations=[types.FunctionDeclaration(
            name=name, description=TOOL_SPECS[name][1], parameters_json_schema=TOOL_SPECS[name][0].model_json_schema(),
        ) for name in TOOL_SPECS if name in self.allowed])]

    def validate(self, name, args):
        if name not in self.allowed:
            raise tool_failure()
        parsed = TOOL_SPECS[name][0].model_validate(args)
        key = json.dumps([name, parsed.model_dump()], sort_keys=True)
        if key in self.seen:
            raise tool_failure('agent_limit')
        return parsed, key

    def execute(self, name, args):
        parsed, key = self.validate(name, args)
        self.seen.add(key)
        self.used.append(name)
        if name == 'lookup_concept':
            return concepts()[parsed.concept_id]
        if name == 'select_check':
            if self.selected or parsed.concept_id not in {item['id'] for item in self.candidates}:
                raise tool_failure()
            self.selected = next(item for item in self.candidates if item['id'] == parsed.concept_id)
            return self.selected
        if name == 'grade_check':
            if self.graded or (parsed.check_id, parsed.choice_id) != (self.practice['check_id'], self.practice['choice_id']):
                raise tool_failure()
            self.graded = grade(parsed.check_id, parsed.choice_id)
            return self.graded
        if name == 'record_progress':
            if not self.graded or parsed.check_id != self.graded['check_id'] or self.events:
                raise tool_failure()
            event = {key: self.graded[key] for key in ('check_id', 'choice_id', 'correct', 'topic')}
            self.events.append(event)
            return {'staged': True, 'evidence': event, 'scope': 'one submitted practice check; not topic mastery'}
        if self.practice:
            if self.practice['intent'] == 'select' and (not self.selected or parsed.action != 'offer_check'):
                raise tool_failure()
            if self.practice['intent'] == 'submit' and (not self.graded or not self.events):
                raise tool_failure()
        return parsed
