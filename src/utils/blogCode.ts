import hljs from 'highlight.js/lib/common';

export function highlightCodeText(source: string): string {
	return hljs.highlightAuto(source).value;
}