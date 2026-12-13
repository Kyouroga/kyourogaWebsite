import { BasePage } from './BasePage';

// This class only builds the workspace HTML. The API calls and interactions live in OrganizationWorkspace.ts.
export class OrganizationWorkspacePage extends BasePage {
	protected getContent(): string {
		return `
			<div class="member-workspace">
				<!-- Sign-in stays separate until the browser has a valid member session. -->
				<section class="member-login" data-member-login aria-labelledby="member-login-title" hidden>
					<a class="member-workspace-brand" href="/workspace" aria-label="Kyouroga organization workspace"><img src="/kyouroga-logo.svg" alt="" /><span>KYOUROGA <small>ORGANIZATION WORKSPACE</small></span></a>
					<div class="member-login-card">
						<div class="member-login-heading">
							<span class="member-login-icon" aria-hidden="true"><i class="fa-solid fa-lock"></i></span>
							<p class="member-workspace-eyebrow">Member access</p>
							<h1 id="member-login-title">Welcome back</h1>
							<p>Sign in to manage submitted ideas and your organization profile.</p>
						</div>
						<form class="member-login-form" data-member-login-form>
							<div class="ideas-form-field"><label for="member-email">Email address</label><input id="member-email" name="email" type="email" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="254" required /></div>
							<div class="ideas-form-field"><label for="member-password">Password</label><div class="member-password-field"><input id="member-password" name="password" type="password" autocomplete="current-password" maxlength="128" required /><button class="member-password-toggle" type="button" data-password-toggle aria-label="Show password" aria-pressed="false">Show</button></div></div>
							<button class="member-primary-button" type="submit" data-member-login-submit><span data-member-login-submit-label>Sign in</span></button>
							<p class="member-workspace-status" data-member-login-status role="status" aria-live="polite"></p>
						</form>
						<p class="member-login-note"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i>Private access for invited organization members. Need an account? Contact your organization lead.</p>
					</div>
				</section>

				<!-- Once signed in, all workspace views are kept in this one dashboard and switched by route. -->
				<section class="member-dashboard" data-member-dashboard hidden>
					<nav class="workspace-nav" id="workspace-nav" aria-label="Workspace pages" data-workspace-nav>
						<div class="workspace-mobile-nav-header">
							<a class="member-workspace-brand" href="/workspace" aria-label="Kyouroga organization workspace"><img src="/kyouroga-logo.svg" alt="" /><span>KYOUROGA <small>ORGANIZATION WORKSPACE</small></span></a>
							<button class="workspace-mobile-nav-close" type="button" data-workspace-mobile-nav-close aria-label="Close workspace menu" title="Close workspace menu"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
						</div>
						<div class="workspace-nav-items">
							<div class="workspace-nav-group">
								<p class="workspace-nav-heading">Build</p>
								<a class="workspace-nav-link" href="/workspace" data-workspace-route="overview" title="Overview"><i class="fa-solid fa-table-cells-large" aria-hidden="true"></i><span class="workspace-nav-label">Overview</span></a>
								<a class="workspace-nav-link" href="/workspace/blog" data-workspace-route="blog" title="Blog"><i class="fa-regular fa-newspaper" aria-hidden="true"></i><span class="workspace-nav-label">Blog</span></a>
							</div>
							<div class="workspace-nav-group">
								<p class="workspace-nav-heading">Protect &amp; connect</p>
								<a class="workspace-nav-link" href="/workspace/inbox" data-workspace-route="inbox" title="Inbox"><i class="fa-regular fa-envelope" aria-hidden="true"></i><span class="workspace-nav-label">Inbox</span><span class="workspace-nav-count" data-inbox-count aria-label="0 unread messages"></span></a>
								<a class="workspace-nav-link" href="/workspace/management" data-workspace-route="management" data-management-nav title="Organization" hidden><i class="fa-solid fa-users-gear" aria-hidden="true"></i><span class="workspace-nav-label">Organization</span></a>
							</div>
							<div class="workspace-nav-group">
								<p class="workspace-nav-heading">Manage account</p>
								<button class="workspace-nav-link" type="button" data-settings-menu-toggle="profile" aria-controls="workspace-settings-subnav" aria-expanded="false" title="Profile settings"><i class="fa-solid fa-gear" aria-hidden="true"></i><span class="workspace-nav-label">Profile settings</span><i class="workspace-nav-chevron fa-solid fa-chevron-right" aria-hidden="true"></i></button>
								<div class="workspace-settings-subnav" id="workspace-settings-subnav" aria-label="Profile settings sections" aria-hidden="true" inert>
									<div class="workspace-settings-subnav-group">
										<a href="/workspace/settings/profile-details" data-settings-view="profile"><i class="fa-regular fa-user" aria-hidden="true"></i> Profile details</a>
										<a href="/workspace/settings/account" data-settings-view="account"><i class="fa-regular fa-id-card" aria-hidden="true"></i> Account</a>
										<a href="/workspace/settings/appearance" data-settings-view="appearance"><i class="fa-solid fa-swatchbook" aria-hidden="true"></i> Appearance</a>
									</div>
								</div>
								<button class="workspace-nav-link" type="button" data-settings-menu-toggle="security" aria-controls="workspace-security-subnav" aria-expanded="false" title="Security"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i><span class="workspace-nav-label">Security</span><i class="workspace-nav-chevron fa-solid fa-chevron-right" aria-hidden="true"></i></button>
								<div class="workspace-settings-subnav" id="workspace-security-subnav" aria-label="Security settings sections" aria-hidden="true" inert>
									<div class="workspace-settings-subnav-group">
										<a href="/workspace/settings/password" data-settings-view="password"><i class="fa-solid fa-key" aria-hidden="true"></i> Password</a>
										<a href="/workspace/settings/sessions" data-settings-view="sessions"><i class="fa-solid fa-laptop" aria-hidden="true"></i> Sessions</a>
										<a href="/workspace/settings/security-log" data-settings-view="security-log"><i class="fa-regular fa-clock" aria-hidden="true"></i> Security log</a>
									</div>
								</div>
							</div>
						</div>
						<button class="workspace-nav-collapse" type="button" data-workspace-nav-collapse aria-expanded="true" aria-label="Collapse sidebar" title="Collapse sidebar"><i class="fa-solid fa-angles-left" aria-hidden="true"></i></button>
					</nav>
					<header class="member-dashboard-header">
						<button class="workspace-mobile-nav-toggle" type="button" data-workspace-mobile-nav-toggle aria-controls="workspace-nav" aria-expanded="false" aria-label="Open workspace menu" title="Open workspace menu"><i class="fa-solid fa-bars" aria-hidden="true"></i></button>
						<div class="member-dashboard-account"><span class="member-account-greeting">Signed in as <strong data-member-account-name></strong></span><button type="button" class="member-secondary-button member-header-icon-button" data-member-logout aria-label="Sign out" title="Sign out"><i class="fa-solid fa-arrow-right-from-bracket" aria-hidden="true"></i></button></div>
					</header>
					<div class="member-dashboard-content">

						<section class="workspace-panel workspace-overview" id="workspace-overview-panel" data-workspace-panel="overview">
							<div class="workspace-welcome">
								<div class="workspace-welcome-copy"><p class="member-workspace-eyebrow">Organization workspace</p><h1>Welcome back, <span data-overview-member-name>member</span>.</h1><p>Your space to manage your profile and stay connected with your team.</p></div>
							</div>
							<section class="workspace-overview-stats" aria-label="Inbox summary">
								<a class="workspace-stat-card workspace-stat-card-primary" href="/workspace/inbox"><span class="workspace-stat-icon"><i class="fa-solid fa-inbox" aria-hidden="true"></i></span><span class="workspace-stat-label">Inbox items</span><strong data-overview-analytics-idea-count>0</strong><small>All mail currently received</small></a>
								<a class="workspace-stat-card" href="/workspace/inbox?type=idea" data-ideas-only><span class="workspace-stat-icon"><i class="fa-regular fa-lightbulb" aria-hidden="true"></i></span><span class="workspace-stat-label">Ideas</span><strong data-overview-idea-count>0</strong><small>Submitted through the ideas form</small></a>
								<div class="workspace-stat-card workspace-stat-card-unavailable"><span class="workspace-stat-icon"><i class="fa-regular fa-envelope" aria-hidden="true"></i></span><span class="workspace-stat-label">Incoming emails</span><strong>Not connected</strong><small>Email from teammates and outside senders isn't connected yet</small></div>
							</section>
							<div class="workspace-overview-layout">
								<section class="workspace-overview-inbox" aria-labelledby="workspace-overview-inbox-title">
									<div class="workspace-overview-panel-heading"><div><p class="member-workspace-eyebrow">Your latest mail</p><h2 id="workspace-overview-inbox-title">Recent mail</h2></div><a class="workspace-text-action" href="/workspace/inbox">Open inbox <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a></div>
									<div class="workspace-overview-inbox-list" data-workspace-overview-inbox><p class="workspace-inbox-empty">Your latest mail will appear here.</p></div>
								</section>
								<aside class="workspace-overview-side">
									<section class="workspace-overview-attention" aria-labelledby="workspace-overview-attention-title">
										<div class="workspace-overview-attention-heading"><div><p class="member-workspace-eyebrow">Workspace</p><h2 id="workspace-overview-attention-title">Needs attention</h2></div></div>
										<div class="workspace-overview-attention-list" data-workspace-attention aria-labelledby="workspace-overview-attention-title"><p class="workspace-overview-attention-empty">Checking for tasks…</p></div>
									</section>
									<section class="workspace-overview-side-panel"><span class="workspace-overview-privacy-icon"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i></span><div><h2>Your inbox is private</h2><p>Only invited organization members can read and reply to ideas.</p></div></section>
								</aside>
							</div>
						</section>

						<section class="workspace-panel workspace-inbox-page" id="workspace-ideas-panel" data-workspace-panel="inbox" hidden>
							<div class="inbox-content">
								<div class="inbox-heading">
									<div><p class="member-workspace-eyebrow">Organization messages</p><h1>Inbox</h1><p>Ideas and email updates.</p></div>
									<button class="member-primary-button inbox-compose-toggle" type="button" data-inbox-compose-toggle hidden><i class="fa-regular fa-pen-to-square" aria-hidden="true"></i> Compose email</button>
								</div>
								<p class="inbox-status" data-inbox-status role="status" aria-live="polite"></p>
								<div class="inbox-layout">
									<aside class="inbox-idea-list-panel" aria-label="Inbox messages">
										<div class="inbox-idea-list-heading"><h2>Inbox items</h2></div>
										<nav class="inbox-filters" aria-label="Filter inbox messages">
											<button class="inbox-filter is-active" type="button" data-inbox-filter="all" aria-pressed="true">All</button>
											<button class="inbox-filter" type="button" data-inbox-filter="idea" data-ideas-only aria-pressed="false">Ideas <span data-inbox-idea-count></span></button>
											<button class="inbox-filter" type="button" data-inbox-filter="email" aria-pressed="false">Emails <span data-inbox-announcement-count></span></button>
										</nav>
										<div class="inbox-idea-list" data-inbox-submissions></div>
										<div class="inbox-email-not-connected" data-inbox-email-empty hidden><i class="fa-regular fa-envelope" aria-hidden="true"></i><strong>Incoming email outside isn't connected</strong><span>Organization emails appear here. External email is not connected yet.</span></div>
									</aside>
									<section class="inbox-idea-detail" data-inbox-conversation aria-label="Selected message">
										<div data-inbox-conversation-content>
											<div class="inbox-detail-empty"><span><i class="fa-regular fa-lightbulb" aria-hidden="true"></i></span><h2>Choose a message to read</h2><p>Ideas and organization emails appear here.</p></div>
										</div>
									</section>
								</div>
								<dialog class="inbox-compose-dialog" data-inbox-compose-dialog aria-labelledby="inbox-compose-title">
									<div class="inbox-compose-dialog-content">
										<div class="inbox-compose-dialog-heading">
											<div class="inbox-compose-dialog-intro">
												<span class="inbox-compose-dialog-icon" aria-hidden="true"><i class="fa-regular fa-paper-plane"></i></span>
												<div><p class="member-workspace-eyebrow">Organization email</p><h2 id="inbox-compose-title">Compose email</h2><p>Share an update with your organization members.</p></div>
											</div>
										</div>
										<form data-announcement-form>
											<div class="inbox-compose-scroll">
											<div class="workspace-management-fields">
												<div class="ideas-form-field inbox-compose-audience">
													<label for="announcement-recipient-toggle">To</label>
													<input id="announcement-audience" name="audience" type="hidden" value="all" />
													<div class="inbox-recipient-control">
														<button class="inbox-recipient-toggle" id="announcement-recipient-toggle" type="button" data-announcement-recipient-toggle aria-expanded="false" aria-controls="announcement-recipient-menu"><span data-announcement-recipient-label>All active members</span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button>
														<div class="inbox-recipient-menu" id="announcement-recipient-menu" data-announcement-recipient-menu hidden>
															<p class="inbox-recipient-menu-heading">Choose specific members</p>
															<div class="inbox-recipient-list" data-announcement-member-list role="group" aria-label="Organization members"></div>
															<p class="inbox-recipient-empty" data-announcement-member-empty hidden>No organization members are available.</p>
														</div>
													</div>
													<small>Choose one or more members, or leave everyone unchecked to send to all active members.</small>
												</div>
												<div class="ideas-form-field"><label for="announcement-title">Subject</label><input id="announcement-title" name="title" maxlength="120" placeholder="Give your update a clear subject" required /></div>
												<div class="ideas-form-field"><label for="announcement-body">Message</label><textarea id="announcement-body" name="body" rows="6" maxlength="5000" placeholder="Write your update and include any context or next steps…" required></textarea><small>Your message will be available in members’ inboxes.</small></div>
											</div>
											</div>
											<div class="member-profile-actions inbox-compose-dialog-actions"><span class="member-workspace-status" data-announcement-status role="status" aria-live="polite"></span><div class="inbox-compose-actions"><button class="member-secondary-button" type="button" data-inbox-compose-close>Cancel</button><button class="member-primary-button" type="submit"><i class="fa-regular fa-paper-plane" aria-hidden="true"></i> Send email</button></div></div>
										</form>
									</div>
								</dialog>
							</div>
						</section>

						<section class="workspace-panel workspace-settings-panel" id="workspace-profile-panel" aria-labelledby="workspace-settings-title" data-workspace-settings hidden>
							<div class="workspace-settings-page-heading">
								<h1 id="workspace-settings-title">Account settings</h1>
								<p>Manage your profile, account preferences, and security.</p>
							</div>
							<div class="member-profile-layout">
								<form class="member-profile-form" data-member-profile-form data-settings-content="profile">
									<section class="workspace-settings-section" id="profile-details">
										<div class="workspace-settings-section-heading"><span class="workspace-settings-section-icon"><i class="fa-regular fa-user" aria-hidden="true"></i></span><div><h3>Profile details</h3><p>Only a Lead Developer can change your name or role. You can update your bio.</p></div></div>
										<div class="profile-avatar-settings"><div class="profile-avatar-preview" data-profile-avatar-preview><span data-profile-avatar-initials aria-hidden="true">?</span><img data-profile-avatar-image alt="" hidden /></div><div class="profile-avatar-controls"><strong>Profile picture</strong><p>Upload a PNG, JPEG, or WebP image up to 2 MiB, or use your Discord avatar.</p><div class="profile-avatar-actions"><label class="member-secondary-button profile-avatar-file-label" for="profile-avatar-file"><i class="fa-regular fa-image" aria-hidden="true"></i> Choose image</label><input id="profile-avatar-file" type="file" accept="image/png,image/jpeg,image/webp" data-profile-avatar-file /><button class="member-secondary-button" type="button" data-profile-discord-connect><i class="fa-brands fa-discord" aria-hidden="true"></i> Connect Discord</button><button class="member-secondary-button" type="button" data-profile-avatar-use-discord hidden>Use Discord avatar</button><button class="member-secondary-button" type="button" data-profile-avatar-use-upload hidden>Use uploaded picture</button><button class="member-secondary-button" type="button" data-profile-avatar-remove hidden>Remove image</button><button class="member-secondary-button" type="button" data-profile-discord-disconnect hidden>Disconnect Discord</button></div><p class="member-workspace-status profile-avatar-status" data-profile-avatar-status role="status" aria-live="polite" hidden></p></div></div>
										<div class="member-form-grid"><div class="ideas-form-field"><label for="profile-name">Name <span aria-hidden="true">*</span></label><input id="profile-name" name="name" maxlength="100" disabled /></div><div class="ideas-form-field"><label for="profile-role">Role</label><input id="profile-role" name="role" maxlength="80" disabled /></div><div class="ideas-form-field member-form-wide"><label for="profile-bio">A little about you</label><textarea id="profile-bio" name="bio" rows="2" maxlength="250" required></textarea><small class="workspace-character-count" data-character-count-for="profile-bio">0 / 250 characters</small></div></div>
									</section>
									<section class="workspace-settings-section" id="profile-links">
										<div class="workspace-settings-section-heading"><span class="workspace-settings-section-icon"><i class="fa-solid fa-link" aria-hidden="true"></i></span><div><h3>Social links</h3><p>Add up to four links. Paste a domain or URL; https:// is added automatically.</p></div></div>
										<div class="member-form-grid"><div class="ideas-form-field"><label for="profile-link-1">Link 1</label><input id="profile-link-1" name="profile_link_1" inputmode="url" placeholder="github.com/username" maxlength="300" /></div><div class="ideas-form-field"><label for="profile-link-2">Link 2</label><input id="profile-link-2" name="profile_link_2" inputmode="url" placeholder="instagram.com/username" maxlength="300" /></div><div class="ideas-form-field"><label for="profile-link-3">Link 3</label><input id="profile-link-3" name="profile_link_3" inputmode="url" placeholder="modrinth.com/user/username" maxlength="300" /></div><div class="ideas-form-field"><label for="profile-link-4">Link 4</label><input id="profile-link-4" name="profile_link_4" inputmode="url" placeholder="your-website.com" maxlength="300" /></div></div>
									</section>
									<section class="workspace-settings-section" id="profile-public-note">
										<div class="workspace-settings-section-heading"><span class="workspace-settings-section-icon"><i class="fa-regular fa-file-lines" aria-hidden="true"></i></span><div><h3>Public note</h3><p>A short update shown on your profile.</p></div></div>
										<div class="ideas-form-field"><label for="profile-note">A note for visitors</label><textarea id="profile-note" name="public_note" rows="2" maxlength="60" placeholder="What are you working on or thinking about?"></textarea><small>This note is public. <span class="workspace-character-count" data-character-count-for="profile-note">0 / 60 characters</span></small></div>
									</section>
									<div class="member-profile-actions"><p class="member-workspace-status" data-member-profile-status role="status" aria-live="polite"></p><button class="member-primary-button" type="submit">Save profile</button></div>
								</form>
								<section class="workspace-settings-content" data-settings-content="account" id="account" hidden>
									<section class="workspace-settings-section">
										<div class="workspace-settings-section-heading"><span class="workspace-settings-section-icon"><i class="fa-regular fa-id-card" aria-hidden="true"></i></span><div><h3>Account information</h3><p>Details associated with your organization member account.</p></div></div>
										<dl class="workspace-account-details">
											<div><dt>Name</dt><dd data-settings-account-name>Loading account…</dd></div>
											<div><dt>Email</dt><dd data-settings-account-email>Loading account…</dd></div>
											<div><dt>Role</dt><dd data-settings-account-role>Loading account…</dd></div>
											<div><dt>Account status</dt><dd data-settings-account-status>Active</dd></div>
										</dl>
									</section>
									<section class="workspace-settings-section workspace-account-deletion">
										<div class="workspace-settings-section-heading"><span class="workspace-settings-section-icon"><i class="fa-regular fa-trash-can" aria-hidden="true"></i></span><div><h3>Account deletion</h3><p>Request permanent removal of your account and associated profile information.</p></div></div>
										<p>Admin Staff will review your request. If approved, your account will be deleted after 24 hours. You can cancel the request at any time before then.</p>
										<p class="member-workspace-status" data-account-deletion-status role="status" aria-live="polite" hidden></p>
										<div class="workspace-account-deletion-actions">
											<button class="member-danger-button" type="button" data-request-account-deletion><i class="fa-regular fa-trash-can" aria-hidden="true"></i> Request account deletion</button>
											<button class="member-secondary-button" type="button" data-cancel-account-deletion hidden>Cancel deletion request</button>
										</div>
									</section>
								</section>
								<section class="workspace-settings-content" data-settings-content="appearance" id="appearance" hidden>
									<section class="workspace-settings-section preferences-section" aria-labelledby="workspace-theme-title">
										<div class="workspace-settings-section-heading"><span class="workspace-settings-section-icon"><i class="fa-solid fa-swatchbook" aria-hidden="true"></i></span><div><h3 id="workspace-theme-title">Theme preference</h3><p>Choose the colors that feel clearest to you.</p></div></div>
										<div class="color-choice-list">
											<button class="color-choice" type="button" data-preference-choice="light" aria-pressed="false"><span><strong>Light</strong><small>Bright surfaces and dark text</small></span></button>
											<button class="color-choice" type="button" data-preference-choice="dark" aria-pressed="false"><span><strong>Dark</strong><small>Dark surfaces and light text</small></span></button>
											<button class="color-choice" type="button" data-preference-choice="system" aria-pressed="false"><span><strong>System</strong><small>Follow your device preference</small></span></button>
										</div>
									</section>
									<section class="workspace-settings-section preferences-section" aria-labelledby="workspace-accessibility-title">
										<div class="workspace-settings-section-heading"><span class="workspace-settings-section-icon"><i class="fa-solid fa-universal-access" aria-hidden="true"></i></span><div><h3 id="workspace-accessibility-title">Accessibility</h3><p>Make the site easier to read and use.</p></div></div>
										<div class="accessibility-choice-list">
											<button class="accessibility-choice" type="button" data-accessibility-choice="large-text" aria-pressed="false"><span><strong>Larger text</strong><small>Increase reading size across the site</small></span><span class="accessibility-choice-state">Off</span></button>
											<button class="accessibility-choice" type="button" data-accessibility-choice="high-contrast" aria-pressed="false"><span><strong>Stronger contrast</strong><small>Make text and borders easier to distinguish</small></span><span class="accessibility-choice-state">Off</span></button>
											<button class="accessibility-choice" type="button" data-accessibility-choice="reduced-motion" aria-pressed="false"><span><strong>Reduce motion</strong><small>Limit transitions and moving effects</small></span><span class="accessibility-choice-state">Off</span></button>
										</div>
									</section>
								</section>
								<form class="workspace-password-form workspace-settings-content workspace-settings-security-form" data-password-change-form data-settings-content="password" id="profile-security" hidden>
									<section class="workspace-security-section">
										<div class="workspace-settings-section-heading"><span class="workspace-settings-section-icon"><i class="fa-solid fa-key" aria-hidden="true"></i></span><div><h3>Password</h3><p>Use a unique passphrase with at least 14 characters.</p></div></div>
										<p class="workspace-security-detail" data-password-changed>Loading password history…</p>
										<div class="ideas-form-field"><label for="current-password">Current password</label><div class="member-password-field"><input id="current-password" name="current_password" type="password" autocomplete="current-password" required /><button class="member-password-toggle" type="button" data-security-password-toggle aria-label="Show current password" aria-pressed="false">Show</button></div></div>
										<div class="ideas-form-field"><label for="new-password">New password</label><div class="member-password-field"><input id="new-password" name="new_password" type="password" autocomplete="new-password" minlength="14" maxlength="128" aria-describedby="password-strength-note" required /><button class="member-password-toggle" type="button" data-security-password-toggle aria-label="Show new password" aria-pressed="false">Show</button></div><meter class="workspace-password-strength" data-password-strength min="0" max="4" value="0" aria-label="Password strength"></meter><small id="password-strength-note" data-password-strength-label>Use a long, unique passphrase. Avoid personal details and reused passwords.</small></div>
										<div class="ideas-form-field"><label for="confirm-password">Confirm new password</label><div class="member-password-field"><input id="confirm-password" name="confirm_password" type="password" autocomplete="new-password" minlength="14" maxlength="128" required /><button class="member-password-toggle" type="button" data-security-password-toggle aria-label="Show password confirmation" aria-pressed="false">Show</button></div><small data-password-match-note aria-live="polite"></small></div>
										<p class="member-workspace-status" data-password-change-status role="status" aria-live="polite"></p>
										<button class="member-primary-button" type="submit">Update password</button>
									</section>
								</form>
								<section class="workspace-settings-content workspace-settings-security-form" data-settings-content="sessions" id="security-sessions" hidden>
									<section class="workspace-security-section">
										<div class="workspace-settings-section-heading"><span class="workspace-settings-section-icon"><i class="fa-solid fa-laptop" aria-hidden="true"></i></span><div><h3>Active sessions</h3><p>Review browsers signed in to your account and sign out other sessions.</p></div></div>
										<div class="workspace-security-list" data-active-sessions><p>Loading sessions…</p></div>
										<div class="workspace-security-actions"><button class="member-secondary-button" type="button" data-revoke-other-sessions>Sign out other sessions</button><button class="member-secondary-button" type="button" data-revoke-all-sessions>Sign out all sessions</button></div>
									</section>
								</section>
								<section class="workspace-settings-content workspace-settings-security-form" data-settings-content="security-log" id="security-log" hidden>
									<section class="workspace-security-section">
										<div class="workspace-settings-section-heading"><span class="workspace-settings-section-icon"><i class="fa-regular fa-clock" aria-hidden="true"></i></span><div><h3>Security log</h3><p>Successful sign-ins and important account security changes from the last 90 days.</p></div></div>
										<div class="workspace-security-list" data-security-events><p>Loading activity…</p></div>
									</section>
								</section>
							</div>
						</section>

						<section class="workspace-panel workspace-blog-panel" data-workspace-panel="blog" hidden>
							<header class="workspace-blog-heading"><div><p class="member-workspace-eyebrow">Publishing workspace</p><h1>Articles</h1><p>Draft, review, and publish organization stories.</p></div><button class="member-primary-button" type="button" data-blog-new><i class="fa-solid fa-plus" aria-hidden="true"></i> Write an article</button></header>
							<p class="workspace-blog-status" data-blog-status role="status" aria-live="polite" hidden></p>
							<nav class="workspace-blog-filters" aria-label="Filter articles">
								<button class="is-active" type="button" data-blog-filter="all" aria-pressed="true">All articles</button>
								<button type="button" data-blog-filter="draft" aria-pressed="false">Drafts</button>
								<button type="button" data-blog-filter="pending_review" aria-pressed="false">In review</button>
								<button type="button" data-blog-filter="changes_requested" aria-pressed="false">Changes requested</button>
								<button type="button" data-blog-filter="published" aria-pressed="false">Published</button>
								<button type="button" data-blog-filter="archived" aria-pressed="false">Archived</button>
							</nav>
							<div class="workspace-blog-layout">
								<div class="workspace-blog-list" data-blog-list aria-live="polite"><p class="workspace-blog-empty">Loading articles…</p></div>
							</div>
							<dialog class="workspace-blog-editor-dialog" data-blog-editor-dialog aria-labelledby="blog-editor-title" aria-describedby="blog-editor-description">
								<form class="workspace-blog-editor" data-blog-editor>
									<header class="workspace-blog-editor-header">
										<div class="workspace-blog-editor-title"><p class="member-workspace-eyebrow" data-blog-editor-mode>New article</p><h2 id="blog-editor-title">Create article</h2><p id="blog-editor-description">Write a clear, useful story for the Kyouroga community.</p></div>
										<div class="workspace-blog-editor-actions"><button class="member-secondary-button" type="button" data-blog-close>Close</button><button class="member-secondary-button" type="button" data-blog-save>Save draft</button><button class="member-primary-button" type="button" data-blog-submit>Submit for review</button></div>
									</header>
									<p class="workspace-blog-editor-status" data-blog-editor-status role="status" aria-live="polite" hidden></p>
									<div class="workspace-blog-editor-body">
										<div class="workspace-blog-canvas">
											<div class="ideas-form-field"><label for="blog-title">Headline</label><input id="blog-title" name="title" maxlength="160" placeholder="Give your article a clear title" required /></div>
											<div class="workspace-blog-writing-heading"><h3>Article</h3><span>Formatting is applied as you type</span></div>
											<div class="workspace-blog-toolbar" aria-label="Text formatting">
												<button type="button" data-blog-format="bold" aria-label="Bold selected text" title="Bold"><strong>B</strong></button>
												<button type="button" data-blog-format="italic" aria-label="Italicize selected text" title="Italic"><em>I</em></button>
												<button type="button" data-blog-format="heading" aria-label="Add a heading" title="Heading">H2</button>
												<button type="button" data-blog-format="blockquote" aria-label="Quote selected line" title="Quote">Quote</button>
												<button type="button" data-blog-format="ul" aria-label="Add a list item" title="List">List</button>
												<button type="button" data-blog-format="code" aria-label="Format selected text as code" title="Code">&lt;/&gt;</button>
											</div>
											<textarea class="workspace-blog-content" name="content" rows="18" maxlength="60000" aria-label="Article content" placeholder="Start with the idea you want readers to remember…"></textarea>
											<p class="workspace-blog-writing-hint">Use **bold**, _italic_, # headings, &gt; quotes, - lists, and \`code\` for structure.</p>
										</div>
										<aside class="workspace-blog-settings">
											<section class="workspace-blog-settings-section"><h3>Publishing</h3><p class="workspace-blog-status-badge" data-blog-status-label>Draft</p><label for="blog-author">Author</label><input id="blog-author" name="author_name" data-blog-author readonly /></section>
											<section class="workspace-blog-settings-section"><h3>Cover image</h3><label for="blog-cover">Image URL</label><input id="blog-cover" name="cover_image_url" type="url" inputmode="url" maxlength="2000" placeholder="https://example.com/image.jpg" /><small>Use a trusted HTTPS image URL.</small></section>
											<section class="workspace-blog-settings-section"><h3>Classification</h3><label for="blog-category">Category</label><input id="blog-category" name="category" value="Technology" maxlength="50" /><label for="blog-tags">Tags</label><input id="blog-tags" name="tags" maxlength="360" placeholder="open source, software" /><small>Separate up to 12 tags with commas.</small></section>
											<section class="workspace-blog-settings-section"><h3>Short description</h3><label for="blog-excerpt">Excerpt</label><textarea id="blog-excerpt" name="excerpt" maxlength="300" rows="4" placeholder="Help readers decide what to expect."></textarea><small><span data-blog-excerpt-count>0</span>/300 characters</small></section>
											<section class="workspace-blog-review-actions" data-blog-review-actions hidden><h3>Review</h3><button class="member-secondary-button" type="button" data-blog-request-changes hidden>Request changes</button><button class="member-primary-button" type="button" data-blog-publish hidden>Publish article</button><button class="member-danger-button" type="button" data-blog-delete hidden>Delete article</button></section>
										</aside>
									</div>
								</form>
							</dialog>
						</section>

						<dialog class="workspace-remove-member-dialog" data-account-deletion-dialog aria-labelledby="account-deletion-dialog-title" aria-describedby="account-deletion-dialog-description">
							<div class="workspace-remove-member-dialog-content">
								<div class="workspace-remove-member-dialog-icon" aria-hidden="true"><i class="fa-solid fa-triangle-exclamation"></i></div>
								<div class="workspace-remove-member-dialog-copy">
									<p class="member-workspace-eyebrow">Account deletion</p>
									<h2 id="account-deletion-dialog-title" data-account-deletion-dialog-title>Request account deletion?</h2>
									<p id="account-deletion-dialog-description" data-account-deletion-dialog-description>Admin Staff will review your request. If approved, your account will be deleted after 24 hours, and you can cancel before then.</p>
								</div>
								<p class="member-workspace-status" data-account-deletion-dialog-status role="status" aria-live="polite"></p>
								<div class="workspace-remove-member-dialog-actions">
									<button class="member-secondary-button" type="button" data-cancel-account-deletion-dialog>Go back</button>
									<button class="member-danger-button" type="button" data-confirm-account-deletion><i class="fa-regular fa-trash-can" aria-hidden="true"></i><span>Send request</span></button>
								</div>
							</div>
						</dialog>

						<section class="workspace-panel workspace-management-panel" data-workspace-panel="management" hidden>
							<div class="workspace-settings-heading"><div><p class="member-workspace-eyebrow">Organization</p><h2>Member management</h2><p>Manage member accounts, roles, and public profiles.</p></div></div>
							<p class="member-workspace-status" data-management-status role="status" aria-live="polite"></p>
							<section class="workspace-management-card workspace-member-manager">
								<div class="workspace-management-card-heading"><div><p class="member-workspace-eyebrow">Directory</p><h3>Find a member</h3><p>Choose someone to review or update their account.</p></div><button class="member-primary-button workspace-add-member-trigger" type="button" data-toggle-add-member aria-expanded="false"><i class="fa-solid fa-user-plus" aria-hidden="true"></i><span>Add member</span></button></div>
								<div class="workspace-member-picker">
									<div class="ideas-form-field workspace-member-search-field"><label for="managed-member-search">Search the directory</label><div class="workspace-search-input"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input id="managed-member-search" type="search" placeholder="Search by username, email, or role" autocomplete="off" aria-controls="managed-member-options" aria-describedby="managed-member-hint" /></div><small id="managed-member-hint" data-managed-member-hint>Choose a member to view and edit their account.</small></div>
									<select id="managed-member-select" data-managed-member-select aria-hidden="true" tabindex="-1" hidden><option value="">Loading members…</option></select>
									<div class="workspace-member-options" id="managed-member-options" data-managed-member-options role="group" aria-label="Organization members" hidden></div>
								</div>
								<p class="workspace-management-empty" data-managed-members-empty hidden><i class="fa-solid fa-users" aria-hidden="true"></i><strong>No members yet</strong><span>Add a member account to get started.</span></p>
								<dialog class="workspace-edit-member-dialog" data-managed-member-dialog aria-labelledby="managed-member-heading" aria-describedby="managed-member-subheading">
									<form class="member-profile-form workspace-managed-member-form workspace-edit-member-form" data-managed-member-form>
									<div class="workspace-managed-member-heading"><span class="workspace-managed-member-avatar" data-managed-member-avatar aria-hidden="true">M</span><div><p class="workspace-managed-member-title" data-managed-member-action>Edit Member</p><h3 id="managed-member-heading" data-managed-member-heading>Member profile</h3><p id="managed-member-subheading" data-managed-member-subheading>Manage their account and public profile.</p></div></div>
									<div class="workspace-edit-member-scroll">
									<section class="workspace-managed-form-section"><div class="workspace-managed-form-section-heading"><h4>Account details</h4><p>Update the member's username and organization role.</p></div>
									<div class="member-form-grid workspace-management-fields">
										<div class="ideas-form-field"><label for="managed-name">Username</label><input id="managed-name" name="name" autocomplete="username" placeholder="e.g. yurieaishi" maxlength="100" required /></div>
										<div class="ideas-form-field"><label for="managed-email">Email</label><input id="managed-email" name="email" disabled /></div>
										<div class="ideas-form-field workspace-managed-role-field">
											<span class="workspace-managed-role-label">Public role</span>
											<select id="managed-role" data-managed-role-value aria-hidden="true" tabindex="-1" hidden></select>
											<div class="inbox-recipient-control">
												<button class="inbox-recipient-toggle" id="managed-role-toggle" type="button" data-managed-role-toggle aria-expanded="false" aria-controls="managed-role-menu"><span data-managed-role-label>Choose a role</span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button>
												<div class="inbox-recipient-menu workspace-managed-role-menu" id="managed-role-menu" data-managed-role-menu hidden>
													<p class="inbox-recipient-menu-heading">Choose a public role</p>
													<div class="inbox-recipient-list" data-managed-role-options role="radiogroup" aria-label="Public role"></div>
												</div>
											</div>
										</div>
										<div class="ideas-form-field member-form-wide"><label for="managed-bio">Bio</label><textarea id="managed-bio" name="bio" rows="3" maxlength="800" required></textarea><small class="workspace-character-count" data-character-count-for="managed-bio">0 / 800 characters</small></div>
									</div></section>
									<section class="workspace-managed-form-section"><div class="workspace-managed-form-section-heading"><h4>Public profile</h4><p>Manage the links and note displayed on the organization profile.</p></div>
									<div class="member-form-grid workspace-management-fields">
										<div class="ideas-form-field"><label for="managed-link-1">Link 1</label><input id="managed-link-1" name="profile_link_1" inputmode="url" maxlength="300" /></div>
										<div class="ideas-form-field"><label for="managed-link-2">Link 2</label><input id="managed-link-2" name="profile_link_2" inputmode="url" maxlength="300" /></div>
										<div class="ideas-form-field"><label for="managed-link-3">Link 3</label><input id="managed-link-3" name="profile_link_3" inputmode="url" maxlength="300" /></div>
										<div class="ideas-form-field"><label for="managed-link-4">Link 4</label><input id="managed-link-4" name="profile_link_4" inputmode="url" maxlength="300" /></div>
										<div class="ideas-form-field member-form-wide"><label for="managed-note">Public note</label><textarea id="managed-note" name="public_note" rows="2" maxlength="60"></textarea><small class="workspace-character-count" data-character-count-for="managed-note">0 / 60 characters</small></div>
									</div></section>
									<div class="workspace-management-toggles">
										<label><input type="checkbox" name="is_public" /><span><strong>Public profile</strong><small>Show this member on the public organization page.</small></span></label>
										<label data-admin-staff-toggle><input type="checkbox" name="is_admin_staff" /><span><strong>Admin Staff access</strong><small>Allow this member to manage organization accounts.</small></span></label>
									</div>
									</div>
									<div class="member-profile-actions workspace-edit-member-actions"><span class="member-workspace-status" data-managed-profile-status role="status" aria-live="polite"></span><div class="workspace-edit-member-action-buttons"><button class="member-secondary-button workspace-remove-member" type="button" data-remove-member><i class="fa-regular fa-trash-can" aria-hidden="true"></i> Remove member</button><button class="member-secondary-button" type="button" data-close-managed-member>Cancel</button><button class="member-primary-button" type="submit"><i class="fa-regular fa-floppy-disk" aria-hidden="true"></i><span>Save changes</span></button></div></div>
									</form>
								</dialog>
							</section>
							<section class="workspace-management-card workspace-deletion-requests" data-deletion-requests-card hidden>
								<div class="workspace-management-card-heading"><div><p class="member-workspace-eyebrow">Account safety</p><h3>Account deletion requests</h3><p>Review member requests, schedule deletion, or act immediately.</p></div></div>
								<div class="workspace-deletion-request-list" data-deletion-request-list aria-live="polite"><p>Loading deletion requests…</p></div>
							</section>
							<dialog class="workspace-add-member-dialog" data-add-member-dialog aria-labelledby="add-member-title" aria-describedby="add-member-description">
								<div class="workspace-add-member-dialog-content">
									<div class="workspace-add-member-dialog-heading">
										<div class="workspace-add-member-dialog-intro">
											<span class="workspace-add-member-dialog-icon" aria-hidden="true"><i class="fa-solid fa-user-plus"></i></span>
											<div><p class="member-workspace-eyebrow">Organization members</p><h2 id="add-member-title">Add a member</h2><p id="add-member-description">Create a sign-in account and set up their organization access.</p></div>
										</div>
									</div>
									<form class="workspace-add-member-form" data-add-member-form>
										<div class="workspace-add-member-scroll">
										<section class="workspace-managed-form-section"><div class="workspace-managed-form-section-heading"><h3>Account details</h3><p>Add their username, sign-in email, and public role.</p></div>
										<div class="member-form-grid workspace-management-fields">
											<div class="ideas-form-field"><label for="new-member-name">Username</label><input id="new-member-name" name="name" autocomplete="username" placeholder="e.g. yurieaishi" maxlength="100" required /></div>
											<div class="ideas-form-field"><label for="new-member-email">Email address</label><input id="new-member-email" name="email" type="email" autocomplete="email" inputmode="email" placeholder="member@kyouroga.org" maxlength="254" required /></div>
											<div class="ideas-form-field workspace-add-member-role-field">
												<span class="workspace-add-member-role-label">Organization role</span>
												<select id="new-member-role" data-new-member-role-value aria-hidden="true" tabindex="-1" hidden></select>
												<div class="inbox-recipient-control">
													<button class="inbox-recipient-toggle" id="new-member-role-toggle" type="button" data-new-member-role-toggle aria-expanded="false" aria-controls="new-member-role-menu"><span data-new-member-role-label>Choose a role</span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button>
													<div class="inbox-recipient-menu workspace-add-member-role-menu" id="new-member-role-menu" data-new-member-role-menu hidden>
														<p class="inbox-recipient-menu-heading">Choose an organization role</p>
														<div class="inbox-recipient-list" data-new-member-role-options role="radiogroup" aria-label="Organization role"></div>
													</div>
												</div>
												<small>This role appears on the public organization profile.</small>
											</div>
											<div class="ideas-form-field"><label for="new-member-password">Temporary password</label><input id="new-member-password" name="password" type="password" minlength="14" maxlength="128" autocomplete="new-password" required /><small>Use at least 14 characters. Share it through a private channel.</small></div>
										</div></section>
										<div class="workspace-management-toggles workspace-add-member-permission" hidden><label data-new-member-admin-toggle><input type="checkbox" name="is_admin_staff" /><span><strong>Admin Staff access</strong><small>Grant additional organization-management permissions. This can be combined with any public role.</small></span></label></div>
										<div class="workspace-add-member-security-note"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i><p>The member can sign in as soon as the account is created. Share their temporary password securely.</p></div>
										</div>
										<div class="member-profile-actions workspace-add-member-actions"><span class="member-workspace-status" data-add-member-status role="status" aria-live="polite"></span><div class="workspace-add-member-action-buttons"><button class="member-secondary-button" type="button" data-cancel-add-member>Cancel</button><button class="member-primary-button" type="submit"><i class="fa-solid fa-user-plus" aria-hidden="true"></i><span>Create account</span></button></div></div>
									</form>
								</div>
							</dialog>
							<dialog class="workspace-remove-member-dialog" data-remove-member-dialog aria-labelledby="remove-member-title" aria-describedby="remove-member-description">
								<div class="workspace-remove-member-dialog-content">
									<div class="workspace-remove-member-dialog-icon" aria-hidden="true"><i class="fa-solid fa-triangle-exclamation"></i></div>
									<div class="workspace-remove-member-dialog-copy">
										<p class="member-workspace-eyebrow">Remove member</p>
										<h2 id="remove-member-title">Remove this member?</h2>
										<p id="remove-member-description">This action cannot be undone. The member will immediately lose access to the organization.</p>
										<strong data-remove-member-name></strong>
									</div>
									<div class="workspace-remove-member-dialog-actions">
										<button class="member-secondary-button" type="button" data-cancel-remove-member>Cancel</button>
										<button class="member-danger-button" type="button" data-confirm-remove-member><i class="fa-regular fa-trash-can" aria-hidden="true"></i><span>Remove member</span></button>
									</div>
								</div>
							</dialog>
						</section>

					</div>
				</section>
			</div>
		`;
	}
}
