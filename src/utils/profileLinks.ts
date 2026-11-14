export interface ProfileLinkDisplay {
	label: string;
	icon: string;
}

export function normalizeProfileLink(value: string): string | null {
	const trimmed = value.trim();
	if (!trimmed) {
		return '';
	}
	if (trimmed.length > 300 || (/^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) && !/^https?:\/\//i.test(trimmed))) {
		return null;
	}

	const withoutProtocol = trimmed.replace(/^https?:\/\//i, '');
	try {
		const url = new URL(`https://${withoutProtocol}`);
		if (url.protocol !== 'https:' || !url.hostname.includes('.') || url.username || url.password) {
			return null;
		}
		return url.href.length <= 300 ? url.href : null;
	} catch {
		return null;
	}
}

export function getProfileLinkDisplay(value: string): ProfileLinkDisplay {
	let hostname: string;
	try {
		hostname = new URL(value).hostname.toLowerCase().replace(/^www\./, '');
	} catch {
		return { label: 'Website', icon: 'fa-solid fa-globe' };
	}

	const services: Array<{ domains: string[]; label: string; icon: string }> = [
		{ domains: ['github.com'], label: 'GitHub', icon: 'fa-brands fa-github' },
		{ domains: ['modrinth.com'], label: 'Modrinth', icon: 'fa-solid fa-cubes' },
		{ domains: ['instagram.com'], label: 'Instagram', icon: 'fa-brands fa-instagram' },
		{ domains: ['x.com', 'twitter.com'], label: 'X', icon: 'fa-brands fa-x-twitter' },
		{ domains: ['facebook.com'], label: 'Facebook', icon: 'fa-brands fa-facebook' },
		{ domains: ['youtube.com', 'youtu.be'], label: 'YouTube', icon: 'fa-brands fa-youtube' },
		{ domains: ['discord.com', 'discord.gg'], label: 'Discord', icon: 'fa-brands fa-discord' },
		{ domains: ['tiktok.com'], label: 'TikTok', icon: 'fa-brands fa-tiktok' },
		{ domains: ['linkedin.com'], label: 'LinkedIn', icon: 'fa-brands fa-linkedin' },
		{ domains: ['twitch.tv'], label: 'Twitch', icon: 'fa-brands fa-twitch' },
	];
	const service = services.find(({ domains }) => domains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`)));
	if (service) {
		return { label: service.label, icon: service.icon };
	}
	return {
		label: hostname,
		icon: 'fa-solid fa-globe',
	};
}
