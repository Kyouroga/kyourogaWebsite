import { describe, expect, it } from 'vitest';
import { routes } from '../src/routing/routes';
import { joinPath } from '../src/utils/paths';

describe('site routes', () => {
	it('includes the home, about, and contact pages', () => {
		expect(routes).toEqual({
			home: '/',
			about: '/about',
			blog: '/blog',
			contact: '/contact',
		});
	});

	it('joins route segments without duplicate slashes', () => {
		expect(joinPath('/projects/', '/ideas')).toBe('/projects/ideas');
	});
});
