import { Document, Font, Image, Link, Page, Text, View, pdf } from '@react-pdf/renderer';
import { Children, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { type Design, type Entry, type Role, type Section, type Snapshot, type Span, safeUrl } from './model';
import { dateLabel, displayField, entryFields, hasEntry, hasSection, personalFields } from './fields';

const fontFiles = import.meta.glob<string>(
  './fonts/{inter,lato,source-sans-3,noto-sans,noto-serif,roboto}/*-latin-{400,700}-{normal,italic}.woff',
  { eager: true, query: '?url', import: 'default' },
);
for (const [family, slug] of Object.entries({ Inter: 'inter', Lato: 'lato', 'Source Sans 3': 'source-sans-3', 'Noto Sans': 'noto-sans', 'Noto Serif': 'noto-serif', Roboto: 'roboto' })) {
  Font.register({ family, fonts: [400, 700].flatMap(fontWeight => (['normal', 'italic'] as const).map(fontStyle => ({
    src: fontFiles['./fonts/' + slug + '/' + slug + '-latin-' + fontWeight + '-' + fontStyle + '.woff'],
    fontWeight, fontStyle,
  }))) });
}
Font.registerHyphenationCallback(word => word.length > 22 ? (word.match(/.{1,8}/gu) ?? [word]) : [word]);
type BoxStyle = ComponentProps<typeof View>['style'];
const bullet = { dot: '•', dash: '–', square: '▪', none: '' };
const points = { A4: [595.28, 841.89], LETTER: [612, 792] } as const;

function textStyle(design: Design, role: Role, changes?: Section['design']) {
  const type = { ...design.type[role], ...changes };
  return {
    fontFamily: type.family, fontSize: type.size, fontWeight: type.weight,
    fontStyle: type.italic ? 'italic' : 'normal', lineHeight: type.line + design.spacing.line / type.size,
    letterSpacing: type.tracking, textAlign: type.align, color: design.colors[role === 'title' ? 'body' : role],
  } as const;
}
function Styled({ role, design, children, style, heading, follow }: {
  role: Role; design: Design; children: ReactNode; style?: BoxStyle; heading?: Section['design']; follow?: number;
}) {
  const main = textStyle(design, role, heading);
  const shown = (heading?.caps ?? design.type[role].caps)
    ? Children.map(children, child => typeof child === 'string' ? child.toUpperCase() : child) : children;
  return <Text minPresenceAhead={follow} style={[main, ...(!style ? [] : Array.isArray(style) ? style : [style])]}>{shown}</Text>;
}
function Rich({ spans, design, marker = '' }: { spans: Span[]; design: Design; marker?: string }) {
  const caps = design.type.body.caps;
  return <Styled design={design} role="body">{marker && marker + ' '}{spans.map((span, index) => {
    const style = { fontWeight: span.bold ? 700 : design.type.body.weight, fontStyle: span.italic || design.type.body.italic ? 'italic' : 'normal', textDecoration: span.underline ? 'underline' : 'none' } as const;
    const value = caps ? span.text.toUpperCase() : span.text;
    return safeUrl(span.href)
      ? <Link key={index} src={span.href} style={{ ...style, color: design.colors.link }}>{value}</Link>
      : <Text key={index} style={style}>{value}</Text>;
  })}</Styled>;
}

function Header({ snapshot, photo, repeat }: { snapshot: Snapshot; photo?: string; repeat?: boolean }) {
  const { design, content } = snapshot;
  const value = (key: string) => content.hiddenFields.includes(key) ? '' : content.personal[key]?.trim() ?? '';
  const contact = [
    { label: value('email'), icon: '✉', href: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value('email')) ? 'mailto:' + value('email') : '' },
    { label: value('phone'), icon: '·', href: /^\+?[0-9() .-]+$/.test(value('phone')) ? 'tel:' + value('phone').replace(/[^+\d]/g, '') : '' },
    { label: [value('city'), value('state'), value('country')].filter(Boolean).join(', '), icon: '·', href: '' },
    { label: value('address'), icon: '·', href: '' },
    ...['linkedin', 'github', 'portfolio'].filter(key => value(key)).map(key => ({ label: key === 'linkedin' ? 'LinkedIn' : key === 'github' ? 'GitHub' : 'Portfolio', href: value(key), icon: '·' })),
    ...content.links.filter(link => !link.hidden && (link.label.trim() || link.url.trim())).map(link => ({ label: link.label || link.url, href: link.url, icon: '·' })),
  ].filter(item => item.label);
  if (repeat) return <Styled design={design} role="secondary" style={{ marginBottom: design.spacing.heading }}>{value('name')}</Styled>;
  const showPhoto = photo && !content.hiddenFields.includes('photo') && design.header.photo !== 'none';
  const align = design.header.align === 'center' ? { textAlign: 'center' as const } : undefined;
  const contactText = (item: typeof contact[number]) => {
    const label = (design.header.icons ? item.icon.replace('✉', '@') + ' ' : '') + item.label;
    return safeUrl(item.href) || /^(mailto:|tel:)/.test(item.href)
      ? <Link src={item.href} style={{ color: design.colors.link }}>{label}</Link> : label;
  };
  if (!showPhoto && !value('name') && !value('headline') && !contact.length) return null;
  return <View style={{ flexDirection: design.header.photo === 'left' ? 'row-reverse' : 'row', gap: 12, marginBottom: design.spacing.header }}>
    <View style={{ flex: 1 }}>
      {value('name') && <Styled design={design} role="name" style={align}>{value('name')}</Styled>}
      {value('headline') && <Styled design={design} role="headline" style={align}>{value('headline')}</Styled>}
      {contact.length > 0 && (design.header.contact === 'multiple'
        ? contact.map((item, index) => <Styled key={index} design={design} role="secondary" style={align}>{contactText(item)}</Styled>)
        : <Styled design={design} role="secondary" style={align}>{contact.map((item, index) => <Text key={index}>{index > 0 && '  ·  '}{contactText(item)}</Text>)}</Styled>)}
    </View>
    {showPhoto && <Image src={{ uri: photo, method: 'GET', headers: {}, body: undefined }} style={{ width: 56, height: 56, objectFit: 'cover' }} />}
  </View>;
}

type Block = { content: ReactNode; keep?: boolean; margin?: number; split?: () => Block[] };

function midpoint(value: string) {
  const middle = Math.floor(value.length / 2);
  const nextSpace = value.slice(middle).search(/\s/);
  if (nextSpace >= 0 && nextSpace < middle / 2) return middle + nextSpace + 1;
  if (middle && /[\uDC00-\uDFFF]/.test(value.charAt(middle))) return middle - 1;
  return middle;
}
function textBlock(design: Design, value: string, margin: number): Block {
  return {
    margin, content: <Styled role="body" design={design}>{value}</Styled>,
    split: value.length > 4 ? () => {
      const mid = midpoint(value);
      return [textBlock(design, value.slice(0, mid), margin), textBlock(design, value.slice(mid), 0)];
    } : undefined,
  };
}
function richBlock(design: Design, spans: Span[], marker: string, margin: number): Block {
  const value = spans.map(span => span.text).join('');
  return {
    margin, content: <Rich design={design} spans={spans} marker={marker} />,
    split: value.length > 4 ? () => {
      let remaining = midpoint(value);
      const left: Span[] = [];
      const right: Span[] = [];
      for (const part of spans) {
        if (remaining > 0) left.push({ ...part, text: part.text.slice(0, remaining) });
        if (part.text.length > remaining) right.push({ ...part, text: part.text.slice(remaining) });
        remaining = Math.max(0, remaining - part.text.length);
      }
      return [richBlock(design, left, marker, margin), richBlock(design, right, '', 0)];
    } : undefined,
  };
}
function entryBlocks(entry: Entry, section: Section, design: Design): Block[] {
  const get = (key: string) => displayField(entry, key);
  const title = get('title');
  const organization = get('organization');
  const end = get('current') === 'true' ? 'Present' : get('noExpiry') === 'true' ? 'No expiry' : dateLabel(get('end'), design.dateFormat);
  const details = [[dateLabel(get('start'), design.dateFormat), end].filter(Boolean).join(' – '), get('location')].filter(Boolean).join(' · ');
  const position = section.design.datePosition ?? design.datePosition;
  const layout = section.design.entryLayout ?? design.entryLayout;
  const mark = bullet[section.design.bullets ?? design.bullets];
  const blocks: Block[] = [];
  if (title || organization || details) {
    blocks.push({ keep: true, content: <View style={{ flexDirection: position === 'right' ? 'row' : 'column', gap: 3 }}>
      <View style={{ flexGrow: 1, flexShrink: 1 }}>
        {(title || organization) && <Styled role="title" design={design}>
          {layout === 'inline' ? [title, organization].filter(Boolean).join(' · ') : title || organization}
          {position === 'inline' && details && <Text style={textStyle(design, 'secondary')}>  {details}</Text>}
        </Styled>}
        {layout === 'stacked' && title && organization && <Styled role="secondary" design={design}>{organization}</Styled>}
        {(position === 'below' || (position === 'inline' && !title && !organization)) && details && <Styled role="secondary" design={design}>{details}</Styled>}
      </View>
      {position === 'right' && details && <Styled role="secondary" design={design} style={{ maxWidth: '42%', textAlign: 'right' }}>{details}</Styled>}
    </View> });
  }
  for (const [key, label, type] of entryFields(section.kind)) {
    const value = get(key);
    if (!value || ['title', 'organization', 'start', 'end', 'location', 'current', 'noExpiry'].includes(key)) continue;
    if (key === 'items') {
      const items = value.split(/\n|,/).map(item => item.trim()).filter(Boolean);
      (section.mode === 'list' ? items : [items.join(section.mode === 'grouped' ? '  ·  ' : ', ')]).forEach(item => blocks.push(
        textBlock(design, section.mode === 'list' && mark ? mark + ' ' + item : item, design.spacing.paragraph),
      ));
    } else if (type === 'url' && safeUrl(value)) {
      blocks.push({ margin: design.spacing.paragraph, content: <Styled role="body" design={design}><Link src={value} style={{ color: design.colors.link }}>{label}</Link></Styled> });
    } else {
      const text = key === 'description' ? value : label + ': ' + value;
      blocks.push(textBlock(design, text, design.spacing.paragraph));
    }
  }
  for (const paragraph of entry.paragraphs) {
    if (!paragraph.spans.some(span => span.text.trim())) continue;
    const isBullet = paragraph.kind === 'bullet';
    blocks.push(richBlock(design, paragraph.spans, isBullet ? mark : '', isBullet ? design.spacing.bullet : design.spacing.paragraph));
  }
  if (blocks.length) {
    blocks[0].margin = design.spacing.entry;
    blocks[blocks.length - 1].keep = false;
  }
  return blocks;
}
function sectionBlocks(section: Section, design: Design): Block[] {
  const accent = section.design.divider ?? design.divider;
  return [{
    margin: section.design.spacing ?? design.spacing.section, keep: true,
    content: <View style={accent ? { borderBottomWidth: 0.75, borderBottomColor: design.colors.divider } : {}}>
      <Styled role="heading" design={design} heading={section.design} style={{ paddingBottom: design.spacing.heading, borderLeftColor: design.colors.accent, borderLeftWidth: accent ? 1.5 : 0, paddingLeft: accent ? 4 : 0 }}>{section.title}</Styled>
    </View>,
  }, ...section.entries.filter(hasEntry).flatMap(entry => entryBlocks(entry, section, design))];
}
const blockView = (block: Block, index: number) => <View key={index} minPresenceAhead={block.keep ? 16 : 0} style={{ paddingTop: block.margin ?? 0 }}>{block.content}</View>;
function pageStyle(design: Design) {
  return {
    backgroundColor: design.colors.background, paddingTop: design.margins.top,
    paddingRight: design.margins.right, paddingBottom: Math.max(design.pageNumbers ? 22 : 0, design.margins.bottom), paddingLeft: design.margins.left,
  };
}
function PageNumber({ design }: { design: Design }) {
  return design.pageNumbers ? <Text fixed style={{ ...textStyle(design, 'secondary'), position: 'absolute', bottom: 6, left: design.margins.left, right: design.margins.right, textAlign: 'center' }} render={({ pageNumber, totalPages }) => pageNumber + ' / ' + totalPages} /> : null;
}
function groups(sections: Section[], hasHeader: boolean) {
  const batches: Section[][] = [[]];
  sections.filter(hasSection).forEach(section => {
    if (section.breakBefore && (batches.at(-1)!.length || (hasHeader && batches.length === 1))) batches.push([]);
    batches.at(-1)!.push(section);
  });
  return batches;
}

type LayoutNode = { props?: { id?: string }; box?: { height?: number }; children?: LayoutNode[] };
async function measure(blocks: Block[], width: number): Promise<number[]> {
  if (!blocks.length) return [];
  const heights: number[] = [];
  // The pinned renderer provides its final Yoga layout in the onRender payload.
  const onRender = (data: { _INTERNAL__LAYOUT__DATA_?: LayoutNode }) => {
    const visit = (node: LayoutNode) => {
      const key = node.props?.id;
      if (key?.startsWith('measure-')) heights[Number(key.slice(8))] = node.box?.height ?? 0;
      node.children?.forEach(visit);
    };
    if (data._INTERNAL__LAYOUT__DATA_) visit(data._INTERNAL__LAYOUT__DATA_);
  };
  await pdf(<Document onRender={onRender as never}>
    <Page size={[width, 200000]} wrap={false}>
      {blocks.map((block, index) => <View id={'measure-' + index} key={index} style={{ paddingTop: block.margin ?? 0 }}>{block.content}</View>)}
    </Page>
  </Document>).toBlob();
  if (heights.filter(height => height > 0).length !== blocks.length) throw new Error('Unable to measure PDF columns.');
  return heights;
}
function place(blocks: Block[], heights: number[], capacity: (page: number) => number) {
  const pages: Block[][] = [[]];
  let used = 0;
  blocks.forEach((block, index) => {
    const height = heights[index];
    const next = block.keep ? (heights[index + 1] ?? 0) : 0;
    const available = capacity(pages.length - 1);
    if (used + height + (height + next <= available ? next : 0) > available &&
      (pages.at(-1)!.length || height <= capacity(pages.length))) {
      pages.push([]);
      used = 0;
    }
    if (height > capacity(pages.length - 1)) throw new Error('A two-column text block is taller than one page. Split it into shorter paragraphs or widen its column.');
    pages.at(-1)!.push(block);
    used += height;
  });
  return pages;
}
async function fitBlocks(original: Block[], width: number, maxHeight: number) {
  let blocks = original;
  while (true) {
    const heights = await measure(blocks, width);
    if (!blocks.some((block, index) => block.split && heights[index] > maxHeight)) return { blocks, heights };
    blocks = blocks.flatMap((block, index) => {
      if (!block.split || heights[index] <= maxHeight) return [block];
      const [first, ...remaining] = block.split();
      return [{ ...first, margin: block.margin }, ...remaining];
    });
  }
}
export async function renderResume(snapshot: Snapshot, photo?: string) {
  const { design, content } = snapshot;
  const header = <Header snapshot={snapshot} photo={photo} />;
  const hasName = !content.hiddenFields.includes('name') && Boolean(content.personal.name?.trim());
  const hasHeader = personalFields.some(([key]) => !content.hiddenFields.includes(key) && content.personal[key]?.trim())
    || content.links.some(link => !link.hidden && (link.label.trim() || link.url.trim()))
    || Boolean(photo && !content.hiddenFields.includes('photo') && design.header.photo !== 'none');
  const batches = groups(content.sections, hasHeader);
  const page = pageStyle(design);
  const metadata = { title: content.hiddenFields.includes('name') ? 'Resume' : content.personal.name || 'Resume' };
  if (design.columns === 1) {
    return pdf(<Document {...metadata}>{batches.map((batch, index) => <Page key={index} size={design.size} style={page}>
      {index === 0 && header}
      {design.repeatingHeader && hasName && <View fixed render={({ pageNumber }) => pageNumber === 1 ? null : <Header snapshot={snapshot} repeat />} />}
      {batch.flatMap(section => sectionBlocks(section, design)).map(blockView)}
      <PageNumber design={design} />
    </Page>)}</Document>).toBlob();
  }
  const width = points[design.size][0] - page.paddingLeft - page.paddingRight;
  const height = points[design.size][1] - page.paddingTop - page.paddingBottom;
  const columnSpace = width - design.spacing.column;
  const sidebarWidth = columnSpace * design.ratio;
  const mainWidth = columnSpace - sidebarWidth;
  const repeatHeader = <Header snapshot={snapshot} repeat />;
  const headerHeight = hasHeader ? (await measure([{ content: <View>{header}</View> }], width))[0] : 0;
  const repeatHeight = design.repeatingHeader && hasName ? (await measure([{ content: repeatHeader }], width))[0] + design.spacing.heading : 0;
  const pages: ReactNode[] = [];
  for (const batch of batches) {
    const main = batch.filter(section => section.column === 'main').flatMap(section => sectionBlocks(section, design));
    const sidebar = batch.filter(section => section.column === 'sidebar').flatMap(section => sectionBlocks(section, design));
    const first = pages.length === 0;
    const capacity = (index: number) => height - (first && index === 0 ? headerHeight : repeatHeight) - 2;
    if (capacity(0) < 0 || capacity(1) < 0) throw new Error('The PDF header is taller than the page. Reduce the text size or margins.');
    const [mainLayout, sideLayout] = await Promise.all([
      fitBlocks(main, mainWidth, capacity(1)), fitBlocks(sidebar, sidebarWidth, capacity(1)),
    ]);
    const mainPages = place(mainLayout.blocks, mainLayout.heights, capacity);
    const sidePages = place(sideLayout.blocks, sideLayout.heights, capacity);
    for (let index = 0; index < Math.max(mainPages.length, sidePages.length); index += 1) {
      const pageHeight = points[design.size][1];
      pages.push(<Page key={pages.length} size={design.size} style={{ ...page, minHeight: pageHeight, maxHeight: pageHeight }} wrap={false}>
        {pages.length === 0 ? header : design.repeatingHeader && hasName ? repeatHeader : null}
        <View style={{ flexDirection: design.sidebar === 'left' ? 'row-reverse' : 'row', gap: design.spacing.column }}>
          <View style={{ width: mainWidth }}>{mainPages[index]?.map(blockView)}</View>
          <View style={{ width: sidebarWidth }}>{sidePages[index]?.map(blockView)}</View>
        </View>
        <PageNumber design={design} />
      </Page>);
    }
  }
  return pdf(<Document {...metadata}>{pages}</Document>).toBlob();
}

export const previewStyle = (width: number): CSSProperties => ({ width, maxWidth: 'none' });
