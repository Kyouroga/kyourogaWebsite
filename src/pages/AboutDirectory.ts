import { getProfileLinkDisplay, normalizeProfileLink } from '../utils/profileLinks';

interface PublicMember {
	name: string;
	role: string;
	bio: string;
	profile_links: string[];
	public_note: string;
}

function createText<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	className: string,
	text: string,
): HTMLElementTagNameMap[K] {
	const element = document.createElement(tag);
	element.className = className;
	element.textContent = text;
	return element;
}

function addProfileLink(links: HTMLElement, value: string): void {
	const url = normalizeProfileLink(value);
	if (!url) {
		return;
	}
	const display = getProfileLinkDisplay(url);
	const link = document.createElement('a');
	link.href = url;
	link.target = '_blank';
	link.rel = 'noopener noreferrer';
	link.setAttribute('aria-label', `${display.label} profile`);
	link.title = display.label;
	const iconElement = document.createElement('i');
	iconElement.className = display.icon;
	iconElement.setAttribute('aria-hidden', 'true');
	link.append(iconElement);
	links.append(link);
}

function renderMember(member: PublicMember): HTMLElement {
	const card = document.createElement('article');
	card.className = 'about-member-card';

	if (member.public_note) {
		const note = document.createElement('blockquote');
		note.className = 'about-member-note';
		note.append(createText('p', '', member.public_note));
		card.append(note);
	}

	const heading = document.createElement('header');
	heading.className = 'about-member-card-heading';
	const initials = member.name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase();
	heading.append(
		createText('span', 'about-member-avatar', initials || '?'),
	);
	const nameGroup = document.createElement('div');
	nameGroup.append(
		createText('h3', 'about-member-name', member.name),
		createText('p', 'about-member-role', member.role),
	);
	heading.append(nameGroup);

	card.append(heading, createText('p', 'about-member-bio', member.bio));

	const links = document.createElement('nav');
	links.className = 'about-member-links';
	links.setAttribute('aria-label', `${member.name} profiles`);
	for (const profileLink of member.profile_links) {
		addProfileLink(links, profileLink);
	}
	if (links.childElementCount > 0) {
		card.append(links);
	}
	return card;
}

export async function initializeAboutDirectory(app: HTMLDivElement): Promise<void> {
	const status = app.querySelector<HTMLElement>('[data-about-members-status]');
	const grid = app.querySelector<HTMLElement>('[data-about-member-grid]');
	if (!status || !grid) {
		return;
	}
	try {
		const response = await fetch('/api/about/members', { cache: 'no-store' });
		if (!response.ok) {
			throw new Error('Member profiles are unavailable right now. Please try again later.');
		}
		const directoryResponse = await response.json() as { members?: PublicMember[] };
		if (!Array.isArray(directoryResponse.members)) {
			throw new Error('Member profiles could not be loaded. Please try again later.');
		}
		grid.replaceChildren(...directoryResponse.members.map(renderMember));
		if (directoryResponse.members.length === 0) {
			status.textContent = 'Member profiles will appear here once they have been added.';
			status.setAttribute('data-empty', 'true');
		} else {
			status.hidden = true;
		}
	} catch (error) {
		status.textContent = error instanceof Error ? error.message : 'Member profiles could not be loaded.';
		status.hidden = false;
		status.removeAttribute('data-empty');
		status.setAttribute('data-error', 'true');
	}
}
