"""Exercise the real Lambda boundary with colliding IDs in two private accounts."""
import json
import pytest
from ddg_common.auth import require_owner, AuthError
from ddg_common.operations import file_key
from test_lambdas_batch1 import event, load_domain, stores, owner_environment
from test_ddg import draft, sample_snapshot

SUB_A = '11111111-1111-4111-8111-111111111111'
SUB_B = '22222222-2222-4222-8222-222222222222'


def request(domain, sub, method='GET', path='/api/session', body=None):
    raw = event(method, path, body)
    raw['requestContext']['authorizer']['jwt']['claims']['sub'] = sub
    raw['rawQueryString'] = 'owner=workspace'
    result = domain.lambda_handler(raw, None)
    return result['statusCode'], json.loads(result['body']) if result['body'] else None


def test_workspace_subjects_are_validated_and_legacy_owner_is_preserved(owner_environment, monkeypatch):
    monkeypatch.setenv('DDG_MULTI_USER', 'true')
    assert require_owner(event()) == 'workspace'
    for sub in [SUB_A, SUB_B]:
        assert request(load_domain('session'), sub) == (200, {'owner': 'tenant-' + sub})
    for sub in ['workspace', '../workspace', '*', '', None, SUB_A + '/../../workspace']:
        assert request(load_domain('session'), sub)[0] == 403
    monkeypatch.setenv('DDG_MULTI_USER', 'false')
    assert request(load_domain('session'), SUB_A)[0] == 403


def test_colliding_resume_ids_are_private_across_all_domain_boundaries(stores, monkeypatch):
    monkeypatch.setenv('DDG_MULTI_USER', 'true')
    resumes = load_domain('resumes')
    assert request(resumes, 'sign-in-owner', 'POST', '/api/resumes', {'id': 'same', **draft()})[0] == 201
    assert request(resumes, SUB_A, 'GET', '/api/resumes/same')[0] == 404
    assert request(resumes, SUB_A, 'POST', '/api/resumes', {'id': 'same', **draft()})[0] == 201
    revisions = load_domain('revisions')
    assert request(revisions, SUB_A, 'POST', '/api/resumes/same/revisions',
                   {'id': 'version', 'name': 'Private revision', 'notes': '', 'snapshot': sample_snapshot()})[0] == 201
    assert request(revisions, SUB_B, 'GET', '/api/resumes/same/revisions/version')[0] == 404
    assert request(resumes, SUB_B, 'GET', '/api/resumes')[1]['items'] == []
    for domain, path in [('revisions', '/revisions'), ('originals', '/originals'), ('exports', '/exports')]:
        status, data = request(load_domain(domain), SUB_B, 'GET', '/api/resumes/same' + path)
        assert status == 404 or (status == 200 and data['items'] == [])
    # DELETE is intentionally idempotent when this tenant has no such record.
    assert request(resumes, SUB_B, 'DELETE', '/api/resumes/same')[0] == 204
    assert request(resumes, SUB_A, 'GET', '/api/resumes/same')[0] == 200
    assert request(resumes, 'sign-in-owner', 'GET', '/api/resumes/same')[0] == 200
    # Stored storageKey is never a source of bucket authority, including restores.
    metadata = {'id': 'f', 'resumeId': 'same', 'kind': 'original', 'mime': 'application/pdf',
                'storageKey': 'users/workspace/originals/same/f.pdf'}
    assert file_key('tenant-' + SUB_A, metadata) == 'users/tenant-' + SUB_A + '/originals/same/f.pdf'
    for domain, path in [('assets', '/api/assets'), ('presets-settings', '/api/presets')]:
        assert request(load_domain(domain), SUB_B, 'GET', path)[1]['items'] == []
    assert {owner for owner, _ in stores[0].data} == {'workspace', 'tenant-' + SUB_A}
