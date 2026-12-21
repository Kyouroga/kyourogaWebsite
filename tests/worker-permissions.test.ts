import { describe, expect, it, vi } from 'vitest';
import worker from '../src/worker';

const sessionToken = 'a'.repeat(64);
const targetId = '12345678-1234-1234-1234-123456789012';

// This helper builds a small fake D1 and R2 environment for testing API permission behavior.
function createEnvironment(
	role: string,
	isAdminStaff = false,
	targetRole = 'Developer',
	passwordCredentials?: { password_salt: string; password_hash: string },
	deletionRequest?: { member_id: string; status: string },
	blogPostAuthorId = targetId,
	passwordResetRequired = false,
) {
	const updates: Array<{ query: string; values: string[] }> = [];
	const preparedStatements: Array<{ query: string; values: string[] }> = [];
	const batchStatements: Array<{ query: string; values: string[] }> = [];
	const avatarObjects = new Map<string, { bytes: ArrayBuffer; contentType: string }>();
	let batchCalls = 0;
	const memberRow = {
		id: '87654321-4321-4321-4321-210987654321',
		name: 'Current Member',
		email: 'member@example.org',
		role,
		bio: 'Bio',
		profile_links: '[]',
		public_note: '',
		avatar_source: '',
		avatar_key: '',
		discord_user_id: '',
		discord_avatar_hash: '',
		is_admin_staff: isAdminStaff ? 1 : 0,
		is_public: 1,
		password_reset_required: passwordResetRequired ? 1 : 0,
	};
	const environment = {
		ASSETS: { fetch: async () => new Response() },
		PROFILE_IMAGES: {
			async get(key: string) {
				const object = avatarObjects.get(key);
				return object
					? { body: new Response(object.bytes).body!, httpMetadata: { contentType: object.contentType }, etag: '"test-avatar"' }
					: null;
			},
			async put(key: string, bytes: ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }) {
				avatarObjects.set(key, { bytes, contentType: options?.httpMetadata?.contentType || 'application/octet-stream' });
			},
			async delete(key: string) {
				avatarObjects.delete(key);
			},
		},
		IDEAS_DB: {
			prepare(query: string) {
				const values: string[] = [];
				preparedStatements.push({ query, values });
				return {
					query,
					values,
					bind(...boundValues: string[]) {
						values.push(...boundValues);
						return this;
					},
					async run() {
						updates.push({ query, values });
						return {};
					},
					async first<T>() {
						if (query.includes('FROM organization_member_sessions')) {
							return memberRow as T;
						}
						if (query.includes('FROM organization_members WHERE email = ? COLLATE NOCASE')) {
							return passwordCredentials
								? { ...memberRow, password_salt: passwordCredentials.password_salt, password_hash: passwordCredentials.password_hash } as T
								: null;
						}
						if (query.includes('SELECT * FROM blog_posts WHERE id = ?')) {
							return { id: targetId, author_id: blogPostAuthorId, status: 'published', published_at: null } as T;
						}
						if (query.includes('DELETE FROM organization_member_oauth_states')) {
							return { member_id: memberRow.id } as T;
						}
						if (query.includes('SELECT member_id, status FROM organization_member_deletion_requests WHERE id = ?')) {
							return (deletionRequest || null) as T;
						}
						if (query.includes('SELECT id, role FROM organization_members WHERE id = ?')) {
							return { id: values[0], role: values[0] === memberRow.id ? memberRow.role : targetRole } as T;
						}
						if (query.includes('SELECT password_salt, password_hash FROM organization_members')) {
							return (passwordCredentials || null) as T;
						}
						return null;
					},
					async all<T>() {
						if (query.includes('JOIN json_each(?) selected ON selected.value = m.id')) {
							return { results: JSON.parse(values[0]) as T[] };
						}
						if (query.includes('LEFT JOIN organization_member_idea_reads')) {
							return {
								results: [{
									id: targetId,
									name: 'Idea submitter',
									email: 'idea@example.org',
									title: 'A project idea',
									description: 'A detailed project idea for testing.',
									created_at: '2026-11-14T05:00:00.000Z',
									is_read: 0,
								}] as T[],
							};
						}
						if (query.includes('FROM organization_members WHERE is_active = 1 AND id != ?')) {
							return {
								results: [{
									id: targetId,
									email: 'lead@example.org',
									name: 'Another Lead',
									role: targetRole,
									bio: 'Bio',
									profile_links: '[]',
									public_note: '',
									is_admin_staff: 0,
									is_public: 1,
								}] as T[],
							};
						}
						return { results: [] as T[] };
					},
				};
			},
			async batch(statements: unknown[]) {
				batchCalls += 1;
				for (const statement of statements) {
					if (typeof statement === 'object' && statement !== null
						&& 'query' in statement && typeof statement.query === 'string'
						&& 'values' in statement && Array.isArray(statement.values)) {
						batchStatements.push({ query: statement.query, values: statement.values as string[] });
					}
				}
				return [];
			},
		},
		MEMBER_LOGIN_LIMITER: { limit: async () => ({ success: true }) },
		MEMBER_ACCOUNT_LOGIN_LIMITER: { limit: async () => ({ success: true }) },
		MEMBER_REPLY_LIMITER: { limit: async () => ({ success: true }) },
		RESEND_API_KEY: '',
		IDEAS_FROM_EMAIL: '',
		IDEA_REPLY_TO: '',
		DISCORD_CLIENT_ID: 'test-discord-client-id',
		DISCORD_CLIENT_SECRET: 'test-discord-client-secret',
	};
	return {
		environment: environment satisfies Parameters<typeof worker.fetch>[1],
		updates,
		preparedStatements,
		batchStatements,
		avatarObjects,
		memberRow,
		getBatchCalls: () => batchCalls,
	};
}

function memberRequest(path: string, method = 'GET', body?: unknown): Request {
	return new Request(`https://kyouroga.example${path}`, {
		method,
		headers: {
			Cookie: `__Host-kyouroga_member_session=${sessionToken}`,
			Origin: 'https://kyouroga.example',
			...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
		},
		...(body === undefined ? {} : { body: JSON.stringify(body) }),
	});
}

async function hashPassword(password: string, saltHex: string): Promise<string> {
	const salt = Uint8Array.from(saltHex.match(/.{2}/g) || [], (byte) => Number.parseInt(byte, 16));
	const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
	const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 210_000 }, key, 256);
	return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

describe('organization member permissions', () => {
	it('stores uploaded blog images and serves them publicly with their detected content type', async () => {
		const { environment, avatarObjects } = createEnvironment('Contributor');
		const imageBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
		const imageBuffer = new ArrayBuffer(imageBytes.byteLength);
		new Uint8Array(imageBuffer).set(imageBytes);
		const upload = await worker.fetch(new Request('https://kyouroga.example/api/member/blog/images', {
			method: 'PUT',
			headers: {
				Cookie: `__Host-kyouroga_member_session=${sessionToken}`,
				Origin: 'https://kyouroga.example',
				'Content-Type': 'image/png',
			},
			body: imageBuffer,
		}), environment);
		expect(upload.status).toBe(201);
		const { url } = await upload.json() as { url: string };
		expect(url).toMatch(/^\/api\/blog\/images\/[0-9a-f-]{36}$/i);
		expect([...avatarObjects.keys()].some((key) => key.startsWith('blog-images/'))).toBe(true);

		const image = await worker.fetch(new Request(`https://kyouroga.example${url}`), environment);
		expect(image.status).toBe(200);
		expect(image.headers.get('Content-Type')).toBe('image/png');
		expect(new Uint8Array(await image.arrayBuffer())).toEqual(imageBytes);
	});

	// Workspace members can see published and archived posts; private drafts remain role-scoped.
	it('includes archived posts while limiting private workspace articles for non-admin members', async () => {
		const { environment, preparedStatements } = createEnvironment('Contributor');
		const response = await worker.fetch(memberRequest('/api/member/blog/posts'), environment);
		const articleQuery = preparedStatements.find((statement) =>
			statement.query.includes('FROM blog_posts p JOIN organization_members'),
		);

		expect(response.status).toBe(200);
		expect(articleQuery?.query).toContain("p.status = 'published' OR p.status = 'archived' OR p.author_id = ?");
		expect(articleQuery?.query).toContain("? = 'Lead Developer' OR ? = 'Developer' OR ? = '1'");
		expect(articleQuery?.values).toEqual([
			'87654321-4321-4321-4321-210987654321',
			'Contributor',
			'Contributor',
			'0',
		]);
	});

	it('allows Admin Staff to see all actionable workspace articles', async () => {
		const { environment, preparedStatements } = createEnvironment('Contributor', true);
		const response = await worker.fetch(memberRequest('/api/member/blog/posts'), environment);
		const articleQuery = preparedStatements.find((statement) =>
			statement.query.includes('FROM blog_posts p JOIN organization_members'),
		);

		expect(response.status).toBe(200);
		expect(articleQuery?.values).toEqual([
			'87654321-4321-4321-4321-210987654321',
			'Contributor',
			'Contributor',
			'1',
		]);
	});

	it.each([
		{ role: 'Lead Developer', isAdminStaff: false, blogPostAuthorId: targetId, allowed: true },
		{ role: 'Developer', isAdminStaff: false, blogPostAuthorId: targetId, allowed: true },
		{ role: 'Contributor', isAdminStaff: true, blogPostAuthorId: targetId, allowed: true },
		{ role: 'Collaborator', isAdminStaff: false, blogPostAuthorId: '87654321-4321-4321-4321-210987654321', allowed: true },
		{ role: 'Collaborator', isAdminStaff: false, blogPostAuthorId: targetId, allowed: false },
	])('allows archive for authorized authors and staff ($role, admin: $isAdminStaff, allowed: $allowed)', async ({ role, isAdminStaff, blogPostAuthorId, allowed }) => {
		const { environment, updates } = createEnvironment(role, isAdminStaff, 'Developer', undefined, undefined, blogPostAuthorId);
		const response = await worker.fetch(memberRequest(`/api/member/blog/posts/${targetId}/archive`, 'POST'), environment);

		expect(response.status).toBe(allowed ? 200 : 403);
		expect(updates.some((statement) => statement.query.includes('UPDATE blog_posts SET status = ?'))).toBe(allowed);
	});

	it('escapes HTML from article Markdown before storing it', async () => {
		const { environment, updates } = createEnvironment('Collaborator');
		const response = await worker.fetch(memberRequest('/api/member/blog/posts', 'POST', {
			title: 'Safe article',
			content_markdown: '<script>alert(1)</script>',
			excerpt: '',
			category: 'Technology',
			tags: [],
			cover_image_url: null,
		}), environment);
		const result = await response.json() as { id: string };
		const insert = updates.find((statement) => statement.query.includes('INSERT INTO blog_posts'));

		expect(response.status).toBe(201);
		expect(result.id).toBeTruthy();
		expect(insert?.values[5]).toContain('&lt;script&gt;');
		expect(insert?.values[5]).not.toContain('<script>');
	});

	it('preserves bold and list boundaries in imported article HTML', async () => {
		const contentHtml = '<p><strong>Only this phrase</strong> stays normal after it.</p><ul><li><strong>Bullet label:</strong> normal item text</li></ul><table><thead><tr><th>Topic</th><th>Notes</th></tr></thead><tbody><tr><td>First</td><td>Details</td></tr></tbody></table><p>Text after the list stays outside it.</p>';
		const { environment, updates } = createEnvironment('Collaborator');
		const response = await worker.fetch(memberRequest('/api/member/blog/posts', 'POST', {
			title: 'Formatting article',
			content_html: contentHtml,
			excerpt: '',
			category: 'Technology',
			tags: [],
			cover_image_url: null,
		}), environment);
		const insert = updates.find((statement) => statement.query.includes('INSERT INTO blog_posts'));

		expect(response.status).toBe(201);
		expect(insert?.values[5]).toBe(contentHtml);
	});

	it.each([
		{ role: 'Developer', isAdminStaff: false, expectedStatus: 'published' },
		{ role: 'Lead Developer', isAdminStaff: false, expectedStatus: 'published' },
		{ role: 'Contributor', isAdminStaff: true, expectedStatus: 'published' },
		{ role: 'Collaborator', isAdminStaff: false, expectedStatus: 'pending_review' },
	])('creates blog posts as $expectedStatus for $role (admin staff: $isAdminStaff)', async ({ role, isAdminStaff, expectedStatus }) => {
		const { environment, updates } = createEnvironment(role, isAdminStaff);
		const response = await worker.fetch(memberRequest('/api/member/blog/posts', 'POST', {
			title: 'Workflow article',
			content_markdown: 'Article content',
			excerpt: '',
			category: 'Technology',
			tags: [],
			cover_image_url: null,
		}), environment);
		const insert = updates.find((statement) => statement.query.includes('INSERT INTO blog_posts'));
		const result = await response.json() as { status: string };

		expect(response.status).toBe(201);
		expect(insert?.values[12]).toBe(expectedStatus);
		if (expectedStatus === 'published') expect(insert?.values[13]).toEqual(expect.any(String));
		else expect(insert?.values[13]).toBeNull();
		expect(result.status).toBe(expectedStatus);
	});

	it('rejects unsafe article cover image protocols', async () => {
		const { environment, updates } = createEnvironment('Developer');
		const response = await worker.fetch(memberRequest('/api/member/blog/posts', 'POST', {
			title: 'Invalid cover',
			content_markdown: 'Article content',
			excerpt: '',
			category: 'Technology',
			tags: [],
			cover_image_url: 'javascript:alert(1)',
		}), environment);

		expect(response.status).toBe(400);
		expect(updates.some((statement) => statement.query.includes('INSERT INTO blog_posts'))).toBe(false);
	});

	it('accepts a cover image uploaded to the blog image endpoint', async () => {
		const { environment, updates } = createEnvironment('Developer');
		const response = await worker.fetch(memberRequest('/api/member/blog/posts', 'POST', {
			title: 'Uploaded cover',
			content_markdown: 'Article content',
			excerpt: '',
			category: 'Technology',
			tags: [],
			cover_image_url: '/api/blog/images/12345678-1234-1234-1234-123456789012',
		}), environment);

		expect(response.status).toBe(201);
		expect(updates.some((statement) => statement.query.includes('INSERT INTO blog_posts'))).toBe(true);
	});

	// Session tests focus on keeping a real signed-in browser active without leaking secret values.
	it('refreshes authenticated member sessions for another day of activity', async () => {
		const { environment, preparedStatements } = createEnvironment('Developer');
		const response = await worker.fetch(memberRequest('/api/member/auth/session'), environment);
		const refreshStatement = preparedStatements.find((statement) =>
			statement.query.includes('UPDATE organization_member_sessions SET expires_at = ?'),
		);

		expect(response.status).toBe(200);
		expect(response.headers.get('Set-Cookie')).toContain('Max-Age=86400');
		expect(refreshStatement?.values).toHaveLength(4);
	});

	it('loads security settings without exposing stored session tokens', async () => {
		const { environment } = createEnvironment('Developer');
		const response = await worker.fetch(memberRequest('/api/member/auth/security'), environment);
		const result = await response.json() as { active_sessions: unknown[]; events: unknown[]; password_changed_at: string | null };
		expect(response.status).toBe(200);
		expect(result).toEqual({ password_changed_at: null, active_sessions: [], events: [] });
	});

	it('does not allow members to change their own name or role through profile updates', async () => {
		const { environment, updates } = createEnvironment('Developer');
		const response = await worker.fetch(memberRequest('/api/member/profile', 'PUT', {
			name: 'Changed Name',
			role: 'Lead Developer',
			bio: 'Updated bio',
			profile_links: ['instagram.com/member'],
			public_note: '',
		}), environment);
		const result = await response.json() as { profile: { name: string; role: string; profile_links: string[] } };
		expect(response.status).toBe(200);
		expect(result.profile.name).toBe('Current Member');
		expect(result.profile.role).toBe('Developer');
		expect(result.profile.profile_links).toEqual(['https://instagram.com/member']);
		expect(updates[0].query).not.toContain('name =');
		expect(updates[0].query).not.toContain('role =');
	});

	it('rejects profile public notes longer than 60 characters', async () => {
		const { environment, updates } = createEnvironment('Developer');
		const response = await worker.fetch(memberRequest('/api/member/profile', 'PUT', {
			bio: 'Updated bio',
			profile_links: [],
			public_note: 'a'.repeat(61),
		}), environment);

		expect(response.status).toBe(400);
		expect(updates).toHaveLength(0);
	});

	it('rejects profile bios longer than 250 characters', async () => {
		const { environment, updates } = createEnvironment('Developer');
		const response = await worker.fetch(memberRequest('/api/member/profile', 'PUT', {
			bio: 'a'.repeat(251),
			profile_links: [],
			public_note: '',
		}), environment);

		expect(response.status).toBe(400);
		expect(updates).toHaveLength(0);
	});

	it('normalizes profile bios to one line with single spaces', async () => {
		const { environment, updates } = createEnvironment('Developer');
		const response = await worker.fetch(memberRequest('/api/member/profile', 'PUT', {
			bio: ' A little\n  about   me ',
			profile_links: [],
			public_note: '',
		}), environment);
		const result = await response.json() as { profile: { bio: string } };

		expect(response.status).toBe(200);
		expect(result.profile.bio).toBe('A little about me');
		expect(updates[0].values[0]).toBe('A little about me');
	});

	it('stages validated profile pictures without changing the saved profile', async () => {
		const { environment, avatarObjects, updates } = createEnvironment('Developer');
		const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
		const response = await worker.fetch(new Request('https://kyouroga.example/api/member/profile/avatar/upload', {
			method: 'PUT',
			headers: {
				Cookie: `__Host-kyouroga_member_session=${sessionToken}`,
				Origin: 'https://kyouroga.example',
				'Content-Type': 'image/png',
			},
			body: png,
		}), environment);
		const result = await response.json() as { avatar_upload_key: string };

		expect(response.status).toBe(200);
		expect(result.avatar_upload_key).toMatch(/^member-avatars\/87654321-4321-4321-4321-210987654321\/pending\/[0-9a-f-]{36}$/i);
		expect(avatarObjects.has(result.avatar_upload_key)).toBe(true);
		expect(updates).toHaveLength(0);

		const saveResponse = await worker.fetch(memberRequest('/api/member/profile', 'PUT', {
			bio: 'Bio',
			profile_links: [],
			public_note: '',
			avatar_source: 'upload',
			avatar_upload_key: result.avatar_upload_key,
		}), environment);
		const profileUpdate = updates.find((update) => update.query.includes('SET bio = ?, profile_links = ?, public_note = ?, avatar_key = ?, avatar_source = ?'));
		expect(saveResponse.status).toBe(200);
		expect(profileUpdate?.values.slice(3, 5)).toEqual([result.avatar_upload_key, 'upload']);
	});

	it('rejects profile picture uploads that do not match an allowed image format', async () => {
		const { environment, avatarObjects } = createEnvironment('Developer');
		const response = await worker.fetch(new Request('https://kyouroga.example/api/member/profile/avatar/upload', {
			method: 'PUT',
			headers: {
				Cookie: `__Host-kyouroga_member_session=${sessionToken}`,
				Origin: 'https://kyouroga.example',
				'Content-Type': 'image/png',
			},
			body: new TextEncoder().encode('<svg />'),
		}), environment);

		expect(response.status).toBe(400);
		expect(avatarObjects.size).toBe(0);
	});

	it('starts Discord OAuth with the identify scope and a one-time state', async () => {
		const { environment, preparedStatements } = createEnvironment('Developer');
		const response = await worker.fetch(memberRequest('/api/member/profile/discord/connect', 'POST', {}), environment);
		const result = await response.json() as { authorization_url: string };
		const authorizationUrl = new URL(result.authorization_url);

		expect(response.status).toBe(200);
		expect(authorizationUrl.origin).toBe('https://discord.com');
		expect(authorizationUrl.searchParams.get('scope')).toBe('identify');
		expect(authorizationUrl.searchParams.get('redirect_uri')).toBe('https://kyouroga.example/api/member/profile/discord/callback');
		expect(authorizationUrl.searchParams.get('state')).toMatch(/^[a-f0-9]{64}$/);
		expect(preparedStatements.some((statement) => statement.query.includes('INSERT INTO organization_member_oauth_states'))).toBe(true);
	});

	it('links the Discord identity avatar without storing the OAuth access token', async () => {
		const { environment, updates } = createEnvironment('Developer');
		const connectResponse = await worker.fetch(memberRequest('/api/member/profile/discord/connect', 'POST', {}), environment);
		const connectResult = await connectResponse.json() as { authorization_url: string };
		const state = new URL(connectResult.authorization_url).searchParams.get('state');
		if (!state) throw new Error('Discord OAuth state was not returned.');
		const requests: Array<{ url: string; authorization?: string }> = [];
		vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
			const url = String(input);
			requests.push({ url, authorization: new Headers(init?.headers).get('Authorization') || undefined });
			return url.endsWith('/oauth2/token')
				? new Response(JSON.stringify({ access_token: 'temporary-discord-token', token_type: 'Bearer' }), {
					headers: { 'Content-Type': 'application/json' },
				})
				: new Response(JSON.stringify({ id: '123456789012345678', avatar: 'avatarhash' }), {
					headers: { 'Content-Type': 'application/json' },
				});
		});
		try {
			const callback = await worker.fetch(new Request(
				`https://kyouroga.example/api/member/profile/discord/callback?code=one-time-code&state=${state}`,
			), environment);
			const linkedAccountUpdate = updates.find((update) =>
				update.query.includes('SET discord_user_id = ?, discord_avatar_hash = ?'),
			);

			expect(callback.status).toBe(303);
			expect(callback.headers.get('Location')).toBe('https://kyouroga.example/workspace/settings?avatar=connected');
			expect(requests[1].authorization).toBe('Bearer temporary-discord-token');
			expect(linkedAccountUpdate?.values.slice(0, 3)).toEqual([
				'123456789012345678',
				'avatarhash',
				'87654321-4321-4321-4321-210987654321',
			]);
			expect(linkedAccountUpdate?.values).not.toContain('temporary-discord-token');
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it('applies the selected Discord avatar only when the profile is saved', async () => {
		const { environment, updates, memberRow } = createEnvironment('Developer');
		memberRow.discord_user_id = '123456789012345678';
		memberRow.discord_avatar_hash = 'avatarhash';
		const response = await worker.fetch(memberRequest('/api/member/profile', 'PUT', {
			bio: 'Bio',
			profile_links: [],
			public_note: '',
			avatar_source: 'discord',
		}), environment);
		const profileUpdate = updates.find((update) => update.query.includes('SET bio = ?, profile_links = ?, public_note = ?, avatar_key = ?, avatar_source = ?'));

		expect(response.status).toBe(200);
		expect(profileUpdate?.values).toContain('discord');
	});

	it('removes an uploaded avatar only when the profile is saved', async () => {
		const { environment, updates, memberRow, avatarObjects } = createEnvironment('Developer');
		memberRow.avatar_key = 'member-avatars/87654321-4321-4321-4321-210987654321/profile';
		memberRow.avatar_source = 'upload';
		avatarObjects.set(memberRow.avatar_key, {
			bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).buffer,
			contentType: 'image/png',
		});
		const response = await worker.fetch(memberRequest('/api/member/profile', 'PUT', {
			bio: 'Bio',
			profile_links: [],
			public_note: '',
			avatar_source: '',
			remove_uploaded_avatar: true,
		}), environment);
		const profileUpdate = updates.find((update) => update.query.includes('SET bio = ?, profile_links = ?, public_note = ?, avatar_key = ?, avatar_source = ?'));

		expect(response.status).toBe(200);
		expect(profileUpdate?.values.slice(3, 5)).toEqual(['', '']);
		expect(avatarObjects.has(memberRow.avatar_key)).toBe(false);
	});

	// Member-management tests make sure only Lead Developers and Admin Staff can make account changes.
	it('denies member management to accounts without Lead Developer or Admin Staff access', async () => {
		const { environment, updates } = createEnvironment('Collaborator');
		const response = await worker.fetch(memberRequest('/api/member/management/members'), environment);
		expect(response.status).toBe(403);
		expect(updates).toHaveLength(0);
	});

	it('lets a signed-in member submit an account deletion request for review', async () => {
		const { environment, updates } = createEnvironment('Developer');
		const response = await worker.fetch(memberRequest('/api/member/account/deletion', 'POST', {}), environment);
		const result = await response.json() as { deletion_request: { status: string } };

		expect(response.status).toBe(201);
		expect(result.deletion_request.status).toBe('pending');
		expect(updates[0].query).toContain('INSERT INTO organization_member_deletion_requests');
	});

	it('lets a member cancel an active deletion request', async () => {
		const { environment, updates } = createEnvironment('Developer');
		const response = await worker.fetch(memberRequest('/api/member/account/deletion', 'DELETE', {}), environment);

		expect(response.status).toBe(200);
		expect(updates[0].query).toContain("status IN ('pending', 'scheduled')");
		expect(updates[0].query).toContain("SET status = 'canceled'");
	});

	it('restricts deletion request reviews to Admin Staff', async () => {
		const { environment, updates } = createEnvironment('Lead Developer');
		const response = await worker.fetch(memberRequest('/api/member/management/deletion-requests'), environment);

		expect(response.status).toBe(403);
		expect(updates).toHaveLength(0);
	});

	it('schedules approved account deletions for 24 hours after review', async () => {
		const deletionRequest = { member_id: targetId, status: 'pending' };
		const { environment, updates } = createEnvironment('Contributor', true, 'Developer', undefined, deletionRequest);
		const response = await worker.fetch(memberRequest(
			'/api/member/management/deletion-requests/12345678-1234-1234-1234-123456789012',
			'POST',
			{ action: 'approve' },
		), environment);
		const update = updates.find((statement) =>
			statement.query.includes('UPDATE organization_member_deletion_requests SET status = ?'),
		);
		const reviewedAt = Date.parse(update?.values[1] || '');
		const scheduledFor = Date.parse(update?.values[2] || '');

		expect(response.status).toBe(200);
		expect(update?.values[0]).toBe('scheduled');
		expect(scheduledFor - reviewedAt).toBe(24 * 60 * 60 * 1000);
	});

	it('lets Admin Staff deny a pending account deletion request', async () => {
		const deletionRequest = { member_id: targetId, status: 'pending' };
		const { environment, updates } = createEnvironment('Contributor', true, 'Developer', undefined, deletionRequest);
		const response = await worker.fetch(memberRequest(
			'/api/member/management/deletion-requests/12345678-1234-1234-1234-123456789012',
			'POST',
			{ action: 'deny' },
		), environment);

		expect(response.status).toBe(200);
		expect(updates[0].values[0]).toBe('denied');
		expect(updates[0].values[2]).toBe('');
	});

	it('lets Admin Staff delete an account immediately and revoke its sessions', async () => {
		const deletionRequest = { member_id: targetId, status: 'scheduled' };
		const { environment, batchStatements, getBatchCalls } = createEnvironment(
			'Contributor',
			true,
			'Developer',
			undefined,
			deletionRequest,
		);
		const response = await worker.fetch(memberRequest(
			'/api/member/management/deletion-requests/12345678-1234-1234-1234-123456789012',
			'POST',
			{ action: 'delete_now' },
		), environment);

		expect(response.status).toBe(200);
		expect(getBatchCalls()).toBe(1);
		expect(batchStatements[0].query).toContain('SET is_active = 0');
		expect(batchStatements[1].query).toContain('DELETE FROM organization_member_sessions');
		expect(batchStatements[2].query).toContain("SET status = 'completed'");
	});

	it('runs scheduled account deletion cleanup from the Worker cron handler', async () => {
		const { environment, batchStatements } = createEnvironment('Developer');
		const waitUntilPromises: Promise<unknown>[] = [];
		worker.scheduled?.({ cron: '* * * * *' }, environment, {
			waitUntil(promise) {
				waitUntilPromises.push(promise);
			},
		});
		await Promise.all(waitUntilPromises);

		expect(batchStatements).toHaveLength(3);
		expect(batchStatements[0].query).toContain("status = 'scheduled' AND scheduled_for <= ?");
		expect(batchStatements[1].query).toContain('DELETE FROM organization_member_sessions');
		expect(batchStatements[2].query).toContain("SET status = 'completed'");
	});

	it('shows other Lead Developers in the directory for Lead Developers', async () => {
		const { environment, preparedStatements } = createEnvironment('Lead Developer', false, 'Lead Developer');
		const response = await worker.fetch(memberRequest('/api/member/management/members'), environment);
		const result = await response.json() as { members: Array<{ name: string; role: string }> };
		const listingQuery = preparedStatements.find((statement) =>
			statement.query.includes('FROM organization_members WHERE is_active = 1 AND id != ?'),
		);

		expect(response.status).toBe(200);
		expect(result.members).toContainEqual(expect.objectContaining({ name: 'Another Lead', role: 'Lead Developer' }));
		expect(listingQuery?.query).not.toContain('role !=');
	});

	it('allows Admin Staff to use all Lead Developer member-management permissions', async () => {
		const { environment, updates } = createEnvironment('Contributor', true);
		const response = await worker.fetch(memberRequest(`/api/member/management/members/${targetId}`, 'PUT', {
			name: 'Updated Contributor',
			role: 'Developer',
			bio: 'Updated bio',
			profile_links: [],
			public_note: '',
			is_admin_staff: false,
			is_public: true,
		}), environment);
		expect(response.status).toBe(200);
		expect(updates[0].query).toContain('SET name = ?, role = ?');
	});

	it('allows a Lead Developer to update another member role and name', async () => {
		const { environment, updates } = createEnvironment('Lead Developer');
		const response = await worker.fetch(memberRequest(`/api/member/management/members/${targetId}`, 'PUT', {
			name: 'Updated Developer',
			role: 'Developer',
			bio: 'Updated bio',
			profile_links: [],
			public_note: '',
			is_admin_staff: false,
			is_public: true,
		}), environment);
		expect(response.status).toBe(200);
		expect(updates[0].query).toContain('SET name = ?, role = ?');
	});

	it('rejects managed member public notes longer than 60 characters', async () => {
		const { environment, updates } = createEnvironment('Lead Developer');
		const response = await worker.fetch(memberRequest(`/api/member/management/members/${targetId}`, 'PUT', {
			name: 'Updated Developer',
			role: 'Developer',
			bio: 'Updated bio',
			profile_links: [],
			public_note: 'a'.repeat(61),
			is_public: true,
		}), environment);

		expect(response.status).toBe(400);
		expect(updates).toHaveLength(0);
	});

	it('prevents Lead Developers from editing or removing Lead Developer accounts', async () => {
		const { environment } = createEnvironment('Lead Developer', false, 'Lead Developer');
		const updateResponse = await worker.fetch(memberRequest(`/api/member/management/members/${targetId}`, 'PUT', {
			name: 'Another Lead',
			role: 'Developer',
			bio: 'Updated bio',
			profile_links: [],
			public_note: '',
			is_admin_staff: false,
			is_public: true,
		}), environment);
		const removeResponse = await worker.fetch(memberRequest(`/api/member/management/members/${targetId}`, 'DELETE', {}), environment);
		expect(updateResponse.status).toBe(403);
		expect(removeResponse.status).toBe(403);
	});

	it('prevents managers from editing their own account through member management', async () => {
		const { environment } = createEnvironment('Contributor', true);
		const response = await worker.fetch(memberRequest('/api/member/management/members/87654321-4321-4321-4321-210987654321', 'PUT', {
			name: 'Changed Manager Name',
			role: 'Contributor',
			bio: 'Updated bio',
			profile_links: [],
			public_note: '',
			is_admin_staff: true,
			is_public: true,
		}), environment);
		expect(response.status).toBe(403);
	});

	it('allows Admin Staff to create Lead Developer accounts', async () => {
		const { environment, updates } = createEnvironment('Contributor', true);
		const response = await worker.fetch(memberRequest('/api/member/management/members', 'POST', {
			name: 'New Lead',
			email: 'newlead@example.org',
			role: 'Lead Developer',
			password: 'a-secure-password-123',
			is_admin_staff: false,
		}), environment);
		expect(response.status).toBe(201);
		expect(updates[0].query).toContain('INSERT INTO organization_members');
		expect(updates[0].values).toContain('Lead Developer');
	});

	it('does not allow a non-admin Lead Developer to grant Admin Staff access when creating a member', async () => {
		const { environment, updates, getBatchCalls } = createEnvironment('Lead Developer');
		const response = await worker.fetch(memberRequest('/api/member/management/members', 'POST', {
			name: 'New Contributor',
			email: 'newcontributor@example.org',
			role: 'Contributor',
			password: 'a-secure-password-123',
			is_admin_staff: true,
		}), environment);

		expect(response.status).toBe(400);
		expect(updates).toHaveLength(0);
		expect(getBatchCalls()).toBe(0);
	});

	it('does not allow a non-admin Lead Developer to grant Admin Staff access when editing a member', async () => {
		const { environment, updates } = createEnvironment('Lead Developer');
		const response = await worker.fetch(memberRequest(`/api/member/management/members/${targetId}`, 'PUT', {
			name: 'Updated Contributor',
			role: 'Contributor',
			bio: 'Updated bio',
			profile_links: [],
			public_note: '',
			is_admin_staff: true,
			is_public: true,
		}), environment);

		expect(response.status).toBe(400);
		expect(updates).toHaveLength(0);
	});

	it('preserves Admin Staff access when a non-admin Lead Developer edits a member', async () => {
		const { environment, updates } = createEnvironment('Lead Developer');
		const response = await worker.fetch(memberRequest(`/api/member/management/members/${targetId}`, 'PUT', {
			name: 'Updated Contributor',
			role: 'Contributor',
			bio: 'Updated bio',
			profile_links: [],
			public_note: '',
			is_public: true,
		}), environment);

		expect(response.status).toBe(200);
		expect(updates[0].query).not.toContain('is_admin_staff =');
	});

	it('allows Admin Staff to remove Lead Developer accounts', async () => {
		const { environment, getBatchCalls } = createEnvironment('Contributor', true, 'Lead Developer');
		const response = await worker.fetch(memberRequest(`/api/member/management/members/${targetId}`, 'DELETE', {}), environment);
		expect(response.status).toBe(200);
		expect(getBatchCalls()).toBe(1);
	});

	it('includes the sender in specific-recipient organization announcements', async () => {
		const { environment, preparedStatements } = createEnvironment('Lead Developer');
		const response = await worker.fetch(memberRequest('/api/member/announcements', 'POST', {
			title: 'Organization update',
			body: 'A message for selected members.',
			audience: 'selected',
			member_ids: [targetId],
		}), environment);
		const recipientInsert = preparedStatements.find((statement) => statement.query.includes(
			'INSERT INTO organization_announcement_recipients',
		));

		expect(response.status).toBe(201);
		expect(recipientInsert?.query).toContain('SELECT ?, id FROM organization_members WHERE id = ? AND is_active = 1');
		expect(recipientInsert?.values[1]).toBe('87654321-4321-4321-4321-210987654321');
	});

	it('allows every member role to change its own password', async () => {
		const salt = '00112233445566778899aabbccddeeff';
		const passwordCredentials = {
			password_salt: salt,
			password_hash: await hashPassword('current-password-123', salt),
		};
		const { environment, getBatchCalls } = createEnvironment('Contributor', false, 'Developer', passwordCredentials);
		const response = await worker.fetch(memberRequest('/api/member/auth/password', 'POST', {
			current_password: 'current-password-123',
			new_password: 'replacement-password-456',
			confirm_password: 'replacement-password-456',
		}), environment);
		expect(response.status).toBe(200);
		expect(response.headers.get('Set-Cookie')).toContain('__Host-kyouroga_member_session=');
		expect(getBatchCalls()).toBe(1);
	});

	it('rejects password changes when confirmation does not match', async () => {
		const salt = '00112233445566778899aabbccddeeff';
		const passwordCredentials = {
			password_salt: salt,
			password_hash: await hashPassword('current-password-123', salt),
		};
		const { environment, getBatchCalls } = createEnvironment('Developer', false, 'Developer', passwordCredentials);
		const response = await worker.fetch(memberRequest('/api/member/auth/password', 'POST', {
			current_password: 'current-password-123',
			new_password: 'replacement-password-456',
			confirm_password: 'different-password-789',
		}), environment);
		expect(response.status).toBe(400);
		expect(getBatchCalls()).toBe(0);
	});

	// Inbox tests verify that idea access is separate from normal organization membership.
	it('blocks Contributors from ideas, conversations, and replies', async () => {
		const { environment, updates } = createEnvironment('Contributor');
		const ideasResponse = await worker.fetch(memberRequest('/api/member/ideas'), environment);
		const conversationResponse = await worker.fetch(memberRequest(`/api/member/ideas/${targetId}`), environment);
		const replyResponse = await worker.fetch(memberRequest(`/api/member/ideas/${targetId}/replies`, 'POST', { body: 'Reply' }), environment);
		expect(ideasResponse.status).toBe(403);
		expect(conversationResponse.status).toBe(403);
		expect(replyResponse.status).toBe(403);
		expect(updates).toHaveLength(0);
	});

	it('keeps idea access disabled for Contributors with Admin Staff permission', async () => {
		const { environment } = createEnvironment('Contributor', true);
		const response = await worker.fetch(memberRequest('/api/member/ideas'), environment);
		expect(response.status).toBe(403);
	});

	it('allows Developers and Collaborators to view ideas', async () => {
		for (const role of ['Developer', 'Collaborator']) {
			const { environment } = createEnvironment(role);
			const response = await worker.fetch(memberRequest('/api/member/ideas'), environment);
			expect(response.status).toBe(200);
		}
	});

	it('returns idea read state for the signed-in member', async () => {
		const { environment, preparedStatements } = createEnvironment('Developer');
		const response = await worker.fetch(memberRequest('/api/member/ideas'), environment);
		const result = await response.json() as { ideas: Array<{ id: string; is_read: boolean }> };
		const readStateQuery = preparedStatements.find((statement) =>
			statement.query.includes('LEFT JOIN organization_member_idea_reads'),
		);

		expect(response.status).toBe(200);
		expect(result.ideas).toContainEqual(expect.objectContaining({ id: targetId, is_read: false }));
		expect(readStateQuery?.values).toEqual(['87654321-4321-4321-4321-210987654321']);
	});

	it('marks an idea as read for the signed-in member', async () => {
		const { environment, updates } = createEnvironment('Developer');
		const response = await worker.fetch(memberRequest(`/api/member/ideas/${targetId}/read`, 'POST', {}), environment);
		const result = await response.json() as { message: string };

		expect(response.status).toBe(200);
		expect(result.message).toBe('Idea marked as read.');
		expect(updates).toHaveLength(1);
		expect(updates[0].query).toContain('INSERT INTO organization_member_idea_reads');
		expect(updates[0].query).toContain('ON CONFLICT(member_id, idea_id) DO NOTHING');
		expect(updates[0].values[0]).toBe('87654321-4321-4321-4321-210987654321');
		expect(updates[0].values[2]).toBe(targetId);
	});

	it('does not allow Contributors to mark ideas as read', async () => {
		const { environment, updates } = createEnvironment('Contributor');
		const response = await worker.fetch(memberRequest(`/api/member/ideas/${targetId}/read`, 'POST', {}), environment);

		expect(response.status).toBe(403);
		expect(updates).toHaveLength(0);
	});

	it('records an unsuccessful sign-in only on the sixth wrong password in the same minute', async () => {
		const salt = '00112233445566778899aabbccddeeff';
		const password_hash = await hashPassword('Correct-password-123!', salt);
		const { environment, batchStatements } = createEnvironment('Developer', false, 'Developer', {
			password_salt: salt,
			password_hash,
		});
		for (let attempt = 1; attempt <= 6; attempt += 1) {
			const response = await worker.fetch(new Request('https://kyouroga.example/api/member/auth/login', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Origin: 'https://kyouroga.example',
					'CF-Connecting-IP': '192.0.2.10',
					'User-Agent': 'Security test browser',
				},
				body: JSON.stringify({ email: 'member@example.org', password: 'Wrong-password-123!' }),
			}), environment);

			expect(response.status).toBe(401);
		}

		const eventStatements = batchStatements.filter((statement) =>
			statement.query.includes('INSERT INTO organization_member_security_events'),
		);
		expect(eventStatements).toHaveLength(6);
		expect(eventStatements.every((statement) => statement.query.includes('attempt_count = 6'))).toBe(true);
		expect(eventStatements[0].values[1]).toBe('87654321-4321-4321-4321-210987654321');
		expect(eventStatements[0].values[2]).toBe('Security test browser');
	});

	it('rejects a filled sign-in honeypot without looking up an account', async () => {
		const { environment, preparedStatements } = createEnvironment('Developer');
		const response = await worker.fetch(new Request('https://kyouroga.example/api/member/auth/login', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Origin: 'https://kyouroga.example',
				'CF-Connecting-IP': '192.0.2.10',
			},
			body: JSON.stringify({
				email: 'member@example.org',
				password: 'any-password',
				company_website: 'https://spam.example',
			}),
		}), environment);

		expect(response.status).toBe(401);
		expect(preparedStatements.some((statement) =>
			statement.query.includes('FROM organization_members WHERE email = ? COLLATE NOCASE'),
		)).toBe(false);
	});

	it('generates a temporary password and marks new member accounts for first-sign-in change', async () => {
		const { environment, updates } = createEnvironment('Lead Developer', true);
		const response = await worker.fetch(memberRequest('/api/member/management/members', 'POST', {
			name: 'New Member',
			email: 'new-member@example.org',
			role: 'Developer',
			is_admin_staff: false,
		}), environment);
		const result = await response.json() as { temporary_password: string };

		expect(response.status).toBe(201);
		expect(result.temporary_password).toMatch(/^[0-9a-f]{48}$/);
		expect(updates[0].query).toContain('password_reset_required');
		expect(updates[0].query).toContain('NULL, 1)');
	});

	it('resets another member password and revokes their sessions', async () => {
		const { environment, batchStatements } = createEnvironment('Lead Developer', true);
		const response = await worker.fetch(memberRequest(`/api/member/management/members/${targetId}/password-reset`, 'POST', {}), environment);
		const result = await response.json() as { temporary_password: string };

		expect(response.status).toBe(200);
		expect(result.temporary_password).toMatch(/^[0-9a-f]{48}$/);
		expect(batchStatements.some((statement) =>
			statement.query.includes('password_reset_required = 1'),
		)).toBe(true);
		expect(batchStatements.some((statement) =>
			statement.query.includes('DELETE FROM organization_member_sessions WHERE member_id = ?'),
		)).toBe(true);
		expect(batchStatements.some((statement) =>
			statement.query.includes('INSERT INTO organization_member_security_events')
				&& statement.values[2] === 'password_reset',
		)).toBe(true);
	});

	it('does not let a member reset their own password through member management', async () => {
		const { environment } = createEnvironment('Lead Developer', true);
		const response = await worker.fetch(memberRequest(
			'/api/member/management/members/87654321-4321-4321-4321-210987654321/password-reset',
			'POST',
			{},
		), environment);

		expect(response.status).toBe(403);
	});

	it('blocks normal workspace APIs until the member changes a temporary password', async () => {
		const { environment } = createEnvironment('Developer', false, 'Developer', undefined, undefined, targetId, true);
		const response = await worker.fetch(memberRequest('/api/member/ideas'), environment);

		expect(response.status).toBe(403);
		await expect(response.json()).resolves.toMatchObject({
			message: 'Set a new password before accessing the workspace.',
		});
	});

	it('allows a member to replace a temporary password and clears the reset requirement', async () => {
		const salt = '00112233445566778899aabbccddeeff';
		const password_hash = await hashPassword('temporary-password', salt);
		const { environment, batchStatements } = createEnvironment('Developer', false, 'Developer', {
			password_salt: salt,
			password_hash,
		}, undefined, targetId, true);
		const response = await worker.fetch(memberRequest('/api/member/auth/password', 'POST', {
			current_password: 'temporary-password',
			new_password: 'My-new-unique-password-123!',
			confirm_password: 'My-new-unique-password-123!',
		}), environment);

		expect(response.status).toBe(200);
		expect(batchStatements.some((statement) =>
			statement.query.includes('password_reset_required = 0'),
		)).toBe(true);
	});
});
