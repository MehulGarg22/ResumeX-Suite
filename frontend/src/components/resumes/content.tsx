import { confirmAction } from './Notifications';
import { useState } from 'react';
import { Bold, Eye, EyeOff, Italic, Link as LinkIcon, Plus, Trash2, Underline, Upload } from 'lucide-react';
import { createPhoto, errorText } from '../../services/api';
import { type Content, type Design, type Entry, type Section, type SectionKind, type Span, id, kinds, newEntry, newParagraph, newSection, newSpan, safeUrl, sectionTitle } from '../../models/resume';
import { entryFields, type Field, personalFields, reversedDates } from './fields';
import { linkPlatform, platformPaths } from './linkPlatforms';
import { Reorder, SelectField, TextField, Toggle } from './ui';
import { CertificationLayout } from './design';
import { LoadingMark } from './LoadingState';

export function fieldProblem(value: string, type?: string) {
  if (!value.trim()) return;
  if (type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter an email such as name@example.com.';
  if (type === 'tel' && (!/^\+?[0-9() .-]+$/.test(value) || value.replace(/\D/g, '').length < 7)) return 'Enter a phone number with at least seven digits.';
  if (type === 'url' && !safeUrl(value)) return 'Enter a URL that starts with https:// or http://.';
  if (type === 'month' && !/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(value)) return 'Enter a valid year (YYYY) or month and year (YYYY-MM).';
}
function visibility(items: string[], field: string) {
  return items.includes(field) ? items.filter(item => item !== field) : [...items, field];
}
function FieldEditor({ field: [key, label, type], values, hidden, update, toggle, yearOnly = false }: {
  field: Field; values: Record<string, string>; hidden: string[]; update: (key: string, value: string) => void; toggle: (key: string) => void; yearOnly?: boolean;
}) {
  const value = values[key] ?? '';
  const excluded = hidden.includes(key);
  return <div className={'field-with-visibility' + (type === 'textarea' ? ' field-wide' : '')}>
    {type === 'flag' ? <Toggle name={label} checked={value === 'true'} change={next => update(key, next ? 'true' : '')} />
      : <TextField label={label} value={value} type={type === 'month' ? 'text' : type} max={type === 'textarea' ? 4000 : type === 'month' ? 7 : 300}
        hint={type === 'month' ? (yearOnly ? 'Year only (YYYY)' : 'Month & Year (YYYY-MM); a year alone is also accepted.') : undefined} change={next => update(key, next)} problem={
        key === 'end' && reversedDates(values.start, value) ? 'The end date must follow the start date.' : fieldProblem(value, type)
      } />}
    <button className="icon visibility" aria-label={(excluded ? 'Show ' : 'Hide ') + label} title={(excluded ? 'Show ' : 'Hide ') + label} onClick={() => toggle(key)}>{excluded ? <EyeOff /> : <Eye />}</button>
  </div>;
}
function RichSpan({ span, index, change, remove }: { span: Span; index: number; change: (span: Span) => void; remove: () => void }) {
  return <div className="rich-span" data-form-tone={index % 6}>
    <span className="form-index" aria-hidden="true">Segment {index + 1}</span>
    <TextField label={'Text segment ' + (index + 1)} value={span.text} type="textarea" max={4000} change={text => change({ ...span, text })} />
    <div className="flex wrap gap">
      <Toggle name="Bold" checked={span.bold} change={bold => change({ ...span, bold })} />
      <Toggle name="Italic" checked={span.italic} change={italic => change({ ...span, italic })} />
      <Toggle name="Underline" checked={span.underline} change={underline => change({ ...span, underline })} />
      <button className="quiet" onClick={remove}>Remove segment</button>
    </div>
    <TextField label="Link URL" value={span.href} type="url" change={href => change({ ...span, href })} problem={fieldProblem(span.href, 'url')} />
  </div>;
}
function EntryEditor({ entry, kind, change }: { entry: Entry; kind: SectionKind; change: (entry: Entry) => void }) {
  const [yearOnly, setYearOnly] = useState([entry.fields.start, entry.fields.end].some(value => /^\d{4}$/.test(value ?? '')));
  const [conversionError, setConversionError] = useState('');
  const update = (key: string, value: string) => change({ ...entry, fields: { ...entry.fields, [key]: value } });
  const append = (form: 'paragraph' | 'bullet') => change({ ...entry, paragraphs: [...entry.paragraphs, newParagraph(form)] });
  const fields = entryFields(kind);
  const primary = new Set(['title', 'organization', 'start', 'end', 'current', 'noExpiry', 'location', 'items']);
  const optional = fields.filter(([key]) => !primary.has(key));
  const populated = optional.filter(([key]) => entry.fields[key]?.trim());
  const editor = (field: Field) => <FieldEditor key={field[0]} field={field} values={entry.fields} hidden={entry.hiddenFields} yearOnly={yearOnly}
    update={update} toggle={key => change({ ...entry, hiddenFields: visibility(entry.hiddenFields, key) })} />;
  // Split spans without flattening their bold/italic/link formatting.
  const bulletLines = (spans: Span[]) => {
    const rows: Span[][] = [[]];
    spans.forEach(span => span.text.split(/\r?\n/).forEach((text, index) => {
      if (index) rows.push([]);
      rows[rows.length - 1].push({ ...span, text });
    }));
    return rows.filter(row => row.some(span => span.text.trim())).map(row => {
      const first = row.findIndex(span => Boolean(span.text.trim()));
      row[first] = { ...row[first], text: row[first].text.replace(/^\s*(?:[•▪–*\-]\s*|\d+[.)]\s+)/, '') };
      return { ...newParagraph('bullet'), spans: row };
    });
  };
  const convertField = (key: string) => {
    const next = bulletLines([newSpan(entry.fields[key] ?? '')]);
    if (entry.paragraphs.length + next.length > 100) { setConversionError('A maximum of 100 bullet points and paragraphs is allowed. No text was changed.'); return; }
    change({ ...entry, fields: { ...entry.fields, [key]: '' }, paragraphs: [...entry.paragraphs, ...next] }); setConversionError('');
  };
  return <>
    <Toggle name="Hide entry from PDF" checked={entry.hidden} change={hidden => change({ ...entry, hidden })} />
    {fields.some(([, , type]) => type === 'month') && <SelectField label="Date precision" value={yearOnly ? 'year' : 'month'} options={[
      { value: 'month', label: 'Month & Year (YYYY-MM)' }, { value: 'year', label: 'Year only (YYYY)' },
    ]} change={precision => {
      setYearOnly(precision === 'year');
      if (precision === 'year') change({ ...entry, fields: Object.fromEntries(Object.entries(entry.fields).map(([key, value]) =>
        [key, ['start', 'end'].includes(key) && /^\d{4}-\d{2}$/.test(value) ? value.slice(0, 4) : value])) });
    }} />}
    <div className="field-grid">{fields.filter(([key]) => primary.has(key)).map(editor)}</div>
    <div className="bullet-heading"><h3>Bullet Points & Highlights</h3><p className="muted">Describe your contribution and the result. One clear point per item.</p></div>
    <div className="flex wrap gap bullet-actions">
      <button className="primary" disabled={entry.paragraphs.length >= 100} onClick={() => append('bullet')}><Plus /> Add bullet point</button>
      <button disabled={entry.paragraphs.length >= 100} onClick={() => append('paragraph')}><Plus /> Add paragraph</button>
    </div>
    {conversionError && <p className="notice error" role="alert">{conversionError}</p>}
    <Reorder items={entry.paragraphs} label={(block, index) => block.kind + ' ' + (index + 1)} change={paragraphs => change({ ...entry, paragraphs })}
      render={(block, index) => {
        const updateBlock = (next: typeof block) => change({ ...entry, paragraphs: entry.paragraphs.map(item => item.id === next.id ? next : item) });
        const single = block.spans[0] ?? newSpan();
        const setSingle = (span: Span) => updateBlock({ ...block, spans: [span] });
        return <article className="bullet-editor" data-form-tone={index % 6}>
          <div className="bullet-label"><span className="form-index" aria-hidden="true">#{index + 1}</span><strong>{block.kind === 'bullet' ? 'Bullet' : 'Paragraph'} {index + 1}</strong></div>
          <div className="detail-body">
            <SelectField label="Paragraph type" value={block.kind} options={['paragraph', 'bullet']} change={kind => updateBlock({ ...block, kind })} />
            {block.spans.length <= 1 && <>
              <TextField label="Text segment 1" value={single.text} type="textarea" max={4000} change={text => setSingle({ ...single, text })} />
              <div className="rich-toolbar">
                <span aria-hidden="true"><Bold /></span><Toggle name="Bold" checked={single.bold} change={bold => setSingle({ ...single, bold })} />
                <span aria-hidden="true"><Italic /></span><Toggle name="Italic" checked={single.italic} change={italic => setSingle({ ...single, italic })} />
                <span aria-hidden="true"><Underline /></span><Toggle name="Underline" checked={single.underline} change={underline => setSingle({ ...single, underline })} />
                <details className="inline-link"><summary><LinkIcon aria-hidden="true" /> Link URL</summary><TextField label="Link URL" value={single.href} type="url" change={href => setSingle({ ...single, href })} problem={fieldProblem(single.href, 'url')} /></details>
                <button className="quiet" disabled={!block.spans.length} onClick={() => updateBlock({ ...block, spans: [] })}>Remove segment</button>
              </div>
            </>}
            <details className="nested advanced-segments" open={block.spans.length > 1 ? true : undefined}>
              <summary>Advanced: multiple formatted segments</summary><div className="detail-body">
              {block.spans.length > 1 && block.spans.map((span, index) => <RichSpan key={index} index={index} span={span}
              change={next => updateBlock({ ...block, spans: block.spans.map((item, i) => i === index ? next : item) })}
              remove={() => updateBlock({ ...block, spans: block.spans.filter((_, i) => i !== index) })} />)}
              <button onClick={() => updateBlock({ ...block, spans: [...(block.spans.length ? block.spans : [newSpan()]), newSpan()] })} disabled={block.spans.length >= 20}>Add formatted segment</button>
              </div></details>
            <div className="flex wrap gap">
              {block.spans.some(span => /\n/.test(span.text)) && <button onClick={() => {
                const next = bulletLines(block.spans);
                if (entry.paragraphs.length - 1 + next.length > 100) { setConversionError('A maximum of 100 items is allowed. No text was changed.'); return; }
                change({ ...entry, paragraphs: entry.paragraphs.flatMap(item => item.id === block.id ? next : [item]) }); setConversionError('');
              }}>Convert lines to bullets</button>}
              <button className="danger quiet" onClick={async () => {
                if (await confirmAction('Remove this paragraph? You can undo the change.')) change({ ...entry, paragraphs: entry.paragraphs.filter(item => item.id !== block.id) });
              }}>Remove paragraph</button>
            </div>
          </div>
        </article>;
      }} />
    {optional.length > 0 && <details className="nested additional-details">
      <summary>Additional details <span className="form-count">{populated.length} filled{populated.some(([key]) => entry.hiddenFields.includes(key)) ? ' · hidden fields included' : ''}</span></summary>
      <div className="detail-body"><div className="field-grid">{optional.map(editor)}</div>
        {optional.filter(([key, , type]) => type === 'textarea' && /\n/.test(entry.fields[key] ?? '')).map(([key, label]) =>
          <button key={key} onClick={() => convertField(key)}>Convert lines to bullets<span className="sr-only"> from {label}</span></button>)}
      </div>
    </details>}
  </>;
}
function SectionEditor({ section, index, design, change, remove }: { section: Section; index: number; design?: Design; change: (section: Section) => void; remove: () => void }) {
  return <details className="disclosure" id={'content-section-' + section.id} data-form-tone={index % 6}>
    <summary><span className="form-index" aria-hidden="true">#{index + 1}</span>{section.title || sectionTitle(section.kind)} <span className="muted">{section.hidden ? 'Hidden' : section.entries.length + ' entries'}</span></summary>
    <div className="detail-body">
      <TextField label="Section title" value={section.title} change={title => change({ ...section, title })} />
      {section.kind === 'certifications' && <CertificationLayout section={section} design={design} change={change} />}
      <Toggle name="Hide section from PDF" checked={section.hidden} change={hidden => change({ ...section, hidden })} />
      {section.kind === 'skills' && <SelectField label="Skills display" value={section.mode} options={['inline', 'list', 'grouped']} change={mode => change({ ...section, mode })} />}
      <Reorder items={section.entries} label={(entry, index) => entry.fields.title || 'entry ' + (index + 1)} change={entries => change({ ...section, entries })} render={(entry, index) =>
        <details className="nested" data-form-tone={index % 6} open={section.kind === 'summary' ? true : undefined}>
          <summary><span className="form-index" aria-hidden="true">#{index + 1}</span>{entry.fields.title || entry.fields.organization || (section.kind === 'summary' ? 'Summary text' : 'Entry ' + (index + 1))}{entry.hidden && <span className="muted">Hidden</span>}</summary>
          <div className="detail-body">
            <EntryEditor entry={entry} kind={section.kind} change={next => change({ ...section, entries: section.entries.map(item => item.id === next.id ? next : item) })} />
            <button className="danger quiet" onClick={async () => {
              if (await confirmAction('Remove this entry? You can undo the change.')) change({ ...section, entries: section.entries.filter(item => item.id !== entry.id) });
            }}><Trash2 /> Remove entry</button>
          </div>
        </details>} />
      <div className="flex wrap gap">
        <button onClick={() => change({ ...section, entries: [...section.entries, newEntry()] })} disabled={section.entries.length >= 75}><Plus /> Add entry</button>
        <button className="danger quiet" onClick={async () => { if (await confirmAction('Remove this section? You can undo the change.')) remove(); }}><Trash2 /> Remove section</button>
      </div>
    </div>
  </details>;
}
export function ContentEditor({ content, design, change, changePhoto }: {
  content: Content; design?: Design; change: (content: Content) => void; changePhoto: (photoId: string | null) => void;
}) {
  const [kind, setKind] = useState<SectionKind>('custom');
  const [photoState, setPhotoState] = useState('');
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  return <div className="panel-stack">
    <details className="disclosure" id="content-personal" open>
      <summary>Personal information</summary>
      <div className="detail-body">
        <div className="field-grid">
          {personalFields.map(field => <FieldEditor key={field[0]} field={field} values={content.personal} hidden={content.hiddenFields}
            update={(key, value) => change({ ...content, personal: { ...content.personal, [key]: value } })}
            toggle={key => change({ ...content, hiddenFields: visibility(content.hiddenFields, key) })} />)}
        </div>
        <div className="link-list">
          {content.links.map((link, index) => {
            const update = (next: typeof link) => change({ ...content, links: content.links.map(item => item.id === next.id ? next : item) });
            return <div className="link-entry" data-form-tone={index % 6} key={link.id}>
              <span className="form-index" aria-hidden="true">Link {index + 1}</span>
              <span className="platform-indicator"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={platformPaths[linkPlatform(link.url, link.label)]} /></svg>{linkPlatform(link.url, link.label)}</span>
              <TextField label={'Link ' + (index + 1) + ' label'} value={link.label} change={label => update({ ...link, label })} />
              <TextField label={'Link ' + (index + 1) + ' URL'} type="url" value={link.url} change={url => update({ ...link, url })} problem={fieldProblem(link.url, 'url')} />
              <Toggle name="Hide link" checked={link.hidden} change={hidden => update({ ...link, hidden })} />
              <button className="quiet danger" onClick={() => change({ ...content, links: content.links.filter(item => item.id !== link.id) })}>Remove link</button>
            </div>;
          })}
        </div>
        <button onClick={() => change({ ...content, links: [...content.links, { id: id(), label: '', url: '', hidden: false }] })} disabled={content.links.length >= 20}><Plus /> Custom link</button>
        <div className="photo-control">
          <label className="button file-button"><Upload /> {content.photoId ? 'Replace photo' : 'Upload photo'}
            <input type="file" accept="image/png,image/jpeg" aria-label="Upload resume photo" disabled={uploading} onChange={event => {
              const file = event.target.files?.[0];
              if (!file) return;
              setUploading(true);
              setPhotoError(false);
              setPhotoState('Uploading photo…');
              createPhoto(file).then(asset => {
                changePhoto(asset.id); setPhotoState('Photo saved. Choose its position under Design.');
              }).catch(error => { setPhotoError(true); setPhotoState(errorText(error)); }).finally(() => setUploading(false));
              event.target.value = '';
            }} />
          </label>
          {content.photoId && <>
            <Toggle name="Hide photo" checked={content.hiddenFields.includes('photo')} change={() => change({ ...content, hiddenFields: visibility(content.hiddenFields, 'photo') })} />
            <button className="quiet" onClick={() => changePhoto(null)}>Remove from resume</button>
          </>}
          {photoState && <small className="upload-status" role={photoError ? 'alert' : 'status'}>{uploading && <LoadingMark />}{photoState}</small>}
        </div>
      </div>
    </details>
    <Reorder items={content.sections} label={section => section.title} change={sections => change({ ...content, sections })}
      render={(section, index) => <SectionEditor section={section} index={index} design={design} change={next => change({ ...content, sections: content.sections.map(item => item.id === next.id ? next : item) })}
        remove={() => change({ ...content, sections: content.sections.filter(item => item.id !== section.id) })} />} />
    <div className="add-section">
      <SelectField label="New section type" value={kind} options={kinds} change={setKind} />
      <button onClick={() => change({ ...content, sections: [...content.sections, newSection(kind)] })} disabled={content.sections.length >= 40}><Plus /> Add section</button>
    </div>
  </div>;
}
