import { describe, expect, it } from 'vitest';
import { applyDirectFontParagraphStyles, type MammothElement } from '../src/utils/blogDocumentFormat';
import { highlightCodeText } from '../src/utils/blogCode';

function paragraphWithRunSizes(...runs: Array<{ fontSize: number | null; font?: string }>): MammothElement {
	return {
		type: 'paragraph',
		children: runs.map(({ fontSize, font }) => ({
			type: 'run',
			fontSize,
			font,
			children: [{ type: 'text', value: 'Heading text' }],
		})),
	};
}

const sizedParagraph = (...fontSizes: number[]): MammothElement => paragraphWithRunSizes(...fontSizes.map((fontSize) => ({ fontSize })));

describe('direct-font DOCX headings', () => {
	it.each([
		[20, 'Heading1', 'Heading 1'],
		[16, 'Heading2', 'Heading 2'],
		[14, 'Heading3', 'Heading 3'],
	] as const)('maps %s pt paragraphs to %s', (fontSize, styleId, styleName) => {
		expect(applyDirectFontParagraphStyles(sizedParagraph(fontSize))).toMatchObject({ styleId, styleName });
	});

	it('leaves mixed-size body paragraphs unchanged', () => {
		expect(applyDirectFontParagraphStyles(sizedParagraph(20, 11))).not.toHaveProperty('styleId');
	});

	it('does not override an existing Word paragraph style', () => {
		const paragraph = { ...sizedParagraph(20), styleId: 'Normal', styleName: 'Normal' };
		expect(applyDirectFontParagraphStyles(paragraph)).toMatchObject({ styleId: 'Normal', styleName: 'Normal' });
	});

	it('maps uniformly 10 pt monospace paragraphs to Code', () => {
		const paragraph = paragraphWithRunSizes({ fontSize: 10, font: 'Consolas' }, { fontSize: 10, font: 'Consolas' });
		expect(applyDirectFontParagraphStyles(paragraph)).toMatchObject({ styleId: 'Code', styleName: 'Code' });
	});

	it('leaves non-monospace 10 pt paragraphs as body text', () => {
		expect(applyDirectFontParagraphStyles(paragraphWithRunSizes({ fontSize: 10, font: 'Arial' }))).not.toHaveProperty('styleId');
	});
});

describe('code highlighting', () => {
	it('adds syntax classes while preserving code whitespace', () => {
		const source = '  const answer = 42;\n\n\t// this is spaced\n\n\treturn answer;';
		const highlighted = highlightCodeText(source);
		const highlightedText = highlighted.replace(/<[^>]+>/g, '');

		expect(highlighted).toContain('hljs-');
		expect(highlightedText).toBe(source);
	});

	it('escapes markup in code instead of treating it as HTML', () => {
		expect(highlightCodeText('<script>alert(1)</script>')).not.toContain('<script>');
	});
});