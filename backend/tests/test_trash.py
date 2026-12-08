import json
from datetime import datetime, timedelta, timezone
import pytest
from ddg_common import models
from ddg_common.trash import purge_expired_trash
from test_lambdas_batch1 import stores, owner_environment, invoke, load_domain, event
from test_lambdas_batch2 import DomainClient
from test_ddg import draft


def expire(repo, owner, resume_id):
    current = repo.get(owner, 'RESUME#' + resume_id)
    deleted = datetime.now(timezone.utc) - timedelta(days=21)
    return repo.put(owner, 'RESUME#' + resume_id, {**current, 'deletedAt': deleted.isoformat(),
        'purgeAt': (deleted + timedelta(days=20)).isoformat()}, prior=current)


def test_trash_optional_schema_and_exact_recovery_window():
    stamp = datetime.now(timezone.utc)
    record = {'id': 'r', **draft(), 'createdAt': stamp, 'updatedAt': stamp, 'version': 1}
    assert 'deletedAt' not in models.serialize(models.Resume(**record))
    for extra in ({'deletedAt': stamp}, {'deletedAt': stamp, 'purgeAt': stamp + timedelta(days=19)}):
        with pytest.raises(ValueError): models.Resume(**record, **extra)
    with pytest.raises(ValueError): models.Draft(**draft(), deletedAt=stamp)


def test_master_trash_restores_exact_files_links_archive_and_conditional_version(stores):
    import hashlib
    client = DomainClient(*stores)
    assert client.post('/api/resumes', json={'id': 'm', **draft(), 'archived': True}).status_code == 201
    assert client.post('/api/resumes', json={'id': 'b', **draft(), 'masterId': 'm'}).status_code == 201
    payload = b'%PDF-1.7\noriginal exact bytes'
    root = '/api/resumes/m'
    pending = client.post(root + '/originals', json={'id': 'f', 'filename': 'source.pdf', 'mime': 'application/pdf',
        'size': len(payload), 'checksum': hashlib.sha256(payload).hexdigest()}).json()
    assert client.put(pending['upload']['url'], content=payload).status_code == 204
    assert client.post(root + '/originals/f/complete').status_code == 200
    trashed = client.post(root + '/trash', json={'version': 1})
    assert trashed.status_code == 200
    record = trashed.json()
    assert datetime.fromisoformat(record['purgeAt']) - datetime.fromisoformat(record['deletedAt']) == timedelta(days=20)
    assert client.post(root + '/trash', json={'version': 1}).status_code == 409
    assert client.put(root, json={'version': 2, 'draft': draft()}).status_code == 409
    assert client.get('/api/resumes/b').json()['masterId'] == 'm'
    assert client.post('/api/resumes', json={'id': 'bad', **draft(), 'masterId': 'm'}).status_code == 409
    restored = client.post(root + '/restore-trash', json={'version': 2}).json()
    assert restored['archived'] and 'deletedAt' not in restored and restored['version'] == 3
    assert client.get(client.get(root + '/originals/f/download').json()['url']).content == payload
    backup = client.get('/api/backup/resumes').json()['items']
    assert len(backup) == 2


def test_expiry_cascade_detaches_surviving_branches_and_preserves_other_owner(stores):
    repo, files = stores
    client = DomainClient(repo, files)
    client.post('/api/resumes', json={'id': 'm', **draft()})
    client.post('/api/resumes', json={'id': 'b', **draft(), 'masterId': 'm'})
    repo.put('other', 'RESUME#m', {**repo.get('workspace', 'RESUME#m')})
    repo.put('workspace', 'ORIGINAL#m#f', {'id': 'f', 'resumeId': 'm', 'kind': 'original', 'mime': 'application/pdf'})
    files.objects['users/workspace/originals/m/f.pdf'] = b'bytes'
    expire(repo, 'workspace', 'm')
    assert client.post('/api/resumes/m/restore-trash', json={'version': 1}).status_code == 409
    assert client.get('/api/resumes').status_code == 200
    assert repo.get('workspace', 'RESUME#m') is None
    assert repo.get('workspace', 'ORIGINAL#m#f') is None
    assert repo.get('workspace', 'RESUME#b')['masterId'] is None
    assert repo.get('other', 'RESUME#m') is not None
    assert not files.objects


def test_immediate_master_delete_needs_detach_and_empty_trash_needs_confirmation(stores):
    client = DomainClient(*stores)
    client.post('/api/resumes', json={'id': 'm', **draft()})
    client.post('/api/resumes', json={'id': 'b', **draft(), 'masterId': 'm'})
    assert client.delete('/api/resumes/m?permanent=true&cascade=true').status_code == 409
    assert client.delete('/api/resumes/m?permanent=true&cascade=true&detachBranches=true').status_code == 204
    assert client.get('/api/resumes/b').json()['masterId'] is None
    client.post('/api/resumes/b/trash', json={'version': 2})
    assert client.delete('/api/resumes/trash').status_code == 409
    assert client.delete('/api/resumes/trash?confirmed=true').json() == {'purged': 1}
    assert client.get('/api/resumes').json()['items'] == []


def test_purge_outage_retries_and_cleans_late_presigned_upload(stores, monkeypatch):
    repo, files = stores
    client = DomainClient(repo, files)
    client.post('/api/resumes', json={'id': 'm', **draft()})
    record = {'id': 'f', 'resumeId': 'm', 'kind': 'original', 'mime': 'application/pdf'}
    repo.put('workspace', 'ORIGINAL#m#f', record)
    key = 'users/workspace/originals/m/f.pdf'; files.objects[key] = b'file'
    expire(repo, 'workspace', 'm')
    remove = files.delete
    monkeypatch.setattr(files, 'delete', lambda _: (_ for _ in ()).throw(RuntimeError('outage')))
    assert client.get('/api/resumes').status_code == 500
    assert repo.get('workspace', 'RESUME#m')['_purging']
    assert client.post('/api/resumes/m/restore-trash', json={'version': 2}).status_code == 409
    monkeypatch.setattr(files, 'delete', remove)
    assert client.get('/api/resumes').json()['items'] == []
    files.objects[key] = b'late upload'
    journal = repo.get('workspace', 'PURGE#m')
    repo.put('workspace', 'PURGE#m', {**journal, 'retryAfter': (datetime.now(timezone.utc) - timedelta(seconds=1)).isoformat()}, prior=journal)
    client.get('/api/resumes')
    assert key not in files.objects and repo.get('workspace', 'PURGE#m') is None


def test_daily_schedule_is_scoped_and_cleans_registered_workspaces(stores, monkeypatch):
    repo, files = stores
    client = DomainClient(repo, files)
    client.post('/api/resumes', json={'id': 'm', **draft()})
    expire(repo, 'workspace', 'm')
    tenant = 'tenant-11111111-1111-4111-8111-111111111111'
    repo.put(tenant, 'RESUME#m', {**repo.get('workspace', 'RESUME#m')})
    repo.register_owner(tenant)
    arn = 'arn:aws:events:ap-south-1:123456789012:rule/ddg-trash-test'
    monkeypatch.setenv('DDG_TRASH_RULE_ARN', arn)
    scheduled = {'source': 'aws.events', 'detail-type': 'Scheduled Event', 'resources': [arn]}
    domain = load_domain('backup-maintenance')
    assert domain.lambda_handler({**scheduled, 'resources': ['wrong']}, None)['statusCode'] == 400
    assert domain.lambda_handler(scheduled, None)['purged'] == 2
    assert repo.get(tenant, 'RESUME#m') is None and repo.get('workspace', 'RESUME#m') is None


def test_many_attachment_cleanup_intents_are_bounded_and_all_keys_survive(stores):
    from ddg_common.trash import permanent_delete
    from ddg_common.storage import iterate
    repo, files = stores
    DomainClient(repo, files).post('/api/resumes', json={'id': 'm', **draft()})
    for index in range(260):
        identifier = str(index)
        repo.put('workspace', 'EXPORT#m#' + identifier, {'id': identifier, 'resumeId': 'm'})
        files.objects['users/workspace/exports/m/' + identifier + '.pdf'] = b'file'
    permanent_delete(repo, 'workspace', 'm', cascade=True)
    journals = list(iterate(repo, 'workspace', 'PURGE#'))
    assert len(journals) == 3 and max(len(j['keys']) for j in journals) <= 128
    assert len({key for j in journals for key in j['keys']}) == 260
    assert not files.objects and repo.get('workspace', 'RESUME#m') is None
