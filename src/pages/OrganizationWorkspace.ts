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
	is_admin_staff: boolean;
	is_public: boolean;
}

interface ApiMessage {
	message?: string;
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
	if (isError) {
		element.setAttribute('data-error', 'true');
	} else {
		element.removeAttribute('data-error');
	}
}

export function initializeOrganizationWorkspace(app: HTMLDivElement, inbox: WorkspaceInboxController): void {
	const authLoading = app.querySelector<HTMLElement>('[data-member-auth-loading]');
	const login = app.querySelector<HTMLElement>('[data-member-login]');
	const managementNav = app.querySelector<HTMLElement>('[data-management-nav]');
	const dashboard = app.querySelector<HTMLElement>('[data-member-dashboard]');
	const loginForm = app.querySelector<HTMLFormElement>('[data-member-login-form]');
	const profileForm = app.querySelector<HTMLFormElement>('[data-member-profile-form]');
	const loginStatus = app.querySelector<HTMLElement>('[data-member-login-status]');
	const profileStatus = app.querySelector<HTMLElement>('[data-member-profile-status]');
	const accountName = app.querySelector<HTMLElement>('[data-member-account-name]');
	const settingsAccountName = app.querySelector<HTMLElement>('[data-settings-account-name]');
	const settingsAccountEmail = app.querySelector<HTMLElement>('[data-settings-account-email]');
	const settingsAccountRole = app.querySelector<HTMLElement>('[data-settings-account-role]');
	const settingsProfileHelp = app.querySelector<HTMLElement>('[data-settings-profile-help]');
	const inboxStatus = app.querySelector<HTMLElement>('[data-inbox-status]');
	const overviewMemberName = app.querySelector<HTMLElement>('[data-overview-member-name]');
	const managedMemberSelect = app.querySelector<HTMLSelectElement>('[data-managed-member-select]');
	const managedMemberSearch = app.querySelector<HTMLInputElement>('#managed-member-search');
	const managedMemberHint = app.querySelector<HTMLElement>('[data-managed-member-hint]');
	const managedMemberOptions = app.querySelector<HTMLElement>('[data-managed-member-options]');
	const managedMembersEmpty = app.querySelector<HTMLElement>('[data-managed-members-empty]');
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
	let currentMember: OrganizationMember | null = null;
	let managedMembers: OrganizationMember[] = [];
	const inactivityLimitMs = 24 * 60 * 60 * 1000;
	const sessionRefreshIntervalMs = 5 * 60 * 1000;
	let inactivityTimeout: number | undefined;
	let lastActivityAt = 0;
	let lastSessionRefreshAt = 0;
	let sessionActive = false;
	let sessionRefreshInFlight = false;
	const updateCharacterCount = (field: HTMLTextAreaElement): void => {
		const counter = app.querySelector<HTMLElement>(`[data-character-count-for="${field.id}"]`);
		if (counter && field.maxLength > 0) {
			counter.textContent = `${field.value.length} / ${field.maxLength} characters`;
		}
	};
	app.querySelectorAll<HTMLTextAreaElement>('textarea[maxlength]').forEach((field) => {
		if (!app.querySelector(`[data-character-count-for="${field.id}"]`)) return;
		field.addEventListener('input', () => updateCharacterCount(field));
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

	const settingsViewHashes: Record<SettingsView, string> = {
		profile: '#profile-details',
		account: '#account',
		appearance: '#appearance',
		password: '#profile-security',
		sessions: '#security-sessions',
		'security-log': '#security-log',
	};
	const settingsViews: SettingsView[] = ['profile', 'account', 'appearance', 'password', 'sessions', 'security-log'];
	const isSettingsView = (view: string | undefined): view is SettingsView =>
		view !== undefined && settingsViews.some((knownView) => knownView === view);
	const getSettingsViewFromHash = (hash: string): SettingsView => {
		if (hash === '#profile-security') return 'password';
		return settingsViews.find((view) => settingsViewHashes[view] === hash) || 'profile';
	};
	const setSettingsView = (view: SettingsView): void => {
		app.querySelectorAll<HTMLElement>('[data-settings-content]').forEach((content) => {
			content.hidden = content.dataset.settingsContent !== view;
		});
		if (settingsProfileHelp) settingsProfileHelp.hidden = view !== 'profile';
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
			window.history.pushState(null, '', `/workspace/settings${settingsViewHashes[view]}`);
			setSettingsView(view);
		});
	});
	window.addEventListener('popstate', () => {
		if (window.location.pathname.replace(/\/+$/, '') === '/workspace/settings') {
			setSettingsView(getSettingsViewFromHash(window.location.hash));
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
		inbox.clear();
		currentMember = null;
		managedMembers = [];
		loginForm?.reset();
		if (authLoading) {
			authLoading.hidden = true;
		}
		managementNav?.setAttribute('hidden', '');
		addMemberForm?.setAttribute('hidden', '');
		login.hidden = false;
		dashboard.hidden = true;
	}
	app.addEventListener('workspace-session-expired', showLogin);

	const showSection = (requestedSection: string): void => {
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
			window.history.replaceState(null, '', '/workspace/settings');
		}
		const isSettings = sectionName === 'profile';
		const isManagement = sectionName === 'management';
		if (isSettings) {
			setSettingsView(getSettingsViewFromHash(window.location.hash));
		}
		if (sectionName !== 'inbox') {
			app.querySelector<HTMLDialogElement>('[data-inbox-compose-dialog]')?.close();
		}
		if (sectionName !== 'management') {
			addMemberDialog?.close();
		}
		const navigation = app.querySelector<HTMLElement>('[data-workspace-nav]');
		const settingsPanel = app.querySelector<HTMLElement>('[data-workspace-settings]');
		const managementPanel = app.querySelector<HTMLElement>('[data-workspace-panel="management"]');
		if (navigation) {
			navigation.hidden = isSettings;
		}
		if (settingsPanel) {
			settingsPanel.hidden = sectionName !== 'profile';
		}
		if (managementPanel) {
			managementPanel.hidden = !isManagement;
		}
		navigation?.querySelectorAll<HTMLAnchorElement>('[data-workspace-route]').forEach((link) => {
			const isSelected = !isSettings && link.dataset.workspaceRoute === sectionName;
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

	const fillProfile = (profile: OrganizationMember): void => {
		currentMember = profile;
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
				input.value = String(fieldValue);
			}
		}
		profileForm.querySelectorAll<HTMLTextAreaElement>('textarea[maxlength]').forEach(updateCharacterCount);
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
		if (authLoading) {
			authLoading.hidden = true;
		}
		login.hidden = true;
		dashboard.hidden = false;
		startSessionActivityTracking();
		const currentPath = window.location.pathname.replace(/\/+$/, '');
		showSection(currentPath === '/workspace/settings' ? 'profile' : currentPath === '/workspace/account' ? 'account' : currentPath === '/workspace/inbox' ? 'inbox' : currentPath === '/workspace/management' ? 'management' : 'overview');
		setStatus(profileStatus, '');
		setStatus(inboxStatus, '');
	};

	app.addEventListener('click', (event) => {
		const target = event.target;
		if (target instanceof Element) {
			const button = target.closest<HTMLButtonElement>('[data-workspace-overview-idea]');
			if (button) {
				window.location.assign(`/workspace/inbox?idea=${encodeURIComponent(button.dataset.workspaceOverviewIdea || '')}`);
				return;
			}
			if (target.closest('[data-workspace-overview-email]')) {
				window.location.assign('/workspace/inbox?type=email');
			}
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
		if (currentMember && (currentMember.role === 'Lead Developer' || currentMember.is_admin_staff)) {
			tasks.push(loadManagedMembers().catch((error: unknown) => {
				setStatus(managementStatus, error instanceof Error ? error.message : 'Could not load organization members.', true);
			}));
		}
		await Promise.all(tasks);
	};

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
		};
		setStatus(profileStatus, '');
		if (submitButton) {
			submitButton.disabled = true;
		}
		try {
			const response = await fetch('/api/member/profile', {
				method: 'PUT',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(profileChanges),
			});
			if (!response.ok) {
				throw new Error(await getApiMessage(response, 'Could not save your profile.'));
			}
			const saveResponse = await response.json() as { profile: OrganizationMember; message: string };
			fillProfile(saveResponse.profile);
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
