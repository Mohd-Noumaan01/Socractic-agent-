import asyncio
import json

import httpx
import pytest
from fastapi.testclient import TestClient
from google.genai import Client

import backend.app as app_module
import backend.agent as agent_module
from backend.teaching import grade


def payload(**changes):
    return {'messages': [{'role': 'user', 'content': 'Explain list indexes in simple words.'}],
        'difficulty': 'easy', 'topic': 'lists', 'learning_goal': 'Understand list indexing',
        'agent_mode': 'tools', **changes}


def call(name, args, *, signature=False):
    part = {'functionCall': {'name': name, 'args': args, 'id': 'call-' + name}}
    if signature:
        part['thoughtSignature'] = 'c2lnbmF0dXJl'
    return part


def finish(**changes):
    return call('finish_teaching', {'reply': 'The first item has position zero.', 'action': 'explain',
        'concept': 'List indexes', **changes})


def reply(*parts, reason='STOP'):
    return httpx.Response(200, json={'candidates': [{'content': {'role': 'model', 'parts': parts}, 'finishReason': reason}]})


@pytest.fixture
def agent_client(monkeypatch):
    monkeypatch.setenv('TUTOR_MODE', 'live')
    monkeypatch.setenv('GEMINI_API_KEY', 'test-key')
    monkeypatch.setenv('GEMINI_MODEL', 'test-model')
    def create(handler):
        def sdk(**options):
            options['http_options'].httpx_async_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
            return Client(**options)
        monkeypatch.setattr(app_module, 'Client', sdk)
        return TestClient(app_module.create_app())
    return create


@pytest.mark.parametrize('difficulty', ['easy', 'medium', 'difficult'])
def test_lookup_result_is_returned_to_model_before_final_decision(agent_client, difficulty):
    seen = []
    def handler(request):
        data = json.loads(request.content)
        seen.append(data)
        instruction = data['systemInstruction']['parts'][0]['text']
        assert f'Current response level: {difficulty.title()}' in instruction
        assert 'Understand list indexing' in instruction
        names = {item['name'] for item in data['tools'][0]['functionDeclarations']}
        assert names == {'lookup_concept', 'finish_teaching'}
        assert data['toolConfig']['functionCallingConfig']['mode'] == 'ANY'
        if len(seen) == 1:
            return reply(call('lookup_concept', {'concept_id': 'lists-index'}, signature=True))
        assert data['contents'][-2]['parts'][0]['thoughtSignature'] == 'c2lnbmF0dXJl'
        response = data['contents'][-1]['parts'][0]['functionResponse']
        assert response['id'] == 'call-lookup_concept'
        assert response['name'] == 'lookup_concept'
        assert response['response']['result']['id'] == 'lists-index'
        assert 'Index 0' in response['response']['result']['explanation']
        return reply(finish())
    with agent_client(handler) as client:
        response = client.post('/api/chat', json=payload(difficulty=difficulty))
    assert response.status_code == 200, response.text
    result = response.json()
    assert result['run'] == {'model_calls': 2, 'tool_calls': 2,
        'tools_used': ['lookup_concept', 'finish_teaching'], 'stop_reason': 'completed'}
    assert result['agent']['goal'] == 'Understand list indexing'
    assert result['progress_events'] == []


def test_select_check_requires_explicit_student_request_and_returns_no_key(agent_client):
    seen = []
    def handler(request):
        data = json.loads(request.content); seen.append(data)
        if len(seen) == 1:
            return reply(call('select_check', {'concept_id': 'lists-update'}))
        selected = data['contents'][-1]['parts'][0]['functionResponse']['response']['result']
        assert 'answer' not in selected and 'correctFeedback' not in selected
        return reply(finish(action='offer_check'))
    with agent_client(handler) as client:
        result = client.post('/api/chat', json=payload(practice={'intent': 'select', 'avoid_ids': ['lists-index']})).json()
    assert result['check']['id'] == 'lists-update'
    assert result['progress_events'] == []


@pytest.mark.parametrize('choice,correct', [('a', False), ('c', True)])
def test_grading_and_progress_use_exact_student_choice_then_feed_results_back(agent_client, choice, correct):
    seen = []
    def handler(request):
        data = json.loads(request.content); seen.append(data)
        if len(seen) == 1:
            return reply(call('grade_check', {'check_id': 'lists-index', 'choice_id': choice}))
        tool = data['contents'][-1]['parts'][0]['functionResponse']
        if len(seen) == 2:
            assert tool['name'] == 'grade_check'
            assert tool['response']['result']['correct'] is correct
            return reply(call('record_progress', {'check_id': 'lists-index'}))
        assert tool['name'] == 'record_progress'
        assert tool['response']['result']['evidence']['correct'] is correct
        return reply(finish())
    with agent_client(handler) as client:
        response = client.post('/api/chat', json=payload(practice={'intent': 'submit', 'check_id': 'lists-index', 'choice_id': choice}))
    assert response.status_code == 200, response.text
    result = response.json()
    assert result['assessment_result'] == grade('lists-index', choice)
    assert result['progress_events'] == [{'check_id': 'lists-index', 'choice_id': choice, 'topic': 'lists', 'correct': correct}]
    assert result['teaching']['stage'] == ('confirmation' if correct else 'clarification')
    assert len(seen) == 3


@pytest.mark.parametrize('bad_call', [
    call('run_python', {'code': 'print(1)'}),
    call('lookup_concept', {'concept_id': '../../.env'}),
    call('lookup_concept', {'concept_id': 'lists-index', 'path': '.env'}),
    call('lookup_concept', {'concept_id': 42}),
    call('select_check', {'concept_id': 'lists-index'}),
    call('grade_check', {'check_id': 'lists-index', 'choice_id': 'c'}),
    call('record_progress', {'check_id': 'lists-index', 'correct': True}),
    finish(action='execute'),
    finish(reply=' '),
])
def test_invalid_or_unconsented_tools_fail_safely(agent_client, bad_call):
    calls = []
    def handler(request):
        calls.append(request)
        return reply(bad_call)
    with agent_client(handler) as client:
        response = client.post('/api/chat', json=payload())
    assert response.status_code == 502, response.text
    assert response.json()['error']['code'] == 'invalid_tool'
    assert 'progress_events' not in response.json()
    assert len(calls) == 1
    assert '.env' not in response.text


@pytest.mark.parametrize('first', [
    call('grade_check', {'check_id': 'lists-index', 'choice_id': 'c'}),
    call('record_progress', {'check_id': 'lists-index'}),
    finish(),
])
def test_model_cannot_replace_answer_skip_grading_or_skip_evidence(agent_client, first):
    with agent_client(lambda request: reply(first)) as client:
        response = client.post('/api/chat', json=payload(practice={'intent': 'submit', 'check_id': 'lists-index', 'choice_id': 'a'}))
    assert response.status_code == 502
    assert response.json()['error']['code'] == 'invalid_tool'


def test_failure_after_staging_progress_returns_no_progress(agent_client):
    steps = [reply(call('grade_check', {'check_id': 'lists-index', 'choice_id': 'c'})),
             reply(call('record_progress', {'check_id': 'lists-index'})),
             httpx.Response(429, json={'error': {'message': 'private diagnostic'}})]
    with agent_client(lambda request: steps.pop(0)) as client:
        response = client.post('/api/chat', json=payload(practice={'intent': 'submit', 'check_id': 'lists-index', 'choice_id': 'c'}))
    assert response.status_code == 502
    assert response.json()['error']['code'] == 'rate_limited'
    assert 'progress_events' not in response.json() and 'private' not in response.text
    assert not steps


def test_repeated_tool_is_stopped_without_another_model_request(agent_client):
    calls = []
    def handler(request):
        calls.append(request)
        return reply(call('lookup_concept', {'concept_id': 'lists-index'}))
    with agent_client(handler) as client:
        response = client.post('/api/chat', json=payload())
    assert response.status_code == 502
    assert response.json()['error']['code'] == 'agent_limit'
    assert len(calls) == 2


def test_model_call_budget_stops_even_with_distinct_valid_calls(agent_client):
    concepts = iter(['loops-stop', 'lists-index', 'strings-length', 'functions-input'])
    calls = []
    def handler(request):
        calls.append(request)
        return reply(call('lookup_concept', {'concept_id': next(concepts)}))
    with agent_client(handler) as client:
        response = client.post('/api/chat', json=payload())
    assert response.json()['error']['code'] == 'agent_limit'
    assert len(calls) == 4


def test_tool_budget_checks_entire_batch_before_execution(agent_client):
    parts = [call('lookup_concept', {'concept_id': 'lists-index'})] * 7
    with agent_client(lambda request: reply(*parts)) as client:
        response = client.post('/api/chat', json=payload())
    assert response.json()['error']['code'] == 'agent_limit'


def test_wall_clock_timeout_cancels_pending_provider_request(agent_client, monkeypatch):
    monkeypatch.setattr(agent_module, 'TURN_SECONDS', .02)
    cancelled = []
    async def slow(request):
        try:
            await asyncio.sleep(1)
            return reply(finish())
        finally:
            cancelled.append(True)
    with agent_client(slow) as client:
        response = client.post('/api/chat', json=payload())
    assert response.json()['error']['code'] == 'agent_timeout'
    assert cancelled == [True]


@pytest.mark.parametrize('changes', [
    {'learning_goal': None}, {'agent_mode': 'unexpected'},
    {'practice': {'intent': 'submit', 'check_id': 'strings-length', 'choice_id': 'c'}},
    {'practice': {'intent': 'select', 'avoid_ids': ['strings-length']}},
    {'practice': {'intent': 'submit', 'check_id': 'lists-index', 'choice_id': 'a', 'correct': True}},
    {'messages': [{'role': 'user', 'content': 'x' * 48001}]},
])
def test_invalid_practice_context_is_rejected_before_model(agent_client, changes):
    with agent_client(lambda request: pytest.fail('Invalid input must not reach Gemini')) as client:
        response = client.post('/api/chat', json=payload(**changes))
    assert response.status_code == 422


def test_scripted_uses_same_tools_and_labels_zero_model_calls(monkeypatch):
    monkeypatch.setenv('TUTOR_MODE', 'scripted')
    with TestClient(app_module.create_app()) as client:
        selected = client.post('/api/chat', json=payload(practice={'intent': 'select'})).json()
        graded = client.post('/api/chat', json=payload(practice={'intent': 'submit', 'check_id': selected['check']['id'], 'choice_id': 'c'})).json()
    assert selected['agent']['source'] == 'scripted'
    assert selected['run']['model_calls'] == 0
    assert graded['run']['tools_used'] == ['grade_check', 'record_progress', 'finish_teaching']
    assert len(graded['progress_events']) == 1
