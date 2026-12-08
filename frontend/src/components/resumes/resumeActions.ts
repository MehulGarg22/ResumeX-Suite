import { api } from '../../services/api';
import { draftOf, draftSchema, id, type Draft, type Resume, type Snapshot } from '../../models/resume';

export async function createResume(draft: Draft, resumeId = id()) {
  return api<Resume>('/resumes', 'POST', { ...draftSchema.parse(draft), id: resumeId });
}
export async function editableCopy(resume: Resume, snapshot: Snapshot, name: string, variant: boolean) {
  return createResume({
    ...draftOf(resume), snapshot, name, archived: false, masterId: variant ? resume.masterId ?? resume.id : null,
  });
}

export type BranchDetails = { name: string; targetCompany: string; targetRole: string; jobDescription: string; parentId: string };
export async function companyBranch(source: Resume, snapshot: Snapshot, details: BranchDetails) {
  return createResume({
    ...draftOf(source), snapshot, name: details.name, archived: false, masterId: details.parentId,
    targetCompany: details.targetCompany, targetRole: details.targetRole, jobDescription: details.jobDescription,
  });
}

export type ResumeNode = { resume: Resume; children: ResumeNode[] };
// Build the complete family before filtering. Missing parents become standalone
// roots; a deterministic cycle break keeps malformed legacy records reachable.
export function resumeForest(resumes: Resume[], compare: (a: Resume, b: Resume) => number = (a, b) => a.name.localeCompare(b.name)): ResumeNode[] {
  const nodes = new Map(resumes.map(resume => [resume.id, { resume, children: [] } as ResumeNode]));
  const parents = new Map(resumes.map(resume => [resume.id, resume.masterId && nodes.has(resume.masterId) ? resume.masterId : null]));
  for (const resume of resumes) {
    const path: string[] = [];
    let current: string | null = resume.id;
    while (current) {
      const previous = path.indexOf(current);
      if (previous >= 0) { parents.set(path.slice(previous).sort()[0], null); break; }
      path.push(current); current = parents.get(current) ?? null;
    }
  }
  const roots: ResumeNode[] = [];
  for (const [id, node] of nodes) {
    const parent = parents.get(id);
    if (parent) nodes.get(parent)!.children.push(node); else roots.push(node);
  }
  const sort = (items: ResumeNode[]) => { items.sort((a, b) => compare(a.resume, b.resume)); items.forEach(node => sort(node.children)); };
  sort(roots);
  return roots;
}
export function familyPath(resume: Resume, resumes: Resume[]): Resume[] {
  const byId = new Map(resumes.map(item => [item.id, item]));
  const seen = new Set<string>();
  const path: Resume[] = [];
  let current: Resume | undefined = resume;
  while (current && !seen.has(current.id)) {
    seen.add(current.id); path.unshift(current); current = current.masterId ? byId.get(current.masterId) : undefined;
  }
  return path;
}
