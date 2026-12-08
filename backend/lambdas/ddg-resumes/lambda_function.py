from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime, timedelta, timezone

from ddg_common import http_utils as http
from ddg_common.models import Draft, Id, Resume, Short, Update, serialize
from ddg_common.storage import Conflict, iterate, now
from ddg_common.trash import permanent_delete, purge_expired_trash, TRASH_DAYS


class TrashChange(BaseModel):
    model_config = ConfigDict(extra='forbid')
    version: int = Field(ge=1)


def move_to_trash(request):
    body = request.body(TrashChange)
    repo, owner = http.repository(), request.owner
    key = 'RESUME#' + request.path['resume_id']
    current = http.get_record(repo, owner, key)
    if current['version'] != body.version: raise Conflict('The resume changed. Reload before retrying.')
    if current.get('deletedAt'): return current
    repo.register_owner(owner)
    stamp = datetime.now(timezone.utc)
    return repo.put(owner, key, {**current, 'deletedAt': stamp.isoformat(),
        'purgeAt': (stamp + timedelta(days=TRASH_DAYS)).isoformat(),
        'updatedAt': stamp.isoformat(), 'version': current['version'] + 1}, version=body.version)


def restore_trash(request):
    body = request.body(TrashChange)
    repo, owner = http.repository(), request.owner
    key = 'RESUME#' + request.path['resume_id']
    current = http.get_record(repo, owner, key)
    if current['version'] != body.version: raise Conflict('The resume changed. Reload before retrying.')
    if not current.get('deletedAt'): return current
    if datetime.fromisoformat(current['purgeAt'].replace('Z', '+00:00')) <= datetime.now(timezone.utc):
        raise Conflict('This resume has reached its permanent deletion deadline.')
    clean = {k: v for k, v in current.items() if k not in ('deletedAt', 'purgeAt')}
    return repo.put(owner, key, {**clean, 'updatedAt': now(), 'version': current['version'] + 1}, version=body.version)


def empty_trash(request):
    if not request.flag('confirmed'): raise Conflict('Confirm permanent deletion of all items in Trash.')
    repo, owner = http.repository(), request.owner
    repo.register_owner(owner)
    count = 0
    for record in list(iterate(repo, owner, 'RESUME#')):
        if record.get('deletedAt'):
            permanent_delete(repo, owner, record['id'], cascade=True, detach=True)
            count += 1
    return {'purged': count}


class ResumeCreate(Draft):
    id: Id


class Duplicate(BaseModel):
    id: Id
    name: Short
    variant: bool = False


class CopySections(BaseModel):
    version: int
    sourceId: Id
    sourceVersion: int
    sectionIds: list[Id]


def validate_photo(repo, owner, snapshot):
    if snapshot.content.photoId:
        asset = http.get_record(repo, owner, f"ASSET#{snapshot.content.photoId}")
        if asset["status"] != "complete":
            raise Conflict("Complete the photo upload before saving it.")


def add_resume(repo, owner, resume_id, draft):
    validate_photo(repo, owner, draft.snapshot)
    if draft.masterId:
        parent = http.get_record(repo, owner, f"RESUME#{draft.masterId}")
        if parent.get('deletedAt'): raise Conflict('Restore the master before creating a branch.')
    else: parent = None
    stamp = now()
    return repo.create_linked(owner, f"RESUME#{resume_id}", {
        **serialize(draft), "id": resume_id, "createdAt": stamp, "updatedAt": stamp, "version": 1,
    }, parent)


def list_resumes(request):
    purge_expired_trash(http.repository(), request.owner)
    return http.listing(http.repository(), request.owner, "RESUME#", request.query.get("cursor"))


def create_resume(request):
    body = request.body(ResumeCreate)
    if body.id == 'trash': raise http.HttpError(422, 'This resume identifier is reserved.')
    repo = http.repository()
    existing = repo.get(request.owner, f"RESUME#{body.id}")
    draft = Draft.model_validate(body.model_dump(exclude={"id"}))
    if existing is not None:
        if all(existing[key] == value for key, value in serialize(draft).items()):
            return existing
        raise Conflict("Resume ID is already in use.")
    return add_resume(repo, request.owner, body.id, draft)


def get_resume(request):
    return http.get_record(http.repository(), request.owner, "RESUME#" + request.path["resume_id"])


def update_resume(request):
    body = request.body(Update)
    repo = http.repository()
    key = "RESUME#" + request.path["resume_id"]
    current = http.get_record(repo, request.owner, key)
    validate_photo(repo, request.owner, body.draft.snapshot)
    if current["masterId"] != body.draft.masterId:
        raise Conflict("A resume's master association is immutable.")
    return repo.put(request.owner, key, {
        **current, **serialize(body.draft), "updatedAt": now(), "version": body.version + 1,
    }, version=body.version)


def duplicate(request):
    body = request.body(Duplicate)
    repo = http.repository()
    resume_id = request.path["resume_id"]
    source = http.get_record(repo, request.owner, f"RESUME#{resume_id}")
    draft = {key: source[key] for key in Draft.model_fields}
    draft.update(name=body.name or source["name"] + " copy", archived=False,
                 masterId=(source["masterId"] or resume_id) if body.variant else None)
    return add_resume(repo, request.owner, body.id, Draft.model_validate(draft))


def copy_sections(request):
    body = request.body(CopySections)
    repo = http.repository()
    key = "RESUME#" + request.path["resume_id"]
    target = http.get_record(repo, request.owner, key)
    source = http.get_record(repo, request.owner, f"RESUME#{body.sourceId}")
    if target["version"] != body.version or source["version"] != body.sourceVersion:
        raise Conflict("A resume changed. Review the current sections before copying.")
    sections = target["snapshot"]["content"]["sections"]
    selected = [s for s in source["snapshot"]["content"]["sections"] if s["id"] in body.sectionIds]
    by_id = {s["id"]: s for s in selected}
    previous = {s["id"] for s in sections}
    target["snapshot"]["content"]["sections"] = (
        [by_id.get(s["id"], s) for s in sections] + [s for s in selected if s["id"] not in previous]
    )
    updated = Resume.model_validate({**target, "version": body.version + 1, "updatedAt": now()})
    return repo.put(request.owner, key, serialize(updated), version=body.version)


def remove_attachment(repo, owner, resume_id, record, original):
    file_id = record["id"]
    if original:
        key = f"ORIGINAL#{resume_id}#{file_id}"
        ext = "pdf" if record["mime"] == "application/pdf" else "docx"
        relative = f"originals/{resume_id}/{file_id}.{ext}"
    else:
        key = f"EXPORT#{resume_id}#{file_id}"
        relative = f"exports/{resume_id}/{file_id}.pdf"
    if not record.get("_deleting"):
        record = repo.put(owner, key, {**record, "_deleting": True}, prior=record)
    http.file_store().delete(f"users/{owner}/{relative}")
    try:
        repo.delete(owner, key, record)
    except Conflict:
        if repo.get(owner, key) is not None:
            raise


def delete_resume(request):
    # Legacy DELETE stays compatible; the UI uses POST /trash for recoverable removal.
    http.repository().register_owner(request.owner)
    if 'version' in request.query:
        expected = TrashChange.model_validate({'version': request.query['version']}).version
        current = http.repository().get(request.owner, 'RESUME#' + request.path['resume_id'])
        if current and current['version'] != expected: raise Conflict('The resume changed. Review it before deleting.')
    permanent_delete(http.repository(), request.owner, request.path['resume_id'],
        cascade=request.flag('cascade'), detach=request.flag('detachBranches'))


ROUTES = {
    'DELETE /api/resumes/trash': (empty_trash, 200),
    'POST /api/resumes/{resume_id}/trash': (move_to_trash, 200),
    'POST /api/resumes/{resume_id}/restore-trash': (restore_trash, 200),
    "GET /api/resumes": (list_resumes, 200),
    "POST /api/resumes": (create_resume, 201),
    "GET /api/resumes/{resume_id}": (get_resume, 200),
    "PUT /api/resumes/{resume_id}": (update_resume, 200),
    "DELETE /api/resumes/{resume_id}": (delete_resume, 204),
    "POST /api/resumes/{resume_id}/duplicate": (duplicate, 201),
    "POST /api/resumes/{resume_id}/copy-sections": (copy_sections, 200),
}


def lambda_handler(event, context):
    return http.dispatch(event, ROUTES)
