export function getCategorySkuCode(category?: { slug?: string | null; name?: string | null }): string {
  const haystack = `${category?.slug ?? ''} ${category?.name ?? ''}`.toLowerCase();

  if (haystack.includes('tanzania')) return 'TZ';
  if (haystack.includes('running')) return 'RN';
  if (haystack.includes('training')) return 'TR';
  if (haystack.includes('jacket')) return 'JK';
  if (haystack.includes('tracksuit')) return 'TS';
  if (haystack.includes('accessor')) return 'AC';
  if (haystack.includes('football')) return 'FB';
  if (haystack.includes('lifestyle') || haystack.includes('streetwear')) return 'LS';

  return 'OT';
}

export function formatCategorySku(categoryCode: string, sequentialNumber: number): string {
  const normalizedCode = categoryCode.trim().toUpperCase() || 'OT';
  const safeNum = Math.max(1, Math.floor(sequentialNumber));
  return `VLT-${normalizedCode}-${String(safeNum).padStart(3, '0')}`;
}
