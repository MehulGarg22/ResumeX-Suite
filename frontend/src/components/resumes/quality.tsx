import { fieldProblem } from './content';
import { displayField, entryFields, hasEntry, hasSection, personalFields, reversedDates } from './fields';
import { useEffect, useState } from 'react';
import { type Snapshot } from '../../models/resume';
import { type Capture, parsePdf } from './preview';
import { LoadingState } from './LoadingState';

function luminance(hex: string) {
  const channels = (hex.slice(1).match(/.{2}/g) ?? []).map(pair => parseInt(pair, 16) / 255).map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
export function checks(snapshot: Snapshot, preview?: Capture, renderError?: string) {
  const { content, design } = snapshot;
  const problems: string[] = [];
  const personal = (key: string) => content.hiddenFields.includes(key) ? '' : content.personal[key] ?? '';
  if (!personal('name').trim()) problems.push('Add or show your full name in Personal information.');
  if (!personal('email').trim() && !personal('phone').trim()) problems.push('Add a visible email address or phone number.');
  for (const [key, label, type] of personalFields) {
    const problem = fieldProblem(personal(key), type);
    if (problem) problems.push(label + ' — ' + problem);
  }
  for (const link of content.links) {
    if (!link.hidden && fieldProblem(link.url, 'url')) problems.push('Correct the HTTPS or HTTP address for ' + (link.label || 'the custom link') + '.');
  }
  for (const section of content.sections) {
    if (section.hidden) continue;
    if (!hasSection(section)) problems.push(section.title + ' is empty. Add content or hide the section.');
    for (const entry of section.entries.filter(entry => !entry.hidden)) {
      const keys = entryFields(section.kind);
      const value = (key: string) => entry.hiddenFields.includes(key) ? '' : entry.fields[key] ?? '';
      if (reversedDates(value('start'), value('end'))) problems.push(section.title + ' — move the end date after the start date.');
      if (value('end') && (value('current') === 'true' || value('noExpiry') === 'true')) problems.push(section.title + ' — clear the end date or uncheck the current or no-expiry option.');
      for (const [key, label, type] of keys) {
        const problem = fieldProblem(value(key), type);
        if (problem) problems.push(section.title + ', ' + label + ' — ' + problem);
      }
      for (const paragraph of entry.paragraphs) {
        if (paragraph.spans.some(span => fieldProblem(span.href, 'url'))) problems.push(section.title + ' contains an invalid formatted link.');
      }
    }
  }
  if (design.columns === 2) problems.push('Two-column reading order can vary between applicant tracking systems. Review extracted text or choose Classic ATS when single-column output is requested.');
  if (Object.values(design.type).some(type => type.size < 8)) problems.push('Increase text that is below 8 pt to improve readability.');
  if (design.spacing.section > 27 || design.spacing.header > 33 || Math.max(...Object.values(design.margins)) > 85) problems.push('Review large margins or gaps. Reducing spacing may avoid unused space or extra pages.');
  const background = luminance(design.colors.background);
  for (const key of ['name', 'headline', 'heading', 'body', 'secondary', 'link'] as const) {
    const color = luminance(design.colors[key]);
    const contrast = (Math.max(color, background) + 0.05) / (Math.min(color, background) + 0.05);
    if (contrast < 4.5) problems.push('Increase ' + key + ' contrast against the page background.');
  }
  const characters = [
    ...Object.values(content.personal), ...content.links.filter(link => !link.hidden).map(link => link.label),
    ...content.sections.filter(section => !section.hidden).flatMap(section => [
      section.title, ...section.entries.filter(entry => !entry.hidden).flatMap(entry => [
        ...Object.entries(entry.fields).filter(([key]) => !entry.hiddenFields.includes(key)).map(([, value]) => value),
        ...entry.paragraphs.flatMap(paragraph => paragraph.spans.map(span => span.text)),
      ]),
    ]),
  ].join('');
  if (/[^\u0009\u000a\u000d\u0020-\u00ff\u0131\u0152\u0153\u2000-\u206f\u20ac\u2122\u2212]/u.test(characters)) problems.push('Some characters may fall outside the bundled Latin font subsets. Confirm the characters appear in the PDF before submitting it.');
  if (renderError) problems.push(renderError);
  if (preview?.snapshot === snapshot && preview.blankPages.length) problems.push('Review pages with no extractable text (' + preview.blankPages.join(', ') + '). Check whether content is hidden or a manual break can be removed.');
  if (preview?.snapshot === snapshot && preview.overlapPages?.length) problems.push('Potential overlapping text on pages ' + preview.overlapPages.join(', ') + '. Inspect the preview before exporting.');
  if (preview?.snapshot === snapshot && preview.clippedPages?.length) problems.push('Text extends outside pages ' + preview.clippedPages.join(', ') + '. Review margins and long lines.');
  if (preview?.snapshot === snapshot && preview.pageCount > 2) problems.push('The document exceeds the usual 1–2 page target. Consider your role and application requirements.');
  if (design.type.body.size >= 8 && design.type.body.size < 10) problems.push('A body size of 10 pt or larger is recommended for comfortable reading.');
  if (content.photoId && design.header.photo !== 'none' && !content.hiddenFields.includes('photo')) problems.push('A photo is visible. Consider removing it for applications that request a text-only resume.');
  const recognizable: Partial<Record<typeof content.sections[number]['kind'], RegExp>> = {
    summary: /summary|profile|objective|about/i, experience: /experience|employment|work history/i,
    education: /education|academic|qualification/i, skills: /skills|competenc|expertise/i,
    certifications: /certificat|licen[cs]e|credential/i, projects: /projects|portfolio/i,
  };
  for (const section of content.sections.filter(hasSection)) {
    if (recognizable[section.kind] && !recognizable[section.kind]!.test(section.title)) problems.push(section.title + ' — use a recognizable section heading for easier ATS parsing.');
    const entries = section.entries.filter(hasEntry);
    if (['experience', 'internships', 'volunteering'].includes(section.kind)) {
      const starts = entries.map(entry => displayField(entry, 'start')).filter(Boolean);
      if (starts.some((date, index) => index > 0 && (date.length === 4 ? date + '-01' : date) > (starts[index - 1].length === 4 ? starts[index - 1] + '-01' : starts[index - 1]))) problems.push(section.title + ' — consider reverse chronological order, with the latest role first.');
      for (const entry of entries) {
        const text = [...Object.entries(entry.fields).filter(([key]) => !entry.hiddenFields.includes(key) && !['start', 'end'].includes(key)).map(([, value]) => value),
          ...entry.paragraphs.flatMap(block => block.spans.map(span => span.text))].join(' ');
        if (text.length > 180 && !entry.paragraphs.some(block => block.kind === 'bullet' && block.spans.some(span => span.text.trim()))) problems.push(section.title + ' — break dense descriptions into bullet points.');
        if (text.length > 80 && !/\d/.test(text)) problems.push(section.title + ' — consider measurable outcomes where accurate; never invent metrics.');
      }
    }
  }
  const urls = [personal('linkedin'), personal('github'), personal('portfolio'), ...content.links.filter(link => !link.hidden).map(link => link.url)].filter(Boolean);
  if (urls.some(url => !/^https:\/\//i.test(url))) problems.push('Use valid HTTPS links for contact and portfolio destinations. Link syntax is checked locally; availability is not tested.');
  return [...new Set(problems)];
}

const categories = ['Layout & photo', 'Sections & dates', 'Contact information', 'Impact & bullets', 'Typography & contrast', 'PDF integrity'] as const;
function categoryFor(message: string): typeof categories[number] {
  if (/two-column|photo/i.test(message)) return categories[0];
  if (/date|chronological|section heading|is empty/i.test(message)) return categories[1];
  if (/email|phone|full name|address|https|formatted link/i.test(message)) return categories[2];
  if (/bullet|measurable|dense/i.test(message)) return categories[3];
  if (/contrast|pt|Latin|margins|spacing|gaps/i.test(message)) return categories[4];
  return categories[5];
}
function critical(message: string) { return /full name|visible email|invalid|below 8 pt|overlapping|outside pages|no extractable text/i.test(message); }

export function AtsReadiness({ snapshot, preview, renderError, pending }: { snapshot: Snapshot; preview?: Capture; renderError?: string; pending: boolean }) {
  const issues = checks(snapshot, preview, renderError);
  const current = !pending && !renderError && preview?.snapshot === snapshot;
  const score = Math.max(0, Math.min(renderError ? 40 : 100, 100 - issues.reduce((sum, issue) => sum + (critical(issue) ? 15 : 5), 0)));
  const [expanded, setExpanded] = useState(false);
  const [extracted, setExtracted] = useState<{ blob: Blob; text?: string; error?: string }>();
  const blob = preview?.blob;
  useEffect(() => {
    if (!expanded || !blob) return;
    let cancelled = false;
    setExtracted({ blob });
    void (async () => {
      const pdf = await parsePdf(blob);
      try {
        const pages: string[] = [];
        for (let index = 1; index <= pdf.numPages; index++) {
          const content = await (await pdf.getPage(index)).getTextContent();
          pages.push('Page ' + index + '\n' + content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join(''));
        }
        if (!cancelled) setExtracted({ blob, text: pages.join('\n\n') });
      } finally { await pdf.destroy(); }
    })().catch(error => { if (!cancelled) setExtracted({ blob, error: error instanceof Error ? error.message : 'Unable to extract PDF text.' }); });
    return () => { cancelled = true; };
  }, [expanded, blob]);
  return <div className="panel-stack ats-audit">
    <section className="ats-score" aria-label="ATS readiness score">
      <div><strong className="ats-score-value">{score}<span>/100</span></strong><h2>ATS readiness</h2></div>
      <p>{renderError ? 'Critical: the PDF could not be generated.' : !current ? 'Provisional — waiting for the current PDF.' : issues.length ? 'Review the guidance below before submitting.' : 'Pass — no issues detected by the local checks.'}</p>
      <small>This is a transparent checklist score, not an ATS ranking or a guarantee. Parser behavior varies. Link availability and semantic reading order require your review.</small>
    </section>
    <div className="ats-categories">{categories.map(category => {
      const messages = issues.filter(issue => categoryFor(issue) === category);
      const status = messages.some(critical) || (category === 'PDF integrity' && renderError) ? 'Critical' : messages.length ? 'Needs Attention' : category === 'PDF integrity' && !current ? 'Pending' : 'Pass';
      return <section className="ats-category" key={category}><div className="ats-category-heading"><h3>{category}</h3><span className={'audit-badge ' + status.toLowerCase().replace(' ', '-')}>{status}</span></div>
        {messages.length ? <ul>{messages.map(message => <li key={message}>{message}</li>)}</ul> : <p className="muted">{status === 'Pending' ? 'Generate the current PDF to complete page and text checks.' : category === 'PDF integrity' ? 'Page count, extractable text and geometric bounds checked. Visually review the preview too.' : 'No issues detected by this check.'}</p>}
      </section>;
    })}</div>
    <details className="disclosure" onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary>Preview ATS Extracted Text</summary><div className="detail-body">
        <p className="muted">Exact PDF.js text order from the generated PDF. This can differ from a particular employer’s parser.</p>
        {!current && <p className="notice">{blob ? 'Showing the last generated PDF; the current preview is pending.' : 'Waiting for a generated PDF.'}</p>}
        {extracted?.blob === blob && extracted?.error ? <p className="notice error" role="alert">{extracted.error}</p> : extracted?.blob === blob && extracted?.text !== undefined ?
          <pre className="ats-extracted" tabIndex={0} aria-label="Extracted PDF text">{extracted.text}</pre> : <LoadingState inline title={blob ? 'Extracting PDF text…' : 'Waiting for the PDF preview…'} />}
      </div>
    </details>
  </div>;
}
