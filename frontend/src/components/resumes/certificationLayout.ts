// The PDF renderer uses exact point widths, not HTML/CSS grid geometry.
export function certificationCellWidth(availableWidth: number, columns: number, gap: number) {
  const width = (availableWidth - gap * (columns - 1)) / columns;
  if (!Number.isFinite(width) || columns < 1 || columns > 4 || !Number.isInteger(columns) || gap < 0 || width < 24) {
    throw new Error('Certification columns and horizontal spacing exceed the available width. Reduce the number of certificates per row or the horizontal space.');
  }
  return width;
}
