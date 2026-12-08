"""Recoverable trash and retryable, owner-scoped full-cascade cleanup."""
from datetime import datetime, timedelta, timezone
from . import http_utils as http
from .storage import Conflict, iterate, now
from .operations import file_key, file_record_key

TRASH_DAYS = 20


def permanent_delete(repo, owner, resume_id, *, cascade=False, detach=False):
    key = 'RESUME#' + resume_id
    record = repo.get(owner, key)
    if record is None:
        return
    children = [r for r in iterate(repo, owner, 'RESUME#') if r['masterId'] == resume_id]
    if children and not detach:
        raise Conflict('Confirm detaching associated branches before permanently deleting their master.')
    attachments = [r for prefix in ('EXPORT#', 'ORIGINAL#') for r in iterate(repo, owner, prefix + resume_id + '#')]
    revisions = list(iterate(repo, owner, 'REVISION#' + resume_id + '#'))
    if (attachments or revisions) and not cascade:
        raise Conflict('Confirm deletion of saved revisions, PDFs and original files.')
    if not record.get('_purging'):
        record = repo.put(owner, key, {**record, '_purging': True, 'version': record['version'] + 1}, prior=record)
    # Durable cleanup intent survives partial S3/Lambda failures and any still-valid
    # pre-signed upload. A later pass deletes these keys again after URL expiry.
    # Bound each intent item well below DynamoDB's item-size limit. Write every
    # chunk before deleting anything, so retries never lose a file's cleanup key.
    for offset in range(0, max(1, len(attachments)), 128):
        journal_id = resume_id + ('#' + str(offset // 128) if offset else '')
        journal_key = 'PURGE#' + journal_id
        if repo.get(owner, journal_key) is None:
            repo.put(owner, journal_key, {'id': journal_id,
                'keys': [file_key(owner, r) for r in attachments[offset:offset + 128]],
                'retryAfter': (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()}, create=True)
    for child in children:
        current = repo.get(owner, 'RESUME#' + child['id'])
        if current and current['masterId'] == resume_id:
            repo.put(owner, 'RESUME#' + child['id'], {**current, 'masterId': None,
                'version': current['version'] + 1, 'updatedAt': now()}, prior=current)
    for item in attachments:
        if not item.get('_deleting'):
            item = repo.put(owner, file_record_key(item), {**item, '_deleting': True}, prior=item)
        http.file_store().delete(file_key(owner, item))
        current = repo.get(owner, file_record_key(item))
        if current: repo.delete(owner, file_record_key(item), current)
    for item in revisions:
        repo.delete(owner, 'REVISION#' + resume_id + '#' + item['id'], item)
    repo.delete(owner, key, record)


def purge_expired_trash(repo, owner):
    stamp = datetime.now(timezone.utc)
    purged = 0
    for record in list(iterate(repo, owner, 'RESUME#')):
        due = record.get('deletedAt') and record.get('purgeAt') and datetime.fromisoformat(record['purgeAt'].replace('Z', '+00:00')) <= stamp
        if record.get('_purging') or due:
            permanent_delete(repo, owner, record['id'], cascade=True, detach=True)
            purged += 1
    for journal in list(iterate(repo, owner, 'PURGE#')):
        if datetime.fromisoformat(journal['retryAfter']) <= stamp:
            for key in journal['keys']: http.file_store().delete(key)
            repo.delete(owner, 'PURGE#' + journal['id'], journal)
    return purged
