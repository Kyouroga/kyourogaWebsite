import { getProfileLinkDisplay, normalizeProfileLink } from '../utils/profileLinks';

interface PublicMember {
	name: string;
	role: string;
	bio: string;
	profile_links: string[];
	public_note: string;
	avatar_url?: string | null;
}

const MEMBER_ROLE_RANK: Readonly<Record<string, number>> = {
	'lead developer': 0,
	'developer': 1,
	'collaborator': 2,
	'contributor': 3,
};

function getMemberRoleRank(role: string): number {
	return MEMBER_ROLE_RANK[role.trim().toLowerCase()] ?? 4;
}

function compareMembers(a: PublicMember, b: PublicMember): number {
	const roleDifference = getMemberRoleRank(a.role) - getMemberRoleRank(b.role);
	return roleDifference || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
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
	card.dataset.memberRoleRank = String(getMemberRoleRank(member.role));
	card.dataset.memberRole = member.role.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');

	if (member.public_note) {
		const note = document.createElement('blockquote');
		note.className = 'about-member-note is-collapsed';
		const noteText = createText('p', '', member.public_note);
		const toggle = createText('button', 'about-member-note-toggle', '…');
		toggle.type = 'button';
		toggle.hidden = true;
		toggle.setAttribute('aria-label', 'Expand note');
		toggle.setAttribute('aria-expanded', 'false');
		toggle.addEventListener('click', () => {
			const expanded = note.classList.toggle('is-expanded');
			note.classList.toggle('is-collapsed', !expanded);
			toggle.textContent = expanded ? 'Minimize' : '…';
			toggle.setAttribute('aria-label', expanded ? 'Collapse note' : 'Expand note');
			toggle.setAttribute('aria-expanded', String(expanded));
		});
		note.append(
			noteText,
			toggle,
		);
		card.append(note);
	} else {
		const notePlaceholder = document.createElement('div');
		notePlaceholder.className = 'about-member-note-placeholder';
		notePlaceholder.setAttribute('aria-hidden', 'true');
		notePlaceholder.append(
			createText('span', 'about-member-note-placeholder-line', ''),
			createText('span', 'about-member-note-placeholder-line', ''),
			createText('span', 'about-member-note-placeholder-dot', ''),
		);
		card.append(notePlaceholder);
	}

	const heading = document.createElement('header');
	heading.className = 'about-member-card-heading';
	const initials = member.name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase();
	const avatar = createText('span', 'about-member-avatar', initials || '?');
	if (member.avatar_url) {
		const image = document.createElement('img');
		image.src = member.avatar_url;
		image.alt = '';
		image.loading = 'lazy';
		image.decoding = 'async';
		image.setAttribute('aria-hidden', 'true');
		image.addEventListener('error', () => image.remove());
		avatar.append(image);
	}
	heading.append(
		avatar,
	);
	const nameGroup = document.createElement('div');
	nameGroup.append(
		createText('h3', 'about-member-name', member.name),
		createText('p', 'about-member-role', member.role),
	);
	heading.append(nameGroup);

	const bio = createText('p', 'about-member-bio', member.bio);
	card.append(heading, bio);

	const links = document.createElement('nav');
	links.className = 'about-member-links';
	links.setAttribute('aria-label', `${member.name} profiles`);
	for (const profileLink of member.profile_links) {
		addProfileLink(links, profileLink);
	}
	if (links.childElementCount === 0) {
		const placeholder = document.createElement('span');
		placeholder.className = 'about-member-links-empty';
		placeholder.append(
			createText('i', 'fa-solid fa-link', ''),
			createText('span', 'about-member-links-empty-line', ''),
			createText('span', 'about-member-links-empty-line', ''),
			createText('span', 'about-member-links-empty-dot', ''),
		);
		placeholder.firstElementChild?.setAttribute('aria-hidden', 'true');
		links.append(placeholder);
	}
	card.append(links);
	return card;
}

export async function initializeAboutDirectory(app: HTMLDivElement): Promise<void> {
	const status = app.querySelector<HTMLElement>('[data-about-members-status]');
	const grid = app.querySelector<HTMLElement>('[data-about-member-grid]');
	if (!status || !grid) {
		return;
	}
	grid.innerHTML = Array.from({ length: 4 }, () => `
		<div class="about-member-card about-member-card--skeleton" aria-hidden="true">
			<div class="about-member-card-heading"><span class="app-skeleton app-skeleton-avatar"></span><span class="app-skeleton-copy"><span class="app-skeleton-line app-skeleton-line--title"></span><span class="app-skeleton-line app-skeleton-line--short"></span></span></div>
			<span class="app-skeleton-line app-skeleton-line--role"></span>
			<span class="app-skeleton-line app-skeleton-line--body"></span>
			<span class="app-skeleton-line app-skeleton-line--body-short"></span>
			<span class="app-skeleton-actions"></span>
		</div>`).join('');
	try {
		const response = await fetch('/api/about/members', { cache: 'no-store' });
		if (!response.ok) {
			throw new Error('Member profiles are unavailable right now. Please try again later.');
		}
		const directoryResponse = await response.json() as { members?: PublicMember[] };
		if (!Array.isArray(directoryResponse.members)) {
			throw new Error('Member profiles could not be loaded. Please try again later.');
		}
		const orderedMembers = [...directoryResponse.members].sort(compareMembers);
		grid.replaceChildren(...orderedMembers.map(renderMember));
		const syncBioHeights = (): void => {
			const bios = [...grid.querySelectorAll<HTMLElement>('.about-member-bio')];
			for (const bio of bios) {
				bio.style.height = 'auto';
			}
			const sharedHeight = Math.ceil(Math.max(0, ...bios.map((bio) => bio.getBoundingClientRect().height)));
			for (const bio of bios) {
				bio.style.height = `${sharedHeight}px`;
			}
		};
		let bioResizeFrame = 0;
		window.addEventListener('resize', () => {
			window.cancelAnimationFrame(bioResizeFrame);
			bioResizeFrame = window.requestAnimationFrame(syncBioHeights);
		}, { passive: true });
		requestAnimationFrame(() => {
			syncBioHeights();
			for (const note of grid.querySelectorAll<HTMLElement>('.about-member-note')) {
				const text = note.querySelector<HTMLElement>('p');
				const toggle = note.querySelector<HTMLButtonElement>('.about-member-note-toggle');
				if (text && toggle && text.scrollHeight > text.clientHeight + 1) {
					toggle.hidden = false;
				} else {
					note.classList.remove('is-collapsed');
				}
			}
		});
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
