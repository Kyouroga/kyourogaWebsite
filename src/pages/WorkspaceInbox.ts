interface WorkspaceIdea {
	id: string;
	name: string;
	email: string;
	title: string;
	description: string;
	created_at: string;
	is_read: boolean;
}

interface IdeaReply {
	id: string;
	developer_name: string;
	body: string;
	created_at: string;
	email_status: 'pending' | 'sent' | 'failed' | 'preview';
}

interface IdeaConversation {
	idea: WorkspaceIdea;
	replies: IdeaReply[];
}

export interface WorkspaceAnnouncement {
	id: string;
	title: string;
	body: string;
	created_at: string;
	author_name: string;
	is_read: boolean;
}

interface ApiMessage {
	message?: string;
}

function createTextElement<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	className: string,
	text: string,
): HTMLElementTagNameMap[K] {
	const element = document.createElement(tag);
	element.className = className;
	element.textContent = text;
	return element;
}

function formatDate(timestamp: string): string {
	const date = new Date(timestamp);
	return Number.isNaN(date.getTime())
		? timestamp
		: new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

// Use the server's short message when there is one, otherwise keep a useful local fallback.
async function responseMessage(response: Response, fallback: string): Promise<string> {
	try {
		const apiResponse = await response.json() as ApiMessage;
		return apiResponse.message || fallback;
	} catch {
		return fallback;
	}
}

export interface WorkspaceInboxController {
	loadSubmissions(preferredIdeaId?: string): Promise<void>;
	openAnnouncement(announcementId: string): boolean;
	setCanViewIdeas(canView: boolean): void;
	getUnreadCounts(): { ideas: number; announcements: number };
	setAnnouncements(
		announcements: WorkspaceAnnouncement[],
		onRead: (announcementId: string) => Promise<void>,
		canManage?: boolean,
	): void;
	clear(): void;
}

export function initializeWorkspaceInbox(
	app: HTMLDivElement,
	onSessionExpired: () => void,
): WorkspaceInboxController {
	const inboxStatus = app.querySelector<HTMLElement>('[data-inbox-status]');
	const ideaCount = app.querySelector<HTMLElement>('[data-inbox-count]');
	const overviewIdeaCount = app.querySelector<HTMLElement>('[data-overview-idea-count]');
	const overviewAnalyticsIdeaCount = app.querySelector<HTMLElement>('[data-overview-analytics-idea-count]');
	const inboxIdeaCount = app.querySelector<HTMLElement>('[data-inbox-idea-count]');
	const inboxAnnouncementCount = app.querySelector<HTMLElement>('[data-inbox-announcement-count]');
	const submissionList = app.querySelector<HTMLElement>('[data-inbox-submissions]');
	const emailNotConnected = app.querySelector<HTMLElement>('[data-inbox-email-empty]');
	const conversationPanel = app.querySelector<HTMLElement>('[data-inbox-conversation-content]');
	const composeToggle = app.querySelector<HTMLButtonElement>('[data-inbox-compose-toggle]');
	const composeDialog = app.querySelector<HTMLDialogElement>('[data-inbox-compose-dialog]');
	const composeCloseButtons = app.querySelectorAll<HTMLButtonElement>('[data-inbox-compose-close]');
	const overviewInbox = app.querySelector<HTMLElement>('[data-workspace-overview-inbox]');
	const ideasOnlySections = Array.from(app.querySelectorAll<HTMLElement>('[data-ideas-only]'));
	if (!submissionList || !conversationPanel) {
		return {
			loadSubmissions: async () => undefined,
			openAnnouncement: () => false,
			setCanViewIdeas: () => undefined,
			getUnreadCounts: () => ({ ideas: 0, announcements: 0 }),
			setAnnouncements: () => undefined,
			clear: () => undefined,
		};
	}

	// Track which kind of message is open so the mobile layout and filters stay in sync.
	let selectedIdeaId = '';
	let selectedInboxType: 'idea' | 'email' | null = null;
	let activeFilter: 'all' | 'idea' | 'email' = 'all';
	let canViewIdeas = true;
	let submissions: WorkspaceIdea[] = [];
	let hasLoadedSubmissions = false;
	let announcements: WorkspaceAnnouncement[] = [];
	let markAnnouncementRead: (announcementId: string) => Promise<void> = async () => undefined;

	// The unread totals feed both the sidebar badge and the inbox filter labels.
	const updateUnreadCounts = (): void => {
		const unreadIdeas = canViewIdeas ? submissions.filter((idea) => !idea.is_read).length : 0;
		const unreadEmails = announcements.filter((announcement) => !announcement.is_read).length;
		const unreadTotal = unreadIdeas + unreadEmails;
		if (ideaCount) {
			ideaCount.textContent = unreadTotal ? String(unreadTotal) : '';
			ideaCount.setAttribute('aria-label', `${unreadTotal} unread ${unreadTotal === 1 ? 'message' : 'messages'}`);
		}
		if (inboxIdeaCount) inboxIdeaCount.textContent = unreadIdeas ? String(unreadIdeas) : '';
		if (inboxAnnouncementCount) inboxAnnouncementCount.textContent = unreadEmails ? String(unreadEmails) : '';
	};

	const updateListEmptyState = (): void => {
		let empty = submissionList.querySelector<HTMLParagraphElement>('.inbox-list-empty');
		if (!empty) {
			empty = createTextElement('p', 'inbox-list-empty', '');
			submissionList.append(empty);
		}
		const hasVisibleMessages = Array.from(submissionList.querySelectorAll<HTMLElement>('[data-inbox-type]'))
			.some((item) => !item.hidden);
		empty.textContent = activeFilter === 'idea'
			? 'No ideas yet.'
			: activeFilter === 'email'
				? 'No organization emails yet.'
				: 'Your inbox is empty.';
		empty.hidden = hasVisibleMessages;
	};

	const showEmptyDetail = (showDetailOnMobile = false): void => {
		selectedIdeaId = '';
		selectedInboxType = null;
		submissionList.querySelectorAll<HTMLElement>('.inbox-idea-item').forEach((item) => {
			item.classList.remove('is-selected');
			item.setAttribute('aria-pressed', 'false');
		});
		conversationPanel.replaceChildren();
		const backButton = createTextElement('button', 'inbox-mobile-back', '');
		backButton.type = 'button';
		const backIcon = document.createElement('i');
		backIcon.className = 'fa-solid fa-arrow-left';
		backIcon.setAttribute('aria-hidden', 'true');
		backButton.append(backIcon, document.createTextNode('Back to inbox'));
		backButton.addEventListener('click', () => {
			app.querySelector<HTMLElement>('.inbox-layout')?.classList.remove('is-reading');
		});
		const empty = document.createElement('div');
		empty.className = 'inbox-detail-empty';
		const icon = document.createElement('span');
		const iconElement = document.createElement('i');
		iconElement.className = 'fa-regular fa-lightbulb';
		iconElement.setAttribute('aria-hidden', 'true');
		icon.append(iconElement);
		const title = createTextElement('h2', '', 'Choose a message to read');
		const description = createTextElement('p', '', 'Ideas and organization emails appear here.');
		empty.append(icon, title, description);
		conversationPanel.append(backButton);
		conversationPanel.append(empty);
		app.querySelector<HTMLElement>('.inbox-layout')?.classList.toggle('is-reading', showDetailOnMobile);
	};

	const setCanViewIdeas = (canView: boolean): void => {
		canViewIdeas = canView;
		ideasOnlySections.forEach((section) => {
			section.hidden = !canView;
		});
		if (!canView) {
			clear(true);
			renderAnnouncements();
			if (inboxStatus) {
				inboxStatus.textContent = '';
			}
		}
	};

	const setFilter = (filter: 'all' | 'idea' | 'email'): void => {
		activeFilter = filter;
		submissionList.querySelectorAll<HTMLElement>('[data-inbox-type]').forEach((item) => {
			item.hidden = filter !== 'all' && item.dataset.inboxType !== filter;
		});
		updateListEmptyState();
		if (!canViewIdeas && filter === 'idea') {
			activeFilter = 'email';
			setFilter('email');
			return;
		}
		if (filter !== 'all' && selectedInboxType && selectedInboxType !== filter) {
			showEmptyDetail();
		}
		if (emailNotConnected) {
			emailNotConnected.hidden = filter !== 'email';
		}
		if (composeToggle) {
			composeToggle.hidden = !canManageAnnouncements;
		}
		app.querySelectorAll<HTMLButtonElement>('[data-inbox-filter]').forEach((button) => {
			const isActive = button.dataset.inboxFilter === filter;
			button.classList.toggle('is-active', isActive);
			button.setAttribute('aria-pressed', String(isActive));
		});
	};

	app.querySelectorAll<HTMLButtonElement>('[data-inbox-filter]').forEach((button) => {
		button.addEventListener('click', () => {
			const filter = button.dataset.inboxFilter;
			if (filter === 'all' || filter === 'idea' || filter === 'email') {
				setFilter(filter);
			}
		});
	});

	composeToggle?.addEventListener('click', () => {
		if (!composeDialog?.open) {
			composeDialog?.showModal();
			document.documentElement.classList.add('workspace-modal-open');
			document.body.classList.add('workspace-modal-open');
			window.requestAnimationFrame(() => app.querySelector<HTMLInputElement>('#announcement-title')?.focus());
		}
	});
	composeCloseButtons.forEach((button) => {
		button.addEventListener('click', () => composeDialog?.close());
	});
	composeDialog?.addEventListener('close', () => {
		document.documentElement.classList.remove('workspace-modal-open');
		document.body.classList.remove('workspace-modal-open');
	});
	composeDialog?.addEventListener('click', (event) => {
		if (event.target === composeDialog) {
			composeDialog.close();
		}
	});

	// Emails and submitted ideas share the same list, but they render in slightly different detail views.
	const renderAnnouncements = (): void => {
		if (!submissionList) return;
		submissionList.querySelectorAll('.inbox-announcement-item').forEach((item) => item.remove());
		for (const announcement of announcements) {
			const button = document.createElement('button');
			button.type = 'button';
			button.className = `inbox-idea-item inbox-announcement-item${announcement.is_read ? '' : ' is-unread'}`;
			button.dataset.inboxType = 'email';
			button.dataset.announcementId = announcement.id;
			button.hidden = activeFilter !== 'all' && activeFilter !== 'email';
			button.setAttribute('aria-pressed', 'false');
			const senderLine = document.createElement('span');
			senderLine.className = 'inbox-idea-item-sender-line';
			senderLine.append(
				createTextElement('span', 'inbox-idea-item-avatar', 'K'),
				createTextElement('strong', 'inbox-idea-item-sender', announcement.author_name),
				createTextElement('time', 'inbox-idea-item-date', formatDate(announcement.created_at)),
			);
			const date = senderLine.querySelector('time');
			if (date) date.dateTime = announcement.created_at;
			const subjectLine = document.createElement('span');
			subjectLine.className = 'inbox-idea-item-heading';
			subjectLine.append(
				createTextElement('strong', 'inbox-idea-item-title', announcement.title),
				createTextElement('span', 'inbox-message-type', 'Email'),
			);
			button.append(senderLine, subjectLine, createTextElement('span', 'inbox-idea-item-summary', announcement.body));
			button.addEventListener('click', () => {
				setFilter(activeFilter);
				selectedInboxType = 'email';
				selectedIdeaId = '';
				submissionList.querySelectorAll('.inbox-idea-item').forEach((item) => {
					item.classList.remove('is-selected');
					item.setAttribute('aria-pressed', 'false');
				});
				button.classList.add('is-selected');
				button.setAttribute('aria-pressed', 'true');
				renderAnnouncement(announcement);
				app.querySelector<HTMLElement>('.inbox-layout')?.classList.add('is-reading');
				if (!announcement.is_read) {
					button.disabled = true;
					void markAnnouncementRead(announcement.id).then(() => {
						announcement.is_read = true;
						button.classList.remove('is-unread');
						updateUnreadCounts();
					}).catch((error: unknown) => {
						showError(inboxStatus, error instanceof Error ? error.message : 'Could not update this announcement.');
					}).finally(() => {
						button.disabled = false;
					});
				}
			});
			submissionList.append(button);
		}
		updateUnreadCounts();
		updateListEmptyState();
		const totalItems = submissions.length + announcements.length;
		if (overviewAnalyticsIdeaCount) {
			overviewAnalyticsIdeaCount.textContent = String(totalItems);
		}
		renderOverviewMessages();
		setFilter(activeFilter);
	};

	const renderOverviewMessages = (): void => {
		if (!overviewInbox) return;
		overviewInbox.replaceChildren();
		const recentMail = [
			...submissions.map((idea) => ({ type: 'idea' as const, date: idea.created_at, idea })),
			...announcements.map((announcement) => ({ type: 'email' as const, date: announcement.created_at, announcement })),
		].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 3);
		if (recentMail.length === 0) {
			overviewInbox.append(createTextElement('p', 'workspace-inbox-empty', 'Your latest mail will appear here.'));
			return;
		}
		for (const message of recentMail) {
			const row = document.createElement('button');
			row.type = 'button';
			row.className = 'workspace-inbox-preview-row';
			const isIdea = message.type === 'idea';
			const senderName = isIdea ? message.idea.name : message.announcement.author_name;
			const title = isIdea ? message.idea.title : message.announcement.title;
			const body = isIdea ? message.idea.description : message.announcement.body;
			const dateValue = message.date;
			const avatar = createTextElement('span', 'workspace-inbox-preview-avatar', senderName.trim().charAt(0).toUpperCase() || '?');
			avatar.setAttribute('aria-hidden', 'true');
			const sender = createTextElement('strong', 'workspace-inbox-preview-sender', senderName);
			const subjectLine = document.createElement('span');
			subjectLine.className = 'workspace-inbox-preview-subject-line';
			subjectLine.append(
				createTextElement('strong', 'workspace-inbox-preview-subject', title),
				createTextElement('span', 'workspace-inbox-type', isIdea ? 'Idea' : 'Email'),
			);
			const preview = createTextElement('span', 'workspace-inbox-preview-description', body);
			const date = createTextElement('time', 'workspace-inbox-preview-date', formatDate(dateValue));
			date.dateTime = dateValue;
			row.append(avatar, sender, subjectLine, preview, date);
			if (isIdea) {
				row.dataset.workspaceOverviewIdea = message.idea.id;
			} else {
				row.dataset.workspaceOverviewEmail = message.announcement.id;
			}
			overviewInbox.append(row);
		}
	};

	const renderAnnouncement = (
		announcement: WorkspaceAnnouncement,
	): void => {
		conversationPanel.replaceChildren();
		const article = document.createElement('article');
		article.className = 'inbox-selected-idea';
		const backButton = createTextElement('button', 'inbox-mobile-back', '');
		backButton.type = 'button';
		const backIcon = document.createElement('i');
		backIcon.className = 'fa-solid fa-arrow-left';
		backIcon.setAttribute('aria-hidden', 'true');
		backButton.append(backIcon, document.createTextNode('Back to inbox'));
		backButton.addEventListener('click', () => {
			app.querySelector<HTMLElement>('.inbox-layout')?.classList.remove('is-reading');
		});
		const header = document.createElement('header');
		header.className = 'inbox-selected-heading';
		header.append(createTextElement('p', 'inbox-detail-eyebrow', 'Organization email'));
		const title = createTextElement('h2', 'inbox-selected-title', announcement.title);
		const metadata = createTextElement('p', 'inbox-received-date', `From ${announcement.author_name} · ${formatDate(announcement.created_at)}`);
		const body = createTextElement('p', 'inbox-submission-description', announcement.body);
		body.classList.add('workspace-announcement-body');
		article.append(backButton, header, title, metadata, body);
		conversationPanel.append(article);
	};

	let canManageAnnouncements = false;
	const clear = (preserveAnnouncements = false): void => {
		selectedIdeaId = '';
		selectedInboxType = null;
		submissions = [];
		submissionList.replaceChildren();
		if (!preserveAnnouncements) {
			announcements = [];
		}
		conversationPanel.replaceChildren();
		if (overviewIdeaCount) {
			overviewIdeaCount.textContent = '0';
		}
		if (overviewAnalyticsIdeaCount) {
			overviewAnalyticsIdeaCount.textContent = '0';
		}
		overviewInbox?.replaceChildren(createTextElement('p', 'workspace-inbox-empty', 'Your latest mail will appear here.'));
		updateUnreadCounts();
		showEmptyDetail();
		setFilter(canViewIdeas ? 'all' : 'email');
		setStatus(inboxStatus, '');
	};

	const setAnnouncements = (
		nextAnnouncements: WorkspaceAnnouncement[],
		onRead: (announcementId: string) => Promise<void>,
		canManage = canManageAnnouncements,
	): void => {
		announcements = nextAnnouncements;
		markAnnouncementRead = onRead;
		canManageAnnouncements = canManage;
		setFilter(activeFilter);
		renderAnnouncements();
	};

	const openAnnouncement = (announcementId: string): boolean => {
		if (!announcements.some((announcement) => announcement.id === announcementId)) return false;
		setFilter('email');
		const button = Array.from(submissionList.querySelectorAll<HTMLButtonElement>('.inbox-announcement-item'))
			.find((candidate) => candidate.dataset.announcementId === announcementId);
		if (!button) return false;
		button.click();
		return true;
	};

	const showError = (element: HTMLElement | null, message: string): void => {
		if (element) {
			element.textContent = message;
			element.setAttribute('data-error', 'true');
		}
	};

	const setStatus = (element: HTMLElement | null, message: string): void => {
		if (element) {
			element.textContent = message;
			element.removeAttribute('data-error');
		}
	};
	const renderInboxSkeleton = (count = 5): void => {
		if (!submissionList) return;
		submissionList.innerHTML = Array.from({ length: count }, () => '<article class="inbox-idea-item app-skeleton-security-item" aria-hidden="true"><span class="app-skeleton-copy"><span class="app-skeleton app-skeleton-line app-skeleton-line--title"></span><span class="app-skeleton app-skeleton-line app-skeleton-line--short"></span></span><span class="app-skeleton app-skeleton-line app-skeleton-line--short"></span></article>').join('');
	};

	// Loading a conversation also marks an unread idea as read after the message itself is received.
	const loadConversation = async (ideaId: string, markAsRead = false): Promise<void> => {
		selectedIdeaId = ideaId;
		if (conversationPanel) conversationPanel.innerHTML = '<div class="app-skeleton-conversation" aria-hidden="true"><span class="app-skeleton app-skeleton-avatar"></span><span class="app-skeleton-copy"><span class="app-skeleton app-skeleton-line app-skeleton-line--title"></span><span class="app-skeleton app-skeleton-line app-skeleton-line--short"></span></span><span class="app-skeleton app-skeleton-line app-skeleton-line--body"></span><span class="app-skeleton app-skeleton-line app-skeleton-line--body"></span><span class="app-skeleton app-skeleton-line app-skeleton-line--body-short"></span></div>';
		selectedInboxType = 'idea';
		if (inboxStatus) {
			setStatus(inboxStatus, '');
		}
		try {
			const response = await fetch(`/api/member/ideas/${encodeURIComponent(ideaId)}`, {
				credentials: 'same-origin',
				cache: 'no-store',
			});
			if (response.status === 401) {
				onSessionExpired();
				return;
			}
			if (!response.ok) {
				throw new Error(await responseMessage(response, 'Could not load this idea.'));
			}
			const conversation = await response.json() as IdeaConversation;
			if (selectedIdeaId !== ideaId) {
				return;
			}
			renderConversation(conversation);
			const idea = submissions.find((submission) => submission.id === ideaId);
			if (markAsRead && idea && !idea.is_read) {
				const readResponse = await fetch(`/api/member/ideas/${encodeURIComponent(ideaId)}/read`, {
					method: 'POST',
					credentials: 'same-origin',
					headers: { 'Content-Type': 'application/json' },
					body: '{}',
				});
				if (readResponse.status === 401) {
					onSessionExpired();
					return;
				}
				if (!readResponse.ok) {
					throw new Error(await responseMessage(readResponse, 'Could not mark this idea as read.'));
				}
				idea.is_read = true;
				const item = Array.from(submissionList.querySelectorAll<HTMLElement>('[data-idea-id]'))
					.find((candidate) => candidate.dataset.ideaId === ideaId);
				item?.classList.remove('is-unread');
				updateUnreadCounts();
			}
			setStatus(inboxStatus, '');
		} catch (error) {
			showError(inboxStatus, error instanceof Error ? error.message : 'Could not load this idea.');
		}
	};

	const renderConversation = (conversation: IdeaConversation): void => {
		conversationPanel.replaceChildren();
		const backButton = createTextElement('button', 'inbox-mobile-back', '');
		backButton.type = 'button';
		const backIcon = document.createElement('i');
		backIcon.className = 'fa-solid fa-arrow-left';
		backIcon.setAttribute('aria-hidden', 'true');
		backButton.append(backIcon, document.createTextNode('Back to messages'));
		backButton.addEventListener('click', () => {
			app.querySelector<HTMLElement>('.inbox-layout')?.classList.remove('is-reading');
		});
		const article = document.createElement('article');
		article.className = 'inbox-selected-idea';

		const heading = document.createElement('header');
		heading.className = 'inbox-selected-heading';
		const titleGroup = document.createElement('div');
		titleGroup.append(
			createTextElement('p', 'inbox-detail-eyebrow', 'Idea submission'),
			createTextElement('h2', 'inbox-selected-title', conversation.idea.title),
		);
		heading.append(titleGroup);

		const sender = document.createElement('div');
		sender.className = 'inbox-submitter';
		const identity = document.createElement('div');
		identity.className = 'inbox-submitter-identity';
		identity.append(
			createTextElement('strong', 'inbox-submitter-name', conversation.idea.name),
		);
		sender.append(
			createTextElement('span', 'inbox-submitter-avatar', conversation.idea.name.trim().charAt(0).toUpperCase() || '?'),
			identity,
		);
		const email = document.createElement('a');
		email.className = 'inbox-submitter-email';
		email.href = `mailto:${encodeURIComponent(conversation.idea.email).replace('%40', '@')}`;
		email.textContent = conversation.idea.email;
		identity.append(email);
		const received = createTextElement('time', 'inbox-received-date', formatDate(conversation.idea.created_at));
		received.dateTime = conversation.idea.created_at;
		sender.append(received);

		const description = createTextElement('p', 'inbox-submission-description', conversation.idea.description);
		const thread = document.createElement('section');
		thread.className = 'inbox-thread';
		thread.setAttribute('aria-label', 'Conversation');
		const threadHeading = document.createElement('div');
		threadHeading.className = 'inbox-thread-heading';
		threadHeading.append(
			createTextElement('h3', '', 'Conversation'),
			createTextElement('span', '', `${conversation.replies.length}`),
		);
		const messages = document.createElement('div');
		messages.className = 'inbox-thread-messages';
		if (conversation.replies.length === 0) {
			messages.append(createTextElement('p', 'inbox-thread-empty', 'No replies yet. You can write the first one below.'));
		} else {
			for (const reply of conversation.replies) {
				const message = document.createElement('article');
				message.className = `inbox-message${reply.email_status === 'failed' ? ' inbox-message--failed' : ''}`;
				const messageHeader = document.createElement('div');
				messageHeader.className = 'inbox-message-header';
				messageHeader.append(
					createTextElement('strong', '', reply.developer_name),
					createTextElement('time', '', formatDate(reply.created_at)),
				);
				const messageBody = createTextElement('p', 'inbox-message-body', reply.body);
				message.append(messageHeader, messageBody);
				if (reply.email_status === 'failed') {
					message.append(createTextElement('p', 'inbox-message-error', 'Email delivery failed. This reply was not sent.'));
				} else if (reply.email_status === 'pending') {
					message.append(createTextElement('p', 'inbox-message-error', 'Email delivery status is still being confirmed.'));
				} else if (reply.email_status === 'preview') {
					message.append(createTextElement('p', 'inbox-message-preview', 'Local preview only — no email was delivered.'));
				}
				messages.append(message);
			}
		}

		const replyForm = document.createElement('form');
		replyForm.className = 'inbox-reply-form';
		const replyLabel = createTextElement('label', '', 'Write a reply');
		const replyInput = document.createElement('textarea');
		replyInput.name = 'body';
		replyInput.rows = 5;
		replyInput.maxLength = 5000;
		replyInput.required = true;
		replyInput.placeholder = 'Write a clear, helpful response…';
		replyLabel.append(replyInput);
		const replyNote = createTextElement('p', 'inbox-reply-note', `This will be emailed to ${conversation.idea.email}. Their reply will go to support@kyouroga.org.`);
		const replyActions = document.createElement('div');
		replyActions.className = 'inbox-reply-actions';
		const replyStatus = createTextElement('p', 'inbox-reply-status', '');
		replyStatus.setAttribute('role', 'status');
		replyStatus.setAttribute('aria-live', 'polite');
		const sendButton = document.createElement('button');
		sendButton.className = 'inbox-primary-button';
		sendButton.type = 'submit';
		sendButton.innerHTML = 'Send reply <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>';
		replyActions.append(replyStatus, sendButton);
		replyForm.append(replyLabel, replyNote, replyActions);

		// Replies are sent through the API, then the thread is reloaded to show the saved result.
		replyForm.addEventListener('submit', async (event) => {
			event.preventDefault();
			if (!replyForm.reportValidity()) {
				return;
			}
			sendButton.disabled = true;
			setStatus(replyStatus, 'Sending reply…');
			try {
				const response = await fetch(`/api/member/ideas/${encodeURIComponent(conversation.idea.id)}/replies`, {
					method: 'POST',
					credentials: 'same-origin',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ body: replyInput.value }),
				});
				if (response.status === 401) {
					onSessionExpired();
					return;
				}
				const apiResponse = await response.json() as { message?: string; emailSent?: boolean; emailPreview?: boolean };
				if (!response.ok) {
					throw new Error(apiResponse.message || 'Could not send this reply.');
				}
				replyInput.value = '';
				await loadConversation(conversation.idea.id);
				if (apiResponse.emailPreview) {
					setStatus(inboxStatus, 'Reply saved to the local email preview. No email was delivered.');
				} else if (apiResponse.emailSent) {
					setStatus(inboxStatus, 'Reply sent.');
				} else {
					showError(inboxStatus, apiResponse.message || 'The reply was saved, but its email could not be sent.');
				}
			} catch (error) {
				showError(replyStatus, error instanceof Error ? error.message : 'Could not send this reply.');
			} finally {
				sendButton.disabled = false;
			}
		});

		thread.append(threadHeading, messages);
		article.append(backButton, heading, sender, description, thread, replyForm);
		conversationPanel.append(article);
	};

	// Fetch the idea list and rebuild the left-hand list while keeping any currently selected message open.
	const loadSubmissions = async (preferredIdeaId?: string): Promise<void> => {
		if (!submissionList || !canViewIdeas) {
			return;
		}
		if (!hasLoadedSubmissions) {
			setStatus(inboxStatus, '');
			renderInboxSkeleton(5);
		}
		try {
			const response = await fetch('/api/member/ideas', {
				credentials: 'same-origin',
				cache: 'no-store',
			});
			if (response.status === 401) {
				onSessionExpired();
				return;
			}
			if (!response.ok) {
				throw new Error(await responseMessage(response, 'Could not load submissions.'));
			}
			const { ideas: loadedSubmissions } = await response.json() as { ideas: WorkspaceIdea[] };
			submissions = loadedSubmissions;
			hasLoadedSubmissions = true;
			submissionList.replaceChildren();
			const empty = createTextElement('p', 'inbox-list-empty', '');
			empty.hidden = true;
			submissionList.append(empty);
			if (overviewIdeaCount) {
				overviewIdeaCount.textContent = String(submissions.length);
			}
			if (overviewAnalyticsIdeaCount) {
				overviewAnalyticsIdeaCount.textContent = String(submissions.length + announcements.length);
			}
			renderOverviewMessages();
			for (const idea of submissions) {
				const button = document.createElement('button');
				button.type = 'button';
				button.className = `inbox-idea-item${idea.id === selectedIdeaId ? ' is-selected' : ''}${idea.is_read ? '' : ' is-unread'}`;
				button.dataset.inboxType = 'idea';
				button.dataset.ideaId = idea.id;
				button.hidden = activeFilter !== 'all' && activeFilter !== 'idea';
				button.setAttribute('aria-pressed', String(idea.id === selectedIdeaId));
				const senderLine = document.createElement('span');
				senderLine.className = 'inbox-idea-item-sender-line';
				const avatar = createTextElement('span', 'inbox-idea-item-avatar', idea.name.trim().charAt(0).toUpperCase() || '?');
				avatar.setAttribute('aria-hidden', 'true');
				senderLine.append(
					avatar,
					createTextElement('strong', 'inbox-idea-item-sender', idea.name),
					createTextElement('time', 'inbox-idea-item-date', formatDate(idea.created_at)),
				);
				const date = senderLine.querySelector('time');
				if (date) {
					date.dateTime = idea.created_at;
				}
				const subjectLine = document.createElement('span');
				subjectLine.className = 'inbox-idea-item-heading';
				subjectLine.append(
					createTextElement('strong', 'inbox-idea-item-title', idea.title),
					createTextElement('span', 'inbox-message-type', 'Idea'),
				);
				button.append(senderLine, subjectLine, createTextElement('span', 'inbox-idea-item-summary', idea.description));
				button.addEventListener('click', () => {
					submissionList.querySelectorAll('.inbox-idea-item').forEach((item) => {
						item.classList.remove('is-selected');
						item.setAttribute('aria-pressed', 'false');
					});
					button.classList.add('is-selected');
					button.setAttribute('aria-pressed', 'true');
					app.querySelector<HTMLElement>('.inbox-layout')?.classList.add('is-reading');
					void loadConversation(idea.id, true);
				});
				submissionList.insertBefore(button, empty);
			}
			renderAnnouncements();
			setStatus(inboxStatus, '');
			setFilter(activeFilter);
			const selectedIdea = preferredIdeaId ? submissions.find((idea) => idea.id === preferredIdeaId) : undefined;
			if (selectedIdea) {
				selectedIdeaId = selectedIdea.id;
				const selectedButton = [...submissionList.querySelectorAll<HTMLButtonElement>('.inbox-idea-item')]
					.find((button) => button.dataset.ideaId === selectedIdea.id);
				selectedButton?.classList.add('is-selected');
				selectedButton?.setAttribute('aria-pressed', 'true');
				await loadConversation(selectedIdea.id, selectedIdea.id === preferredIdeaId);
			}
		} catch (error) {
			showError(inboxStatus, error instanceof Error ? error.message : 'Could not load submissions.');
		}
	};

	return {
		loadSubmissions,
		openAnnouncement,
		setCanViewIdeas,
		getUnreadCounts: () => ({
			ideas: canViewIdeas ? submissions.filter((idea) => !idea.is_read).length : 0,
			announcements: announcements.filter((announcement) => !announcement.is_read).length,
		}),
		setAnnouncements,
		clear,
	};
}
