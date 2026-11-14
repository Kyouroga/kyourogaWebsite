import { describe, expect, it } from 'vitest';
import { getProfileLinkDisplay, normalizeProfileLink } from '../src/utils/profileLinks';

describe('profile links', () => {
	it('adds https to pasted domains and upgrades http links', () => {
		expect(normalizeProfileLink('github.com/Kyouroga')).toBe('https://github.com/Kyouroga');
		expect(normalizeProfileLink('http://instagram.com/member')).toBe('https://instagram.com/member');
	});

	it('rejects non-web protocols, credentials, and oversized links', () => {
		expect(normalizeProfileLink('javascript:alert(1)')).toBeNull();
		expect(normalizeProfileLink('https://user:password@example.com')).toBeNull();
		expect(normalizeProfileLink(`example.com/${'a'.repeat(300)}`)).toBeNull();
	});

	it('detects supported services and uses a generic icon for other websites', () => {
		expect(getProfileLinkDisplay('https://www.instagram.com/member')).toEqual({
			label: 'Instagram',
			icon: 'fa-brands fa-instagram',
		});
		expect(getProfileLinkDisplay('https://portfolio.example/member')).toEqual({
			label: 'portfolio.example',
			icon: 'fa-solid fa-globe',
		});
	});
});
