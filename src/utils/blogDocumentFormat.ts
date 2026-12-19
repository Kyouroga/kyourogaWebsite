export interface MammothElement {
	type?: string;
	children?: MammothElement[];
	styleId?: string | null;
	styleName?: string | null;
	font?: string | null;
	fontSize?: number | null;
	value?: string;
}

const headingStyles = new Map<number, { styleId: string; styleName: string }>([
	[20, { styleId: 'Heading1', styleName: 'Heading 1' }],
	[16, { styleId: 'Heading2', styleName: 'Heading 2' }],
	[14, { styleId: 'Heading3', styleName: 'Heading 3' }],
]);

function containsText(element: MammothElement): boolean {
	if (element.type === 'text') return Boolean(element.value?.trim());
	return element.children?.some(containsText) || false;
}

function getTextRuns(element: MammothElement): MammothElement[] {
	if (element.type === 'run') return containsText(element) ? [element] : [];
	return element.children?.flatMap(getTextRuns) || [];
}

export function applyDirectFontParagraphStyles(element: MammothElement): MammothElement {
	const children = element.children?.map(applyDirectFontParagraphStyles);
	const transformed = children ? { ...element, children } : element;
	if (element.type !== 'paragraph' || element.styleId) return transformed;

	const textRuns = getTextRuns(element);
	if (textRuns.length && textRuns.every((run) => run.fontSize === 10 && /(?:mono|code|courier|consol)/i.test(run.font || ''))) {
		return { ...transformed, styleId: 'Code', styleName: 'Code' };
	}

	const runSizes = textRuns.map((run) => run.fontSize ?? null);
	if (!runSizes.length || runSizes.some((size) => size !== runSizes[0])) return transformed;

	const headingStyle = headingStyles.get(runSizes[0] ?? Number.NaN);
	return headingStyle ? { ...transformed, ...headingStyle } : transformed;
}