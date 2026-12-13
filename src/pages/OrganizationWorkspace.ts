import type { WorkspaceAnnouncement, WorkspaceInboxController } from './WorkspaceInbox';
import { normalizeProfileLink } from '../utils/profileLinks';

interface OrganizationMember {
	id?: string;
	name: string;
	email: string;
	role: string;
	bio: string;
	profile_links: string[];
	public_note: string;
	avatar_url?: string | null;
	discord_avatar_url?: string | null;
	avatar_source?: string;
	has_uploaded_avatar?: boolean;
	discord_connected?: boolean;
	has_discord_avatar?: boolean;
	is_admin_staff: boolean;
	is_public: boolean;
}

interface ApiMessage {
	message?: string;
}

interface BlogPost {
	id: string;
	author_id: string;
	author_name: string;
	title: string;
	slug: string;
	excerpt: string;
	content_html: string;
	category: string;
	tags: string[];
	cover_image_url: string | null;
	status: 'draft' | 'pending_review' | 'changes_requested' | 'published' | 'archived';
	published_at: string | null;
	created_at: string;
	updated_at: string;
}

interface AccountDeletionRequest {
	status: 'pending' | 'scheduled' | 'denied' | 'canceled' | 'completed';
	requested_at: string;
	reviewed_at: string | null;
	scheduled_for: string | null;
}

interface ManagedAccountDeletionRequest extends AccountDeletionRequest {
	id: string;
	member_id: string;
	name: string;
	email: string;
	role: string;
}

interface WorkspaceSecurityResponse {
	password_changed_at: string | null;
	active_sessions: Array<{
		current: boolean;
		user_agent: string;
		created_at: string;
		last_seen_at: string;
		expires_at: string;
	}>;
	events: Array<{ event_type: string; user_agent: string; created_at: string }>;
}

type SettingsView = 'profile' | 'account' | 'appearance' | 'password' | 'sessions' | 'security-log';

async function getApiMessage(response: Response, fallback: string): Promise<string> {
	try {
		const result = await response.json() as ApiMessage;
		return result.message || fallback;
	} catch {
		return fallback;
	}
}

function setStatus(element: HTMLElement | null, message: string, isError = false): void {
	if (!element) {
		return;
	}
	element.textContent = message;
	element.hidden = message.length === 0;
	if (isError) {
		element.setAttribute('data-error', 'true');
	} else {
		element.removeAttribute('data-error');
	}
}

export function initializeOrganizationWorkspace(app: HTMLDivElement, inbox: WorkspaceInboxController): void {
	const login = app.querySelector<HTMLElement>('[data-member-login]');
	const managementNav = app.querySelector<HTMLElement>('[data-management-nav]');
	const workspaceNavigation = app.querySelector<HTMLElement>('[data-workspace-nav]');
	const workspaceShell = app.querySelector<HTMLElement>('[data-member-dashboard]');
	const sidebarCollapseButton = app.querySelector<HTMLButtonElement>('[data-workspace-nav-collapse]');
	const mobileNavigationToggle = app.querySelector<HTMLButtonElement>('[data-workspace-mobile-nav-toggle]');
	const mobileNavigationClose = app.querySelector<HTMLButtonElement>('[data-workspace-mobile-nav-close]');
	const dashboard = app.querySelector<HTMLElement>('[data-member-dashboard]');
	const loginForm = app.querySelector<HTMLFormElement>('[data-member-login-form]');
	const profileForm = app.querySelector<HTMLFormElement>('[data-member-profile-form]');
	const loginStatus = app.querySelector<HTMLElement>('[data-member-login-status]');
	const profileStatus = app.querySelector<HTMLElement>('[data-member-profile-status]');
	const profileAvatarImage = app.querySelector<HTMLImageElement>('[data-profile-avatar-image]');
	const profileAvatarInitials = app.querySelector<HTMLElement>('[data-profile-avatar-initials]');
	const profileAvatarFile = app.querySelector<HTMLInputElement>('[data-profile-avatar-file]');
	const profileAvatarStatus = app.querySelector<HTMLElement>('[data-profile-avatar-status]');
	const profileDiscordConnectButton = app.querySelector<HTMLButtonElement>('[data-profile-discord-connect]');
	const profileAvatarUseDiscordButton = app.querySelector<HTMLButtonElement>('[data-profile-avatar-use-discord]');
	const profileAvatarUseUploadButton = app.querySelector<HTMLButtonElement>('[data-profile-avatar-use-upload]');
	const profileAvatarRemoveButton = app.querySelector<HTMLButtonElement>('[data-profile-avatar-remove]');
	const profileDiscordDisconnectButton = app.querySelector<HTMLButtonElement>('[data-profile-discord-disconnect]');
	const accountName = app.querySelector<HTMLElement>('[data-member-account-name]');
	const settingsAccountName = app.querySelector<HTMLElement>('[data-settings-account-name]');
	const settingsAccountEmail = app.querySelector<HTMLElement>('[data-settings-account-email]');
	const settingsAccountRole = app.querySelector<HTMLElement>('[data-settings-account-role]');
	const settingsAccountStatus = app.querySelector<HTMLElement>('[data-settings-account-status]');
	const inboxStatus = app.querySelector<HTMLElement>('[data-inbox-status]');
	const overviewMemberName = app.querySelector<HTMLElement>('[data-overview-member-name]');
	const managedMemberSelect = app.querySelector<HTMLSelectElement>('[data-managed-member-select]');
	const managedMemberSearch = app.querySelector<HTMLInputElement>('#managed-member-search');
	const managedMemberHint = app.querySelector<HTMLElement>('[data-managed-member-hint]');
	const managedMemberOptions = app.querySelector<HTMLElement>('[data-managed-member-options]');
	const managedMembersEmpty = app.querySelector<HTMLElement>('[data-managed-members-empty]');
	const accountDeletionStatus = app.querySelector<HTMLElement>('[data-account-deletion-status]');
	const requestAccountDeletionButton = app.querySelector<HTMLButtonElement>('[data-request-account-deletion]');
	const cancelAccountDeletionButton = app.querySelector<HTMLButtonElement>('[data-cancel-account-deletion]');
	const accountDeletionDialog = app.querySelector<HTMLDialogElement>('[data-account-deletion-dialog]');
	const accountDeletionDialogTitle = app.querySelector<HTMLElement>('[data-account-deletion-dialog-title]');
	const accountDeletionDialogDescription = app.querySelector<HTMLElement>('[data-account-deletion-dialog-description]');
	const accountDeletionDialogStatus = app.querySelector<HTMLElement>('[data-account-deletion-dialog-status]');
	const confirmAccountDeletionButton = app.querySelector<HTMLButtonElement>('[data-confirm-account-deletion]');
	const dismissAccountDeletionDialogButton = app.querySelector<HTMLButtonElement>('[data-cancel-account-deletion-dialog]');
	const deletionRequestsCard = app.querySelector<HTMLElement>('[data-deletion-requests-card]');
	const deletionRequestList = app.querySelector<HTMLElement>('[data-deletion-request-list]');
	const managedMemberDialog = app.querySelector<HTMLDialogElement>('[data-managed-member-dialog]');
	const managedMemberForm = app.querySelector<HTMLFormElement>('[data-managed-member-form]');
	const managedRole = app.querySelector<HTMLSelectElement>('[data-managed-role-value]');
	const managedRoleToggle = app.querySelector<HTMLButtonElement>('[data-managed-role-toggle]');
	const managedRoleLabel = app.querySelector<HTMLElement>('[data-managed-role-label]');
	const managedRoleMenu = app.querySelector<HTMLElement>('[data-managed-role-menu]');
	const managedRoleOptions = app.querySelector<HTMLElement>('[data-managed-role-options]');
	const closeManagedMemberButtons = app.querySelectorAll<HTMLButtonElement>('[data-close-managed-member]');
	const addMemberForm = app.querySelector<HTMLFormElement>('[data-add-member-form]');
	const addMemberDialog = app.querySelector<HTMLDialogElement>('[data-add-member-dialog]');
	const addMemberButton = app.querySelector<HTMLButtonElement>('[data-toggle-add-member]');
	const closeAddMemberButton = app.querySelector<HTMLButtonElement>('[data-close-add-member]');
	const cancelAddMemberButton = app.querySelector<HTMLButtonElement>('[data-cancel-add-member]');
	const removeMemberButton = app.querySelector<HTMLButtonElement>('[data-remove-member]');
	const removeMemberDialog = app.querySelector<HTMLDialogElement>('[data-remove-member-dialog]');
	const removeMemberName = app.querySelector<HTMLElement>('[data-remove-member-name]');
	const cancelRemoveMemberButton = app.querySelector<HTMLButtonElement>('[data-cancel-remove-member]');
	const confirmRemoveMemberButton = app.querySelector<HTMLButtonElement>('[data-confirm-remove-member]');
	const addMemberStatus = app.querySelector<HTMLElement>('[data-add-member-status]');
	const managementStatus = app.querySelector<HTMLElement>('[data-management-status]');
	const managedProfileStatus = app.querySelector<HTMLElement>('[data-managed-profile-status]');
	const announcementForm = app.querySelector<HTMLFormElement>('[data-announcement-form]');
	const announcementStatus = app.querySelector<HTMLElement>('[data-announcement-status]');
	const announcementAudience = app.querySelector<HTMLInputElement>('#announcement-audience');
	const announcementRecipientToggle = app.querySelector<HTMLButtonElement>('[data-announcement-recipient-toggle]');
	const announcementRecipientLabel = app.querySelector<HTMLElement>('[data-announcement-recipient-label]');
	const announcementRecipientMenu = app.querySelector<HTMLElement>('[data-announcement-recipient-menu]');
	const announcementMemberList = app.querySelector<HTMLElement>('[data-announcement-member-list]');
	const announcementMemberEmpty = app.querySelector<HTMLElement>('[data-announcement-member-empty]');
	const newMemberRole = app.querySelector<HTMLSelectElement>('[data-new-member-role-value]');
	const newMemberRoleToggle = app.querySelector<HTMLButtonElement>('[data-new-member-role-toggle]');
	const newMemberRoleLabel = app.querySelector<HTMLElement>('[data-new-member-role-label]');
	const newMemberRoleMenu = app.querySelector<HTMLElement>('[data-new-member-role-menu]');
	const newMemberRoleOptions = app.querySelector<HTMLElement>('[data-new-member-role-options]');
	const addMemberPermission = app.querySelector<HTMLElement>('.workspace-add-member-permission');
	const passwordChangeForm = app.querySelector<HTMLFormElement>('[data-password-change-form]');
	const passwordChangeStatus = app.querySelector<HTMLElement>('[data-password-change-status]');
	const loginPassword = app.querySelector<HTMLInputElement>('#member-password');
	const passwordToggle = app.querySelector<HTMLButtonElement>('[data-password-toggle]');
	const loginSubmitLabel = app.querySelector<HTMLElement>('[data-member-login-submit-label]');
	const newPassword = app.querySelector<HTMLInputElement>('#new-password');
	const confirmPassword = app.querySelector<HTMLInputElement>('#confirm-password');
	const passwordStrength = app.querySelector<HTMLMeterElement>('[data-password-strength]');
	const passwordStrengthLabel = app.querySelector<HTMLElement>('[data-password-strength-label]');
	const passwordMatchNote = app.querySelector<HTMLElement>('[data-password-match-note]');
	const activeSessionsList = app.querySelector<HTMLElement>('[data-active-sessions]');
	const securityEventsList = app.querySelector<HTMLElement>('[data-security-events]');
	const passwordChangedStatus = app.querySelector<HTMLElement>('[data-password-changed]');
	const revokeOtherSessionsButton = app.querySelector<HTMLButtonElement>('[data-revoke-other-sessions]');
	const revokeAllSessionsButton = app.querySelector<HTMLButtonElement>('[data-revoke-all-sessions]');
	if (!login || !dashboard || !loginForm || !profileForm) {
		return;
	}
	// This state follows the signed-in user and controls which profile and management features are shown.
	let currentMember: OrganizationMember | null = null;
	const newBlogButton = app.querySelector<HTMLButtonElement>('[data-blog-new]');
	if (newBlogButton) newBlogButton.hidden = true;
	let pendingDeletionRequestCount = 0;
	let pendingAvatarSource = '';
	let removeUploadedAvatar = false;
	let stagedAvatarUploadKey: string | null = null;
	let avatarPreviewObjectUrl: string | null = null;
	let managedMembers: OrganizationMember[] = [];
	// Keep an activity timer locally while the server also checks and refreshes the real session.
	const inactivityLimitMs = 24 * 60 * 60 * 1000;
	const sessionRefreshIntervalMs = 5 * 60 * 1000;
	let inactivityTimeout: number | undefined;
	let lastActivityAt = 0;
	let lastSessionRefreshAt = 0;
	let sessionActive = false;
	let sessionRefreshInFlight = false;
	const normalizeProfileBio = (value: string): string => value.replace(/\s+/g, ' ').replace(/^ /, '');
	const updateCharacterCount = (field: HTMLInputElement | HTMLTextAreaElement): void => {
		const counter = app.querySelector<HTMLElement>(`[data-character-count-for="${field.id}"]`);
		if (counter && field.maxLength > 0) {
			counter.textContent = `${field.value.length} / ${field.maxLength} characters`;
		}
	};
	app.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[maxlength], textarea[maxlength]').forEach((field) => {
		if (!app.querySelector(`[data-character-count-for="${field.id}"]`)) return;
		field.addEventListener('input', () => {
			if (field.id === 'profile-bio') {
				field.value = normalizeProfileBio(field.value);
			}
			updateCharacterCount(field);
		});
		updateCharacterCount(field);
	});

	const stopSessionActivityTracking = (): void => {
		sessionActive = false;
		if (inactivityTimeout !== undefined) {
			window.clearTimeout(inactivityTimeout);
			inactivityTimeout = undefined;
		}
	};

	const expireSessionForInactivity = async (): Promise<void> => {
		if (!sessionActive) return;
		stopSessionActivityTracking();
		try {
			const response = await fetch('/api/member/auth/logout', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: '{}',
			});
			if (!response.ok) {
				throw new Error(await getApiMessage(response, 'Could not end the inactive session.'));
			}
		} catch (error) {
			console.error('Could not end an inactive organization member session.', error);
		}
		showLogin();
		setStatus(loginStatus, 'You were signed out after 1 day of inactivity. Please sign in again.');
	};

	const scheduleInactivityTimeout = (): void => {
		if (inactivityTimeout !== undefined) {
			window.clearTimeout(inactivityTimeout);
		}
		const remaining = Math.max(0, inactivityLimitMs - (Date.now() - lastActivityAt));
		inactivityTimeout = window.setTimeout(() => {
			if (Date.now() - lastActivityAt >= inactivityLimitMs) {
				void expireSessionForInactivity();
			} else {
				scheduleInactivityTimeout();
			}
		}, remaining);
	};

	const refreshActiveSession = async (): Promise<void> => {
		if (!sessionActive || sessionRefreshInFlight) return;
		sessionRefreshInFlight = true;
		try {
			const response = await fetch('/api/member/auth/session', {
				credentials: 'same-origin',
				cache: 'no-store',
			});
			if (response.status === 401) {
				app.dispatchEvent(new Event('workspace-session-expired'));
				return;
			}
			if (!response.ok) {
				throw new Error(await getApiMessage(response, 'Your session could not be refreshed.'));
			}
			lastSessionRefreshAt = Date.now();
		} catch (error) {
			console.error('Could not refresh the active organization member session.', error);
			setStatus(profileStatus, error instanceof Error ? error.message : 'Your session could not be refreshed.', true);
		} finally {
			sessionRefreshInFlight = false;
		}
	};

	const handleSessionActivity = (): void => {
		if (!sessionActive || dashboard.hidden || document.visibilityState === 'hidden') return;
		const now = Date.now();
		if (now - lastActivityAt >= inactivityLimitMs) {
			void expireSessionForInactivity();
			return;
		}
		if (now - lastActivityAt < 1000) return;
		lastActivityAt = now;
		scheduleInactivityTimeout();
		if (now - lastSessionRefreshAt >= sessionRefreshIntervalMs) {
			void refreshActiveSession();
		}
	};

	const startSessionActivityTracking = (): void => {
		sessionActive = true;
		lastActivityAt = Date.now();
		lastSessionRefreshAt = lastActivityAt;
		scheduleInactivityTimeout();
	};

	for (const eventName of ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart']) {
		document.addEventListener(eventName, handleSessionActivity, { passive: true });
	}
	window.addEventListener('focus', handleSessionActivity);
	document.addEventListener('visibilitychange', handleSessionActivity);

	const formatSecurityDate = (value: string): string => {
		const date = new Date(value);
		return Number.isNaN(date.getTime())
			? value
			: new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
	};

	const renderSecurityList = (
		container: HTMLElement | null,
		items: HTMLElement[],
		emptyMessage: string,
	): void => {
		if (!container) return;
		if (items.length) {
			container.replaceChildren(...items);
			return;
		}
		const empty = document.createElement('p');
		empty.textContent = emptyMessage;
		container.replaceChildren(empty);
	};

	async function loadSecuritySettings(): Promise<void> {
		if (!activeSessionsList || !securityEventsList) return;
		try {
			const response = await fetch('/api/member/auth/security', { credentials: 'same-origin', cache: 'no-store' });
			if (!response.ok) {
				throw new Error(await getApiMessage(response, 'Could not load security settings.'));
			}
			const security = await response.json() as WorkspaceSecurityResponse;
			if (passwordChangedStatus) {
				passwordChangedStatus.textContent = security.password_changed_at
					? `Password last changed ${formatSecurityDate(security.password_changed_at)}.`
					: 'No previous password change has been recorded.';
			}
			const sessions = security.active_sessions.map((session) => {
				const item = document.createElement('article');
				item.className = 'workspace-security-item';
				const details = document.createElement('div');
				const title = document.createElement('strong');
				title.textContent = session.current ? 'This device' : (session.user_agent || 'Unknown browser or device');
				const subtitle = document.createElement('small');
				subtitle.textContent = `${session.current ? 'Current session · ' : ''}Last active ${formatSecurityDate(session.last_seen_at || session.created_at)}`;
				details.append(title, subtitle);
				const created = document.createElement('small');
				created.textContent = `Signed in ${formatSecurityDate(session.created_at)}`;
				item.append(details, created);
				return item;
			});
			renderSecurityList(activeSessionsList, sessions, 'No active sessions found.');
			if (revokeOtherSessionsButton) {
				revokeOtherSessionsButton.disabled = security.active_sessions.filter((session) => !session.current).length === 0;
			}
			const eventLabels: Record<string, string> = {
				signed_in: 'Successful sign-in',
				password_changed: 'Password changed',
				sessions_revoked: 'Other sessions signed out',
			};
			const events = security.events.map((event) => {
				const item = document.createElement('article');
				item.className = 'workspace-security-item';
				const title = document.createElement('strong');
				title.textContent = eventLabels[event.event_type] || 'Account security update';
				const subtitle = document.createElement('small');
				subtitle.textContent = event.user_agent || 'Browser or device not recorded';
				const created = document.createElement('small');
				created.textContent = formatSecurityDate(event.created_at);
				item.append(title, subtitle, created);
				return item;
			});
			renderSecurityList(securityEventsList, events, 'No recent security activity.');
		} catch (error) {
			const message = error instanceof Error ? error.message : 'Could not load security settings.';
			setStatus(passwordChangeStatus, message, true);
			renderSecurityList(activeSessionsList, [], message);
			renderSecurityList(securityEventsList, [], message);
		}
	}

	const settingsViewPaths: Record<SettingsView, string> = {
		profile: '/workspace/settings/profile-details',
		account: '/workspace/settings/account',
		appearance: '/workspace/settings/appearance',
		password: '/workspace/settings/password',
		sessions: '/workspace/settings/sessions',
		'security-log': '/workspace/settings/security-log',
	};
	const settingsMenuItems = [
		{
			link: app.querySelector<HTMLButtonElement>('[data-settings-menu-toggle="profile"]'),
			subnav: app.querySelector<HTMLElement>('#workspace-settings-subnav'),
		},
		{
			link: app.querySelector<HTMLButtonElement>('[data-settings-menu-toggle="security"]'),
			subnav: app.querySelector<HTMLElement>('#workspace-security-subnav'),
		},
	];
	const settingsPanel = app.querySelector<HTMLElement>('[data-workspace-settings]');
	const settingsViews: SettingsView[] = ['profile', 'account', 'appearance', 'password', 'sessions', 'security-log'];
	const isSettingsView = (view: string | undefined): view is SettingsView =>
		view !== undefined && settingsViews.some((knownView) => knownView === view);
	const closeMobileWorkspaceNavigation = (): void => {
		workspaceShell?.classList.remove('is-mobile-nav-open');
		mobileNavigationToggle?.setAttribute('aria-expanded', 'false');
		mobileNavigationToggle?.setAttribute('aria-label', 'Open workspace menu');
		mobileNavigationToggle?.setAttribute('title', 'Open workspace menu');
	};
	mobileNavigationToggle?.addEventListener('click', () => {
		const isOpen = workspaceShell?.classList.toggle('is-mobile-nav-open') ?? false;
		mobileNavigationToggle.setAttribute('aria-expanded', String(isOpen));
		mobileNavigationToggle.setAttribute('aria-label', isOpen ? 'Close workspace menu' : 'Open workspace menu');
		mobileNavigationToggle.setAttribute('title', isOpen ? 'Close workspace menu' : 'Open workspace menu');
	});
	mobileNavigationClose?.addEventListener('click', closeMobileWorkspaceNavigation);
	document.addEventListener('click', (event) => {
		if (!workspaceShell?.classList.contains('is-mobile-nav-open') || !(event.target instanceof Node)) return;
		if (workspaceNavigation?.contains(event.target) || mobileNavigationToggle?.contains(event.target)) return;
		closeMobileWorkspaceNavigation();
	});
	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') closeMobileWorkspaceNavigation();
	});
	const setSettingsMenuExpanded = (subnavToUpdate: HTMLElement, expanded: boolean): void => {
		const item = settingsMenuItems.find(({ subnav }) => subnav === subnavToUpdate);
		if (!item) return;
		item.subnav?.classList.toggle('is-expanded', expanded);
		item.subnav?.setAttribute('aria-hidden', String(!expanded));
		if (item.subnav) item.subnav.inert = !expanded;
		item.link?.setAttribute('aria-expanded', String(expanded));
		settingsMenuItems[0].subnav?.closest<HTMLElement>('.workspace-nav-group')?.classList.toggle(
			'is-settings-expanded',
			settingsMenuItems.some(({ subnav }) => subnav?.classList.contains('is-expanded')),
		);
	};
	const setSettingsMenusForView = (view: SettingsView): void => {
		const isSecurityView = view === 'password' || view === 'sessions' || view === 'security-log';
		settingsMenuItems.forEach(({ subnav }) => {
			if (subnav) setSettingsMenuExpanded(subnav, subnav === settingsMenuItems[isSecurityView ? 1 : 0].subnav);
		});
	};
	const getSettingsViewFromPath = (path: string): SettingsView => {
		const normalizedPath = path.replace(/\/+$/, '') || '/workspace/settings';
		const legacyHashes: Record<string, SettingsView> = {
			'#profile-details': 'profile',
			'#account': 'account',
			'#appearance': 'appearance',
			'#profile-security': 'password',
			'#security-sessions': 'sessions',
			'#security-log': 'security-log',
		};
		return legacyHashes[window.location.hash]
			|| settingsViews.find((view) => settingsViewPaths[view] === normalizedPath)
			|| 'profile';
	};
	const setSettingsView = (view: SettingsView): void => {
		app.querySelectorAll<HTMLElement>('[data-settings-content]').forEach((content) => {
			content.hidden = content.dataset.settingsContent !== view;
		});
		app.querySelectorAll<HTMLAnchorElement>('[data-settings-view]').forEach((link) => {
			const isSelected = link.dataset.settingsView === view;
			if (isSelected) {
				link.setAttribute('aria-current', 'page');
			} else {
				link.removeAttribute('aria-current');
			}
		});
		if ((view === 'password' || view === 'sessions' || view === 'security-log') && !dashboard.hidden) {
			void loadSecuritySettings();
		}
	};

	app.querySelectorAll<HTMLAnchorElement>('[data-settings-view]').forEach((link) => {
		link.addEventListener('click', (event) => {
			const view = link.dataset.settingsView;
			if (!isSettingsView(view)) return;
			event.preventDefault();
			closeMobileWorkspaceNavigation();
			window.history.pushState(null, '', settingsViewPaths[view]);
			setSettingsMenusForView(view);
			showSection('profile', true);
		});
	});
	settingsMenuItems.forEach(({ link, subnav }) => {
		link?.addEventListener('click', (event) => {
			event.preventDefault();
			if (subnav) setSettingsMenuExpanded(subnav, subnav.getAttribute('aria-hidden') === 'true');
		});
	});
	document.addEventListener('click', (event) => {
		if (!(event.target instanceof Element)) return;
		const clickedWorkspaceLink = event.target.closest<HTMLElement>('.workspace-nav-link');
		if (!clickedWorkspaceLink) return;
		if (settingsMenuItems.some(({ link }) => link === clickedWorkspaceLink)) return;
		settingsMenuItems.forEach(({ link, subnav }) => {
			if (subnav?.classList.contains('is-expanded')) {
				setSettingsMenuExpanded(subnav, false);
			}
		});
	});
	window.addEventListener('popstate', () => {
		if (window.location.pathname.replace(/\/+$/, '').startsWith('/workspace/settings')) {
			const view = getSettingsViewFromPath(window.location.pathname);
			setSettingsView(view);
			setSettingsMenusForView(view);
		}
	});

	passwordToggle?.addEventListener('click', () => {
		if (!loginPassword) {
			return;
		}
		const showPassword = loginPassword.type === 'password';
		loginPassword.type = showPassword ? 'text' : 'password';
		passwordToggle.textContent = showPassword ? 'Hide' : 'Show';
		passwordToggle.setAttribute('aria-label', `${showPassword ? 'Hide' : 'Show'} password`);
		passwordToggle.setAttribute('aria-pressed', String(showPassword));
	});

	app.querySelectorAll<HTMLButtonElement>('[data-security-password-toggle]').forEach((toggle) => {
		toggle.addEventListener('click', () => {
			const input = toggle.parentElement?.querySelector<HTMLInputElement>('input');
			if (!input) return;
			const showPassword = input.type === 'password';
			input.type = showPassword ? 'text' : 'password';
			toggle.textContent = showPassword ? 'Hide' : 'Show';
			toggle.setAttribute('aria-label', `${showPassword ? 'Hide' : 'Show'} ${input.labels?.[0]?.textContent?.toLowerCase() || 'password'}`);
			toggle.setAttribute('aria-pressed', String(showPassword));
		});
	});

	const updatePasswordFeedback = (): void => {
		if (!newPassword || !passwordStrength || !passwordStrengthLabel) return;
		const value = newPassword.value;
		const characterTypes = [
			/[a-z]/.test(value),
			/[A-Z]/.test(value),
			/\d/.test(value),
			/[^\p{L}\p{N}]/u.test(value),
		].filter(Boolean).length;
		const score = value
			? Math.min(4, Number(value.length >= 14) + Number(value.length >= 20) + Number(characterTypes >= 2) + Number(characterTypes >= 3))
			: 0;
		passwordStrength.value = score;
		passwordStrengthLabel.textContent = [
			'Use a long, unique passphrase. Avoid personal details and reused passwords.',
			'Too short. Use at least 14 characters.',
			'Fair length. A longer unique passphrase is better.',
			'Good. Make sure this password is unique to this account.',
			'Strong length and variety. Avoid reusing it anywhere else.',
		][score];
	};
	newPassword?.addEventListener('input', updatePasswordFeedback);
	const updatePasswordMatch = (): void => {
		if (!newPassword || !confirmPassword || !passwordMatchNote) return;
		const mismatch = Boolean(confirmPassword.value && newPassword.value !== confirmPassword.value);
		confirmPassword.setCustomValidity(mismatch ? 'The passwords do not match.' : '');
		passwordMatchNote.textContent = mismatch ? 'Passwords do not match.' : '';
		passwordMatchNote.setAttribute('data-error', String(mismatch));
	};
	newPassword?.addEventListener('input', updatePasswordMatch);
	confirmPassword?.addEventListener('input', updatePasswordMatch);

	async function sendSecurityRequest(
		path: string,
		payload: Record<string, string> = {},
	): Promise<Record<string, unknown>> {
		const response = await fetch(path, {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload),
		});
		const result = await response.json() as Record<string, unknown>;
		if (!response.ok) {
			throw new Error(typeof result.message === 'string' ? result.message : 'The security action could not be completed.');
		}
		return result;
	}

	revokeOtherSessionsButton?.addEventListener('click', async () => {
		revokeOtherSessionsButton.disabled = true;
		try {
			const result = await sendSecurityRequest('/api/member/auth/security/sessions/revoke-others');
			await loadSecuritySettings();
			setStatus(passwordChangeStatus, String(result.message || 'Other sessions have been signed out.'));
		} catch (error) {
			setStatus(passwordChangeStatus, error instanceof Error ? error.message : 'Could not sign out other sessions.', true);
			revokeOtherSessionsButton.disabled = false;
		}
	});

	revokeAllSessionsButton?.addEventListener('click', async () => {
		if (!window.confirm('Sign out all devices, including this one? You will need to sign in again.')) return;
		revokeAllSessionsButton.disabled = true;
		try {
			await sendSecurityRequest('/api/member/auth/security/sessions/revoke-all');
			showLogin();
			setStatus(loginStatus, 'All sessions have been signed out.');
		} catch (error) {
			setStatus(passwordChangeStatus, error instanceof Error ? error.message : 'Could not sign out all sessions.', true);
			revokeAllSessionsButton.disabled = false;
		}
	});

	function showLogin(): void {
		stopSessionActivityTracking();
		if (!login || !dashboard) return;
		app.querySelector<HTMLDialogElement>('[data-inbox-compose-dialog]')?.close();
		addMemberDialog?.close();
		managedMemberDialog?.close();
		removeMemberDialog?.close();
		accountDeletionDialog?.close();
		inbox.clear();
		currentMember = null;
		managedMembers = [];
		loginForm?.reset();
		managementNav?.setAttribute('hidden', '');
		addMemberForm?.setAttribute('hidden', '');
		pendingDeletionRequestCount = 0;
		login.hidden = false;
		dashboard.hidden = true;
	}
	app.addEventListener('workspace-session-expired', showLogin);

	let hoverCloseTimeout: number | undefined;
	let collapseButtonTop = -1;
	const setWorkspaceSidebarCollapsed = (collapsed: boolean): void => {
		workspaceShell?.classList.toggle('is-sidebar-collapsed', collapsed);
		if (hoverCloseTimeout !== undefined) {
			window.clearTimeout(hoverCloseTimeout);
			hoverCloseTimeout = undefined;
		}
		workspaceNavigation?.classList.remove('is-sidebar-hover-expanded', 'is-sidebar-hover-closing');
		sidebarCollapseButton?.setAttribute('aria-expanded', String(!collapsed));
		sidebarCollapseButton?.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
		sidebarCollapseButton?.setAttribute('title', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
		const label = sidebarCollapseButton?.querySelector<HTMLElement>('.workspace-nav-label');
		if (label) label.textContent = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
		const icon = sidebarCollapseButton?.querySelector<HTMLElement>('i');
		icon?.classList.toggle('fa-angles-left', !collapsed);
		icon?.classList.toggle('fa-angles-right', collapsed);
	};
	if (workspaceNavigation && sidebarCollapseButton) {
		const supportsHoverExpansion = window.matchMedia('(min-width: 761px) and (hover: hover) and (pointer: fine)');
		const updateCollapseButtonTop = (): void => {
			collapseButtonTop = sidebarCollapseButton.getBoundingClientRect().top;
		};
		window.addEventListener('resize', updateCollapseButtonTop, { passive: true });
		const closeHoverExpansion = (): void => {
			if (!workspaceNavigation.classList.contains('is-sidebar-hover-expanded')) return;
			workspaceNavigation.classList.remove('is-sidebar-hover-expanded');
			workspaceNavigation.classList.add('is-sidebar-hover-closing');
			if (hoverCloseTimeout !== undefined) window.clearTimeout(hoverCloseTimeout);
			hoverCloseTimeout = window.setTimeout(() => {
				workspaceNavigation.classList.remove('is-sidebar-hover-closing');
				hoverCloseTimeout = undefined;
			}, 280);
		};
		workspaceNavigation.addEventListener('pointermove', (event: PointerEvent) => {
			if (collapseButtonTop <= 0) updateCollapseButtonTop();
			const hoverExpanded = supportsHoverExpansion.matches
				&& event.pointerType === 'mouse'
				&& workspaceShell?.classList.contains('is-sidebar-collapsed') === true
				&& event.clientY < collapseButtonTop;
			const alreadyExpanded = workspaceNavigation.classList.contains('is-sidebar-hover-expanded');
			if (hoverExpanded === alreadyExpanded) return;
			if (hoverExpanded) {
				if (hoverCloseTimeout !== undefined) {
					window.clearTimeout(hoverCloseTimeout);
					hoverCloseTimeout = undefined;
				}
				workspaceNavigation.classList.remove('is-sidebar-hover-closing');
				workspaceNavigation.classList.add('is-sidebar-hover-expanded');
			} else {
				closeHoverExpansion();
			}
		});
		workspaceNavigation.addEventListener('pointerleave', closeHoverExpansion);
	}
	try {
		setWorkspaceSidebarCollapsed(window.localStorage.getItem('kyouroga-workspace-sidebar-collapsed') === 'true');
	} catch (error) {
		console.warn('Could not load workspace sidebar preference.', error);
	}
	sidebarCollapseButton?.addEventListener('click', () => {
		const collapsed = !workspaceShell?.classList.contains('is-sidebar-collapsed');
		setWorkspaceSidebarCollapsed(collapsed);
		try {
			window.localStorage.setItem('kyouroga-workspace-sidebar-collapsed', String(collapsed));
		} catch (error) {
			console.warn('Could not save workspace sidebar preference.', error);
		}
	});

	const showSection = (requestedSection: string, preserveSettingsMenus = false): void => {
		const canManage = currentMember?.role === 'Lead Developer' || currentMember?.is_admin_staff === true;
		if (requestedSection === 'management' && !canManage) {
			window.history.replaceState(null, '', '/workspace');
		}
		const sectionName = requestedSection === 'account'
			? 'profile'
			: requestedSection === 'management' && !canManage
				? 'overview'
				: requestedSection;
		if (requestedSection === 'account') {
			window.history.replaceState(null, '', '/workspace/settings/profile-details');
		}
		const isManagement = sectionName === 'management';
		if (sectionName === 'profile') {
			const view = getSettingsViewFromPath(window.location.pathname);
			setSettingsView(view);
			if (!preserveSettingsMenus) setSettingsMenusForView(view);
		} else {
			settingsMenuItems.forEach(({ subnav }) => {
				if (subnav?.classList.contains('is-expanded')) setSettingsMenuExpanded(subnav, false);
			});
		}
		if (sectionName !== 'inbox') {
			app.querySelector<HTMLDialogElement>('[data-inbox-compose-dialog]')?.close();
		}
		if (sectionName !== 'management') {
			addMemberDialog?.close();
		}
		const navigation = workspaceNavigation;
		const managementPanel = app.querySelector<HTMLElement>('[data-workspace-panel="management"]');
		if (settingsPanel) {
			settingsPanel.hidden = sectionName !== 'profile';
		}
		if (managementPanel) {
			managementPanel.hidden = !isManagement;
		}
			// Update the sidebar and visible panel together so browser routes and the active menu stay aligned.
		navigation?.querySelectorAll<HTMLAnchorElement>('[data-workspace-route]').forEach((link) => {
			const isSelected = link.dataset.workspaceRoute === sectionName && link.dataset.workspaceRoute !== 'profile';
			link.classList.toggle('is-active', isSelected);
			if (isSelected) {
				link.setAttribute('aria-current', 'page');
			} else {
				link.removeAttribute('aria-current');
			}
		});
		app.querySelectorAll<HTMLElement>('[data-workspace-panel]').forEach((panel) => {
			panel.hidden = panel.dataset.workspacePanel !== sectionName;
		});
	};

	const setAvatarPreview = (url: string | null | undefined): void => {
		if (!profileAvatarImage || !profileAvatarInitials) return;
		if (url) {
			profileAvatarImage.src = url;
			profileAvatarImage.hidden = false;
			profileAvatarInitials.hidden = true;
		} else {
			profileAvatarImage.removeAttribute('src');
			profileAvatarImage.hidden = true;
			profileAvatarInitials.hidden = false;
		}
	};

	const syncAvatarControls = (): void => {
		if (!currentMember) return;
		const hasSelectedFile = Boolean(profileAvatarFile?.files?.length);
		if (profileAvatarUseDiscordButton) {
			profileAvatarUseDiscordButton.hidden = currentMember.discord_connected !== true
				|| currentMember.has_discord_avatar !== true
				|| pendingAvatarSource === 'discord';
		}
		if (profileAvatarUseUploadButton) {
			profileAvatarUseUploadButton.hidden = (currentMember.has_uploaded_avatar !== true && !hasSelectedFile)
				|| pendingAvatarSource === 'upload'
				|| removeUploadedAvatar;
		}
		if (profileAvatarRemoveButton) {
			profileAvatarRemoveButton.hidden = (currentMember.has_uploaded_avatar !== true && !hasSelectedFile)
				|| removeUploadedAvatar;
		}
	};

	const fillProfile = (profile: OrganizationMember): void => {
		currentMember = profile;
		if (newBlogButton) {
			newBlogButton.hidden = !['Lead Developer', 'Developer', 'Collaborator', 'Contributor'].includes(profile.role);
		}
		pendingAvatarSource = profile.avatar_source || '';
		removeUploadedAvatar = false;
		stagedAvatarUploadKey = null;
		if (avatarPreviewObjectUrl) {
			URL.revokeObjectURL(avatarPreviewObjectUrl);
			avatarPreviewObjectUrl = null;
		}
		if (profileAvatarFile) profileAvatarFile.value = '';
		const initials = profile.name.trim().charAt(0).toUpperCase() || '?';
		if (profileAvatarInitials) {
			profileAvatarInitials.textContent = initials;
		}
		if (profileAvatarImage) {
			profileAvatarImage.onerror = () => {
				profileAvatarImage.hidden = true;
				if (profileAvatarInitials) profileAvatarInitials.hidden = false;
			};
			profileAvatarImage.onload = () => {
				profileAvatarImage.hidden = false;
				if (profileAvatarInitials) profileAvatarInitials.hidden = true;
			};
			setAvatarPreview(profile.avatar_url);
		}
		if (profileDiscordConnectButton) profileDiscordConnectButton.hidden = profile.discord_connected === true;
		if (profileDiscordDisconnectButton) profileDiscordDisconnectButton.hidden = profile.discord_connected !== true;
		syncAvatarControls();
		for (let index = 1; index <= 4; index += 1) {
			const input = profileForm.elements.namedItem(`profile_link_${index}`);
			if (input instanceof HTMLInputElement) input.value = '';
		}
		for (const [fieldName, fieldValue] of Object.entries(profile)) {
			if (fieldName === 'email' || fieldName === 'profile_links') {
				if (fieldName === 'profile_links') {
					profile.profile_links.forEach((value, index) => {
						const input = profileForm.elements.namedItem(`profile_link_${index + 1}`);
						if (input instanceof HTMLInputElement) {
							input.value = value;
						}
					});
				}
				continue;
			}
			const input = profileForm.elements.namedItem(fieldName);
			if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) {
				input.value = fieldName === 'bio' ? normalizeProfileBio(String(fieldValue)) : String(fieldValue);
			}
		}
		profileForm.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[maxlength], textarea[maxlength]').forEach(updateCharacterCount);
		if (accountName) {
			accountName.textContent = profile.name;
		}
		if (settingsAccountName) settingsAccountName.textContent = profile.name;
		if (settingsAccountEmail) settingsAccountEmail.textContent = profile.email;
		if (settingsAccountRole) settingsAccountRole.textContent = profile.role;
		if (overviewMemberName) {
			overviewMemberName.textContent = profile.name;
		}
		inbox.setCanViewIdeas(profile.role !== 'Contributor');
		managementNav?.toggleAttribute('hidden', !(profile.role === 'Lead Developer' || profile.is_admin_staff));
		if (deletionRequestsCard) deletionRequestsCard.hidden = profile.is_admin_staff !== true;
	};

	const loadAccountDeletionStatus = async (): Promise<void> => {
		if (!accountDeletionStatus) return;
		const response = await fetch('/api/member/account/deletion', { credentials: 'same-origin', cache: 'no-store' });
		if (response.status === 401) {
			app.dispatchEvent(new Event('workspace-session-expired'));
			return;
		}
		if (!response.ok) {
			throw new Error(await getApiMessage(response, 'Could not load your account deletion status.'));
		}
		const result = await response.json() as { deletion_request: AccountDeletionRequest | null };
		const deletionRequest = result.deletion_request;
		if (!deletionRequest) {
			if (settingsAccountStatus) settingsAccountStatus.textContent = 'Active';
			setStatus(accountDeletionStatus, '');
			if (requestAccountDeletionButton) requestAccountDeletionButton.hidden = false;
			if (cancelAccountDeletionButton) cancelAccountDeletionButton.hidden = true;
			return;
		}
		switch (deletionRequest.status) {
			case 'pending':
				if (settingsAccountStatus) settingsAccountStatus.textContent = 'Deletion request under review';
				setStatus(accountDeletionStatus, 'Your deletion request is waiting for Admin Staff review. You can cancel it at any time.');
				if (requestAccountDeletionButton) requestAccountDeletionButton.hidden = true;
				if (cancelAccountDeletionButton) cancelAccountDeletionButton.hidden = false;
				break;
			case 'scheduled':
				if (settingsAccountStatus) settingsAccountStatus.textContent = 'Deletion scheduled';
				setStatus(
					accountDeletionStatus,
					deletionRequest.scheduled_for
						? `Your account is scheduled for deletion on ${formatSecurityDate(deletionRequest.scheduled_for)}. You can cancel before then.`
						: 'Your account is scheduled for deletion. You can cancel before then.',
				);
				if (requestAccountDeletionButton) requestAccountDeletionButton.hidden = true;
				if (cancelAccountDeletionButton) cancelAccountDeletionButton.hidden = false;
				break;
			case 'denied':
				if (settingsAccountStatus) settingsAccountStatus.textContent = 'Active';
				setStatus(accountDeletionStatus, 'Admin Staff denied your account deletion request. Your account remains active.');
				if (requestAccountDeletionButton) requestAccountDeletionButton.hidden = false;
				if (cancelAccountDeletionButton) cancelAccountDeletionButton.hidden = true;
				break;
			case 'canceled':
				if (settingsAccountStatus) settingsAccountStatus.textContent = 'Active';
				setStatus(accountDeletionStatus, 'Your account deletion request was canceled. Your account remains active.');
				if (requestAccountDeletionButton) requestAccountDeletionButton.hidden = false;
				if (cancelAccountDeletionButton) cancelAccountDeletionButton.hidden = true;
				break;
			case 'completed':
				if (settingsAccountStatus) settingsAccountStatus.textContent = 'Deleted';
				setStatus(accountDeletionStatus, 'This account has been deleted.');
				if (requestAccountDeletionButton) requestAccountDeletionButton.hidden = true;
				if (cancelAccountDeletionButton) cancelAccountDeletionButton.hidden = true;
				break;
		}
	};

	const loadProfile = async (): Promise<void> => {
		const response = await fetch('/api/member/profile', { credentials: 'same-origin', cache: 'no-store' });
		if (response.status === 401) {
			showLogin();
			return;
		}
		if (!response.ok) {
			throw new Error(await getApiMessage(response, 'Could not load your profile.'));
		}
		const profileResponse = await response.json() as { profile: OrganizationMember };
		fillProfile(profileResponse.profile);
		login.hidden = true;
		dashboard.hidden = false;
		startSessionActivityTracking();
		await loadAccountDeletionStatus().catch((error: unknown) => {
			setStatus(accountDeletionStatus, error instanceof Error ? error.message : 'Could not load your account deletion status.', true);
		});
		const currentPath = window.location.pathname.replace(/\/+$/, '');
		showSection(currentPath === '/workspace/settings' || currentPath.startsWith('/workspace/settings/')
			? 'profile'
			: currentPath === '/workspace/account'
				? 'account'
				: currentPath === '/workspace/inbox'
					? 'inbox'
					: currentPath === '/workspace/management'
						? 'management'
						: currentPath === '/workspace/blog'
							? 'blog'
							: 'overview');
		setStatus(profileStatus, '');
		setStatus(inboxStatus, '');
		const avatarResult = new URLSearchParams(window.location.search).get('avatar');
		if (avatarResult) {
			const messages: Record<string, string> = {
				connected: 'Your Discord account is connected.',
				canceled: 'Discord connection was canceled.',
				error: 'Discord could not be connected. Please try again.',
			};
			setStatus(profileAvatarStatus, messages[avatarResult] || '');
			window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
		}
	};

	const updateAvatarSelection = async (path: string, method: 'POST' | 'DELETE', successMessage: string): Promise<void> => {
		const response = await fetch(path, {
			method,
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json' },
			body: method === 'POST' ? '{}' : undefined,
		});
		if (response.status === 401) {
			app.dispatchEvent(new Event('workspace-session-expired'));
			throw new Error('Please sign in again to update your profile picture.');
		}
		if (!response.ok) {
			throw new Error(await getApiMessage(response, 'Profile picture settings could not be updated.'));
		}
		await loadProfile();
		setStatus(profileAvatarStatus, successMessage);
	};

	const discardStagedAvatarUpload = async (): Promise<void> => {
		if (!stagedAvatarUploadKey) return;
		const response = await fetch('/api/member/profile/avatar/staged', {
			method: 'DELETE',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ avatar_upload_key: stagedAvatarUploadKey }),
		});
		if (response.status === 401) {
			app.dispatchEvent(new Event('workspace-session-expired'));
			throw new Error('Please sign in again to update your profile picture.');
		}
		if (!response.ok) {
			throw new Error(await getApiMessage(response, 'The pending profile picture could not be discarded.'));
		}
		stagedAvatarUploadKey = null;
	};

	const clearSelectedAvatarFile = (): void => {
		if (avatarPreviewObjectUrl) {
			URL.revokeObjectURL(avatarPreviewObjectUrl);
			avatarPreviewObjectUrl = null;
		}
		if (profileAvatarFile) profileAvatarFile.value = '';
	};

	const getAvatarPreviewForSource = (source: string): string | null => {
		if (source === 'upload' && currentMember?.has_uploaded_avatar) {
			return '/api/member/profile/avatar/uploaded';
		}
		if (source === 'discord') {
			return currentMember?.discord_avatar_url || null;
		}
		return null;
	};

	profileAvatarFile?.addEventListener('change', async () => {
		const file = profileAvatarFile?.files?.[0];
		if (!file) return;
		try {
			await discardStagedAvatarUpload();
		} catch (error) {
			setStatus(profileAvatarStatus, error instanceof Error ? error.message : 'Could not discard the previous image.', true);
			return;
		}
		if (avatarPreviewObjectUrl) {
			URL.revokeObjectURL(avatarPreviewObjectUrl);
			avatarPreviewObjectUrl = null;
		}
		if (file.size > 2 * 1024 * 1024) {
			setStatus(profileAvatarStatus, 'Choose an image smaller than 2 MiB.', true);
			profileAvatarFile.value = '';
			pendingAvatarSource = currentMember?.avatar_source || '';
			setAvatarPreview(getAvatarPreviewForSource(pendingAvatarSource));
			syncAvatarControls();
			return;
		}
		if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
			setStatus(profileAvatarStatus, 'Choose a PNG, JPEG, or WebP image.', true);
			profileAvatarFile.value = '';
			pendingAvatarSource = currentMember?.avatar_source || '';
			setAvatarPreview(getAvatarPreviewForSource(pendingAvatarSource));
			syncAvatarControls();
			return;
		}
		avatarPreviewObjectUrl = URL.createObjectURL(file);
		pendingAvatarSource = 'upload';
		removeUploadedAvatar = false;
		setAvatarPreview(avatarPreviewObjectUrl);
		syncAvatarControls();
		setStatus(profileAvatarStatus, 'Image selected. Click Save profile to apply it.');
	});

	profileDiscordConnectButton?.addEventListener('click', async () => {
		profileDiscordConnectButton.disabled = true;
		setStatus(profileAvatarStatus, '');
		try {
			const response = await fetch('/api/member/profile/discord/connect', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: '{}',
			});
			if (response.status === 401) {
				app.dispatchEvent(new Event('workspace-session-expired'));
				throw new Error('Please sign in again to connect Discord.');
			}
			if (!response.ok) {
				throw new Error(await getApiMessage(response, 'Discord connection could not be started.'));
			}
			const result = await response.json() as { authorization_url?: unknown };
			if (typeof result.authorization_url !== 'string'
				|| new URL(result.authorization_url).origin !== 'https://discord.com') {
				throw new Error('Discord connection returned an invalid authorization address.');
			}
			window.location.assign(result.authorization_url);
		} catch (error) {
			setStatus(profileAvatarStatus, error instanceof Error ? error.message : 'Discord connection could not be started.', true);
			profileDiscordConnectButton.disabled = false;
		}
	});

	profileAvatarUseDiscordButton?.addEventListener('click', async () => {
		try {
			await discardStagedAvatarUpload();
			clearSelectedAvatarFile();
			removeUploadedAvatar = false;
			pendingAvatarSource = 'discord';
			setAvatarPreview(getAvatarPreviewForSource(pendingAvatarSource));
			syncAvatarControls();
			setStatus(profileAvatarStatus, 'Discord image selected. Click Save profile to apply it.');
		} catch (error) {
			setStatus(profileAvatarStatus, error instanceof Error ? error.message : 'Could not select your Discord image.', true);
		}
	});

	profileAvatarUseUploadButton?.addEventListener('click', async () => {
		try {
			await discardStagedAvatarUpload();
			clearSelectedAvatarFile();
			removeUploadedAvatar = false;
			pendingAvatarSource = 'upload';
			setAvatarPreview(getAvatarPreviewForSource(pendingAvatarSource));
			syncAvatarControls();
			setStatus(profileAvatarStatus, 'Uploaded image selected. Click Save profile to apply it.');
		} catch (error) {
			setStatus(profileAvatarStatus, error instanceof Error ? error.message : 'Could not select your uploaded image.', true);
		}
	});

	profileAvatarRemoveButton?.addEventListener('click', async () => {
		try {
			await discardStagedAvatarUpload();
			clearSelectedAvatarFile();
			removeUploadedAvatar = currentMember?.has_uploaded_avatar === true;
			if (pendingAvatarSource === 'upload') {
				pendingAvatarSource = currentMember?.discord_connected ? 'discord' : '';
			}
			setAvatarPreview(getAvatarPreviewForSource(pendingAvatarSource));
			syncAvatarControls();
			setStatus(profileAvatarStatus, 'Image removal selected. Click Save profile to apply it.');
		} catch (error) {
			setStatus(profileAvatarStatus, error instanceof Error ? error.message : 'Could not select image removal.', true);
		}
	});

	profileDiscordDisconnectButton?.addEventListener('click', async () => {
		try {
			await updateAvatarSelection('/api/member/profile/discord', 'DELETE', 'Discord account disconnected.');
		} catch (error) {
			setStatus(profileAvatarStatus, error instanceof Error ? error.message : 'Could not disconnect Discord.', true);
		}
	});

	const loadInbox = async (): Promise<void> => {
		const params = new URLSearchParams(window.location.search);
		const preferredIdeaId = params.get('idea') || undefined;
		await inbox.loadSubmissions(preferredIdeaId);
		if (preferredIdeaId) {
			app.querySelector<HTMLElement>('.inbox-layout')?.classList.add('is-reading');
		}
		const filter = params.get('type');
		if (filter === 'idea' || filter === 'email') {
			app.querySelector<HTMLButtonElement>(`[data-inbox-filter="${filter}"]`)?.click();
		}
	};

	const loadAnnouncements = async (): Promise<void> => {
		const response = await fetch('/api/member/announcements', { credentials: 'same-origin', cache: 'no-store' });
		if (response.status === 401) {
			app.dispatchEvent(new Event('workspace-session-expired'));
			return;
		}
		if (!response.ok) {
			throw new Error(await getApiMessage(response, 'Could not load organization emails.'));
		}
		const result = await response.json() as { announcements: WorkspaceAnnouncement[] };
		inbox.setAnnouncements(result.announcements, async (announcementId) => {
			const readResponse = await fetch(`/api/member/announcements/${encodeURIComponent(announcementId)}/read`, {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: '{}',
			});
			if (readResponse.status === 401) {
				app.dispatchEvent(new Event('workspace-session-expired'));
				return;
			}
			if (!readResponse.ok) {
				throw new Error(await getApiMessage(readResponse, 'Could not update this email.'));
			}
		}, currentMember?.role === 'Lead Developer' || currentMember?.is_admin_staff === true);
	};

	const managedField = <T extends HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
		name: string,
	): T | null => {
		const field = managedMemberForm?.elements.namedItem(name);
		return field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement
			? field as T
			: null;
	};

	const renderRoleDropdown = (
		select: HTMLSelectElement,
		optionsContainer: HTMLElement | null,
		label: HTMLElement | null,
		toggle: HTMLButtonElement | null,
		menu: HTMLElement | null,
		disabled = false,
	): void => {
		if (!optionsContainer || !label) return;
		optionsContainer.replaceChildren();
		for (const option of Array.from(select.options)) {
			const row = document.createElement('label');
			row.className = 'inbox-recipient-option workspace-add-member-role-option';
			const radio = document.createElement('input');
			radio.type = 'radio';
			radio.name = `${select.id}-choice`;
			radio.value = option.value;
			radio.required = true;
			radio.disabled = disabled;
			radio.checked = option.value === select.value;
			radio.addEventListener('change', () => {
				select.value = radio.value;
				label.textContent = option.textContent || option.value;
				if (menu) menu.hidden = true;
				toggle?.setAttribute('aria-expanded', 'false');
				toggle?.focus();
			});
			const details = document.createElement('span');
			details.className = 'inbox-recipient-details';
			const roleTitle = document.createElement('strong');
			roleTitle.textContent = option.textContent || option.value;
			details.append(roleTitle);
			row.append(radio, details);
			optionsContainer.append(row);
		}
		const selectedOption = select.selectedOptions[0];
		label.textContent = selectedOption?.textContent || 'Choose a role';
		if (toggle) toggle.disabled = disabled;
	};

	const displayManagedMember = (member: OrganizationMember, openDialog = false): void => {
		const name = managedField<HTMLInputElement>('name');
		const email = managedField<HTMLInputElement>('email');
		const role = managedRole;
		const bio = managedField<HTMLTextAreaElement>('bio');
		const note = managedField<HTMLTextAreaElement>('public_note');
		const isPublic = managedField<HTMLInputElement>('is_public');
		const isAdminStaff = managedField<HTMLInputElement>('is_admin_staff');
		const canEdit = currentMember?.is_admin_staff === true || member.role !== 'Lead Developer';
		if (name) name.value = member.name;
		if (email) email.value = member.email;
		const memberHeading = app.querySelector<HTMLElement>('[data-managed-member-heading]');
		const memberAction = app.querySelector<HTMLElement>('[data-managed-member-action]');
		const memberSubheading = app.querySelector<HTMLElement>('[data-managed-member-subheading]');
		const memberAvatar = app.querySelector<HTMLElement>('[data-managed-member-avatar]');
		if (memberHeading) memberHeading.textContent = member.name;
		if (memberAction) memberAction.textContent = canEdit ? 'Edit Member' : 'View Member';
		if (memberSubheading) memberSubheading.textContent = `${member.role}${member.is_admin_staff ? ' · Admin Staff' : ''} · ${member.email}`;
		if (memberAvatar) memberAvatar.textContent = member.name.trim().charAt(0).toUpperCase() || '?';
		if (role) {
			const availableRoles = currentMember?.role === 'Lead Developer' && !currentMember.is_admin_staff
				? ['Developer', 'Collaborator', 'Contributor']
				: ['Lead Developer', 'Developer', 'Collaborator', 'Contributor'];
			if (!availableRoles.includes(member.role)) availableRoles.unshift(member.role);
			role.replaceChildren(...availableRoles.map((roleName) => {
				const option = document.createElement('option');
				option.value = roleName;
				option.textContent = roleName;
				return option;
			}));
			role.value = member.role;
		}
		if (bio) bio.value = member.bio;
		if (note) note.value = member.public_note;
		if (bio) updateCharacterCount(bio);
		if (note) updateCharacterCount(note);
		managedMemberForm?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
			'input:not([name="email"]), textarea',
		).forEach((field) => {
			field.disabled = !canEdit;
		});
		if (isPublic) isPublic.checked = member.is_public;
		if (isAdminStaff) {
			isAdminStaff.checked = member.is_admin_staff;
			isAdminStaff.disabled = currentMember?.is_admin_staff !== true;
			isAdminStaff.closest<HTMLElement>('[data-admin-staff-toggle]')?.toggleAttribute(
				'hidden',
				currentMember?.is_admin_staff !== true,
			);
		}
		const roleDisabled = member.role === 'Lead Developer' && currentMember?.is_admin_staff !== true;
		if (role) renderRoleDropdown(role, managedRoleOptions, managedRoleLabel, managedRoleToggle, managedRoleMenu, roleDisabled);
		isAdminStaff?.closest<HTMLElement>('[data-admin-staff-toggle]')?.toggleAttribute(
			'hidden',
			currentMember?.is_admin_staff !== true,
		);
		member.profile_links.forEach((value, index) => {
			const field = managedField<HTMLInputElement>(`profile_link_${index + 1}`);
			if (field) field.value = value;
		});
		const canRemove = currentMember?.is_admin_staff === true
			|| (currentMember?.role === 'Lead Developer' && member.role !== 'Lead Developer');
		if (removeMemberButton) removeMemberButton.hidden = !canRemove;
		const saveButton = managedMemberForm?.querySelector<HTMLButtonElement>('button[type="submit"]');
		if (saveButton) saveButton.hidden = !canEdit;
		const memberActions = managedMemberForm?.querySelector<HTMLElement>('.workspace-edit-member-actions');
		if (memberActions) memberActions.dataset.readOnly = String(!canEdit);
		setStatus(
			managedProfileStatus,
			canEdit ? '' : 'You can view this Lead Developer account, but only Admin Staff can edit or remove it.',
		);
		if (openDialog && managedMemberDialog && !managedMemberDialog.open) {
			managedMemberDialog.showModal();
			document.documentElement.classList.add('workspace-modal-open');
			document.body.classList.add('workspace-modal-open');
			window.requestAnimationFrame(() => name?.focus());
		}
	};

	const renderManagedMemberOptions = (preferredMemberId = managedMemberSelect?.value || ''): void => {
		if (!managedMemberSelect || !managedMemberForm || !managedMemberOptions) return;
		const searchTerm = managedMemberSearch?.value.trim().toLocaleLowerCase() || '';
		const filteredMembers = managedMembers.filter((member) =>
			`${member.name} ${member.email} ${member.role} ${member.is_admin_staff ? 'admin staff' : ''}`
				.toLocaleLowerCase()
				.includes(searchTerm),
		);
		const selectedMember = filteredMembers.find((member) => member.id === preferredMemberId);
		managedMemberSelect.replaceChildren();
		const placeholder = document.createElement('option');
		placeholder.value = '';
		placeholder.textContent = 'Select a member';
		managedMemberSelect.append(placeholder);
		for (const member of filteredMembers) {
			const option = document.createElement('option');
			option.value = member.id || '';
			option.textContent = `${member.name} (${member.role})`;
			managedMemberSelect.append(option);
		}
		managedMemberSelect.disabled = filteredMembers.length === 0;
		managedMemberSelect.value = selectedMember?.id || '';
		managedMemberOptions.replaceChildren();
		for (const member of filteredMembers) {
			const option = document.createElement('button');
			option.type = 'button';
			option.className = 'workspace-member-option';
			option.dataset.memberId = member.id || '';

			const avatar = document.createElement('span');
			avatar.className = 'workspace-member-option-avatar';
			avatar.setAttribute('aria-hidden', 'true');
			avatar.textContent = member.name.trim().charAt(0).toUpperCase() || '?';

			const details = document.createElement('span');
			details.className = 'workspace-member-option-details';
			const name = document.createElement('strong');
			name.textContent = member.name;
			const email = document.createElement('span');
			email.textContent = member.email;
			details.append(name, email);

			const badges = document.createElement('span');
			badges.className = 'workspace-member-option-badges';
			const role = document.createElement('span');
			role.className = 'workspace-member-role';
			role.textContent = member.role;
			badges.append(role);
			if (member.is_admin_staff) {
				const admin = document.createElement('span');
				admin.className = 'workspace-member-admin-badge';
				admin.textContent = 'Admin Staff';
				badges.append(admin);
			}

			option.append(avatar, details, badges);
			managedMemberOptions.append(option);
		}
		if (filteredMembers.length === 0 && managedMembers.length > 0) {
			const noResults = document.createElement('p');
			noResults.className = 'workspace-member-options-empty';
			noResults.textContent = 'No members match that search. Try another name, email, or role.';
			managedMemberOptions.append(noResults);
		}
		managedMemberOptions.hidden = managedMembers.length === 0;
		if (selectedMember?.id) {
			managedMemberSelect.value = selectedMember.id;
		} else {
			managedMemberSelect.value = '';
		}
		if (managedMemberHint) {
			managedMemberHint.textContent = searchTerm ? 'Search results update as you type.' : 'Search by name, email, or role.';
		}
	};

	const loadManagedMembers = async (): Promise<void> => {
		if (!managedMemberSelect || !managedMemberForm) {
			return;
		}
		const previouslySelectedId = managedMemberSelect.value;
		const response = await fetch('/api/member/management/members', { credentials: 'same-origin', cache: 'no-store' });
		if (response.status === 401) {
			app.dispatchEvent(new Event('workspace-session-expired'));
			return;
		}
		if (!response.ok) {
			throw new Error(await getApiMessage(response, 'Could not load organization members.'));
		}
		const result = await response.json() as { members: OrganizationMember[] };
		managedMembers = result.members;
		if (managedMembersEmpty) managedMembersEmpty.hidden = managedMembers.length > 0;
		renderAnnouncementMembers();
		if (newMemberRole) {
			const availableRoles = currentMember?.role === 'Lead Developer' && !currentMember.is_admin_staff
				? ['Developer', 'Collaborator', 'Contributor']
				: ['Lead Developer', 'Developer', 'Collaborator', 'Contributor'];
			newMemberRole.replaceChildren(...availableRoles.map((roleName) => {
				const option = document.createElement('option');
				option.value = roleName;
				option.textContent = roleName;
				return option;
			}));
			newMemberRole.selectedIndex = 0;
			renderNewMemberRoleOptions();
		}
		if (addMemberPermission) {
			addMemberPermission.hidden = currentMember?.is_admin_staff !== true;
		}
		renderManagedMemberOptions(
			managedMembers.some((member) => member.id === previouslySelectedId)
				? previouslySelectedId
				: '',
		);
	};

	const loadManagedDeletionRequests = async (): Promise<void> => {
		if (!deletionRequestsCard || !deletionRequestList || currentMember?.is_admin_staff !== true) return;
		const response = await fetch('/api/member/management/deletion-requests', {
			credentials: 'same-origin',
			cache: 'no-store',
		});
		if (response.status === 401) {
			app.dispatchEvent(new Event('workspace-session-expired'));
			return;
		}
		if (!response.ok) {
			throw new Error(await getApiMessage(response, 'Could not load account deletion requests.'));
		}
		const result = await response.json() as { requests: ManagedAccountDeletionRequest[] };
		pendingDeletionRequestCount = result.requests.filter((request) => request.status === 'pending').length;
		if (result.requests.length === 0) {
			const empty = document.createElement('p');
			empty.textContent = 'There are no active account deletion requests.';
			deletionRequestList.replaceChildren(empty);
			return;
		}
		deletionRequestList.replaceChildren(...result.requests.map((deletionRequest) => {
			const item = document.createElement('article');
			item.className = 'workspace-deletion-request';
			const details = document.createElement('div');
			details.className = 'workspace-deletion-request-details';
			const name = document.createElement('strong');
			name.textContent = `${deletionRequest.name} · ${deletionRequest.role}`;
			const email = document.createElement('small');
			email.textContent = deletionRequest.email;
			const timing = document.createElement('small');
			timing.textContent = deletionRequest.status === 'scheduled' && deletionRequest.scheduled_for
				? `Approved ${deletionRequest.reviewed_at ? formatSecurityDate(deletionRequest.reviewed_at) : ''} · Scheduled for ${formatSecurityDate(deletionRequest.scheduled_for)}`
				: `Requested ${formatSecurityDate(deletionRequest.requested_at)}`;
			details.append(name, email, timing);
			const actions = document.createElement('div');
			actions.className = 'workspace-deletion-request-actions';
			if (deletionRequest.status === 'pending') {
				actions.append(
					createDeletionRequestAction(deletionRequest.id, 'approve', 'Approve', 'member-primary-button'),
					createDeletionRequestAction(deletionRequest.id, 'deny', 'Deny', 'member-secondary-button'),
				);
			} else {
				actions.append(
					createDeletionRequestAction(deletionRequest.id, 'cancel', 'Cancel request', 'member-secondary-button'),
					createDeletionRequestAction(deletionRequest.id, 'delete_now', 'Delete immediately', 'member-danger-button'),
				);
			}
			item.append(details, actions);
			return item;
		}));
	};

	const createDeletionRequestAction = (
		requestId: string,
		action: 'approve' | 'deny' | 'cancel' | 'delete_now',
		label: string,
		className: string,
	): HTMLButtonElement => {
		const button = document.createElement('button');
		button.type = 'button';
		button.className = className;
		button.dataset.deletionRequestId = requestId;
		button.dataset.deletionRequestAction = action;
		button.textContent = label;
		return button;
	};

	let accountDeletionAction: 'request' | 'cancel' | null = null;
	const openAccountDeletionDialog = (action: 'request' | 'cancel'): void => {
		if (!accountDeletionDialog || accountDeletionDialog.open) return;
		accountDeletionAction = action;
		if (accountDeletionDialogTitle) {
			accountDeletionDialogTitle.textContent = action === 'request'
				? 'Request account deletion?'
				: 'Cancel deletion request?';
		}
		if (accountDeletionDialogDescription) {
			accountDeletionDialogDescription.textContent = action === 'request'
				? 'Admin Staff will review your request. If approved, your account will be deleted after 24 hours, and you can cancel before then.'
				: 'Your account will stay active, and Admin Staff will no longer process this deletion request.';
		}
		const confirmLabel = confirmAccountDeletionButton?.querySelector('span');
		if (confirmLabel) {
			confirmLabel.textContent = action === 'request' ? 'Send request' : 'Cancel deletion';
		}
		if (accountDeletionDialogStatus) setStatus(accountDeletionDialogStatus, '');
		accountDeletionDialog.showModal();
		document.documentElement.classList.add('workspace-modal-open');
		document.body.classList.add('workspace-modal-open');
		confirmAccountDeletionButton?.focus();
	};

	const closeAccountDeletionDialog = (): void => accountDeletionDialog?.close();
	accountDeletionDialog?.addEventListener('close', () => {
		accountDeletionAction = null;
		if (app.querySelector('dialog[open]') === null) {
			document.documentElement.classList.remove('workspace-modal-open');
			document.body.classList.remove('workspace-modal-open');
		}
	});
	accountDeletionDialog?.addEventListener('click', (event) => {
		if (event.target === accountDeletionDialog) closeAccountDeletionDialog();
	});
	requestAccountDeletionButton?.addEventListener('click', () => openAccountDeletionDialog('request'));
	cancelAccountDeletionButton?.addEventListener('click', () => openAccountDeletionDialog('cancel'));
	dismissAccountDeletionDialogButton?.addEventListener('click', closeAccountDeletionDialog);
	confirmAccountDeletionButton?.addEventListener('click', async () => {
		if (!accountDeletionAction || !confirmAccountDeletionButton) return;
		const action = accountDeletionAction;
		confirmAccountDeletionButton.disabled = true;
		setStatus(accountDeletionDialogStatus, '');
		try {
			const response = await fetch('/api/member/account/deletion', {
				method: action === 'request' ? 'POST' : 'DELETE',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: '{}',
			});
			if (!response.ok) {
				throw new Error(await getApiMessage(
					response,
					action === 'request' ? 'Could not submit your account deletion request.' : 'Could not cancel your account deletion request.',
				));
			}
			const result = await response.json() as ApiMessage;
			closeAccountDeletionDialog();
			await loadAccountDeletionStatus();
			setStatus(
				accountDeletionStatus,
				result.message || (action === 'request'
					? 'Your request has been sent to Admin Staff for review.'
					: 'Your account deletion request has been canceled.'),
			);
			await loadManagedDeletionRequests().catch((error: unknown) => {
				setStatus(managementStatus, error instanceof Error ? error.message : 'Could not refresh account deletion requests.', true);
			});
		} catch (error) {
			setStatus(
				accountDeletionDialogStatus,
				error instanceof Error ? error.message : 'Could not update your account deletion request.',
				true,
			);
		} finally {
			confirmAccountDeletionButton.disabled = false;
		}
	});

	deletionRequestList?.addEventListener('click', async (event) => {
		if (!(event.target instanceof Element)) return;
		const button = event.target.closest<HTMLButtonElement>('[data-deletion-request-action]');
		const requestId = button?.dataset.deletionRequestId;
		const action = button?.dataset.deletionRequestAction;
		if (!button || !requestId
			|| (action !== 'approve' && action !== 'deny' && action !== 'cancel' && action !== 'delete_now')) return;
		if (action === 'delete_now'
			&& !window.confirm('Delete this account immediately? The member will lose access and cannot cancel this action.')) return;
		button.disabled = true;
		setStatus(managementStatus, '');
		try {
			const response = await fetch(`/api/member/management/deletion-requests/${encodeURIComponent(requestId)}`, {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ action }),
			});
			if (!response.ok) {
				throw new Error(await getApiMessage(response, 'Could not update this account deletion request.'));
			}
			const result = await response.json() as ApiMessage;
			setStatus(managementStatus, result.message || 'The account deletion request has been updated.');
			await loadManagedDeletionRequests();
			if (action === 'delete_now') {
				await loadManagedMembers();
				await loadAccountDeletionStatus();
			}
		} catch (error) {
			setStatus(managementStatus, error instanceof Error ? error.message : 'Could not update this account deletion request.', true);
			button.disabled = false;
		}
	});

	managedMemberSelect?.addEventListener('change', () => {
		const member = managedMembers.find((entry) => entry.id === managedMemberSelect.value);
		if (member) {
			displayManagedMember(member, true);
			addMemberButton?.setAttribute('aria-expanded', 'false');
			renderManagedMemberOptions(member.id);
		}
	});
	managedMemberOptions?.addEventListener('click', (event) => {
		if (!(event.target instanceof Element)) return;
		const option = event.target.closest<HTMLButtonElement>('[data-member-id]');
		if (!option || !managedMemberSelect) return;
		const member = managedMembers.find((entry) => entry.id === option.dataset.memberId);
		if (!member?.id) return;
		managedMemberSelect.value = member.id;
		displayManagedMember(member, true);
		addMemberButton?.setAttribute('aria-expanded', 'false');
		renderManagedMemberOptions(member.id);
	});
	managedMemberSearch?.addEventListener('input', () => renderManagedMemberOptions());

	const closeAddMemberForm = (): void => {
		addMemberDialog?.close();
	};
	addMemberDialog?.addEventListener('close', () => {
		addMemberButton?.setAttribute('aria-expanded', 'false');
		const managementPanel = app.querySelector<HTMLElement>('[data-workspace-panel="management"]');
		const anotherDialogIsOpen = app.querySelector('dialog[open]') !== null;
		if (!anotherDialogIsOpen) {
			document.documentElement.classList.remove('workspace-modal-open');
			document.body.classList.remove('workspace-modal-open');
		}
		if (!managementPanel?.hidden && !dashboard?.hidden) addMemberButton?.focus();
	});
	addMemberDialog?.addEventListener('click', (event) => {
		if (event.target === addMemberDialog) closeAddMemberForm();
	});
	closeAddMemberButton?.addEventListener('click', closeAddMemberForm);
	cancelAddMemberButton?.addEventListener('click', closeAddMemberForm);
	addMemberButton?.addEventListener('click', () => {
		if (!addMemberDialog || addMemberDialog.open) return;
		if (addMemberForm) addMemberForm.hidden = false;
		addMemberDialog.showModal();
		addMemberButton.setAttribute('aria-expanded', 'true');
		document.documentElement.classList.add('workspace-modal-open');
		document.body.classList.add('workspace-modal-open');
		window.requestAnimationFrame(() => addMemberForm?.querySelector<HTMLInputElement>('[name="name"]')?.focus());
	});

	const closeManagedMemberDialog = (): void => {
		managedRoleMenu && (managedRoleMenu.hidden = true);
		managedRoleToggle?.setAttribute('aria-expanded', 'false');
		managedMemberDialog?.close();
	};
	managedMemberDialog?.addEventListener('close', () => {
		const anotherDialogIsOpen = app.querySelector('dialog[open]') !== null;
		if (!anotherDialogIsOpen) {
			document.documentElement.classList.remove('workspace-modal-open');
			document.body.classList.remove('workspace-modal-open');
		}
		const managementPanel = app.querySelector<HTMLElement>('[data-workspace-panel="management"]');
		const selectedId = managedMemberSelect?.value;
		const selectedOption = Array.from(managedMemberOptions?.querySelectorAll<HTMLButtonElement>('[data-member-id]') || [])
			.find((option) => option.dataset.memberId === selectedId);
		if (!managementPanel?.hidden && !dashboard?.hidden) {
			(selectedOption || managedMemberSearch)?.focus();
		}
	});
	managedMemberDialog?.addEventListener('close', () => {
		if (managedRoleMenu) managedRoleMenu.hidden = true;
		managedRoleToggle?.setAttribute('aria-expanded', 'false');
	});
	managedMemberDialog?.addEventListener('click', (event) => {
		if (event.target === managedMemberDialog) closeManagedMemberDialog();
	});
	closeManagedMemberButtons.forEach((button) => button.addEventListener('click', closeManagedMemberDialog));
	managedRoleToggle?.addEventListener('click', () => {
		if (!managedRoleMenu || !managedRoleToggle) return;
		const isExpanded = managedRoleToggle.getAttribute('aria-expanded') === 'true';
		managedRoleToggle.setAttribute('aria-expanded', String(!isExpanded));
		managedRoleMenu.hidden = isExpanded;
	});

	addMemberForm?.addEventListener('submit', async (event) => {
		event.preventDefault();
		const formData = new FormData(addMemberForm);
		const payload = {
			name: String(formData.get('name') || ''),
			email: String(formData.get('email') || ''),
			role: String(formData.get('role') || ''),
			password: String(formData.get('password') || ''),
			is_admin_staff: formData.get('is_admin_staff') === 'on',
		};
		const button = addMemberForm.querySelector<HTMLButtonElement>('button[type="submit"]');
		if (button) button.disabled = true;
		setStatus(addMemberStatus, '');
		try {
			const response = await fetch('/api/member/management/members', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload),
			});
			if (!response.ok) {
				throw new Error(await getApiMessage(response, 'Could not create this member account.'));
			}
			addMemberForm.reset();
			addMemberDialog?.close();
			setStatus(managementStatus, 'Member account created.');
			await loadManagedMembers();
		} catch (error) {
			setStatus(addMemberStatus, error instanceof Error ? error.message : 'Could not create this member account.', true);
		} finally {
			if (button) button.disabled = false;
		}
	});

	removeMemberButton?.addEventListener('click', () => {
		const member = managedMembers.find((entry) => entry.id === managedMemberSelect?.value);
		if (!member || !removeMemberDialog || !removeMemberName) return;
		removeMemberName.textContent = member.name;
		removeMemberDialog.showModal();
		document.documentElement.classList.add('workspace-modal-open');
		document.body.classList.add('workspace-modal-open');
		confirmRemoveMemberButton?.focus();
	});

	const closeRemoveMemberDialog = (): void => removeMemberDialog?.close();
	removeMemberDialog?.addEventListener('close', () => {
		if (app.querySelector('dialog[open]') === null) {
			document.documentElement.classList.remove('workspace-modal-open');
			document.body.classList.remove('workspace-modal-open');
		}
		if (managedMemberDialog?.open) removeMemberButton?.focus();
	});
	removeMemberDialog?.addEventListener('click', (event) => {
		if (event.target === removeMemberDialog) closeRemoveMemberDialog();
	});
	cancelRemoveMemberButton?.addEventListener('click', closeRemoveMemberDialog);
	confirmRemoveMemberButton?.addEventListener('click', async () => {
		const member = managedMembers.find((entry) => entry.id === managedMemberSelect?.value);
		if (!member || !confirmRemoveMemberButton || !removeMemberButton) return;
		confirmRemoveMemberButton.disabled = true;
		removeMemberButton.disabled = true;
		setStatus(managedProfileStatus, '');
		try {
			const response = await fetch(`/api/member/management/members/${encodeURIComponent(member.id || '')}`, {
				method: 'DELETE',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: '{}',
			});
			if (!response.ok) {
				throw new Error(await getApiMessage(response, 'Could not remove this member.'));
			}
			setStatus(managementStatus, 'Member removed from the organization.');
			if (managedMemberSelect) managedMemberSelect.value = '';
			await loadManagedMembers();
			removeMemberDialog?.close();
			managedMemberDialog?.close();
		} catch (error) {
			setStatus(managedProfileStatus, error instanceof Error ? error.message : 'Could not remove this member.', true);
			removeMemberDialog?.close();
		} finally {
			confirmRemoveMemberButton.disabled = false;
			removeMemberButton.disabled = false;
		}
	});

	managedMemberForm?.addEventListener('submit', async (event) => {
		event.preventDefault();
		const member = managedMembers.find((entry) => entry.id === managedMemberSelect?.value);
		if (!member || !managedMemberSelect) {
			return;
		}
		if (member.role === 'Lead Developer' && currentMember?.is_admin_staff !== true) {
			setStatus(managedProfileStatus, 'Only Admin Staff can edit or remove a Lead Developer account.', true);
			return;
		}
		const lead = currentMember?.role === 'Lead Developer' && !currentMember.is_admin_staff;
		const adminStaff = currentMember?.is_admin_staff === true;
		const getValue = (name: string): string => String(new FormData(managedMemberForm).get(name) || '');
		const payload: Record<string, unknown> = {
			name: getValue('name'),
			bio: getValue('bio'),
			profile_links: [1, 2, 3, 4].map((index) => getValue(`profile_link_${index}`)),
			public_note: getValue('public_note'),
			is_public: managedField<HTMLInputElement>('is_public')?.checked === true,
		};
		if (lead || currentMember?.is_admin_staff) {
			payload.role = managedRole?.value || member.role;
		}
		if (adminStaff) {
			payload.is_admin_staff = managedField<HTMLInputElement>('is_admin_staff')?.checked === true;
		}
		const button = managedMemberForm.querySelector<HTMLButtonElement>('button[type="submit"]');
		if (button) button.disabled = true;
		setStatus(managedProfileStatus, '');
		try {
			const response = await fetch(`/api/member/management/members/${encodeURIComponent(member.id || '')}`, {
				method: 'PUT',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload),
			});
			if (!response.ok) {
				throw new Error(await getApiMessage(response, 'Could not update this member.'));
			}
			await loadManagedMembers();
			if (member.id === currentMember?.id) {
				await loadProfile();
			}
			managedMemberDialog?.close();
		} catch (error) {
			setStatus(managedProfileStatus, error instanceof Error ? error.message : 'Could not update this member.', true);
		} finally {
			if (button) button.disabled = false;
		}
	});

	const updateAnnouncementRecipient = (): void => {
		if (!announcementAudience || !announcementMemberList || !announcementRecipientLabel) return;
		const selectedMembers = announcementMemberList.querySelectorAll<HTMLInputElement>('input[name="member_ids"]:checked').length;
		announcementAudience.value = selectedMembers > 0 ? 'selected' : 'all';
		announcementRecipientLabel.textContent = selectedMembers > 0
			? `${selectedMembers} member${selectedMembers === 1 ? '' : 's'} selected`
			: 'All active members';
	};

	const renderAnnouncementMembers = (): void => {
		if (!announcementMemberList) return;
		announcementMemberList.replaceChildren();
		for (const member of managedMembers) {
			if (!member.id) continue;
			const label = document.createElement('label');
			label.className = 'inbox-recipient-option';
			const checkbox = document.createElement('input');
			checkbox.type = 'checkbox';
			checkbox.name = 'member_ids';
			checkbox.value = member.id;
			checkbox.addEventListener('change', updateAnnouncementRecipient);
			const details = document.createElement('span');
			details.className = 'inbox-recipient-details';
			const name = document.createElement('strong');
			name.textContent = member.name;
			const email = document.createElement('span');
			email.textContent = `${member.role} · ${member.email}`;
			details.append(name, email);
			label.append(checkbox, details);
			announcementMemberList.append(label);
		}
		if (announcementMemberEmpty) {
			announcementMemberEmpty.hidden = announcementMemberList.childElementCount > 0;
		}
		updateAnnouncementRecipient();
	};

	const renderNewMemberRoleOptions = (): void => {
		if (!newMemberRole || !newMemberRoleOptions || !newMemberRoleLabel) return;
		newMemberRoleOptions.replaceChildren();
		for (const [index, option] of Array.from(newMemberRole.options).entries()) {
			const label = document.createElement('label');
			label.className = 'inbox-recipient-option workspace-add-member-role-option';
			const radio = document.createElement('input');
			radio.type = 'radio';
			radio.name = 'role';
			radio.value = option.value;
			radio.required = true;
			radio.checked = index === 0;
			radio.addEventListener('change', () => {
				newMemberRole.value = radio.value;
				newMemberRoleLabel.textContent = option.textContent || option.value;
				if (newMemberRoleMenu) newMemberRoleMenu.hidden = true;
				newMemberRoleToggle?.setAttribute('aria-expanded', 'false');
			});
			const roleName = document.createElement('span');
			roleName.className = 'inbox-recipient-details';
			const roleTitle = document.createElement('strong');
			roleTitle.textContent = option.textContent || option.value;
			roleName.append(roleTitle);
			label.append(radio, roleName);
			newMemberRoleOptions.append(label);
		}
		const selectedOption = newMemberRole.selectedOptions[0];
		if (selectedOption) {
			newMemberRoleLabel.textContent = selectedOption.textContent || selectedOption.value;
			const selectedRadio = Array.from(newMemberRoleOptions.querySelectorAll<HTMLInputElement>('input[name="role"]'))
				.find((radio) => radio.value === selectedOption.value);
			if (selectedRadio) selectedRadio.checked = true;
		}
	};

	announcementRecipientToggle?.addEventListener('click', () => {
		if (!announcementRecipientMenu) return;
		const isExpanded = announcementRecipientToggle.getAttribute('aria-expanded') === 'true';
		announcementRecipientToggle.setAttribute('aria-expanded', String(!isExpanded));
		announcementRecipientMenu.hidden = isExpanded;
	});

	newMemberRoleToggle?.addEventListener('click', () => {
		if (!newMemberRoleMenu) return;
		const isExpanded = newMemberRoleToggle.getAttribute('aria-expanded') === 'true';
		newMemberRoleToggle.setAttribute('aria-expanded', String(!isExpanded));
		newMemberRoleMenu.hidden = isExpanded;
	});

	document.addEventListener('pointerdown', (event) => {
		const target = event.target;
		if (!(target instanceof Node)) {
			return;
		}
		if (!announcementRecipientToggle?.contains(target) && !announcementRecipientMenu?.contains(target)
			&& announcementRecipientMenu && !announcementRecipientMenu.hidden) {
			announcementRecipientMenu.hidden = true;
			announcementRecipientToggle?.setAttribute('aria-expanded', 'false');
		}
		if (!newMemberRoleToggle?.contains(target) && !newMemberRoleMenu?.contains(target)
			&& newMemberRoleMenu && !newMemberRoleMenu.hidden) {
			newMemberRoleMenu.hidden = true;
			newMemberRoleToggle?.setAttribute('aria-expanded', 'false');
		}
		if (!managedRoleToggle?.contains(target) && !managedRoleMenu?.contains(target)
			&& managedRoleMenu && !managedRoleMenu.hidden) {
			managedRoleMenu.hidden = true;
			managedRoleToggle?.setAttribute('aria-expanded', 'false');
		}
	});

	announcementRecipientMenu?.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') {
			event.preventDefault();
			announcementRecipientMenu.hidden = true;
			announcementRecipientToggle?.setAttribute('aria-expanded', 'false');
			announcementRecipientToggle?.focus();
		}
	});

	newMemberRoleMenu?.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') {
			event.preventDefault();
			newMemberRoleMenu.hidden = true;
			newMemberRoleToggle?.setAttribute('aria-expanded', 'false');
			newMemberRoleToggle?.focus();
		}
	});

	managedRoleMenu?.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') {
			event.preventDefault();
			managedRoleMenu.hidden = true;
			managedRoleToggle?.setAttribute('aria-expanded', 'false');
			managedRoleToggle?.focus();
		}
	});

	announcementForm?.addEventListener('reset', () => {
		window.requestAnimationFrame(() => {
			if (announcementRecipientMenu) announcementRecipientMenu.hidden = true;
			announcementRecipientToggle?.setAttribute('aria-expanded', 'false');
			updateAnnouncementRecipient();
		});
	});

	addMemberForm?.addEventListener('reset', () => {
		window.requestAnimationFrame(() => {
			if (newMemberRoleMenu) newMemberRoleMenu.hidden = true;
			newMemberRoleToggle?.setAttribute('aria-expanded', 'false');
			if (newMemberRole) newMemberRole.selectedIndex = 0;
			renderNewMemberRoleOptions();
		});
	});

	announcementForm?.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (!announcementAudience) return;
		const formData = new FormData(announcementForm);
		const payload = {
			title: String(formData.get('title') || ''),
			body: String(formData.get('body') || ''),
			audience: announcementAudience.value,
			member_ids: formData.getAll('member_ids').map(String),
		};
		const sentToAll = announcementAudience.value === 'all';
		const button = announcementForm.querySelector<HTMLButtonElement>('button[type="submit"]');
		if (button) button.disabled = true;
		setStatus(announcementStatus, '');
		try {
			const response = await fetch('/api/member/announcements', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload),
			});
			if (!response.ok) {
				throw new Error(await getApiMessage(response, 'Could not send this email.'));
			}
			announcementForm.reset();
			announcementForm.closest<HTMLDialogElement>('[data-inbox-compose-dialog]')?.close();
			setStatus(inboxStatus, sentToAll ? 'Email sent to all active members.' : 'Email sent to the selected members.');
			await loadAnnouncements().catch((error: unknown) => {
				setStatus(inboxStatus, error instanceof Error ? error.message : 'Could not refresh organization emails.', true);
			});
		} catch (error) {
			setStatus(announcementStatus, error instanceof Error ? error.message : 'Could not send this email.', true);
		} finally {
			if (button) button.disabled = false;
		}
	});

	passwordChangeForm?.addEventListener('submit', async (event) => {
		event.preventDefault();
		const formData = new FormData(passwordChangeForm);
		const button = passwordChangeForm.querySelector<HTMLButtonElement>('button[type="submit"]');
		if (button) button.disabled = true;
		setStatus(passwordChangeStatus, '');
		try {
			const response = await fetch('/api/member/auth/password', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					current_password: formData.get('current_password'),
					new_password: formData.get('new_password'),
					confirm_password: formData.get('confirm_password'),
				}),
			});
			if (!response.ok) {
				throw new Error(await getApiMessage(response, 'Could not change your password.'));
			}
			passwordChangeForm.reset();
			updatePasswordFeedback();
			updatePasswordMatch();
			setStatus(passwordChangeStatus, 'Your password has been changed.');
			await loadSecuritySettings();
		} catch (error) {
			setStatus(passwordChangeStatus, error instanceof Error ? error.message : 'Could not change your password.', true);
		} finally {
			if (button) button.disabled = false;
		}
	});

	const loadWorkspaceData = async (): Promise<void> => {
		const tasks = [
			loadInbox().catch((error: unknown) => {
				setStatus(inboxStatus, error instanceof Error ? error.message : 'Could not load your inbox.', true);
			}),
			loadAnnouncements().catch((error: unknown) => {
				setStatus(inboxStatus, error instanceof Error ? error.message : 'Could not load organization emails.', true);
			}),
		];
		const path = window.location.pathname.replace(/\/+$/, '') || '/workspace';
		if (path === '/workspace' || path === '/workspace/blog') {
			tasks.push(loadOverviewAttention().catch((error: unknown) => {
				showWorkspaceAttentionMessage(error instanceof Error ? error.message : 'Could not check article actions.', true);
			}));
		}
		if (currentMember && (currentMember.role === 'Lead Developer' || currentMember.is_admin_staff)) {
			tasks.push(loadManagedMembers().catch((error: unknown) => {
				setStatus(managementStatus, error instanceof Error ? error.message : 'Could not load organization members.', true);
			}));
		}
		if (currentMember?.is_admin_staff) {
			tasks.push(loadManagedDeletionRequests().catch((error: unknown) => {
				setStatus(managementStatus, error instanceof Error ? error.message : 'Could not load account deletion requests.', true);
			}));
		}
		await Promise.all(tasks);
		renderWorkspaceAttention();
	};

	let workspaceBlogPosts: BlogPost[] = [];
	let activeBlogPost: BlogPost | null = null;
	let activeBlogFilter = 'all';
	let blogEditorDirty = false;
	let blogSaving = false;
	let workspaceAttentionError: string | null = null;
	const workspaceAttention = app.querySelector<HTMLElement>('[data-workspace-attention]');
	const showWorkspaceAttentionMessage = (message: string, isError = false): void => {
		if (!workspaceAttention) return;
		workspaceAttentionError = isError ? message : null;
		const paragraph = document.createElement('p');
		paragraph.className = 'workspace-overview-attention-empty';
		paragraph.textContent = message;
		if (isError) paragraph.dataset.error = 'true';
		workspaceAttention.replaceChildren(paragraph);
	};
	const blogList = app.querySelector<HTMLElement>('[data-blog-list]');
	const blogStatus = app.querySelector<HTMLElement>('[data-blog-status]');
	const blogEditorDialog = app.querySelector<HTMLDialogElement>('[data-blog-editor-dialog]');
	const blogEditor = app.querySelector<HTMLFormElement>('[data-blog-editor]');
	const blogEditorStatus = app.querySelector<HTMLElement>('[data-blog-editor-status]');
	const blogEditorMode = app.querySelector<HTMLElement>('[data-blog-editor-mode]');
	const blogEditorTitle = app.querySelector<HTMLElement>('#blog-editor-title');
	const blogTitle = blogEditor?.querySelector<HTMLInputElement>('input[name="title"]') || null;
	const blogContent = blogEditor?.querySelector<HTMLTextAreaElement>('textarea[name="content"]') || null;
	const blogAuthor = blogEditor?.querySelector<HTMLInputElement>('input[name="author_name"]') || null;
	const blogCategory = blogEditor?.querySelector<HTMLInputElement>('input[name="category"]') || null;
	const blogTags = blogEditor?.querySelector<HTMLInputElement>('input[name="tags"]') || null;
	const blogExcerpt = blogEditor?.querySelector<HTMLTextAreaElement>('textarea[name="excerpt"]') || null;
	const blogExcerptCount = blogEditor?.querySelector<HTMLElement>('[data-blog-excerpt-count]') || null;
	const blogCover = blogEditor?.querySelector<HTMLInputElement>('input[name="cover_image_url"]') || null;
	const blogStatusInput = blogEditor?.querySelector<HTMLInputElement>('input[name="status"]') || null;
	const blogStatusLabel = blogEditor?.querySelector<HTMLElement>('[data-blog-status-label]') || null;
	const blogReviewActions = blogEditor?.querySelector<HTMLElement>('[data-blog-review-actions]') || null;
	const blogPublishButton = blogEditor?.querySelector<HTMLButtonElement>('[data-blog-publish]') || null;
	const blogRequestChangesButton = blogEditor?.querySelector<HTMLButtonElement>('[data-blog-request-changes]') || null;
	const blogDeleteButton = blogEditor?.querySelector<HTMLButtonElement>('[data-blog-delete]') || null;

	const renderWorkspaceAttention = (): void => {
		if (!workspaceAttention) return;
		if (workspaceAttentionError) {
			showWorkspaceAttentionMessage(workspaceAttentionError, true);
			return;
		}
		const canManageAllPosts = currentMember?.role === 'Lead Developer' || currentMember?.is_admin_staff === true;
		const canReviewPosts = canManageAllPosts || currentMember?.role === 'Developer';
		const actionablePosts = workspaceBlogPosts.filter((post) => {
			if (post.status === 'pending_review') return canReviewPosts;
			if (post.status !== 'draft' && post.status !== 'changes_requested') return false;
			return canManageAllPosts || post.author_id === currentMember?.id;
		});
		const attentionItems: HTMLElement[] = [];
		const addRouteItem = (titleText: string, detailText: string, route: string): void => {
			const item = document.createElement('button');
			item.type = 'button';
			item.className = 'workspace-overview-attention-item';
			item.dataset.workspaceAttentionRoute = route;
			const title = document.createElement('strong');
			title.textContent = titleText;
			const detail = document.createElement('span');
			detail.textContent = detailText;
			item.append(title, detail);
			attentionItems.push(item);
		};
		for (const post of actionablePosts) {
			const item = document.createElement('button');
			item.type = 'button';
			item.className = 'workspace-overview-attention-item';
			item.dataset.workspaceAttentionPost = post.id;
			const action = post.status === 'pending_review'
				? 'Awaiting your review'
				: post.status === 'changes_requested'
					? 'Changes requested'
					: 'Draft';
			const title = document.createElement('strong');
			title.textContent = post.title;
			const actionLabel = document.createElement('span');
			actionLabel.textContent = action;
			item.append(title, actionLabel);
			attentionItems.push(item);
		}
		const unreadCounts = inbox.getUnreadCounts();
		if (unreadCounts.ideas > 0) {
			addRouteItem(
				`${unreadCounts.ideas} unread idea ${unreadCounts.ideas === 1 ? 'submission' : 'submissions'}`,
				'Open unread ideas in your inbox',
				'/workspace/inbox?type=idea',
			);
		}
		if (unreadCounts.announcements > 0) {
			addRouteItem(
				`${unreadCounts.announcements} unread organization ${unreadCounts.announcements === 1 ? 'message' : 'messages'}`,
				'Open unread messages in your inbox',
				'/workspace/inbox?type=email',
			);
		}
		if (currentMember?.is_admin_staff === true && pendingDeletionRequestCount > 0) {
			addRouteItem(
				`${pendingDeletionRequestCount} account deletion ${pendingDeletionRequestCount === 1 ? 'request' : 'requests'}`,
				'Review pending requests',
				'/workspace/management',
			);
		}
		if (attentionItems.length === 0) {
			showWorkspaceAttentionMessage('Nothing needs your attention right now.');
			return;
		}
		workspaceAttention.replaceChildren(...attentionItems);
	};

	const setBlogFeedback = (message: string, isError = false): void => {
		setStatus(blogStatus, message, isError);
		setStatus(blogEditorStatus, message, isError);
	};

	const markdownFromStoredHtml = (contentHtml: string): string => contentHtml
		.replace(/<(?:script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\s*(?:script|style|iframe|object|embed)\s*>/gi, '')
		.replace(/<br\s*\/?>/gi, '\n')
		.replace(/<\/(?:p|h[1-6]|li|blockquote|pre)>/gi, '\n\n')
		.replace(/<li\b[^>]*>/gi, '- ')
		.replace(/<[^>]*>/g, '')
		.replace(/&nbsp;/gi, ' ')
		.replace(/&amp;/gi, '&')
		.replace(/&lt;/gi, '<')
		.replace(/&gt;/gi, '>')
		.replace(/&quot;/gi, '"')
		.replace(/&#39;|&apos;/gi, "'");

	const renderBlogPosts = (): void => {
		if (!blogList) return;
		const visible = workspaceBlogPosts.filter((post) => activeBlogFilter === 'all' || post.status === activeBlogFilter);
		if (!visible.length) {
			const empty = document.createElement('p');
			empty.className = 'workspace-blog-empty';
			empty.textContent = workspaceBlogPosts.length ? 'No articles match this filter.' : 'No articles yet. Start with a draft when you’re ready.';
			blogList.replaceChildren(empty);
			return;
		}
		const statusColors: Record<BlogPost['status'], string> = {
			draft: 'var(--muted)',
			pending_review: 'var(--accent)',
			changes_requested: 'var(--error)',
			published: 'var(--success)',
			archived: 'var(--muted)',
		};
		const cards = visible.map((post) => {
			const card = document.createElement('button');
			card.type = 'button';
			card.className = 'workspace-blog-card';
			card.dataset.blogEdit = post.id;
			card.style.setProperty('--blog-status-color', statusColors[post.status]);
			const cover = document.createElement('span');
			cover.className = 'workspace-blog-card-cover';
			const coverIcon = document.createElement('i');
			coverIcon.className = post.cover_image_url ? 'fa-regular fa-image' : 'fa-regular fa-newspaper';
			coverIcon.setAttribute('aria-hidden', 'true');
			cover.append(coverIcon);
			const copy = document.createElement('span');
			copy.className = 'workspace-blog-card-copy';
			const meta = document.createElement('span');
			meta.className = 'workspace-blog-card-meta';
			const status = document.createElement('span');
			status.className = 'workspace-blog-card-status';
			status.textContent = post.status.replace(/_/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
			const updated = document.createElement('time');
			updated.textContent = post.updated_at ? post.updated_at.slice(0, 10) : '';
			if (post.updated_at) updated.dateTime = post.updated_at;
			meta.append(status, updated);
			const title = document.createElement('strong');
			title.textContent = post.title;
			const excerpt = document.createElement('small');
			excerpt.textContent = post.excerpt || 'No article description yet.';
			const author = document.createElement('span');
			author.className = 'workspace-blog-card-author';
			author.textContent = post.author_name;
			copy.append(meta, title, excerpt, author);
			const arrow = document.createElement('i');
			arrow.className = 'workspace-blog-card-arrow fa-solid fa-arrow-up-right-from-square';
			arrow.setAttribute('aria-hidden', 'true');
			card.append(cover, copy, arrow);
			return card;
		});
		blogList.replaceChildren(...cards);
	};

	const loadBlogPosts = async (): Promise<void> => {
		const response = await fetch('/api/member/blog/posts', { credentials: 'same-origin', cache: 'no-store' });
		if (!response.ok) throw new Error(await getApiMessage(response, 'Could not load articles.'));
		const result = await response.json() as { posts: BlogPost[] };
		workspaceBlogPosts = result.posts;
		renderBlogPosts();
		renderWorkspaceAttention();
	};

	const loadOverviewAttention = async (): Promise<void> => {
		showWorkspaceAttentionMessage('Checking for article actions…');
		await loadBlogPosts();
	};

	const openBlogEditor = (post: BlogPost | null = null): void => {
		activeBlogPost = post;
		blogEditorDirty = false;
		if (blogEditor) blogEditor.reset();
		if (blogTitle) blogTitle.value = post?.title || '';
		if (blogContent) blogContent.value = post?.content_html ? markdownFromStoredHtml(post.content_html) : '';
		if (blogAuthor) blogAuthor.value = post?.author_name || currentMember?.name || '';
		if (blogCategory) blogCategory.value = post?.category || 'Technology';
		if (blogTags) blogTags.value = post?.tags?.join(', ') || '';
		if (blogExcerpt) blogExcerpt.value = post?.excerpt || '';
		if (blogExcerptCount) blogExcerptCount.textContent = String(blogExcerpt?.value.length || 0);
		if (blogCover) blogCover.value = post?.cover_image_url || '';
		const statusLabel = post ? post.status.replace(/_/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase()) : 'Draft';
		if (blogStatusInput) blogStatusInput.value = statusLabel;
		if (blogStatusLabel) blogStatusLabel.textContent = statusLabel;
		if (blogEditorMode) blogEditorMode.textContent = post ? 'Edit article' : 'New article';
		if (blogEditorTitle) blogEditorTitle.textContent = post ? 'Edit article' : 'Create article';
		const canPublish = Boolean(currentMember && (currentMember.role === 'Lead Developer' || currentMember.role === 'Developer' || currentMember.is_admin_staff));
		const canEdit = Boolean(post && (post.author_id === currentMember?.id || canPublish));
		const canManageCategories = canPublish;
		if (blogTitle) blogTitle.readOnly = Boolean(post && !canEdit);
		if (blogContent) blogContent.readOnly = Boolean(post && !canEdit);
		if (blogTags) blogTags.readOnly = Boolean(post && !canEdit);
		if (blogExcerpt) blogExcerpt.readOnly = Boolean(post && !canEdit);
		if (blogCover) blogCover.readOnly = Boolean(post && !canEdit);
		if (blogCategory) blogCategory.readOnly = !canManageCategories;
		for (const selector of ['[data-blog-save]', '[data-blog-submit]']) {
			const button = blogEditor?.querySelector<HTMLButtonElement>(selector);
			if (button) button.hidden = Boolean(post && !canEdit);
		}
		if (blogPublishButton) blogPublishButton.hidden = !post || !canPublish;
		if (blogRequestChangesButton) blogRequestChangesButton.hidden = !post || !canPublish || post.status !== 'pending_review';
		const canDelete = Boolean(post && (
			post.author_id === currentMember?.id
			|| currentMember?.role === 'Lead Developer'
			|| currentMember?.is_admin_staff
			|| currentMember?.role === 'Developer'
		));
		if (blogDeleteButton) blogDeleteButton.hidden = !canDelete;
		if (blogReviewActions) blogReviewActions.hidden = !(post && (canPublish || canDelete));
		setBlogFeedback('');
		blogEditorDialog?.showModal();
	};

	const saveBlogPost = async (submit: boolean): Promise<void> => {
		if (!blogEditor || !blogTitle || blogSaving) return;
		const title = blogTitle.value.trim();
		if (!title) {
			setBlogFeedback('Enter an article title.', true);
			blogTitle.focus();
			return;
		}
		const payload = {
			title,
			content_markdown: blogContent?.value || '',
			excerpt: blogExcerpt?.value.trim() || '',
			category: blogCategory?.value.trim() || 'Technology',
			tags: (blogTags?.value || '').split(',').map((tag) => tag.trim()).filter(Boolean),
			cover_image_url: blogCover?.value.trim() || null,
		};
		if (payload.tags.length > 12 || payload.tags.some((tag) => tag.length > 30)) {
			setBlogFeedback('Use up to 12 tags, each 30 characters or fewer.', true);
			blogTags?.focus();
			return;
		}
		blogSaving = true;
		setBlogFeedback(submit ? 'Saving and submitting article…' : 'Saving draft…');
		const editorButtons = Array.from(blogEditor.querySelectorAll<HTMLButtonElement>('button'));
		editorButtons.forEach((button) => { button.disabled = true; });
		try {
			let postId = activeBlogPost?.id;
			const response = await fetch(postId ? `/api/member/blog/posts/${postId}` : '/api/member/blog/posts', {
				method: postId ? 'PUT' : 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
			});
			if (!response.ok) throw new Error(await getApiMessage(response, 'Could not save the article.'));
			const result = await response.json() as { id?: string };
			postId ||= result.id;
			blogEditorDirty = false;
			if (!activeBlogPost && postId) {
				activeBlogPost = {
					id: postId,
					author_id: currentMember?.id || '',
					author_name: currentMember?.name || '',
					title,
					slug: '',
					excerpt: payload.excerpt,
					content_html: '',
					category: payload.category,
					tags: payload.tags,
					cover_image_url: payload.cover_image_url,
					status: 'draft',
					published_at: null,
					created_at: new Date().toISOString(),
					updated_at: new Date().toISOString(),
				};
			}
			if (submit && postId) {
				const submitResponse = await fetch(`/api/member/blog/posts/${postId}/submit`, { method: 'POST', credentials: 'same-origin' });
				if (!submitResponse.ok) {
					const message = await getApiMessage(submitResponse, 'Could not submit the article.');
					setBlogFeedback(`Draft saved, but it could not be submitted: ${message}`, true);
					return;
				}
			}
			blogEditorDirty = false;
			setBlogFeedback(submit ? 'Article submitted for review.' : 'Article saved.');
			blogEditorDialog?.close();
			try {
				await loadBlogPosts();
			} catch (error) {
				setBlogFeedback(error instanceof Error ? `Article saved, but the list could not refresh: ${error.message}` : 'Article saved, but the list could not refresh.', true);
			}
		} catch (error) {
			setBlogFeedback(error instanceof Error ? error.message : 'Could not save the article.', true);
		} finally {
			blogSaving = false;
			editorButtons.forEach((button) => { button.disabled = false; });
		}
	};

	blogEditor?.addEventListener('submit', (event) => event.preventDefault());
	blogEditor?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea').forEach((field) => {
		field.addEventListener('input', () => {
			blogEditorDirty = true;
			if (field === blogExcerpt && blogExcerptCount) blogExcerptCount.textContent = String(blogExcerpt.value.length);
		});
	});
	blogEditorDialog?.addEventListener('cancel', (event) => {
		if (blogSaving || (blogEditorDirty && !window.confirm('Discard your unsaved article changes?'))) event.preventDefault();
	});
	if (newBlogButton) {
		newBlogButton.addEventListener('click', () => openBlogEditor());
	}
	blogEditor?.querySelector('[data-blog-close]')?.addEventListener('click', () => {
		if (!blogEditorDirty || window.confirm('Discard your unsaved article changes?')) blogEditorDialog?.close();
	});
	blogEditor?.querySelector('[data-blog-save]')?.addEventListener('click', () => void saveBlogPost(false));
	blogEditor?.querySelector('[data-blog-submit]')?.addEventListener('click', () => void saveBlogPost(true));
	app.querySelectorAll<HTMLButtonElement>('[data-blog-filter]').forEach((button) => button.addEventListener('click', () => {
		activeBlogFilter = button.dataset.blogFilter || 'all';
		app.querySelectorAll<HTMLButtonElement>('[data-blog-filter]').forEach((candidate) => {
			const selected = candidate === button;
			candidate.classList.toggle('is-active', selected);
			candidate.setAttribute('aria-pressed', String(selected));
		});
		renderBlogPosts();
	}));
	blogList?.addEventListener('click', (event) => {
		const card = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-blog-edit]') : null;
		if (!card) return;
		openBlogEditor(workspaceBlogPosts.find((post) => post.id === card.dataset.blogEdit) || null);
	});
	workspaceAttention?.addEventListener('click', (event) => {
		if (!(event.target instanceof Element)) return;
		const item = event.target.closest<HTMLButtonElement>('.workspace-overview-attention-item');
		if (!item) return;
		const post = workspaceBlogPosts.find((candidate) => candidate.id === item.dataset.workspaceAttentionPost);
		if (post) {
			openBlogEditor(post);
			return;
		}
		const route = item.dataset.workspaceAttentionRoute;
		if (route) navigateWithinWorkspace(new URL(route, window.location.origin));
	});
	blogEditor?.querySelectorAll<HTMLButtonElement>('[data-blog-format]').forEach((button) => button.addEventListener('click', () => {
		if (!blogContent) return;
		const format = button.dataset.blogFormat;
		const start = blogContent.selectionStart;
		const end = blogContent.selectionEnd;
		const selected = blogContent.value.slice(start, end);
		const prefixes: Record<string, string> = { bold: '**', italic: '_', heading: '# ', blockquote: '> ', ul: '- ', code: '`' };
		const prefix = prefixes[format || ''] || '';
		const inlineFormat = format === 'bold' || format === 'italic' || format === 'code';
		const formatted = inlineFormat
			? `${prefix}${selected || 'text'}${prefix}`
			: selected
				? selected.split('\n').map((line) => `${prefix}${line}`).join('\n')
				: prefix;
		blogContent.setRangeText(formatted, start, end, 'end');
		blogEditorDirty = true;
		blogContent.focus();
	}));
	const runBlogAction = async (path: string, method: 'POST' | 'DELETE', successMessage: string, fallbackMessage: string): Promise<void> => {
		if (!activeBlogPost || blogSaving) return;
		blogSaving = true;
		const editorButtons = Array.from(blogEditor?.querySelectorAll<HTMLButtonElement>('button') || []);
		editorButtons.forEach((button) => { button.disabled = true; });
		setBlogFeedback('Updating article…');
		try {
			const response = await fetch(path, { method, credentials: 'same-origin' });
			if (!response.ok) throw new Error(await getApiMessage(response, fallbackMessage));
			blogEditorDirty = false;
			blogEditorDialog?.close();
			setBlogFeedback(successMessage);
			try {
				await loadBlogPosts();
			} catch (error) {
				setBlogFeedback(error instanceof Error ? `${successMessage} The article list could not refresh: ${error.message}` : `${successMessage} The article list could not refresh.`, true);
			}
		} catch (error) {
			setBlogFeedback(error instanceof Error ? error.message : fallbackMessage, true);
		} finally {
			blogSaving = false;
			editorButtons.forEach((button) => { button.disabled = false; });
		}
	};
	blogPublishButton?.addEventListener('click', () => {
		if (activeBlogPost) void runBlogAction(`/api/member/blog/posts/${activeBlogPost.id}/publish`, 'POST', 'Article published.', 'Could not publish the article.');
	});
	blogRequestChangesButton?.addEventListener('click', () => {
		if (activeBlogPost) void runBlogAction(`/api/member/blog/posts/${activeBlogPost.id}/request_changes`, 'POST', 'Changes requested.', 'Could not request changes.');
	});
	blogDeleteButton?.addEventListener('click', () => {
		if (activeBlogPost && window.confirm('Delete this article? This cannot be undone.')) {
			void runBlogAction(`/api/member/blog/posts/${activeBlogPost.id}`, 'DELETE', 'Article deleted.', 'Could not delete the article.');
		}
	});

	let activeSectionRefresh: Promise<void> | null = null;
	const refreshActiveWorkspaceSection = async (): Promise<void> => {
		if (!dashboard || dashboard.hidden || activeSectionRefresh) return activeSectionRefresh || Promise.resolve();
		const path = window.location.pathname.replace(/\/+$/, '') || '/workspace';
		const tasks: Promise<void>[] = [];
		if (path === '/workspace/inbox' || path === '/workspace') {
			tasks.push(loadInbox().catch((error: unknown) => {
				setStatus(inboxStatus, error instanceof Error ? error.message : 'Could not refresh your inbox.', true);
			}));
			tasks.push(loadAnnouncements().catch((error: unknown) => {
				setStatus(inboxStatus, error instanceof Error ? error.message : 'Could not refresh organization emails.', true);
			}));
		}
		if (path === '/workspace/blog') {
			tasks.push(loadBlogPosts().catch((error: unknown) => {
				setStatus(blogStatus, error instanceof Error ? error.message : 'Could not refresh articles.', true);
			}));
		} else if (path === '/workspace') {
			tasks.push(loadOverviewAttention().catch((error: unknown) => {
				showWorkspaceAttentionMessage(error instanceof Error ? error.message : 'Could not check article actions.', true);
			}));
		}
		if (path === '/workspace/management') {
			if (currentMember && (currentMember.role === 'Lead Developer' || currentMember.is_admin_staff)) {
				tasks.push(loadManagedMembers().catch((error: unknown) => {
					setStatus(managementStatus, error instanceof Error ? error.message : 'Could not refresh organization members.', true);
				}));
			}
		}
		if ((path === '/workspace/management' || path === '/workspace') && currentMember?.is_admin_staff) {
			tasks.push(loadManagedDeletionRequests().catch((error: unknown) => {
				setStatus(managementStatus, error instanceof Error ? error.message : 'Could not refresh account deletion requests.', true);
			}));
		}
		activeSectionRefresh = Promise.all(tasks).then(() => {
			renderWorkspaceAttention();
		});
		try {
			await activeSectionRefresh;
		} finally {
			activeSectionRefresh = null;
		}
	};

	const sectionForWorkspacePath = (path: string): string => {
		if (path === '/workspace/settings' || path.startsWith('/workspace/settings/')) {
			return 'profile';
		}
		switch (path) {
			case '/workspace/inbox':
				return 'inbox';
			case '/workspace/management':
				return 'management';
			case '/workspace/blog':
				return 'blog';
			case '/workspace/account':
				return 'profile';
			default:
				return 'overview';
		}
	};

	const navigateWithinWorkspace = (url: URL): void => {
		window.history.pushState(null, '', `${url.pathname}${url.search}${url.hash}`);
		showSection(sectionForWorkspacePath(url.pathname.replace(/\/+$/, '') || '/workspace'));
		void refreshActiveWorkspaceSection();
	};

	app.addEventListener('click', (event) => {
		if (!(event.target instanceof Element)) return;
		const overviewIdea = event.target.closest<HTMLButtonElement>('[data-workspace-overview-idea]');
		const overviewEmail = event.target.closest<HTMLElement>('[data-workspace-overview-email]');
		if (overviewIdea) {
			const url = new URL('/workspace/inbox', window.location.origin);
			url.searchParams.set('idea', overviewIdea.dataset.workspaceOverviewIdea || '');
			navigateWithinWorkspace(url);
			return;
		}
		if (overviewEmail) {
			const url = new URL('/workspace/inbox?type=email', window.location.origin);
			navigateWithinWorkspace(url);
			return;
		}
		const link = event.target.closest<HTMLAnchorElement>('a[href]');
		if (!link || event.defaultPrevented || event.button !== 0
			|| event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
			|| (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
		const url = new URL(link.href, window.location.href);
		if (url.origin !== window.location.origin || !/^\/workspace(?:\/|$)/.test(url.pathname)) return;
		event.preventDefault();
		closeMobileWorkspaceNavigation();
		navigateWithinWorkspace(url);
	});

	window.addEventListener('popstate', () => {
		closeMobileWorkspaceNavigation();
		const path = window.location.pathname.replace(/\/+$/, '') || '/workspace';
		showSection(sectionForWorkspacePath(path));
		void refreshActiveWorkspaceSection();
	});

	// Refresh workspace data occasionally so counts and account state do not become stale in an open tab.
	window.setInterval(() => {
		if (document.visibilityState === 'visible') {
			void refreshActiveWorkspaceSection();
		}
	}, 30_000);
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible') {
			void refreshActiveWorkspaceSection();
		}
	});

	// Sign-in switches the same workspace container from the login view to the member dashboard.
	loginForm.addEventListener('submit', async (event) => {
		event.preventDefault();
		const submitButton = loginForm.querySelector<HTMLButtonElement>('button[type="submit"]');
		const formData = new FormData(loginForm);
		setStatus(loginStatus, '');
		if (submitButton) {
			submitButton.disabled = true;
			submitButton.setAttribute('aria-busy', 'true');
		}
		if (loginSubmitLabel) {
			loginSubmitLabel.textContent = 'Signing in…';
		}
		try {
			const response = await fetch('/api/member/auth/login', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					email: formData.get('email'),
					password: formData.get('password'),
				}),
			});
			const result = await response.json() as { message?: string };
			if (!response.ok) {
				throw new Error(result.message || 'Could not sign in. Please check your details and try again.');
			}
			loginForm.reset();
			await loadProfile();
			if (!login.hidden) return;
			await loadWorkspaceData();
		} catch (error) {
			const status = dashboard.hidden ? loginStatus : inboxStatus;
			setStatus(status, error instanceof Error ? error.message : 'Could not sign in. Please try again.', true);
		} finally {
			if (submitButton) {
				submitButton.disabled = false;
				submitButton.removeAttribute('aria-busy');
			}
			if (loginSubmitLabel) {
				loginSubmitLabel.textContent = 'Sign in';
			}
		}
	});

	// Profile saves are split between avatar upload work and the main profile update request.
	profileForm.addEventListener('submit', async (event) => {
		event.preventDefault();
		const submitButton = profileForm.querySelector<HTMLButtonElement>('button[type="submit"]');
		const formData = new FormData(profileForm);
		const profileLinks = [1, 2, 3, 4].map((index) => normalizeProfileLink(String(formData.get(`profile_link_${index}`) || '')));
		if (profileLinks.some((link) => link === null)) {
			setStatus(profileStatus, 'Enter up to four valid website links. https:// will be added automatically.', true);
			return;
		}
		const profileChanges = {
			bio: String(formData.get('bio') || ''),
			profile_links: profileLinks.filter((link): link is string => Boolean(link)),
			public_note: String(formData.get('public_note') || ''),
			avatar_source: pendingAvatarSource,
			remove_uploaded_avatar: removeUploadedAvatar,
		};
		setStatus(profileStatus, '');
		if (submitButton) {
			submitButton.disabled = true;
		}
		try {
			let avatarUploadKey = stagedAvatarUploadKey;
			const selectedAvatarFile = profileAvatarFile?.files?.[0];
			if (selectedAvatarFile && !avatarUploadKey) {
				const uploadResponse = await fetch('/api/member/profile/avatar/upload', {
					method: 'PUT',
					credentials: 'same-origin',
					headers: { 'Content-Type': selectedAvatarFile.type },
					body: selectedAvatarFile,
				});
				if (uploadResponse.status === 401) {
					app.dispatchEvent(new Event('workspace-session-expired'));
					throw new Error('Please sign in again to upload a profile picture.');
				}
				if (!uploadResponse.ok) {
					throw new Error(await getApiMessage(uploadResponse, 'Profile picture could not be uploaded.'));
				}
				const uploadResult = await uploadResponse.json() as { avatar_upload_key?: unknown };
				if (typeof uploadResult.avatar_upload_key !== 'string') {
					throw new Error('Profile picture upload did not return a valid save token.');
				}
				avatarUploadKey = uploadResult.avatar_upload_key;
				stagedAvatarUploadKey = avatarUploadKey;
			}
			const response = await fetch('/api/member/profile', {
				method: 'PUT',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					...profileChanges,
					...(avatarUploadKey ? { avatar_upload_key: avatarUploadKey } : {}),
				}),
			});
			if (response.status === 401) {
				app.dispatchEvent(new Event('workspace-session-expired'));
				throw new Error('Please sign in again to save your profile.');
			}
			if (!response.ok) {
				throw new Error(await getApiMessage(response, 'Could not save your profile.'));
			}
			const saveResponse = await response.json() as { profile: OrganizationMember; message: string };
			fillProfile(saveResponse.profile);
			setStatus(profileAvatarStatus, '');
			setStatus(profileStatus, saveResponse.message || 'Your profile has been saved.');
		} catch (error) {
			setStatus(profileStatus, error instanceof Error ? error.message : 'Could not save your profile.', true);
		} finally {
			if (submitButton) {
				submitButton.disabled = false;
			}
		}
	});

	app.querySelector<HTMLButtonElement>('[data-member-logout]')?.addEventListener('click', async (event) => {
		const logoutButton = event.currentTarget;
		if (logoutButton instanceof HTMLButtonElement) {
			logoutButton.disabled = true;
		}
		try {
			const response = await fetch('/api/member/auth/logout', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: '{}',
			});
			if (!response.ok) {
				throw new Error(await getApiMessage(response, 'Could not sign out. Please try again.'));
			}
			profileForm.reset();
			showLogin();
			setStatus(profileStatus, '');
			setStatus(loginStatus, 'You have signed out.');
		} catch (error) {
			setStatus(profileStatus, error instanceof Error ? error.message : 'Could not sign out.', true);
		} finally {
			if (logoutButton instanceof HTMLButtonElement) {
				logoutButton.disabled = false;
			}
		}
	});

	loadProfile().then(async () => {
		if (!login.hidden) {
			return;
		}
		await loadWorkspaceData();
	}).catch((error: unknown) => {
		showLogin();
		setStatus(loginStatus, error instanceof Error ? error.message : 'Could not load your profile.', true);
	});
}
