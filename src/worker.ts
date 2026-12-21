import { normalizeProfileLink } from './utils/profileLinks';

interface D1PreparedStatement {
	bind(...values: (string | null)[]): D1PreparedStatement;
	run(): Promise<{ meta?: { changes?: number } }>;
	first<T>(): Promise<T | null>;
	all<T>(): Promise<{ results: T[] }>;
}

interface D1Database {
	prepare(query: string): D1PreparedStatement;
	batch(statements: D1PreparedStatement[]): Promise<unknown[]>;
}

interface R2ObjectBody {
	body: ReadableStream<Uint8Array>;
	httpMetadata?: { contentType?: string };
	etag?: string;
	httpEtag?: string;
}

interface R2Bucket {
	get(key: string): Promise<R2ObjectBody | null>;
	put(key: string, value: ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
	delete(key: string): Promise<void>;
}

interface RateLimitBinding {
	limit(options: { key: string }): Promise<{ success: boolean }>;
}

interface WorkerEnvironment {
	ASSETS: { fetch(request: Request): Promise<Response> };
	IDEAS_DB: D1Database;
	PROFILE_IMAGES?: R2Bucket;
	MEMBER_LOGIN_LIMITER: RateLimitBinding;
	MEMBER_ACCOUNT_LOGIN_LIMITER: RateLimitBinding;
	MEMBER_REPLY_LIMITER: RateLimitBinding;
	RESEND_API_KEY: string;
	IDEAS_FROM_EMAIL: string;
	IDEA_REPLY_TO: string;
	DISCORD_CLIENT_ID?: string;
	DISCORD_CLIENT_SECRET?: string;
	LOCAL_EMAIL_PREVIEW?: string;
}

interface WorkerHandler {
	fetch(request: Request, env: WorkerEnvironment): Promise<Response>;
	scheduled?(controller: ScheduledController, env: WorkerEnvironment, context: WorkerExecutionContext): void;
}

interface ScheduledController {
	cron: string;
}

interface WorkerExecutionContext {
	waitUntil(promise: Promise<unknown>): void;
}

interface IdeaSubmission {
	name: string;
	email: string;
	title: string;
	description: string;
}

interface WorkspaceIdeaRecord extends IdeaSubmission {
	id: string;
	created_at: string;
	is_read?: boolean;
}

interface IdeaReplyRecord {
	id: string;
	developer_name: string;
	body: string;
	created_at: string;
	email_status: 'pending' | 'sent' | 'failed' | 'preview';
}

interface OrganizationMemberProfile {
	name: string;
	email: string;
	role: string;
	bio: string;
	profile_links: string[];
	public_note: string;
	avatar_source?: string;
	avatar_key?: string;
	discord_user_id?: string;
	discord_avatar_hash?: string;
	is_admin_staff: boolean;
	is_public: boolean;
}

interface OrganizationMemberAccount extends OrganizationMemberProfile {
	id: string;
	is_active?: number;
	password_salt?: string;
	password_hash?: string;
	password_reset_required: boolean;
}

interface StoredOrganizationMemberAccount extends Omit<OrganizationMemberAccount, 'profile_links' | 'is_admin_staff' | 'is_public' | 'password_reset_required'> {
	profile_links: string;
	is_admin_staff: number;
	is_public: number;
	password_reset_required: number;
}

interface StoredPublicOrganizationMember {
	id: string;
	name: string;
	role: string;
	bio: string;
	profile_links: string;
	public_note: string;
	avatar_source: string;
	avatar_key: string;
	discord_user_id: string;
	discord_avatar_hash: string;
	updated_at: string;
}

const ORGANIZATION_ROLES = ['Lead Developer', 'Developer', 'Collaborator', 'Contributor'] as const;
type OrganizationRole = typeof ORGANIZATION_ROLES[number];

// Email and session constants are kept together so security and timeout values are easy to review.
interface OutgoingEmail {
	to: string;
	subject: string;
	html: string;
	text: string;
	replyTo?: string;
}

type EmailDelivery = 'sent' | 'preview' | 'failed';

const MEMBER_SESSION_COOKIE = '__Host-kyouroga_member_session';
const LOCAL_MEMBER_SESSION_COOKIE = 'kyouroga_member_session';
const SESSION_DURATION_SECONDS = 24 * 60 * 60;
const PASSWORD_ITERATIONS = 210_000;

function jsonResponse(body: Record<string, unknown>, status: number): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
			'Cache-Control': 'no-store',
			'X-Content-Type-Options': 'nosniff',
			'Referrer-Policy': 'no-referrer',
		},
	});
}

function bytesToHex(bytes: Uint8Array): string {
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function generateTemporaryPassword(): string {
	return bytesToHex(crypto.getRandomValues(new Uint8Array(24)));
}

function hexToBytes(hexValue: string): Uint8Array<ArrayBuffer> {
	if (!/^(?:[0-9a-f]{2})+$/i.test(hexValue)) {
		throw new Error('Stored cryptographic value is invalid.');
	}
	const bytes = new Uint8Array(hexValue.length / 2);
	for (let index = 0; index < bytes.length; index += 1) {
		bytes[index] = Number.parseInt(hexValue.slice(index * 2, index * 2 + 2), 16);
	}
	return bytes;
}

function constantTimeEqual(left: string, right: string): boolean {
	let difference = left.length ^ right.length;
	const length = Math.max(left.length, right.length);
	for (let index = 0; index < length; index += 1) {
		difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
	}
	return difference === 0;
}

async function hashPassword(password: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
	const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
	const bits = await crypto.subtle.deriveBits({
		name: 'PBKDF2',
		salt,
		iterations: PASSWORD_ITERATIONS,
		hash: 'SHA-256',
	}, key, 256);
	return bytesToHex(new Uint8Array(bits));
}

async function sha256(text: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	return bytesToHex(new Uint8Array(digest));
}

function getUserAgent(request: Request): string {
	return (request.headers.get('User-Agent') || '').slice(0, 512);
}

function securityEventStatement(
	env: WorkerEnvironment,
	memberId: string,
	eventType: string,
	request: Request,
	createdAt = new Date().toISOString(),
): D1PreparedStatement {
	return env.IDEAS_DB.prepare(
		'INSERT INTO organization_member_security_events (id, member_id, event_type, user_agent, created_at) VALUES (?, ?, ?, ?, ?)',
	).bind(crypto.randomUUID(), memberId, eventType, getUserAgent(request), createdAt);
}

function getCookie(request: Request, name: string): string | null {
	const cookieHeader = request.headers.get('Cookie');
	if (!cookieHeader) {
		return null;
	}
	for (const cookie of cookieHeader.split(';')) {
		const separator = cookie.indexOf('=');
		if (separator >= 0 && cookie.slice(0, separator).trim() === name) {
			return cookie.slice(separator + 1).trim();
		}
	}
	return null;
}

function getMemberSessionCookieName(request: Request, env: WorkerEnvironment): string {
	return env.LOCAL_EMAIL_PREVIEW === 'true' && new URL(request.url).protocol === 'http:'
		? LOCAL_MEMBER_SESSION_COOKIE
		: MEMBER_SESSION_COOKIE;
}

function memberSessionCookie(request: Request, env: WorkerEnvironment, sessionToken: string, maxAge: number): string {
	const cookieName = getMemberSessionCookieName(request, env);
	const secureAttribute = cookieName === MEMBER_SESSION_COOKIE ? '; Secure' : '';
	return `${cookieName}=${sessionToken}; Path=/; HttpOnly${secureAttribute}; SameSite=Strict; Max-Age=${maxAge}`;
}

function hasSameOrigin(request: Request, env: WorkerEnvironment): boolean {
	const origin = request.headers.get('Origin');
	const requestUrl = new URL(request.url);
	if (origin === requestUrl.origin) {
		return true;
	}
	if (env.LOCAL_EMAIL_PREVIEW !== 'true') {
		return false;
	}
	const forwardedHost = request.headers.get('X-Forwarded-Host');
	if (!origin || !forwardedHost) {
		return false;
	}
	try {
		return origin === new URL(`${requestUrl.protocol}//${forwardedHost}`).origin;
	} catch {
		return false;
	}
}

// Limit request bodies before parsing so a large JSON payload cannot be processed without a bound.
async function readJsonBody(request: Request, maxBytes: number): Promise<unknown | null> {
	if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
		return null;
	}
	const contentLength = Number(request.headers.get('Content-Length') || 0);
	if (contentLength > maxBytes) {
		return null;
	}
	const body = await request.text();
	if (new TextEncoder().encode(body).length > maxBytes) {
		return null;
	}
	try {
		return JSON.parse(body);
	} catch {
		return null;
	}
}

function getClientIp(request: Request): string | null {
	return request.headers.get('CF-Connecting-IP');
}

async function checkRateLimit(binding: RateLimitBinding, key: string): Promise<boolean> {
	try {
		const rateLimitResponse = await binding.limit({ key });
		return rateLimitResponse.success;
	} catch (error) {
		console.error('A rate limiter failed.', error);
		throw error;
	}
}

// Session lookup is the shared gate for member API routes; it turns a cookie into a database member record.
async function getAuthenticatedMember(request: Request, env: WorkerEnvironment): Promise<OrganizationMemberAccount | null> {
	const token = getCookie(request, getMemberSessionCookieName(request, env));
	if (!token || !/^[0-9a-f]{64}$/i.test(token)) {
		return null;
	}
	const tokenHash = await sha256(token);
	const now = new Date().toISOString();
	const member = await env.IDEAS_DB.prepare(
		'SELECT m.id, m.name, m.email, m.role, m.bio, m.profile_links, m.public_note, m.avatar_source, m.avatar_key, m.discord_user_id, m.discord_avatar_hash, m.is_admin_staff, m.is_public, m.password_reset_required FROM organization_member_sessions s JOIN organization_members m ON m.id = s.member_id WHERE s.token_hash = ? AND s.expires_at > ? AND m.is_active = 1',
	).bind(tokenHash, now).first<StoredOrganizationMemberAccount>();
	return member ? {
		...member,
		profile_links: parseProfileLinks(member.profile_links),
		is_admin_staff: member.is_admin_staff === 1,
		is_public: member.is_public === 1,
		password_reset_required: member.password_reset_required === 1,
	} : null;
}

function isOrganizationMemberLogin(input: unknown): input is { email: string; password: string } {
	if (typeof input !== 'object' || input === null) {
		return false;
	}
	const credentials = input as Record<string, unknown>;
	return typeof credentials.email === 'string'
		&& credentials.email.length <= 254
		&& /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(credentials.email)
		&& typeof credentials.password === 'string'
		&& credentials.password.length >= 1
		&& credentials.password.length <= 128;
}

function hasFilledLoginHoneypot(input: unknown): boolean {
	return typeof input === 'object'
		&& input !== null
		&& 'company_website' in input
		&& typeof input.company_website === 'string'
		&& input.company_website.length > 0;
}

function apiMethodNotAllowed(): Response {
	return jsonResponse({ message: 'Method not allowed.' }, 405);
}

async function requireOrganizationMember(request: Request, env: WorkerEnvironment): Promise<OrganizationMemberAccount | Response> {
	try {
		const member = await getAuthenticatedMember(request, env);
		if (!member) {
			return jsonResponse({ message: 'Please sign in to continue.' }, 401);
		}
		if (member.password_reset_required) {
			const url = new URL(request.url);
			const isAllowedDuringPasswordReset = (url.pathname === '/api/member/profile' && request.method === 'GET')
				|| (url.pathname === '/api/member/auth/password' && request.method === 'POST')
				|| (url.pathname === '/api/member/auth/logout' && request.method === 'POST')
				|| (url.pathname === '/api/member/auth/session' && request.method === 'GET');
			if (!isAllowedDuringPasswordReset) {
				return jsonResponse({ message: 'Set a new password before accessing the workspace.' }, 403);
			}
		}
		return member;
	} catch (error) {
		console.error('Could not validate an organization member session.', error);
		return jsonResponse({ message: 'Sign-in is temporarily unavailable.' }, 503);
	}
}

function parseProfileLinks(value: string): string[] {
	const links: unknown = JSON.parse(value);
	if (!Array.isArray(links) || links.some((link) => typeof link !== 'string' && link !== null)) {
		throw new Error('Stored profile links are invalid.');
	}
	return links.filter((link): link is string => typeof link === 'string' && Boolean(link.trim())).slice(0, 4);
}

function normalizeProfileLinks(input: unknown): string[] | null {
	if (!Array.isArray(input) || input.length > 4 || input.some((link) => typeof link !== 'string')) {
		return null;
	}
	const links: string[] = [];
	for (const value of input) {
		const normalized = normalizeProfileLink(value);
		if (normalized === null) {
			return null;
		}
		if (normalized) {
			links.push(normalized);
		}
	}
	return links;
}

function isOrganizationMemberProfile(input: unknown): input is Record<string, unknown> & {
	bio: string;
	profile_links: unknown[];
	public_note: string;
} {
	if (typeof input !== 'object' || input === null) {
		return false;
	}
	const profile = input as Record<string, unknown>;
	const bio = typeof profile.bio === 'string' ? profile.bio.replace(/\s+/g, ' ').trim() : '';
	return bio.length > 0
		&& bio.length <= 250
		&& Array.isArray(profile.profile_links)
		&& typeof profile.public_note === 'string'
		&& profile.public_note.trim().length <= 60;
}

function isOrganizationRole(role: unknown): role is OrganizationRole {
	return typeof role === 'string' && ORGANIZATION_ROLES.some((candidate) => candidate === role);
}

// These checks are kept separate from the routes so role rules do not get duplicated everywhere.
function canManageOrganization(member: OrganizationMemberAccount): boolean {
	return member.role === 'Lead Developer' || member.is_admin_staff;
}

function canAccessIdeas(member: OrganizationMemberAccount): boolean {
	return member.role === 'Lead Developer' || member.role === 'Developer' || member.role === 'Collaborator';
}

function getDiscordAvatarUrl(userId: string, avatarHash: string): string {
	if (!avatarHash) {
		const defaultAvatarIndex = Number((BigInt(userId) >> 22n) % 6n);
		return `https://cdn.discordapp.com/embed/avatars/${defaultAvatarIndex}.png`;
	}
	const extension = avatarHash.startsWith('a_') ? 'gif' : 'png';
	return `https://cdn.discordapp.com/avatars/${encodeURIComponent(userId)}/${encodeURIComponent(avatarHash)}.${extension}?size=128`;
}

function getMemberAvatarUrl(member: Pick<OrganizationMemberAccount, 'id' | 'avatar_source' | 'avatar_key' | 'discord_user_id' | 'discord_avatar_hash'>): string | null {
	if (member.avatar_source === 'upload' && member.avatar_key) {
		return '/api/member/profile/avatar/uploaded';
	}
	if (member.avatar_source === 'discord' && member.discord_user_id) {
		return getDiscordAvatarUrl(member.discord_user_id, member.discord_avatar_hash || '');
	}
	return null;
}

async function getStoredAvatarResponse(env: WorkerEnvironment, key: string, cacheControl: string): Promise<Response> {
	if (!env.PROFILE_IMAGES) {
		return jsonResponse({ message: 'Profile picture storage is unavailable.' }, 503);
	}
	const object = await env.PROFILE_IMAGES.get(key);
	if (!object) {
		return jsonResponse({ message: 'Profile picture not found.' }, 404);
	}
	const headers = new Headers({
		'Cache-Control': cacheControl,
		'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream',
		'X-Content-Type-Options': 'nosniff',
		'Referrer-Policy': 'no-referrer',
	});
	if (object.httpEtag || object.etag) {
		headers.set('ETag', object.httpEtag || object.etag || '');
	}
	return new Response(object.body, { headers });
}

async function getPublicOrganizationMemberAvatar(env: WorkerEnvironment, memberId: string): Promise<Response> {
	if (!/^[0-9a-f-]{36}$/i.test(memberId)) {
		return jsonResponse({ message: 'Profile picture not found.' }, 404);
	}
	try {
		const member = await env.IDEAS_DB.prepare(
			'SELECT avatar_key FROM organization_members WHERE id = ? AND is_active = 1 AND is_public = 1 AND avatar_source = ?',
		).bind(memberId, 'upload').first<{ avatar_key: string }>();
		if (!member?.avatar_key) {
			return jsonResponse({ message: 'Profile picture not found.' }, 404);
		}
		return await getStoredAvatarResponse(env, member.avatar_key, 'public, max-age=0, must-revalidate');
	} catch (error) {
		console.error('Could not load a public organization member picture.', error);
		return jsonResponse({ message: 'Profile picture is unavailable right now.' }, 503);
	}
}

async function getOrganizationMemberUploadedAvatar(request: Request, env: WorkerEnvironment): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	if (!member.avatar_key) {
		return jsonResponse({ message: 'Profile picture not found.' }, 404);
	}
	try {
		return await getStoredAvatarResponse(env, member.avatar_key, 'private, no-store');
	} catch (error) {
		console.error('Could not load an organization member picture.', error);
		return jsonResponse({ message: 'Profile picture is unavailable right now.' }, 503);
	}
}

async function getPublicOrganizationMembers(env: WorkerEnvironment): Promise<Response> {
	try {
		const profileQuery = await env.IDEAS_DB.prepare(
			'SELECT id, name, role, bio, profile_links, public_note, avatar_source, avatar_key, discord_user_id, discord_avatar_hash, updated_at FROM organization_members WHERE is_active = 1 AND is_public = 1 ORDER BY CASE LOWER(role) WHEN \'lead developer\' THEN 0 WHEN \'developer\' THEN 1 WHEN \'collaborator\' THEN 2 WHEN \'contributor\' THEN 3 ELSE 4 END, name COLLATE NOCASE',
		).all<StoredPublicOrganizationMember>();
		return jsonResponse({ members: profileQuery.results.map((profile) => ({
			name: profile.name,
			role: profile.role,
			bio: profile.bio,
			profile_links: parseProfileLinks(profile.profile_links),
			public_note: profile.public_note,
			avatar_url: profile.avatar_source === 'upload' && profile.avatar_key
				? `/api/about/member-avatars/${encodeURIComponent(profile.id)}?v=${encodeURIComponent(profile.updated_at)}`
				: profile.avatar_source === 'discord' && profile.discord_user_id
					? getDiscordAvatarUrl(profile.discord_user_id, profile.discord_avatar_hash || '')
					: null,
		})) }, 200);
	} catch (error) {
		console.error('Could not load public organization member profiles.', error);
		return jsonResponse({ message: 'Member profiles are unavailable right now.' }, 503);
	}
}

async function getWorkspaceBlogAuthors(request: Request, env: WorkerEnvironment): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) return member;
	try {
		const result = await env.IDEAS_DB.prepare(
			'SELECT id, name, avatar_source, avatar_key, discord_user_id, discord_avatar_hash, updated_at, is_public FROM organization_members WHERE is_active = 1 ORDER BY name COLLATE NOCASE',
		).all<Record<string, unknown>>();
		return jsonResponse({ authors: result.results.map((author) => {
			const isCurrentMember = String(author.id) === member.id;
			const isPublic = author.is_public === 1;
			let avatarUrl: string | null = null;
			if (isCurrentMember) {
				avatarUrl = getMemberAvatarUrl({
					id: String(author.id),
					avatar_source: String(author.avatar_source || ''),
					avatar_key: typeof author.avatar_key === 'string' ? author.avatar_key : undefined,
					discord_user_id: typeof author.discord_user_id === 'string' ? author.discord_user_id : undefined,
					discord_avatar_hash: typeof author.discord_avatar_hash === 'string' ? author.discord_avatar_hash : undefined,
				});
			} else if (isPublic && author.avatar_source === 'upload' && author.avatar_key) {
				avatarUrl = `/api/about/member-avatars/${encodeURIComponent(String(author.id))}?v=${encodeURIComponent(String(author.updated_at || ''))}`;
			} else if (isPublic && author.avatar_source === 'discord' && author.discord_user_id) {
				avatarUrl = getDiscordAvatarUrl(String(author.discord_user_id), String(author.discord_avatar_hash || ''));
			}
			return { name: String(author.name || ''), avatar_url: avatarUrl };
		}) }, 200);
	} catch (error) {
		console.error('Could not load blog author suggestions.', error);
		return jsonResponse({ message: 'Blog authors are unavailable right now.' }, 503);
	}
}

async function loginOrganizationMember(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The sign-in request could not be accepted.' }, 403);
	}
	const ip = getClientIp(request);
	if (!ip) {
		return jsonResponse({ message: 'Sign-in is temporarily unavailable.' }, 503);
	}
	let allowed: boolean;
	try {
		allowed = await checkRateLimit(env.MEMBER_LOGIN_LIMITER, ip);
	} catch {
		return jsonResponse({ message: 'Sign-in is temporarily unavailable.' }, 503);
	}
	if (!allowed) {
		return jsonResponse({ message: 'Too many sign-in attempts. Please wait a minute and try again.' }, 429);
	}
	const loginRequest = await readJsonBody(request, 2048);
	if (hasFilledLoginHoneypot(loginRequest)) {
		return jsonResponse({ message: 'Email or password is incorrect.' }, 401);
	}
	if (!isOrganizationMemberLogin(loginRequest)) {
		return jsonResponse({ message: 'Enter a valid email address and password.' }, 400);
	}
	const email = loginRequest.email.trim().toLowerCase();
	let accountAllowed: boolean;
	try {
		accountAllowed = await checkRateLimit(env.MEMBER_ACCOUNT_LOGIN_LIMITER, email);
	} catch {
		return jsonResponse({ message: 'Sign-in is temporarily unavailable.' }, 503);
	}
	if (!accountAllowed) {
		return jsonResponse({ message: 'Too many sign-in attempts for this account. Please wait a minute and try again.' }, 429);
	}

	let member: StoredOrganizationMemberAccount | null;
	try {
		member = await env.IDEAS_DB.prepare(
			'SELECT id, name, email, role, bio, profile_links, public_note, is_admin_staff, is_public, password_salt, password_hash, password_reset_required FROM organization_members WHERE email = ? COLLATE NOCASE AND is_active = 1',
		).bind(email).first<StoredOrganizationMemberAccount>();
	} catch (error) {
		console.error('Could not look up an organization member account.', error);
		return jsonResponse({ message: 'Sign-in is temporarily unavailable.' }, 503);
	}

	let passwordMatches = false;
	try {
		const salt = member?.password_salt ? hexToBytes(member.password_salt) : new Uint8Array(16);
		const expectedHash = member?.password_hash ?? '0'.repeat(64);
		const actualHash = await hashPassword(loginRequest.password, salt);
		passwordMatches = Boolean(member?.password_salt && member.password_hash)
			&& constantTimeEqual(actualHash, expectedHash);
	} catch (error) {
		console.error('Could not verify organization member credentials.', error);
		return jsonResponse({ message: 'Sign-in is temporarily unavailable.' }, 503);
	}
	if (!member || !passwordMatches) {
		if (member) {
			try {
				const failedAt = new Date();
				const minuteWindow = String(Math.floor(failedAt.getTime() / 60_000));
				await env.IDEAS_DB.batch([
					env.IDEAS_DB.prepare(
						`INSERT INTO organization_member_login_failures (member_id, window_start, attempt_count)
						VALUES (?, ?, 1)
						ON CONFLICT(member_id) DO UPDATE SET
							window_start = excluded.window_start,
							attempt_count = CASE
								WHEN organization_member_login_failures.window_start = excluded.window_start
								THEN organization_member_login_failures.attempt_count + 1
								ELSE 1
							END`,
					).bind(member.id, minuteWindow),
					env.IDEAS_DB.prepare(
						`INSERT INTO organization_member_security_events (id, member_id, event_type, user_agent, created_at)
						SELECT ?, ?, 'login_failed', ?, ?
						FROM organization_member_login_failures
						WHERE member_id = ? AND window_start = ? AND attempt_count = 6`,
					).bind(crypto.randomUUID(), member.id, getUserAgent(request), failedAt.toISOString(), member.id, minuteWindow),
				]);
			} catch (error) {
				console.error('Could not record an unsuccessful organization member sign-in.', error);
			}
		}
		return jsonResponse({ message: 'Email or password is incorrect.' }, 401);
	}

	const token = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
	const tokenHash = await sha256(token);
	const createdAt = new Date();
	const expiresAt = new Date(createdAt.getTime() + SESSION_DURATION_SECONDS * 1000).toISOString();
	try {
		await env.IDEAS_DB.prepare('DELETE FROM organization_member_sessions WHERE expires_at <= ?')
			.bind(createdAt.toISOString()).run();
		await env.IDEAS_DB.batch([
			env.IDEAS_DB.prepare(
				'INSERT INTO organization_member_sessions (token_hash, member_id, created_at, expires_at, user_agent, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)',
			).bind(tokenHash, member.id, createdAt.toISOString(), expiresAt, getUserAgent(request), createdAt.toISOString()),
			securityEventStatement(env, member.id, 'signed_in', request, createdAt.toISOString()),
			env.IDEAS_DB.prepare(
				'DELETE FROM organization_member_login_failures WHERE member_id = ?',
			).bind(member.id),
			env.IDEAS_DB.prepare(
				'DELETE FROM organization_member_security_events WHERE created_at <= ?',
			).bind(new Date(createdAt.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString()),
		]);
	} catch (error) {
		console.error('Could not create an organization member session.', error);
		return jsonResponse({ message: 'Sign-in is temporarily unavailable.' }, 503);
	}
	const response = jsonResponse({
		message: 'Signed in.',
		password_reset_required: member.password_reset_required === 1,
	}, 200);
	response.headers.set('Set-Cookie', memberSessionCookie(request, env, token, SESSION_DURATION_SECONDS));
	return response;
}

async function logoutOrganizationMember(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The sign-out request could not be accepted.' }, 403);
	}
	const token = getCookie(request, getMemberSessionCookieName(request, env));
	if (token && /^[0-9a-f]{64}$/i.test(token)) {
		try {
			await env.IDEAS_DB.prepare('DELETE FROM organization_member_sessions WHERE token_hash = ?')
				.bind(await sha256(token)).run();
		} catch (error) {
			console.error('Could not revoke an organization member session.', error);
			return jsonResponse({ message: 'Could not sign out. Please try again.' }, 503);
		}
	}
	const response = jsonResponse({ message: 'Signed out.' }, 200);
	response.headers.set('Set-Cookie', memberSessionCookie(request, env, '', 0));
	return response;
}

async function refreshOrganizationMemberSession(request: Request, env: WorkerEnvironment): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	const token = getCookie(request, getMemberSessionCookieName(request, env));
	if (!token || !/^[0-9a-f]{64}$/i.test(token)) {
		return jsonResponse({ message: 'Please sign in to continue.' }, 401);
	}
	const now = new Date();
	const expiresAt = new Date(now.getTime() + SESSION_DURATION_SECONDS * 1000).toISOString();
	try {
		await env.IDEAS_DB.prepare(
			'UPDATE organization_member_sessions SET expires_at = ?, last_seen_at = ? WHERE token_hash = ? AND expires_at > ?',
		).bind(expiresAt, now.toISOString(), await sha256(token), now.toISOString()).run();
		const response = jsonResponse({
			member: {
				id: member.id,
				name: member.name,
				email: member.email,
				password_reset_required: member.password_reset_required,
			},
		}, 200);
		response.headers.set('Set-Cookie', memberSessionCookie(request, env, token, SESSION_DURATION_SECONDS));
		return response;
	} catch (error) {
		console.error('Could not refresh an organization member session.', error);
		return jsonResponse({ message: 'Your session could not be refreshed right now.' }, 503);
	}
}

async function changeOrganizationMemberPassword(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The password could not be changed.' }, 403);
	}
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	const input = await readJsonBody(request, 2048);
	if (typeof input !== 'object' || input === null) {
		return jsonResponse({ message: 'Enter your current password and a new password.' }, 400);
	}
	const values = input as Record<string, unknown>;
	if (typeof values.new_password === 'string'
		&& typeof values.confirm_password === 'string'
		&& values.new_password !== values.confirm_password) {
		return jsonResponse({ message: 'New password and confirmation do not match.' }, 400);
	}
	if (typeof values.current_password !== 'string'
		|| values.current_password.length < 1
		|| values.current_password.length > 128
		|| typeof values.new_password !== 'string'
		|| values.new_password.length < 14
		|| values.new_password.length > 128
		|| typeof values.confirm_password !== 'string') {
		return jsonResponse({ message: 'New passwords must be between 14 and 128 characters.' }, 400);
	}
	try {
		const credentials = await env.IDEAS_DB.prepare(
			'SELECT password_salt, password_hash FROM organization_members WHERE id = ? AND is_active = 1',
		).bind(member.id).first<{ password_salt: string; password_hash: string }>();
		if (!credentials) {
			return jsonResponse({ message: 'This account is unavailable.' }, 401);
		}
		const currentHash = await hashPassword(values.current_password, hexToBytes(credentials.password_salt));
		if (!constantTimeEqual(currentHash, credentials.password_hash)) {
			return jsonResponse({ message: 'Your current password is incorrect.' }, 400);
		}
		const salt = crypto.getRandomValues(new Uint8Array(16));
		const passwordHash = await hashPassword(values.new_password, salt);
		const sessionToken = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
		const sessionHash = await sha256(sessionToken);
		const createdAt = new Date();
		const expiresAt = new Date(createdAt.getTime() + SESSION_DURATION_SECONDS * 1000).toISOString();
		await env.IDEAS_DB.batch([
			env.IDEAS_DB.prepare(
				'UPDATE organization_members SET password_salt = ?, password_hash = ?, password_changed_at = ?, password_reset_required = 0, updated_at = ? WHERE id = ?',
			).bind(bytesToHex(salt), passwordHash, createdAt.toISOString(), createdAt.toISOString(), member.id),
			env.IDEAS_DB.prepare(
				'DELETE FROM organization_member_sessions WHERE member_id = ?',
			).bind(member.id),
			env.IDEAS_DB.prepare(
				'INSERT INTO organization_member_sessions (token_hash, member_id, created_at, expires_at, user_agent, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)',
			).bind(sessionHash, member.id, createdAt.toISOString(), expiresAt, getUserAgent(request), createdAt.toISOString()),
			securityEventStatement(env, member.id, 'password_changed', request, createdAt.toISOString()),
		]);
		const response = jsonResponse({ message: 'Your password has been changed.', password_reset_required: false }, 200);
		response.headers.set('Set-Cookie', memberSessionCookie(request, env, sessionToken, SESSION_DURATION_SECONDS));
		return response;
	} catch (error) {
		console.error('Could not change an organization member password.', error);
		return jsonResponse({ message: 'Your password could not be changed right now.' }, 503);
	}
}

async function getOrganizationMemberSecurity(request: Request, env: WorkerEnvironment): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	const token = getCookie(request, getMemberSessionCookieName(request, env));
	if (!token || !/^[0-9a-f]{64}$/i.test(token)) {
		return jsonResponse({ message: 'Please sign in to continue.' }, 401);
	}
	try {
		const now = new Date().toISOString();
		await env.IDEAS_DB.prepare('DELETE FROM organization_member_sessions WHERE expires_at <= ?')
			.bind(now).run();
		const sessions = await env.IDEAS_DB.prepare(
			'SELECT token_hash, user_agent, created_at, last_seen_at, expires_at FROM organization_member_sessions WHERE member_id = ? AND expires_at > ? ORDER BY last_seen_at DESC LIMIT 20',
		).bind(member.id, now).all<{
			token_hash: string;
			user_agent: string;
			created_at: string;
			last_seen_at: string;
			expires_at: string;
		}>();
		const events = await env.IDEAS_DB.prepare(
			'SELECT event_type, user_agent, created_at FROM organization_member_security_events WHERE member_id = ? AND created_at > ? ORDER BY created_at DESC LIMIT 20',
		).bind(member.id, new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()).all<{
			event_type: string;
			user_agent: string;
			created_at: string;
		}>();
		const account = await env.IDEAS_DB.prepare(
			'SELECT password_changed_at FROM organization_members WHERE id = ? AND is_active = 1',
		).bind(member.id).first<{ password_changed_at: string | null }>();
		const currentTokenHash = await sha256(token);
		return jsonResponse({
			password_changed_at: account?.password_changed_at ?? null,
			active_sessions: sessions.results.map((session) => ({
				current: constantTimeEqual(session.token_hash, currentTokenHash),
				user_agent: session.user_agent,
				created_at: session.created_at,
				last_seen_at: session.last_seen_at,
				expires_at: session.expires_at,
			})),
			events: events.results,
		}, 200);
	} catch (error) {
		console.error('Could not load organization member security settings.', error);
		return jsonResponse({ message: 'Security settings are unavailable right now.' }, 503);
	}
}

async function revokeOtherOrganizationMemberSessions(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The session request could not be accepted.' }, 403);
	}
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	const token = getCookie(request, getMemberSessionCookieName(request, env));
	if (!token || !/^[0-9a-f]{64}$/i.test(token)) {
		return jsonResponse({ message: 'Please sign in to continue.' }, 401);
	}
	try {
		await env.IDEAS_DB.batch([
			env.IDEAS_DB.prepare(
				'DELETE FROM organization_member_sessions WHERE member_id = ? AND token_hash != ?',
			).bind(member.id, await sha256(token)),
			securityEventStatement(env, member.id, 'sessions_revoked', request),
		]);
		return jsonResponse({ message: 'Other sessions have been signed out.' }, 200);
	} catch (error) {
		console.error('Could not revoke other organization member sessions.', error);
		return jsonResponse({ message: 'Other sessions could not be signed out right now.' }, 503);
	}
}

async function revokeAllOrganizationMemberSessions(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The session request could not be accepted.' }, 403);
	}
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	try {
		await env.IDEAS_DB.batch([
			env.IDEAS_DB.prepare('DELETE FROM organization_member_sessions WHERE member_id = ?').bind(member.id),
			securityEventStatement(env, member.id, 'sessions_revoked', request),
		]);
		const response = jsonResponse({ message: 'All sessions have been signed out. Sign in again to continue.' }, 200);
		response.headers.set('Set-Cookie', memberSessionCookie(request, env, '', 0));
		return response;
	} catch (error) {
		console.error('Could not revoke organization member sessions.', error);
		return jsonResponse({ message: 'Sessions could not be signed out right now.' }, 503);
	}
}

async function getOrganizationMemberProfile(request: Request, env: WorkerEnvironment): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	return jsonResponse({
		profile: {
			id: member.id,
			name: member.name,
			email: member.email,
			role: member.role,
			bio: member.bio,
			profile_links: member.profile_links,
			public_note: member.public_note,
			avatar_url: getMemberAvatarUrl(member),
			discord_avatar_url: member.discord_user_id
				? getDiscordAvatarUrl(member.discord_user_id, member.discord_avatar_hash || '')
				: null,
			avatar_source: member.avatar_source || '',
			has_uploaded_avatar: Boolean(member.avatar_key),
			discord_connected: Boolean(member.discord_user_id),
			has_discord_avatar: Boolean(member.discord_user_id),
			is_admin_staff: member.is_admin_staff,
			is_public: member.is_public,
			password_reset_required: member.password_reset_required,
		},
	}, 200);
}

function profileSettingsRedirect(request: Request, avatarStatus: string): Response {
	const destination = new URL('/workspace/settings', new URL(request.url).origin);
	destination.searchParams.set('avatar', avatarStatus);
	return new Response(null, {
		status: 303,
		headers: {
			'Location': destination.toString(),
			'Cache-Control': 'no-store',
			'Referrer-Policy': 'no-referrer',
		},
	});
}

function getDiscordRedirectUri(request: Request): string {
	return new URL('/api/member/profile/discord/callback', new URL(request.url).origin).toString();
}

async function beginDiscordConnection(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The Discord connection could not be started.' }, 403);
	}
	if (!env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) {
		return jsonResponse({ message: 'Discord connection is not configured yet.' }, 503);
	}
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	const state = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
	const stateHash = await sha256(state);
	const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
	try {
		await env.IDEAS_DB.prepare(
			'DELETE FROM organization_member_oauth_states WHERE expires_at <= ?',
		).bind(new Date().toISOString()).run();
		await env.IDEAS_DB.prepare(
			'INSERT INTO organization_member_oauth_states (state_hash, member_id, expires_at) VALUES (?, ?, ?)',
		).bind(stateHash, member.id, expiresAt).run();
		const authorizationUrl = new URL('https://discord.com/oauth2/authorize');
		authorizationUrl.searchParams.set('client_id', env.DISCORD_CLIENT_ID);
		authorizationUrl.searchParams.set('response_type', 'code');
		authorizationUrl.searchParams.set('scope', 'identify');
		authorizationUrl.searchParams.set('state', state);
		authorizationUrl.searchParams.set('redirect_uri', getDiscordRedirectUri(request));
		return jsonResponse({ authorization_url: authorizationUrl.toString() }, 200);
	} catch (error) {
		console.error('Could not create a Discord authorization request.', error);
		return jsonResponse({ message: 'Discord connection could not be started right now.' }, 503);
	}
}

async function completeDiscordConnection(request: Request, env: WorkerEnvironment, url: URL): Promise<Response> {
	const state = url.searchParams.get('state') || '';
	if (!/^[0-9a-f]{64}$/i.test(state)) {
		return profileSettingsRedirect(request, 'error');
	}
	let stateRecord: { member_id: string } | null;
	try {
		stateRecord = await env.IDEAS_DB.prepare(
			'DELETE FROM organization_member_oauth_states WHERE state_hash = ? AND expires_at > ? RETURNING member_id',
		).bind(await sha256(state), new Date().toISOString()).first<{ member_id: string }>();
	} catch (error) {
		console.error('Could not validate a Discord authorization response.', error);
		return profileSettingsRedirect(request, 'error');
	}
	if (!stateRecord) {
		return profileSettingsRedirect(request, 'error');
	}
	if (url.searchParams.has('error')) {
		return profileSettingsRedirect(request, 'canceled');
	}
	const code = url.searchParams.get('code') || '';
	if (!code || code.length > 2048 || !env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) {
		return profileSettingsRedirect(request, 'error');
	}
	try {
		const redirectUri = getDiscordRedirectUri(request);
		const tokenResponse = await fetch('https://discord.com/api/oauth2/token', {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({
				client_id: env.DISCORD_CLIENT_ID,
				client_secret: env.DISCORD_CLIENT_SECRET,
				grant_type: 'authorization_code',
				code,
				redirect_uri: redirectUri,
			}),
		});
		if (!tokenResponse.ok) {
			console.error('Discord rejected an organization member OAuth token exchange.', tokenResponse.status);
			return profileSettingsRedirect(request, 'error');
		}
		const tokenResult = await tokenResponse.json() as { access_token?: unknown; token_type?: unknown };
		if (typeof tokenResult.access_token !== 'string'
			|| tokenResult.access_token.length > 4096
			|| typeof tokenResult.token_type !== 'string'
			|| tokenResult.token_type.toLowerCase() !== 'bearer') {
			return profileSettingsRedirect(request, 'error');
		}
		const userResponse = await fetch('https://discord.com/api/users/@me', {
			headers: {
				Authorization: `Bearer ${tokenResult.access_token}`,
				'User-Agent': 'Kyouroga Website (https://kyouroga.org)',
			},
		});
		if (!userResponse.ok) {
			console.error('Discord rejected an organization member identity request.', userResponse.status);
			return profileSettingsRedirect(request, 'error');
		}
		const discordUser = await userResponse.json() as { id?: unknown; avatar?: unknown };
		if (typeof discordUser.id !== 'string'
			|| !/^\d{17,20}$/.test(discordUser.id)
			|| (discordUser.avatar !== null
				&& (typeof discordUser.avatar !== 'string' || !/^[a-zA-Z0-9_]{1,128}$/.test(discordUser.avatar)))) {
			return profileSettingsRedirect(request, 'error');
		}
		const avatarHash = typeof discordUser.avatar === 'string' ? discordUser.avatar : '';
		const update = await env.IDEAS_DB.prepare(
			'UPDATE organization_members SET discord_user_id = ?, discord_avatar_hash = ? WHERE id = ? AND is_active = 1',
		).bind(
			discordUser.id,
			avatarHash,
			stateRecord.member_id,
		).run();
		if (update.meta?.changes === 0) {
			return profileSettingsRedirect(request, 'error');
		}
		return profileSettingsRedirect(request, 'connected');
	} catch (error) {
		console.error('Could not complete a Discord connection for an organization member.', error);
		return profileSettingsRedirect(request, 'error');
	}
}

function getAvatarContentType(bytes: Uint8Array): string | null {
	if (bytes.length >= 8
		&& bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
		&& bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) {
		return 'image/png';
	}
	if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
		return 'image/jpeg';
	}
	if (bytes.length >= 12
		&& String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF'
		&& String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') {
		return 'image/webp';
	}
	return null;
}

async function uploadOrganizationMemberAvatar(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The profile picture could not be uploaded.' }, 403);
	}
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	if (!env.PROFILE_IMAGES) {
		return jsonResponse({ message: 'Profile picture storage is unavailable.' }, 503);
	}
	const maxBytes = 2 * 1024 * 1024;
	if (Number(request.headers.get('Content-Length') || 0) > maxBytes) {
		return jsonResponse({ message: 'Choose an image smaller than 2 MiB.' }, 413);
	}
	try {
		const reader = request.body?.getReader();
		if (!reader) {
			return jsonResponse({ message: 'Choose a PNG, JPEG, or WebP image.' }, 400);
		}
		const chunks: Uint8Array[] = [];
		let totalBytes = 0;
		while (true) {
			const chunk = await reader.read();
			if (chunk.done) break;
			totalBytes += chunk.value.byteLength;
			if (totalBytes > maxBytes) {
				await reader.cancel();
				return jsonResponse({ message: 'Choose an image smaller than 2 MiB.' }, 413);
			}
			chunks.push(chunk.value);
		}
		if (totalBytes === 0) {
			return jsonResponse({ message: 'Choose a PNG, JPEG, or WebP image.' }, 400);
		}
		const buffer = new ArrayBuffer(totalBytes);
		const bytes = new Uint8Array(buffer);
		let offset = 0;
		for (const chunk of chunks) {
			bytes.set(chunk, offset);
			offset += chunk.byteLength;
		}
		const detectedType = getAvatarContentType(bytes);
		const requestedType = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
		if (!detectedType || detectedType !== requestedType) {
			return jsonResponse({ message: 'Upload a valid PNG, JPEG, or WebP image.' }, 400);
		}
		const key = `member-avatars/${member.id}/pending/${crypto.randomUUID()}`;
		await env.PROFILE_IMAGES.put(key, buffer, { httpMetadata: { contentType: detectedType } });
		return jsonResponse({
			message: 'Profile picture is ready to save.',
			avatar_upload_key: key,
		}, 200);
	} catch (error) {
		console.error('Could not upload an organization member picture.', error);
		return jsonResponse({ message: 'Profile picture could not be uploaded right now.' }, 503);
	}
}

function getBlogImageContentType(bytes: Uint8Array): string | null {
	if (bytes.length >= 8
		&& bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
		&& bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) {
		return 'image/png';
	}
	if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
		return 'image/jpeg';
	}
	if (bytes.length >= 12
		&& String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF'
		&& String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') {
		return 'image/webp';
	}
	if (bytes.length >= 6) {
		const signature = String.fromCharCode(...bytes.slice(0, 6));
		if (signature === 'GIF87a' || signature === 'GIF89a') return 'image/gif';
	}
	return null;
}

async function uploadWorkspaceBlogImage(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The blog image could not be uploaded.' }, 403);
	}
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) return member;
	if (!canCreateBlogPost(member)) return jsonResponse({ message: 'You do not have permission to upload blog images.' }, 403);
	if (!env.PROFILE_IMAGES) return jsonResponse({ message: 'Blog image storage is unavailable.' }, 503);
	const maxBytes = 5 * 1024 * 1024;
	if (Number(request.headers.get('Content-Length') || 0) > maxBytes) {
		return jsonResponse({ message: 'Choose an image smaller than 5 MiB.' }, 413);
	}
	try {
		const reader = request.body?.getReader();
		if (!reader) return jsonResponse({ message: 'Choose a PNG, JPEG, WebP, or GIF image.' }, 400);
		const chunks: Uint8Array[] = [];
		let totalBytes = 0;
		while (true) {
			const chunk = await reader.read();
			if (chunk.done) break;
			totalBytes += chunk.value.byteLength;
			if (totalBytes > maxBytes) {
				await reader.cancel();
				return jsonResponse({ message: 'Choose an image smaller than 5 MiB.' }, 413);
			}
			chunks.push(chunk.value);
		}
		if (!totalBytes) return jsonResponse({ message: 'Choose a PNG, JPEG, WebP, or GIF image.' }, 400);
		const buffer = new ArrayBuffer(totalBytes);
		const bytes = new Uint8Array(buffer);
		let offset = 0;
		for (const chunk of chunks) {
			bytes.set(chunk, offset);
			offset += chunk.byteLength;
		}
		const detectedType = getBlogImageContentType(bytes);
		const requestedType = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
		if (!detectedType || detectedType !== requestedType) {
			return jsonResponse({ message: 'Upload a valid PNG, JPEG, WebP, or GIF image.' }, 400);
		}
		const key = `blog-images/${crypto.randomUUID()}`;
		await env.PROFILE_IMAGES.put(key, buffer, { httpMetadata: { contentType: detectedType } });
		return jsonResponse({ url: `/api/blog/images/${key.slice('blog-images/'.length)}` }, 201);
	} catch (error) {
		console.error('Could not upload a workspace blog image.', error);
		return jsonResponse({ message: 'The blog image could not be uploaded right now.' }, 503);
	}
}

async function getPublicBlogImage(env: WorkerEnvironment, imageId: string): Promise<Response> {
	if (!env.PROFILE_IMAGES) return jsonResponse({ message: 'Blog image storage is unavailable.' }, 503);
	try {
		const image = await env.PROFILE_IMAGES.get(`blog-images/${imageId}`);
		if (!image) return jsonResponse({ message: 'Blog image not found.' }, 404);
		const headers = new Headers({
			'Cache-Control': 'public, max-age=31536000, immutable',
			'Content-Type': image.httpMetadata?.contentType || 'application/octet-stream',
			'X-Content-Type-Options': 'nosniff',
			'Referrer-Policy': 'no-referrer',
		});
		if (image.httpEtag || image.etag) headers.set('ETag', image.httpEtag || image.etag || '');
		return new Response(image.body, { headers });
	} catch (error) {
		console.error('Could not load a blog image.', error);
		return jsonResponse({ message: 'The blog image is unavailable right now.' }, 503);
	}
}

async function updateOrganizationMemberAvatar(request: Request, env: WorkerEnvironment, action: 'use-upload' | 'use-discord' | 'remove-upload' | 'disconnect-discord'): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The profile picture could not be updated.' }, 403);
	}
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	if (action === 'use-upload' && !member.avatar_key) {
		return jsonResponse({ message: 'Upload a profile picture before selecting it.' }, 400);
	}
	if (action === 'use-discord' && !member.discord_user_id) {
		return jsonResponse({ message: 'Connect a Discord account with a profile picture first.' }, 400);
	}
	if (action === 'disconnect-discord' && !member.discord_user_id) {
		return jsonResponse({ message: 'No Discord account is connected.' }, 400);
	}
	const newSource = action === 'use-upload'
		? 'upload'
		: action === 'use-discord'
			? 'discord'
			: action === 'disconnect-discord'
				? member.avatar_source === 'discord' ? '' : member.avatar_source || ''
				: member.avatar_source === 'upload'
					? member.discord_user_id ? 'discord' : ''
					: member.avatar_source || '';
	try {
		if (action === 'disconnect-discord') {
			await env.IDEAS_DB.prepare(
				'UPDATE organization_members SET discord_user_id = ?, discord_avatar_hash = ?, avatar_source = ?, updated_at = ? WHERE id = ? AND is_active = 1',
			).bind('', '', newSource, new Date().toISOString(), member.id).run();
		} else if (action === 'remove-upload') {
			await env.IDEAS_DB.prepare(
				'UPDATE organization_members SET avatar_key = ?, avatar_source = ?, updated_at = ? WHERE id = ? AND is_active = 1',
			).bind('', newSource, new Date().toISOString(), member.id).run();
			if (member.avatar_key && env.PROFILE_IMAGES) {
				await env.PROFILE_IMAGES.delete(member.avatar_key);
			}
		} else {
			await env.IDEAS_DB.prepare(
				'UPDATE organization_members SET avatar_source = ?, updated_at = ? WHERE id = ? AND is_active = 1',
			).bind(newSource, new Date().toISOString(), member.id).run();
		}
		return jsonResponse({ message: 'Profile picture settings updated.' }, 200);
	} catch (error) {
		console.error('Could not update organization member picture settings.', error);
		return jsonResponse({ message: 'Profile picture settings could not be updated right now.' }, 503);
	}
}

async function updateOrganizationMemberProfile(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The profile could not be updated.' }, 403);
	}
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	const profileInput = await readJsonBody(request, 7000);
	if (!isOrganizationMemberProfile(profileInput)) {
		return jsonResponse({ message: 'Check the required fields, character limits, and up to four valid profile links.' }, 400);
	}
	const profileLinks = normalizeProfileLinks(profileInput.profile_links);
	if (!profileLinks) {
		return jsonResponse({ message: 'Enter up to four valid profile links. Links must use https://.' }, 400);
	}
	const avatarSource = profileInput.avatar_source === undefined
		? member.avatar_source || ''
		: profileInput.avatar_source;
	const removeUploadedAvatar = profileInput.remove_uploaded_avatar === true;
	const stagedAvatarKey = profileInput.avatar_upload_key;
	if (profileInput.remove_uploaded_avatar !== undefined && typeof profileInput.remove_uploaded_avatar !== 'boolean') {
		return jsonResponse({ message: 'Choose a valid profile picture option.' }, 400);
	}
	if (avatarSource !== '' && avatarSource !== 'upload' && avatarSource !== 'discord') {
		return jsonResponse({ message: 'Choose a valid profile picture option.' }, 400);
	}
	if (stagedAvatarKey !== undefined
		&& (typeof stagedAvatarKey !== 'string'
			|| !new RegExp(`^member-avatars/${member.id}/pending/[0-9a-f-]{36}$`, 'i').test(stagedAvatarKey))) {
		return jsonResponse({ message: 'The selected profile picture could not be saved.' }, 400);
	}
	if (removeUploadedAvatar && stagedAvatarKey !== undefined) {
		return jsonResponse({ message: 'Choose an image or remove the current one, not both.' }, 400);
	}
	const nextAvatarKey = stagedAvatarKey || (removeUploadedAvatar ? '' : member.avatar_key || '');
	if (avatarSource === 'upload' && !nextAvatarKey) {
		return jsonResponse({ message: 'Choose an uploaded image before saving it.' }, 400);
	}
	if (avatarSource === 'discord' && !member.discord_user_id) {
		return jsonResponse({ message: 'Connect Discord before saving its profile picture.' }, 400);
	}
	if (stagedAvatarKey && !env.PROFILE_IMAGES) {
		return jsonResponse({ message: 'Profile picture storage is unavailable.' }, 503);
	}
	if (stagedAvatarKey) {
		try {
			if (!await env.PROFILE_IMAGES?.get(stagedAvatarKey)) {
				return jsonResponse({ message: 'The selected profile picture has expired. Choose it again.' }, 400);
			}
		} catch (error) {
			console.error('Could not verify a staged organization member picture.', error);
			return jsonResponse({ message: 'The selected profile picture could not be verified right now.' }, 503);
		}
	}
	const profile = {
		name: member.name,
		role: member.role,
		bio: profileInput.bio.replace(/\s+/g, ' ').trim(),
		profile_links: profileLinks,
		public_note: profileInput.public_note.trim(),
	};
	try {
		await env.IDEAS_DB.prepare(
			'UPDATE organization_members SET bio = ?, profile_links = ?, public_note = ?, avatar_key = ?, avatar_source = ?, updated_at = ? WHERE id = ? AND is_active = 1',
		).bind(
			profile.bio,
			JSON.stringify(profile.profile_links),
			profile.public_note,
			nextAvatarKey,
			avatarSource,
			new Date().toISOString(),
			member.id,
		).run();
		if ((removeUploadedAvatar || (stagedAvatarKey && member.avatar_key && member.avatar_key !== stagedAvatarKey))
			&& member.avatar_key && env.PROFILE_IMAGES) {
			try {
				await env.PROFILE_IMAGES.delete(member.avatar_key);
			} catch (error) {
				console.error('Could not remove a replaced organization member picture.', error);
			}
		}
		return jsonResponse({
			message: 'Your profile has been saved.',
			profile: {
				...profile,
				email: member.email,
				avatar_url: getMemberAvatarUrl({
					...member,
					avatar_source: avatarSource,
					avatar_key: nextAvatarKey,
				}),
				discord_avatar_url: member.discord_user_id
					? getDiscordAvatarUrl(member.discord_user_id, member.discord_avatar_hash || '')
					: null,
				avatar_source: avatarSource,
				has_uploaded_avatar: Boolean(nextAvatarKey),
				discord_connected: Boolean(member.discord_user_id),
				has_discord_avatar: Boolean(member.discord_user_id),
				is_admin_staff: member.is_admin_staff,
				is_public: member.is_public,
			},
		}, 200);
	} catch (error) {
		console.error('Could not save an organization member profile.', error);
		return jsonResponse({ message: 'Your profile could not be saved right now.' }, 503);
	}
}

async function discardStagedOrganizationMemberAvatar(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The staged profile picture could not be removed.' }, 403);
	}
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	if (!env.PROFILE_IMAGES) {
		return jsonResponse({ message: 'Profile picture storage is unavailable.' }, 503);
	}
	const input = await readJsonBody(request, 1000);
	const key = typeof input === 'object' && input !== null
		? (input as Record<string, unknown>).avatar_upload_key
		: null;
	if (typeof key !== 'string'
		|| !new RegExp(`^member-avatars/${member.id}/pending/[0-9a-f-]{36}$`, 'i').test(key)) {
		return jsonResponse({ message: 'The staged profile picture is invalid.' }, 400);
	}
	try {
		await env.PROFILE_IMAGES.delete(key);
		return jsonResponse({ message: 'Staged profile picture removed.' }, 200);
	} catch (error) {
		console.error('Could not remove a staged organization member picture.', error);
		return jsonResponse({ message: 'The staged profile picture could not be removed right now.' }, 503);
	}
}

async function getManagedOrganizationMembers(request: Request, env: WorkerEnvironment): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	if (!canManageOrganization(member)) {
		return jsonResponse({ message: 'You do not have permission to manage organization members.' }, 403);
	}
	try {
		const result = await env.IDEAS_DB.prepare(
			'SELECT id, email, name, role, bio, profile_links, public_note, is_admin_staff, is_public FROM organization_members WHERE is_active = 1 AND id != ? ORDER BY name COLLATE NOCASE',
		).bind(member.id).all<StoredOrganizationMemberAccount>();
		return jsonResponse({ members: result.results.map((managedMember) => ({
			id: managedMember.id,
			email: managedMember.email,
			name: managedMember.name,
			role: managedMember.role,
			bio: managedMember.bio,
			profile_links: parseProfileLinks(managedMember.profile_links),
			public_note: managedMember.public_note,
			is_admin_staff: managedMember.is_admin_staff === 1,
			is_public: managedMember.is_public === 1,
		})) }, 200);
	} catch (error) {
		console.error('Could not load organization members for management.', error);
		return jsonResponse({ message: 'Could not load organization members right now.' }, 503);
	}
}

async function getOrganizationMemberDeletionRequest(request: Request, env: WorkerEnvironment): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	try {
		const deletionRequest = await env.IDEAS_DB.prepare(
			'SELECT status, requested_at, reviewed_at, scheduled_for FROM organization_member_deletion_requests WHERE member_id = ?',
		).bind(member.id).first<{
			status: string;
			requested_at: string;
			reviewed_at: string | null;
			scheduled_for: string | null;
		}>();
		return jsonResponse({ deletion_request: deletionRequest }, 200);
	} catch (error) {
		console.error('Could not load an organization member deletion request.', error);
		return jsonResponse({ message: 'Your deletion request status could not be loaded right now.' }, 503);
	}
}

async function requestOrganizationMemberDeletion(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The deletion request could not be submitted.' }, 403);
	}
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	const requestedAt = new Date().toISOString();
	try {
		const result = await env.IDEAS_DB.prepare(
			`INSERT INTO organization_member_deletion_requests (id, member_id, status, requested_at, reviewed_at, scheduled_for, updated_at)
			VALUES (?, ?, 'pending', ?, NULL, NULL, ?)
			ON CONFLICT(member_id) DO UPDATE SET
				id = excluded.id, status = 'pending', requested_at = excluded.requested_at,
				reviewed_at = NULL, scheduled_for = NULL, updated_at = excluded.updated_at
			WHERE organization_member_deletion_requests.status IN ('denied', 'canceled')`,
		).bind(crypto.randomUUID(), member.id, requestedAt, requestedAt).run();
		if (result.meta?.changes === 0) {
			return jsonResponse({ message: 'You already have an active deletion request.' }, 409);
		}
		return jsonResponse({
			message: 'Your account deletion request has been sent to Admin Staff for review.',
			deletion_request: { status: 'pending', requested_at: requestedAt, reviewed_at: null, scheduled_for: null },
		}, 201);
	} catch (error) {
		console.error('Could not submit an organization member deletion request.', error);
		return jsonResponse({ message: 'Your deletion request could not be submitted right now.' }, 503);
	}
}

async function cancelOrganizationMemberDeletion(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The deletion request could not be canceled.' }, 403);
	}
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	try {
		const result = await env.IDEAS_DB.prepare(
			"UPDATE organization_member_deletion_requests SET status = 'canceled', updated_at = ? WHERE member_id = ? AND status IN ('pending', 'scheduled')",
		).bind(new Date().toISOString(), member.id).run();
		if (result.meta?.changes === 0) {
			return jsonResponse({ message: 'There is no active deletion request to cancel.' }, 409);
		}
		return jsonResponse({ message: 'Your account deletion request has been canceled.' }, 200);
	} catch (error) {
		console.error('Could not cancel an organization member deletion request.', error);
		return jsonResponse({ message: 'Your deletion request could not be canceled right now.' }, 503);
	}
}

async function getManagedOrganizationDeletionRequests(request: Request, env: WorkerEnvironment): Promise<Response> {
	const actor = await requireOrganizationMember(request, env);
	if (actor instanceof Response) {
		return actor;
	}
	if (!actor.is_admin_staff) {
		return jsonResponse({ message: 'Only Admin Staff can review account deletion requests.' }, 403);
	}
	try {
		const result = await env.IDEAS_DB.prepare(
			`SELECT r.id, r.member_id, r.status, r.requested_at, r.reviewed_at, r.scheduled_for,
				m.name, m.email, m.role
			FROM organization_member_deletion_requests r
			JOIN organization_members m ON m.id = r.member_id
			WHERE r.status IN ('pending', 'scheduled') AND m.is_active = 1
			ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.requested_at ASC`,
		).all<{
			id: string;
			member_id: string;
			status: 'pending' | 'scheduled';
			requested_at: string;
			reviewed_at: string | null;
			scheduled_for: string | null;
			name: string;
			email: string;
			role: string;
		}>();
		return jsonResponse({ requests: result.results }, 200);
	} catch (error) {
		console.error('Could not load organization member deletion requests.', error);
		return jsonResponse({ message: 'Account deletion requests could not be loaded right now.' }, 503);
	}
}

async function updateManagedOrganizationDeletionRequest(
	request: Request,
	env: WorkerEnvironment,
	requestId: string,
): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The deletion request could not be updated.' }, 403);
	}
	const actor = await requireOrganizationMember(request, env);
	if (actor instanceof Response) {
		return actor;
	}
	if (!actor.is_admin_staff) {
		return jsonResponse({ message: 'Only Admin Staff can review account deletion requests.' }, 403);
	}
	const input = await readJsonBody(request, 1024);
	const action = typeof input === 'object' && input !== null
		? (input as Record<string, unknown>).action
		: null;
	if (action !== 'approve' && action !== 'deny' && action !== 'cancel' && action !== 'delete_now') {
		return jsonResponse({ message: 'Choose a valid action for this deletion request.' }, 400);
	}
	try {
		const deletionRequest = await env.IDEAS_DB.prepare(
			'SELECT member_id, status FROM organization_member_deletion_requests WHERE id = ?',
		).bind(requestId).first<{ member_id: string; status: string }>();
		if (!deletionRequest) {
			return jsonResponse({ message: 'That deletion request could not be found.' }, 404);
		}
		const now = new Date().toISOString();
		if (action === 'approve' || action === 'deny') {
			if (deletionRequest.status !== 'pending') {
				return jsonResponse({ message: 'This request has already been reviewed.' }, 409);
			}
			const scheduledFor = action === 'approve'
				? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
				: null;
			const status = action === 'approve' ? 'scheduled' : 'denied';
			const result = await env.IDEAS_DB.prepare(
				'UPDATE organization_member_deletion_requests SET status = ?, reviewed_at = ?, scheduled_for = ?, updated_at = ? WHERE id = ? AND status = ?',
			).bind(status, now, scheduledFor || '', now, requestId, 'pending').run();
			if (result.meta?.changes === 0) {
				return jsonResponse({ message: 'This request has already been reviewed.' }, 409);
			}
			return jsonResponse({
				message: action === 'approve'
					? 'Deletion is scheduled for 24 hours from now.'
					: 'The deletion request has been denied.',
			}, 200);
		}
		if (action === 'cancel') {
			if (deletionRequest.status !== 'scheduled' && deletionRequest.status !== 'pending') {
				return jsonResponse({ message: 'This request is no longer active.' }, 409);
			}
			const result = await env.IDEAS_DB.prepare(
				"UPDATE organization_member_deletion_requests SET status = 'canceled', updated_at = ? WHERE id = ? AND status IN ('pending', 'scheduled')",
			).bind(now, requestId).run();
			if (result.meta?.changes === 0) {
				return jsonResponse({ message: 'This request is no longer active.' }, 409);
			}
			return jsonResponse({ message: 'The deletion request has been canceled.' }, 200);
		}
		if (deletionRequest.status !== 'pending' && deletionRequest.status !== 'scheduled') {
			return jsonResponse({ message: 'This request is no longer active.' }, 409);
		}
		await env.IDEAS_DB.batch([
			env.IDEAS_DB.prepare(
				`UPDATE organization_members SET is_active = 0, updated_at = ?
				WHERE id = ? AND is_active = 1 AND id IN (
					SELECT member_id FROM organization_member_deletion_requests
					WHERE id = ? AND status IN ('pending', 'scheduled')
				)`,
			).bind(now, deletionRequest.member_id, requestId),
			env.IDEAS_DB.prepare(
				`DELETE FROM organization_member_sessions WHERE member_id = ? AND EXISTS (
					SELECT 1 FROM organization_member_deletion_requests WHERE id = ? AND status IN ('pending', 'scheduled')
				)`,
			).bind(deletionRequest.member_id, requestId),
			env.IDEAS_DB.prepare(
				"UPDATE organization_member_deletion_requests SET status = 'completed', updated_at = ? WHERE id = ? AND status IN ('pending', 'scheduled')",
			).bind(now, requestId),
		]);
		return jsonResponse({ message: 'The account has been deleted immediately.' }, 200);
	} catch (error) {
		console.error('Could not update an organization member deletion request.', error);
		return jsonResponse({ message: 'The deletion request could not be updated right now.' }, 503);
	}
}

async function completeScheduledOrganizationMemberDeletions(env: WorkerEnvironment): Promise<void> {
	const now = new Date().toISOString();
	try {
		await env.IDEAS_DB.batch([
			env.IDEAS_DB.prepare(
				`UPDATE organization_members SET is_active = 0, updated_at = ?
				WHERE id IN (
					SELECT member_id FROM organization_member_deletion_requests
					WHERE status = 'scheduled' AND scheduled_for <= ?
				) AND is_active = 1`,
			).bind(now, now),
			env.IDEAS_DB.prepare(
				`DELETE FROM organization_member_sessions WHERE member_id IN (
					SELECT member_id FROM organization_member_deletion_requests
					WHERE status = 'scheduled' AND scheduled_for <= ?
				)`,
			).bind(now),
			env.IDEAS_DB.prepare(
				"UPDATE organization_member_deletion_requests SET status = 'completed', updated_at = ? WHERE status = 'scheduled' AND scheduled_for <= ?",
			).bind(now, now),
		]);
	} catch (error) {
		console.error('Could not complete scheduled organization member deletions.', error);
		throw error;
	}
}

async function createManagedOrganizationMember(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The member account could not be created.' }, 403);
	}
	const actor = await requireOrganizationMember(request, env);
	if (actor instanceof Response) {
		return actor;
	}
	if (!canManageOrganization(actor)) {
		return jsonResponse({ message: 'You do not have permission to create organization members.' }, 403);
	}
	const input = await readJsonBody(request, 4096);
	if (typeof input !== 'object' || input === null) {
		return jsonResponse({ message: 'Enter the member details.' }, 400);
	}
	const values = input as Record<string, unknown>;
	const email = typeof values.email === 'string' ? values.email.trim().toLowerCase() : '';
	const name = typeof values.name === 'string' ? values.name.trim() : '';
	const role = values.role;
	const password = generateTemporaryPassword();
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254
		|| !name || name.length > 100
		|| !isOrganizationRole(role)
		|| (role === 'Lead Developer' && !actor.is_admin_staff)
		|| (values.is_admin_staff !== undefined && typeof values.is_admin_staff !== 'boolean')
		|| (values.is_admin_staff === true && !actor.is_admin_staff)) {
		return jsonResponse({ message: 'Check the email, name, and role permissions.' }, 400);
	}
	const salt = crypto.getRandomValues(new Uint8Array(16));
	try {
		const createdAt = new Date().toISOString();
		await env.IDEAS_DB.prepare(
			'INSERT INTO organization_members (id, email, name, role, bio, profile_links, public_note, is_admin_staff, is_public, password_salt, password_hash, is_active, created_at, updated_at, password_changed_at, password_reset_required) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 1, ?, ?, NULL, 1)',
		).bind(
			crypto.randomUUID(),
			email,
			name,
			role,
			'A member of the Kyouroga organization.',
			'[]',
			'',
			values.is_admin_staff === true ? '1' : '0',
			bytesToHex(salt),
			await hashPassword(password, salt),
			createdAt,
			createdAt,
		).run();
		return jsonResponse({ message: 'Member account created.', temporary_password: password }, 201);
	} catch (error) {
		if (error instanceof Error && /unique constraint/i.test(error.message)) {
			return jsonResponse({ message: 'An account already exists for that email address.' }, 409);
		}
		console.error('Could not create an organization member account.', error);
		return jsonResponse({ message: 'The member account could not be created right now.' }, 503);
	}
}

async function resetManagedOrganizationMemberPassword(
	request: Request,
	env: WorkerEnvironment,
	targetId: string,
): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The member password could not be reset.' }, 403);
	}
	const actor = await requireOrganizationMember(request, env);
	if (actor instanceof Response) {
		return actor;
	}
	if (!canManageOrganization(actor) || actor.id === targetId) {
		return jsonResponse({ message: 'You do not have permission to reset this member password.' }, 403);
	}
	const temporaryPassword = generateTemporaryPassword();
	const salt = crypto.getRandomValues(new Uint8Array(16));
	try {
		const target = await env.IDEAS_DB.prepare(
			'SELECT id, role FROM organization_members WHERE id = ? AND is_active = 1',
		).bind(targetId).first<{ id: string; role: string }>();
		if (!target) {
			return jsonResponse({ message: 'That organization member could not be found.' }, 404);
		}
		if (target.role === 'Lead Developer' && !actor.is_admin_staff) {
			return jsonResponse({ message: 'Only Admin Staff can reset a Lead Developer password.' }, 403);
		}
		const resetAt = new Date().toISOString();
		await env.IDEAS_DB.batch([
			env.IDEAS_DB.prepare(
				'UPDATE organization_members SET password_salt = ?, password_hash = ?, password_changed_at = NULL, password_reset_required = 1, updated_at = ? WHERE id = ? AND is_active = 1',
			).bind(bytesToHex(salt), await hashPassword(temporaryPassword, salt), resetAt, targetId),
			env.IDEAS_DB.prepare(
				'DELETE FROM organization_member_sessions WHERE member_id = ?',
			).bind(targetId),
			env.IDEAS_DB.prepare(
				'DELETE FROM organization_member_login_failures WHERE member_id = ?',
			).bind(targetId),
			securityEventStatement(env, targetId, 'password_reset', request, resetAt),
		]);
		return jsonResponse({
			message: 'Temporary password generated. Share it privately; it will only be shown once.',
			temporary_password: temporaryPassword,
		}, 200);
	} catch (error) {
		console.error('Could not reset an organization member password.', error);
		return jsonResponse({ message: 'The member password could not be reset right now.' }, 503);
	}
}

async function removeManagedOrganizationMember(
	request: Request,
	env: WorkerEnvironment,
	targetId: string,
): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The member could not be removed.' }, 403);
	}
	const actor = await requireOrganizationMember(request, env);
	if (actor instanceof Response) {
		return actor;
	}
	if (!canManageOrganization(actor) || actor.id === targetId) {
		return jsonResponse({ message: 'You do not have permission to remove this member.' }, 403);
	}
	try {
		const target = await env.IDEAS_DB.prepare(
			'SELECT id, role FROM organization_members WHERE id = ? AND is_active = 1',
		).bind(targetId).first<{ id: string; role: string }>();
		if (!target) {
			return jsonResponse({ message: 'That organization member could not be found.' }, 404);
		}
		if (target.role === 'Lead Developer' && !actor.is_admin_staff) {
			return jsonResponse({ message: 'Only Admin Staff can remove a Lead Developer.' }, 403);
		}
		await env.IDEAS_DB.batch([
			env.IDEAS_DB.prepare(
				'UPDATE organization_members SET is_active = 0, updated_at = ? WHERE id = ? AND is_active = 1',
			).bind(new Date().toISOString(), targetId),
			env.IDEAS_DB.prepare(
				'DELETE FROM organization_member_sessions WHERE member_id = ?',
			).bind(targetId),
		]);
		return jsonResponse({ message: 'Member removed from the organization.' }, 200);
	} catch (error) {
		console.error('Could not remove an organization member.', error);
		return jsonResponse({ message: 'The member could not be removed right now.' }, 503);
	}
}

async function updateManagedOrganizationMember(
	request: Request,
	env: WorkerEnvironment,
	targetId: string,
): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The member profile could not be updated.' }, 403);
	}
	const actor = await requireOrganizationMember(request, env);
	if (actor instanceof Response) {
		return actor;
	}
	if (!canManageOrganization(actor)) {
		return jsonResponse({ message: 'You do not have permission to manage organization members.' }, 403);
	}
	const input = await readJsonBody(request, 9000);
	if (typeof input !== 'object' || input === null) {
		return jsonResponse({ message: 'Check the member profile details and try again.' }, 400);
	}
	const values = input as Record<string, unknown>;
	const name = typeof values.name === 'string' ? values.name.trim() : '';
	const bio = typeof values.bio === 'string' ? values.bio.trim() : '';
	const publicNote = typeof values.public_note === 'string' ? values.public_note.trim() : '';
	const profileLinks = normalizeProfileLinks(values.profile_links);
	if (!name || name.length > 100 || !bio || bio.length > 800 || publicNote.length > 60 || !profileLinks) {
		return jsonResponse({ message: 'Check the required fields, character limits, and up to four valid profile links.' }, 400);
	}
	const isLead = actor.role === 'Lead Developer' && !actor.is_admin_staff;
	let role: OrganizationRole | undefined;
	if (isLead) {
		if (!isOrganizationRole(values.role)
			|| values.role === 'Lead Developer'
			|| values.is_admin_staff === true
			|| typeof values.is_public !== 'boolean') {
			return jsonResponse({ message: 'Choose a valid role and visibility setting.' }, 400);
		}
		role = values.role;
		if (actor.id === targetId && role !== actor.role) {
			return jsonResponse({ message: 'You cannot change your own Lead Developer role.' }, 400);
		}
	} else if (actor.is_admin_staff) {
		if (!isOrganizationRole(values.role)
			|| typeof values.is_admin_staff !== 'boolean'
			|| typeof values.is_public !== 'boolean') {
			return jsonResponse({ message: 'Choose a valid role and visibility setting.' }, 400);
		}
		role = values.role;
	} else if (typeof values.is_public !== 'boolean') {
		return jsonResponse({ message: 'Choose a valid public profile visibility setting.' }, 400);
	}
	try {
		const target = await env.IDEAS_DB.prepare(
			'SELECT id, role FROM organization_members WHERE id = ? AND is_active = 1',
		).bind(targetId).first<{ id: string; role: string }>();
		if (!target) {
			return jsonResponse({ message: 'That organization member could not be found.' }, 404);
		}
		if (target.id === actor.id) {
			return jsonResponse({ message: 'You cannot manage your own account from this page.' }, 403);
		}
		if (target.role === 'Lead Developer' && !actor.is_admin_staff && actor.id !== target.id) {
			return jsonResponse({ message: 'Lead Developers can only be managed by Admin Staff.' }, 403);
		}
		if (isLead) {
			await env.IDEAS_DB.prepare(
				'UPDATE organization_members SET name = ?, role = ?, bio = ?, profile_links = ?, public_note = ?, is_public = ?, updated_at = ? WHERE id = ? AND is_active = 1',
			).bind(
				name,
				role ?? actor.role,
				bio,
				JSON.stringify(profileLinks),
				publicNote,
				values.is_public ? '1' : '0',
				new Date().toISOString(),
				targetId,
			).run();
		} else if (actor.is_admin_staff) {
			await env.IDEAS_DB.prepare(
				'UPDATE organization_members SET name = ?, role = ?, bio = ?, profile_links = ?, public_note = ?, is_admin_staff = ?, is_public = ?, updated_at = ? WHERE id = ? AND is_active = 1',
			).bind(
				name,
				role ?? actor.role,
				bio,
				JSON.stringify(profileLinks),
				publicNote,
				values.is_admin_staff ? '1' : '0',
				values.is_public ? '1' : '0',
				new Date().toISOString(),
				targetId,
			).run();
		} else {
			await env.IDEAS_DB.prepare(
				'UPDATE organization_members SET name = ?, bio = ?, profile_links = ?, public_note = ?, is_public = ?, updated_at = ? WHERE id = ? AND is_active = 1',
			).bind(
				name,
				bio,
				JSON.stringify(profileLinks),
				publicNote,
				values.is_public ? '1' : '0',
				new Date().toISOString(),
				targetId,
			).run();
		}
		return jsonResponse({ message: 'The member profile has been updated.' }, 200);
	} catch (error) {
		console.error('Could not update a managed organization member profile.', error);
		return jsonResponse({ message: 'The member profile could not be updated right now.' }, 503);
	}
}

async function getOrganizationAnnouncements(request: Request, env: WorkerEnvironment): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	try {
		const result = await env.IDEAS_DB.prepare(
			'SELECT a.id, a.title, a.body, a.created_at, author.name AS author_name, r.read_at FROM organization_announcement_recipients r JOIN organization_announcements a ON a.id = r.announcement_id JOIN organization_members author ON author.id = a.author_id WHERE r.member_id = ? ORDER BY a.created_at DESC',
		).bind(member.id).all<{ id: string; title: string; body: string; created_at: string; author_name: string; read_at: string | null }>();
		return jsonResponse({
			announcements: result.results.map((announcement) => ({ ...announcement, is_read: announcement.read_at !== null })),
		}, 200);
	} catch (error) {
		console.error('Could not load organization announcements.', error);
		return jsonResponse({ message: 'Could not load organization emails right now.' }, 503);
	}
}

async function markOrganizationAnnouncementRead(
	request: Request,
	env: WorkerEnvironment,
	announcementId: string,
): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The email could not be updated.' }, 403);
	}
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	try {
		await env.IDEAS_DB.prepare(
			'UPDATE organization_announcement_recipients SET read_at = ? WHERE announcement_id = ? AND member_id = ? AND read_at IS NULL',
		).bind(new Date().toISOString(), announcementId, member.id).run();
		return jsonResponse({ message: 'Email updated.' }, 200);
	} catch (error) {
		console.error('Could not mark an organization announcement as read.', error);
		return jsonResponse({ message: 'The email could not be updated right now.' }, 503);
	}
}

async function createOrganizationAnnouncement(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The email could not be sent.' }, 403);
	}
	const author = await requireOrganizationMember(request, env);
	if (author instanceof Response) {
		return author;
	}
	if (!canManageOrganization(author)) {
		return jsonResponse({ message: 'You do not have permission to send organization emails.' }, 403);
	}
	const input = await readJsonBody(request, 22000);
	if (typeof input !== 'object' || input === null) {
		return jsonResponse({ message: 'Enter an email subject, message, and recipients.' }, 400);
	}
	const announcementInput = input as Record<string, unknown>;
	const title = typeof announcementInput.title === 'string' ? announcementInput.title.trim() : '';
	const body = typeof announcementInput.body === 'string' ? announcementInput.body.trim() : '';
	const audience = announcementInput.audience;
	const memberIds = announcementInput.member_ids;
	if (!title || title.length > 120 || !body || body.length > 5000) {
		return jsonResponse({ message: 'Titles must be 1–120 characters and messages 1–5,000 characters.' }, 400);
	}
	if (audience !== 'all' && audience !== 'selected') {
		return jsonResponse({ message: 'Choose all members or specific recipients.' }, 400);
	}
	if (audience === 'selected'
		&& (!Array.isArray(memberIds) || memberIds.length < 1 || memberIds.length > 100
			|| memberIds.some((id) => typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id))
			|| new Set(memberIds).size !== memberIds.length)) {
		return jsonResponse({ message: 'Choose between one and 100 valid recipients.' }, 400);
	}

	const announcementId = crypto.randomUUID();
	const createdAt = new Date().toISOString();
	try {
		if (audience === 'selected') {
			const ids = memberIds as string[];
			const recipients = await env.IDEAS_DB.prepare(
				'SELECT m.id FROM organization_members m JOIN json_each(?) selected ON selected.value = m.id WHERE m.is_active = 1',
			).bind(JSON.stringify(ids)).all<{ id: string }>();
			if (recipients.results.length !== ids.length) {
				return jsonResponse({ message: 'One or more selected recipients are unavailable.' }, 400);
			}
		}
		const statements = [
			env.IDEAS_DB.prepare(
				'INSERT INTO organization_announcements (id, author_id, title, body, created_at) VALUES (?, ?, ?, ?, ?)',
			).bind(announcementId, author.id, title, body, createdAt),
		];
		if (audience === 'all') {
			statements.push(env.IDEAS_DB.prepare(
				'INSERT INTO organization_announcement_recipients (announcement_id, member_id) SELECT ?, id FROM organization_members WHERE is_active = 1',
			).bind(announcementId));
		} else {
			const ids = memberIds as string[];
			statements.push(env.IDEAS_DB.prepare(
				'INSERT INTO organization_announcement_recipients (announcement_id, member_id) SELECT ?, id FROM organization_members WHERE id = ? AND is_active = 1 UNION SELECT ?, m.id FROM json_each(?) selected JOIN organization_members m ON m.id = selected.value WHERE m.is_active = 1',
			).bind(announcementId, author.id, announcementId, JSON.stringify(ids)));
		}
		await env.IDEAS_DB.batch(statements);
		return jsonResponse({ message: 'Email sent.', id: announcementId }, 201);
	} catch (error) {
		console.error('Could not send an organization announcement.', error);
		return jsonResponse({ message: 'The email could not be sent right now.' }, 503);
	}
}

function escapeBlogText(input: string): string {
	return input.replace(/[&<>"']/g, (character) => ({
		'&': '&amp;',
		'<': '&lt;',
		'>': '&gt;',
		'"': '&quot;',
		"'": '&#39;',
	})[character] || character);
}

function sanitizeBlogHtml(input: string): string {
	let sanitized = input
		.replace(/<(?:script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\s*(?:script|style|iframe|object|embed)\s*>/gi, '')
		.replace(/<\/?(?:span|div|font)\b[^>]*>/gi, '')
		.replace(/\s(?:on\w+|style)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi, '');
	sanitized = sanitized.replace(/<a\b[^>]*>/gi, (tag) => {
		const href = tag.match(/\bhref="([^"]*)"/i)?.[1] || '';
		if (!/^https?:\/\//i.test(href)) return '<a>';
		return `<a href="${escapeBlogText(href)}" target="_blank" rel="noopener noreferrer">`;
	}).replace(/<img\b[^>]*>/gi, (tag) => {
		const src = tag.match(/\bsrc="([^"]*)"/i)?.[1] || '';
		const alt = tag.match(/\balt="([^"]*)"/i)?.[1] || '';
		if (/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(src)
			|| /^https?:\/\//i.test(src)
			|| /^\/api\/blog\/images\/[0-9a-f-]{36}$/i.test(src)) {
			return `<img src="${escapeBlogText(src)}" alt="${escapeBlogText(alt)}">`;
		}
		return '';
	});
	return sanitized.replace(/<(?!\/?(?:p\b|br\b|h[1-6]\b|strong\b|b\b|em\b|i\b|u\b|blockquote\b|ul\b|ol\b|li\b|pre\b|code\b|a\b|img\b|table\b|thead\b|tbody\b|tfoot\b|tr\b|th\b|td\b|caption\b|colgroup\b|col\b))[^>]+>/gi, '');
}

function renderBlogMarkdown(input: string): string {
	const renderInline = (value: string): string => escapeBlogText(value)
		.replace(/`([^`\n]+)`/g, '<code>$1</code>')
		.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
		.replace(/_([^_\n]+)_/g, '<em>$1</em>');
	const output: string[] = [];
	let paragraph: string[] = [];
	let list: string[] = [];
	let quote: string[] = [];
	let code: string[] | null = null;
	const flushParagraph = (): void => {
		if (!paragraph.length) return;
		output.push(`<p>${paragraph.map(renderInline).join('<br>')}</p>`);
		paragraph = [];
	};
	const flushList = (): void => {
		if (!list.length) return;
		output.push(`<ul>${list.map((item) => `<li>${renderInline(item)}</li>`).join('')}</ul>`);
		list = [];
	};
	const flushQuote = (): void => {
		if (!quote.length) return;
		output.push(`<blockquote><p>${quote.map(renderInline).join('<br>')}</p></blockquote>`);
		quote = [];
	};
	for (const line of input.replace(/\r\n?/g, '\n').split('\n')) {
		if (line.startsWith('```')) {
			flushParagraph();
			flushList();
			flushQuote();
			if (code) {
				output.push(`<pre><code>${escapeBlogText(code.join('\n'))}</code></pre>`);
				code = null;
			} else {
				code = [];
			}
			continue;
		}
		if (code) {
			code.push(line);
			continue;
		}
		const heading = line.match(/^(#{1,3})\s+(.+)$/);
		if (heading) {
			flushParagraph();
			flushList();
			flushQuote();
			const level = heading[1].length;
			output.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
		} else if (/^\s*[-*]\s+/.test(line)) {
			flushParagraph();
			flushQuote();
			list.push(line.replace(/^\s*[-*]\s+/, ''));
		} else if (/^>\s?/.test(line)) {
			flushParagraph();
			flushList();
			quote.push(line.replace(/^>\s?/, ''));
		} else if (!line.trim()) {
			flushParagraph();
			flushList();
			flushQuote();
		} else {
			flushList();
			flushQuote();
			paragraph.push(line);
		}
	}
	if (code) output.push(`<pre><code>${escapeBlogText(code.join('\n'))}</code></pre>`);
	flushParagraph();
	flushList();
	flushQuote();
	return output.join('');
}

function canCreateBlogPost(member: OrganizationMemberAccount): boolean {
	return member.is_admin_staff || ['Lead Developer', 'Developer', 'Collaborator', 'Contributor'].includes(member.role);
}

function canPublishBlogPost(member: OrganizationMemberAccount): boolean {
	return member.role === 'Lead Developer' || member.role === 'Developer' || member.is_admin_staff;
}

function canManageBlogCategories(member: OrganizationMemberAccount): boolean {
	return member.role === 'Lead Developer' || member.role === 'Developer' || member.is_admin_staff;
}

function canDeleteBlogPost(member: OrganizationMemberAccount, postAuthorId: string): boolean {
	return member.role === 'Lead Developer'
		|| member.is_admin_staff
		|| member.role === 'Developer'
		|| postAuthorId === member.id;
}

function blogSlug(input: string): string {
	return input.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100) || 'untitled';
}

function isValidBlogCoverUrl(value: string): boolean {
	if (/^\/api\/blog\/images\/[0-9a-f-]{36}$/i.test(value)) return true;
	try {
		const parsedUrl = new URL(value);
		return ['http:', 'https:'].includes(parsedUrl.protocol) && !parsedUrl.username && !parsedUrl.password;
	} catch {
		return false;
	}
}

interface PublicAuthorProfile {
	name: string;
	title: string;
	profile_links: string[];
	avatar_url: string | null;
}

function parseJsonObject(value: unknown): Record<string, string> {
	if (typeof value !== 'string') return {};
	try {
		const parsed = JSON.parse(value);
		return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
			? Object.fromEntries(Object.entries(parsed).filter(([, photo]) => typeof photo === 'string')) as Record<string, string>
			: {};
	} catch {
		return {};
	}
}

function parseAuthorProfiles(value: unknown): Record<string, { title?: string; profile_links?: unknown }> {
	if (typeof value !== 'string') return {};
	try {
		const parsed = JSON.parse(value);
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
		const profiles: Record<string, { title?: string; profile_links?: unknown }> = {};
		for (const [name, profile] of Object.entries(parsed)) {
			if (profile && typeof profile === 'object' && !Array.isArray(profile)) profiles[name] = profile as { title?: string; profile_links?: unknown };
		}
		return profiles;
	} catch {
		return {};
	}
}

async function getPublishedGuestAuthorPhotos(env: WorkerEnvironment): Promise<Map<string, string>> {
	const result = await env.IDEAS_DB.prepare(
		"SELECT author_names, author_photos FROM blog_posts WHERE status = 'published' ORDER BY updated_at DESC, published_at DESC",
	).all<Record<string, unknown>>();
	const guestPhotos = new Map<string, string>();
	for (const post of result.results) {
		let names: unknown = [];
		try { names = JSON.parse(String(post.author_names || '[]')); } catch { names = []; }
		if (!Array.isArray(names)) continue;
		const photos = parseJsonObject(post.author_photos);
		for (const name of names) {
			if (typeof name !== 'string') continue;
			const normalizedName = name.trim().toLocaleLowerCase();
			const photo = photos[name];
			if (normalizedName && photo && !guestPhotos.has(normalizedName)) guestPhotos.set(normalizedName, photo);
		}
	}
	return guestPhotos;
}

async function getPublicBlogPosts(env: WorkerEnvironment): Promise<Response> {
	try {
		const result = await env.IDEAS_DB.prepare(
			`SELECT p.id, p.title, p.slug, p.excerpt, p.category, p.tags, p.cover_image_url, p.author_names, p.author_photos, p.author_profiles, p.published_at, p.updated_at,
			 m.id AS author_id, m.name AS author_name, m.avatar_source, m.avatar_key, m.discord_user_id, m.discord_avatar_hash
			 FROM blog_posts p JOIN organization_members m ON m.id = p.author_id
			 WHERE p.status = 'published' ORDER BY p.published_at DESC LIMIT 100`,
		).all<Record<string, unknown>>();
		const members = await env.IDEAS_DB.prepare(
			`SELECT id, name, role, bio, profile_links, public_note, avatar_source, avatar_key, discord_user_id, discord_avatar_hash, is_public, updated_at FROM organization_members WHERE is_active = 1`,
		).all<Record<string, unknown>>();
		const memberByName = new Map(members.results.map((member) => [String(member.name || '').trim().toLowerCase(), member]));
		const guestPhotos = await getPublishedGuestAuthorPhotos(env);
		return jsonResponse({ posts: result.results.map((post) => {
			const authorNames: string[] = typeof post.author_names === 'string' ? (() => { try { const parsed = JSON.parse(post.author_names); return Array.isArray(parsed) ? parsed.filter((name): name is string => typeof name === 'string') : []; } catch { return []; } })() : [];
			const authorPhotos = parseJsonObject(post.author_photos);
			const authorProfiles = parseAuthorProfiles(post.author_profiles);
			const authorAvatars = authorNames.map((name) => {
				const member = memberByName.get(name.trim().toLowerCase());
				if (member?.avatar_source === 'upload' && member.avatar_key && member.is_public === 1) {
					return { name, avatar_url: `/api/about/member-avatars/${encodeURIComponent(String(member.id))}?v=${encodeURIComponent(String(member.updated_at || ''))}` };
				}
				if (member?.avatar_source === 'discord' && member.discord_user_id) {
					return { name, avatar_url: getDiscordAvatarUrl(String(member.discord_user_id), String(member.discord_avatar_hash || '')) };
				}
				if (!member) {
					const guestPhoto = guestPhotos.get(name.trim().toLocaleLowerCase()) || authorPhotos[name];
					if (guestPhoto) return { name, avatar_url: guestPhoto };
				}
				return { name, avatar_url: null };
			});
			const authorProfilesPublic: PublicAuthorProfile[] = authorNames.map((name) => {
				const member = memberByName.get(name.trim().toLowerCase());
				const guest = authorProfiles[name] || {};
				let avatarUrl: string | null = null;
				if (member?.avatar_source === 'upload' && member.avatar_key && member.is_public === 1) avatarUrl = `/api/about/member-avatars/${encodeURIComponent(String(member.id))}?v=${encodeURIComponent(String(member.updated_at || ''))}`;
				if (!avatarUrl && member?.avatar_source === 'discord' && member.discord_user_id) avatarUrl = getDiscordAvatarUrl(String(member.discord_user_id), String(member.discord_avatar_hash || ''));
				if (!member) avatarUrl = guestPhotos.get(name.trim().toLocaleLowerCase()) || authorPhotos[name] || null;
				const guestLinks = Array.isArray(guest.profile_links) ? guest.profile_links.filter((link): link is string => typeof link === 'string') : [];
				return {
					name,
					title: member ? String(member.role || '') : String(guest.title || ''),
					profile_links: member ? parseProfileLinks(String(member.profile_links || '[]')) : guestLinks,
					avatar_url: avatarUrl,
				};
			});
			return {
				...post,
				tags: typeof post.tags === 'string' ? (() => { try { return JSON.parse(post.tags); } catch { return []; } })() : [],
				author_names: authorNames,
				author_avatars: authorAvatars,
				author_profiles: authorProfilesPublic,
			};
		}) }, 200);
	} catch (error) {
		console.error('Could not load blog posts.', error);
		return jsonResponse({ message: 'Blog posts are unavailable right now.' }, 503);
	}
}

async function getPublicBlogPost(env: WorkerEnvironment, slug: string): Promise<Response> {
	try {
		const post = await env.IDEAS_DB.prepare(
			`SELECT p.id, p.title, p.slug, p.excerpt, p.content_html, p.category, p.tags, p.cover_image_url, p.author_names, p.author_photos, p.author_profiles, p.published_at, p.updated_at,
			 m.id AS author_id, m.name AS author_name, m.avatar_source, m.avatar_key, m.discord_user_id, m.discord_avatar_hash
			 FROM blog_posts p JOIN organization_members m ON m.id = p.author_id
			 WHERE p.slug = ? AND p.status = 'published' LIMIT 1`,
		).bind(slug).first<Record<string, unknown>>();
		if (!post) return jsonResponse({ message: 'Article not found.' }, 404);
		post.content_html = sanitizeBlogHtml(String(post.content_html || ''));
		let tags: unknown = [];
		let authorNames: unknown = [];
		try { tags = JSON.parse(String(post.tags || '[]')); } catch { tags = []; }
		try { authorNames = JSON.parse(String(post.author_names || '[]')); } catch { authorNames = []; }
		const authorNameList = Array.isArray(authorNames) ? authorNames.filter((name): name is string => typeof name === 'string') : [];
		const authorPhotos = parseJsonObject(post.author_photos);
		const authorProfiles = parseAuthorProfiles(post.author_profiles);
		const memberResult = await env.IDEAS_DB.prepare(
			`SELECT id, name, role, bio, profile_links, public_note, avatar_source, avatar_key, discord_user_id, discord_avatar_hash, is_public, updated_at FROM organization_members WHERE is_active = 1`,
		).all<Record<string, unknown>>();
		const memberByName = new Map(memberResult.results.map((member) => [String(member.name || '').trim().toLowerCase(), member]));
		const guestPhotos = await getPublishedGuestAuthorPhotos(env);
		const authorAvatars = authorNameList.map((name) => {
			const member = memberByName.get(name.trim().toLowerCase());
			if (member?.avatar_source === 'upload' && member.avatar_key && member.is_public === 1) return { name, avatar_url: `/api/about/member-avatars/${encodeURIComponent(String(member.id))}?v=${encodeURIComponent(String(member.updated_at || ''))}` };
			if (member?.avatar_source === 'discord' && member.discord_user_id) return { name, avatar_url: getDiscordAvatarUrl(String(member.discord_user_id), String(member.discord_avatar_hash || '')) };
			if (!member) {
				const guestPhoto = guestPhotos.get(name.trim().toLocaleLowerCase()) || authorPhotos[name];
				if (guestPhoto) return { name, avatar_url: guestPhoto };
			}
			return { name, avatar_url: null };
		});
		const authorProfilesPublic: PublicAuthorProfile[] = authorNameList.map((name) => {
			const member = memberByName.get(name.trim().toLowerCase());
			const guest = authorProfiles[name] || {};
			let avatarUrl: string | null = null;
			if (member?.avatar_source === 'upload' && member.avatar_key && member.is_public === 1) avatarUrl = `/api/about/member-avatars/${encodeURIComponent(String(member.id))}?v=${encodeURIComponent(String(member.updated_at || ''))}`;
			if (!avatarUrl && member?.avatar_source === 'discord' && member.discord_user_id) avatarUrl = getDiscordAvatarUrl(String(member.discord_user_id), String(member.discord_avatar_hash || ''));
			if (!member) avatarUrl = guestPhotos.get(name.trim().toLocaleLowerCase()) || authorPhotos[name] || null;
			const guestLinks = Array.isArray(guest.profile_links) ? guest.profile_links.filter((link): link is string => typeof link === 'string') : [];
			return {
				name,
				title: member ? String(member.role || '') : String(guest.title || ''),
				profile_links: member ? parseProfileLinks(String(member.profile_links || '[]')) : guestLinks,
				avatar_url: avatarUrl,
			};
		});
		return jsonResponse({ post: { ...post, tags, author_names: authorNameList, author_avatars: authorAvatars, author_profiles: authorProfilesPublic } }, 200);
	} catch (error) {
		console.error('Could not load blog article.', error);
		return jsonResponse({ message: 'The article is unavailable right now.' }, 503);
	}
}

async function getWorkspaceBlogPosts(request: Request, env: WorkerEnvironment): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) return member;
	try {
		const result = await env.IDEAS_DB.prepare(
			`SELECT p.*, m.name AS author_name FROM blog_posts p JOIN organization_members m ON m.id = p.author_id
			 WHERE p.status = 'published' OR p.status = 'archived' OR p.author_id = ? OR ? = 'Lead Developer' OR ? = 'Developer' OR ? = '1'
			 ORDER BY p.updated_at DESC LIMIT 200`,
		).bind(member.id, member.role, member.role, member.is_admin_staff ? '1' : '0').all<Record<string, unknown>>();
		return jsonResponse({ posts: result.results.map((post) => {
			let tags: unknown = [];
			let authorNames: unknown = [];
			try { tags = JSON.parse(String(post.tags || '[]')); } catch { tags = []; }
			try { authorNames = JSON.parse(String(post.author_names || '[]')); } catch { authorNames = []; }
			return { ...post, tags, author_names: authorNames, author_photos: parseJsonObject(post.author_photos), author_profiles: parseAuthorProfiles(post.author_profiles) };
		}) }, 200);
	} catch (error) {
		console.error('Could not load workspace articles.', error);
		return jsonResponse({ message: 'Articles are unavailable right now.' }, 503);
	}
}

async function createWorkspaceBlogPost(request: Request, env: WorkerEnvironment): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) return member;
	if (!canCreateBlogPost(member)) return jsonResponse({ message: 'You do not have permission to create articles.' }, 403);
	const input = await readJsonBody(request, 5_000_000);
	if (typeof input !== 'object' || input === null) return jsonResponse({ message: 'Enter valid article details.' }, 400);
	const values = input as Record<string, unknown>;
	const title = typeof values.title === 'string' ? values.title.trim() : '';
	const contentMarkdown = typeof values.content_markdown === 'string' ? values.content_markdown.trim() : '';
	const contentHtmlInput = typeof values.content_html === 'string' ? values.content_html : '';
	const excerpt = typeof values.excerpt === 'string' ? values.excerpt.trim() : '';
	const categoryInput = typeof values.category === 'string' ? values.category.trim() : 'Technology';
	const category = canManageBlogCategories(member) ? categoryInput : 'Technology';
	const tagsInput = Array.isArray(values.tags) ? values.tags : [];
	const tags = tagsInput.filter((tag): tag is string => typeof tag === 'string').map((tag) => tag.trim()).filter(Boolean);
	const authorNamesInput = Array.isArray(values.author_names) ? values.author_names : [];
	const authorNames = authorNamesInput.filter((name): name is string => typeof name === 'string').map((name) => name.trim()).filter(Boolean).slice(0, 10);
	const authorPhotosInput = values.author_photos && typeof values.author_photos === 'object' && !Array.isArray(values.author_photos) ? values.author_photos as Record<string, unknown> : {};
	const authorPhotos = Object.fromEntries(Object.entries(authorPhotosInput).filter(([name, url]) => authorNames.some((authorName) => authorName === name) && typeof url === 'string' && isValidBlogCoverUrl(url)).map(([name, url]) => [name, String(url)]));
	const authorProfilesInput = values.author_profiles && typeof values.author_profiles === 'object' && !Array.isArray(values.author_profiles) ? values.author_profiles as Record<string, unknown> : {};
	const authorProfiles = Object.fromEntries(Object.entries(authorProfilesInput).map(([name, value]) => {
		if (!authorNames.includes(name) || !value || typeof value !== 'object' || Array.isArray(value)) return [name, null];
		const profile = value as Record<string, unknown>;
		const profileTitle = typeof profile.title === 'string' ? profile.title.trim().slice(0, 100) : '';
		const profileLinks = Array.isArray(profile.profile_links) ? normalizeProfileLinks(profile.profile_links) : null;
		return [name, { title: profileTitle, profile_links: profileLinks || [] }];
	}).filter(([, profile]) => profile !== null));
	if (!authorNames.includes(member.name)) authorNames.unshift(member.name);
	if (authorNames.some((name) => name.length > 100)) return jsonResponse({ message: 'Author names must be 100 characters or fewer.' }, 400);
	const coverImageUrl = typeof values.cover_image_url === 'string' ? values.cover_image_url.trim() : '';
	if (title.length < 1 || title.length > 160) return jsonResponse({ message: 'Article titles must be between 1 and 160 characters.' }, 400);
	if (contentMarkdown.length > 60_000) return jsonResponse({ message: 'Article content must be 60,000 characters or fewer.' }, 400);
	if (excerpt.length > 300) return jsonResponse({ message: 'Article descriptions must be 300 characters or fewer.' }, 400);
	if (!category || category.length > 50) return jsonResponse({ message: 'Categories must be between 1 and 50 characters.' }, 400);
	if (tagsInput.length > 12 || tags.length !== tagsInput.length || tags.some((tag) => tag.length > 30)) {
		return jsonResponse({ message: 'Use up to 12 tags, each 30 characters or fewer.' }, 400);
	}
	if (coverImageUrl.length > 2000) return jsonResponse({ message: 'Cover image URLs must be 2,000 characters or fewer.' }, 400);
	if (coverImageUrl && !isValidBlogCoverUrl(coverImageUrl)) {
		return jsonResponse({ message: 'Choose a valid uploaded image or HTTP or HTTPS cover image URL.' }, 400);
	}
	const contentHtml = contentHtmlInput ? sanitizeBlogHtml(contentHtmlInput) : renderBlogMarkdown(contentMarkdown);
	if (contentHtml.length > 5_000_000) return jsonResponse({ message: 'Article content is too large to save.' }, 400);
	const id = crypto.randomUUID();
	const now = new Date().toISOString();
	const status = canPublishBlogPost(member) ? 'published' : 'pending_review';
	const publishedAt = status === 'published' ? now : null;
	let slug = blogSlug(title);
	try {
		const existing = await env.IDEAS_DB.prepare('SELECT id FROM blog_posts WHERE slug = ? LIMIT 1').bind(slug).first();
		if (existing) slug = `${slug}-${id.slice(0, 8)}`;
		await env.IDEAS_DB.prepare(
			`INSERT INTO blog_posts (id, author_id, title, slug, excerpt, content_html, category, tags, cover_image_url, author_names, author_photos, author_profiles, status, published_at, created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		).bind(id, member.id, title, slug, excerpt, contentHtml, category, JSON.stringify(tags), coverImageUrl || '', JSON.stringify(authorNames), JSON.stringify(authorPhotos), JSON.stringify(authorProfiles), status, publishedAt, now, now).run();
		return jsonResponse({ message: status === 'published' ? 'Article published.' : 'Article submitted for review.', id, slug, status }, 201);
	} catch (error) {
		console.error('Could not create blog article.', error);
		return jsonResponse({ message: 'The article could not be created.' }, 503);
	}
}

async function updateWorkspaceBlogPost(request: Request, env: WorkerEnvironment, postId: string): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) return member;
	const post = await env.IDEAS_DB.prepare('SELECT * FROM blog_posts WHERE id = ? LIMIT 1').bind(postId).first<Record<string, string>>();
	if (!post) return jsonResponse({ message: 'Article not found.' }, 404);
	const canEdit = member.role === 'Lead Developer' || member.role === 'Developer' || member.is_admin_staff || post.author_id === member.id;
	if (!canEdit) return jsonResponse({ message: 'You do not have permission to edit this article.' }, 403);
	const input = await readJsonBody(request, 5_000_000);
	if (typeof input !== 'object' || input === null) return jsonResponse({ message: 'Enter valid article details.' }, 400);
	const values = input as Record<string, unknown>;
	const title = typeof values.title === 'string' ? values.title.trim() : '';
	if (title.length < 1 || title.length > 160) return jsonResponse({ message: 'Article titles must be between 1 and 160 characters.' }, 400);
	const contentMarkdown = typeof values.content_markdown === 'string' ? values.content_markdown.trim() : '';
	const contentHtmlInput = typeof values.content_html === 'string' ? values.content_html : '';
	const excerpt = typeof values.excerpt === 'string' ? values.excerpt.trim() : '';
	const contentHtml = contentHtmlInput ? sanitizeBlogHtml(contentHtmlInput) : renderBlogMarkdown(contentMarkdown);
	const category = typeof values.category === 'string' ? values.category.trim() : post.category;
	if (!canManageBlogCategories(member) && category !== post.category) return jsonResponse({ message: 'You do not have permission to manage categories.' }, 403);
	const tagsInput = Array.isArray(values.tags) ? values.tags : [];
	const tags = tagsInput.filter((tag): tag is string => typeof tag === 'string').map((tag) => tag.trim()).filter(Boolean);
	const authorNamesInput = Array.isArray(values.author_names) ? values.author_names : [];
	const authorNames = authorNamesInput.filter((name): name is string => typeof name === 'string').map((name) => name.trim()).filter(Boolean).slice(0, 10);
	const authorPhotosInput = values.author_photos && typeof values.author_photos === 'object' && !Array.isArray(values.author_photos) ? values.author_photos as Record<string, unknown> : {};
	const authorPhotos = Object.fromEntries(Object.entries(authorPhotosInput).filter(([name, url]) => authorNames.some((authorName) => authorName === name) && typeof url === 'string' && isValidBlogCoverUrl(url)).map(([name, url]) => [name, String(url)]));
	const authorProfilesInput = values.author_profiles && typeof values.author_profiles === 'object' && !Array.isArray(values.author_profiles) ? values.author_profiles as Record<string, unknown> : {};
	const authorProfiles = Object.fromEntries(Object.entries(authorProfilesInput).map(([name, value]) => {
		if (!authorNames.includes(name) || !value || typeof value !== 'object' || Array.isArray(value)) return [name, null];
		const profile = value as Record<string, unknown>;
		const profileTitle = typeof profile.title === 'string' ? profile.title.trim().slice(0, 100) : '';
		const profileLinks = Array.isArray(profile.profile_links) ? normalizeProfileLinks(profile.profile_links) : null;
		return [name, { title: profileTitle, profile_links: profileLinks || [] }];
	}).filter(([, profile]) => profile !== null));
	if (!authorNames.includes(member.name)) authorNames.unshift(member.name);
	if (authorNames.some((name) => name.length > 100)) return jsonResponse({ message: 'Author names must be 100 characters or fewer.' }, 400);
	const coverImageUrl = typeof values.cover_image_url === 'string' ? values.cover_image_url.trim() : '';
	if (contentMarkdown.length > 60_000 || contentHtml.length > 5_000_000) return jsonResponse({ message: 'Article content is too large to save.' }, 400);
	if (excerpt.length > 300) return jsonResponse({ message: 'Article descriptions must be 300 characters or fewer.' }, 400);
	if (!category || category.length > 50) return jsonResponse({ message: 'Categories must be between 1 and 50 characters.' }, 400);
	if (tagsInput.length > 12 || tags.length !== tagsInput.length || tags.some((tag) => tag.length > 30)) {
		return jsonResponse({ message: 'Use up to 12 tags, each 30 characters or fewer.' }, 400);
	}
	if (coverImageUrl.length > 2000) return jsonResponse({ message: 'Cover image URLs must be 2,000 characters or fewer.' }, 400);
	if (coverImageUrl && !isValidBlogCoverUrl(coverImageUrl)) {
		return jsonResponse({ message: 'Choose a valid uploaded image or HTTP or HTTPS cover image URL.' }, 400);
	}
	const now = new Date().toISOString();
	try {
		await env.IDEAS_DB.prepare(
			`UPDATE blog_posts SET title = ?, excerpt = ?, content_html = ?, category = ?, tags = ?, cover_image_url = ?, author_names = ?, author_photos = ?, author_profiles = ?, updated_at = ? WHERE id = ?`,
		).bind(title, excerpt, contentHtml, category, JSON.stringify(tags), coverImageUrl || '', JSON.stringify(authorNames), JSON.stringify(authorPhotos), JSON.stringify(authorProfiles), now, postId).run();
		return jsonResponse({ message: 'Article saved.' }, 200);
	} catch (error) {
		console.error('Could not update blog article.', error);
		return jsonResponse({ message: 'The article could not be saved.' }, 503);
	}
}

async function transitionWorkspaceBlogPost(request: Request, env: WorkerEnvironment, postId: string, action: 'submit' | 'publish' | 'archive' | 'request_changes'): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) return member;
	const post = await env.IDEAS_DB.prepare('SELECT * FROM blog_posts WHERE id = ? LIMIT 1').bind(postId).first<Record<string, string>>();
	if (!post) return jsonResponse({ message: 'Article not found.' }, 404);
	const ownsPost = post.author_id === member.id;
	let status: string | null = null;
	if (action === 'submit') {
		if (canPublishBlogPost(member)) {
			status = 'published';
		} else {
			if (!ownsPost) return jsonResponse({ message: 'You do not have permission to submit this article.' }, 403);
			status = 'pending_review';
		}
	} else if (action === 'publish') {
		if (!canPublishBlogPost(member)) return jsonResponse({ message: 'You do not have permission to publish articles.' }, 403);
		status = 'published';
	} else if (action === 'archive') {
		if (!canDeleteBlogPost(member, post.author_id)) return jsonResponse({ message: 'You do not have permission to archive articles.' }, 403);
		status = 'archived';
	} else if (action === 'request_changes') {
		if (!canPublishBlogPost(member)) return jsonResponse({ message: 'You do not have permission to review articles.' }, 403);
		status = 'changes_requested';
	}
	if (!status) return jsonResponse({ message: 'Invalid article action.' }, 400);
	const now = new Date().toISOString();
	try {
		await env.IDEAS_DB.prepare(
			`UPDATE blog_posts SET status = ?, published_at = ?, updated_at = ? WHERE id = ?`,
		).bind(status, status === 'published' ? (post.published_at || now) : post.published_at, now, postId).run();
		const messages: Record<string, string> = { pending_review: 'Submitted for review.', published: 'Article published.', archived: 'Article archived.', changes_requested: 'Changes requested.' };
		return jsonResponse({ message: messages[status] }, 200);
	} catch (error) {
		console.error('Could not transition blog article.', error);
		return jsonResponse({ message: 'The article status could not be changed.' }, 503);
	}
}

async function deleteWorkspaceBlogPost(request: Request, env: WorkerEnvironment, postId: string): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) return member;
	const post = await env.IDEAS_DB.prepare('SELECT author_id FROM blog_posts WHERE id = ? LIMIT 1').bind(postId).first<{ author_id: string }>();
	if (!post) return jsonResponse({ message: 'Article not found.' }, 404);
	if (!canDeleteBlogPost(member, post.author_id)) return jsonResponse({ message: 'You do not have permission to delete this article.' }, 403);
	await env.IDEAS_DB.prepare('DELETE FROM blog_posts WHERE id = ?').bind(postId).run();
	return jsonResponse({ message: 'Article deleted.' }, 200);
}

async function handleOrganizationMemberApi(request: Request, env: WorkerEnvironment, url: URL): Promise<Response> {
	if (url.pathname === '/api/member/blog/images') {
		return request.method === 'PUT' ? uploadWorkspaceBlogImage(request, env) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/blog/posts') {
		return request.method === 'GET'
			? getWorkspaceBlogPosts(request, env)
			: request.method === 'POST'
				? createWorkspaceBlogPost(request, env)
				: apiMethodNotAllowed();
	}
	const memberBlogRoute = url.pathname.match(/^\/api\/member\/blog\/posts\/([0-9a-f-]{36})$/i);
	if (memberBlogRoute) {
		if (request.method === 'PUT') return updateWorkspaceBlogPost(request, env, memberBlogRoute[1]);
		if (request.method === 'DELETE') return deleteWorkspaceBlogPost(request, env, memberBlogRoute[1]);
		return apiMethodNotAllowed();
	}
	const memberBlogActionRoute = url.pathname.match(/^\/api\/member\/blog\/posts\/([0-9a-f-]{36})\/(submit|publish|archive|request_changes)$/i);
	if (memberBlogActionRoute) {
		return request.method === 'POST'
			? transitionWorkspaceBlogPost(request, env, memberBlogActionRoute[1], memberBlogActionRoute[2] as 'submit' | 'publish' | 'archive' | 'request_changes')
			: apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/profile/discord/callback') {
		return request.method === 'GET' ? completeDiscordConnection(request, env, url) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/profile/discord/connect') {
		return request.method === 'POST' ? beginDiscordConnection(request, env) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/profile/discord') {
		return request.method === 'DELETE'
			? updateOrganizationMemberAvatar(request, env, 'disconnect-discord')
			: apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/profile/avatar/uploaded') {
		return request.method === 'GET' ? getOrganizationMemberUploadedAvatar(request, env) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/profile/avatar/staged') {
		return request.method === 'DELETE' ? discardStagedOrganizationMemberAvatar(request, env) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/profile/avatar/upload') {
		if (request.method === 'PUT') {
			return uploadOrganizationMemberAvatar(request, env);
		}
		return request.method === 'DELETE'
			? updateOrganizationMemberAvatar(request, env, 'remove-upload')
			: apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/profile/avatar/use-upload') {
		return request.method === 'POST'
			? updateOrganizationMemberAvatar(request, env, 'use-upload')
			: apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/profile/avatar/use-discord') {
		return request.method === 'POST'
			? updateOrganizationMemberAvatar(request, env, 'use-discord')
			: apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/blog/authors') {
		return request.method === 'GET' ? getWorkspaceBlogAuthors(request, env) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/auth/login') {
		return request.method === 'POST' ? loginOrganizationMember(request, env) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/auth/logout') {
		return request.method === 'POST' ? logoutOrganizationMember(request, env) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/auth/password') {
		return request.method === 'POST' ? changeOrganizationMemberPassword(request, env) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/auth/security') {
		return request.method === 'GET' ? getOrganizationMemberSecurity(request, env) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/auth/security/sessions/revoke-others') {
		return request.method === 'POST' ? revokeOtherOrganizationMemberSessions(request, env) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/auth/security/sessions/revoke-all') {
		return request.method === 'POST' ? revokeAllOrganizationMemberSessions(request, env) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/auth/session') {
		return request.method === 'GET' ? refreshOrganizationMemberSession(request, env) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/profile') {
		if (request.method === 'GET') {
			return getOrganizationMemberProfile(request, env);
		}
		return request.method === 'PUT' ? updateOrganizationMemberProfile(request, env) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/account/deletion') {
		if (request.method === 'GET') {
			return getOrganizationMemberDeletionRequest(request, env);
		}
		if (request.method === 'POST') {
			return requestOrganizationMemberDeletion(request, env);
		}
		return request.method === 'DELETE' ? cancelOrganizationMemberDeletion(request, env) : apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/management/members') {
		if (request.method === 'GET') {
			return getManagedOrganizationMembers(request, env);
		}
		return request.method === 'POST' ? createManagedOrganizationMember(request, env) : apiMethodNotAllowed();
	}
	const managedMemberPasswordResetRoute = url.pathname.match(/^\/api\/member\/management\/members\/([0-9a-f-]{36})\/password-reset$/i);
	if (managedMemberPasswordResetRoute) {
		return request.method === 'POST'
			? resetManagedOrganizationMemberPassword(request, env, managedMemberPasswordResetRoute[1])
			: apiMethodNotAllowed();
	}
	const managedMemberRoute = url.pathname.match(/^\/api\/member\/management\/members\/([0-9a-f-]{36})$/i);
	if (managedMemberRoute) {
		if (request.method === 'DELETE') {
			return removeManagedOrganizationMember(request, env, managedMemberRoute[1]);
		}
		return request.method === 'PUT'
			? updateManagedOrganizationMember(request, env, managedMemberRoute[1])
			: apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/management/deletion-requests') {
		return request.method === 'GET' ? getManagedOrganizationDeletionRequests(request, env) : apiMethodNotAllowed();
	}
	const deletionRequestRoute = url.pathname.match(/^\/api\/member\/management\/deletion-requests\/([0-9a-f-]{36})$/i);
	if (deletionRequestRoute) {
		return request.method === 'POST'
			? updateManagedOrganizationDeletionRequest(request, env, deletionRequestRoute[1])
			: apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/announcements') {
		if (request.method === 'GET') {
			return getOrganizationAnnouncements(request, env);
		}
		return request.method === 'POST' ? createOrganizationAnnouncement(request, env) : apiMethodNotAllowed();
	}
	const announcementReadRoute = url.pathname.match(/^\/api\/member\/announcements\/([0-9a-f-]{36})\/read$/i);
	if (announcementReadRoute) {
		return request.method === 'POST'
			? markOrganizationAnnouncementRead(request, env, announcementReadRoute[1])
			: apiMethodNotAllowed();
	}
	const ideaReadRoute = url.pathname.match(/^\/api\/member\/ideas\/([0-9a-f-]{36})\/read$/i);
	if (ideaReadRoute) {
		return request.method === 'POST'
			? markWorkspaceIdeaRead(request, env, ideaReadRoute[1])
			: apiMethodNotAllowed();
	}
	if (url.pathname === '/api/member/ideas') {
		return request.method === 'GET' ? getWorkspaceIdeas(request, env) : apiMethodNotAllowed();
	}
	const ideaRoute = url.pathname.match(/^\/api\/member\/ideas\/([0-9a-f-]{36})(?:\/replies)?$/i);
	if (ideaRoute) {
		return url.pathname.endsWith('/replies')
			? request.method === 'POST'
				? createIdeaReply(request, env, ideaRoute[1])
				: apiMethodNotAllowed()
			: request.method === 'GET'
				? getWorkspaceIdeaConversation(request, env, ideaRoute[1])
				: apiMethodNotAllowed();
	}
	return jsonResponse({ message: 'Not found.' }, 404);
}

function isIdeaSubmission(input: unknown): input is IdeaSubmission {
	if (typeof input !== 'object' || input === null) {
		return false;
	}

	const submission = input as Record<string, unknown>;
	return typeof submission.name === 'string'
		&& submission.name.trim().length > 0
		&& submission.name.trim().length <= 100
		&& typeof submission.email === 'string'
		&& submission.email.length <= 254
		&& /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(submission.email)
		&& typeof submission.title === 'string'
		&& submission.title.trim().length > 0
		&& submission.title.trim().length <= 120
		&& typeof submission.description === 'string'
		&& submission.description.trim().length >= 10
		&& submission.description.trim().length <= 5000;
}

function escapeHtml(text: string): string {
	return text.replace(/[&<>"']/g, (character) => {
		const entities: Record<string, string> = {
			'&': '&amp;',
			'<': '&lt;',
			'>': '&gt;',
			'"': '&quot;',
			"'": '&#39;',
		};
		return entities[character];
	});
}

async function saveLocalEmailPreview(
	email: OutgoingEmail,
	env: WorkerEnvironment,
): Promise<EmailDelivery> {
	try {
		await env.IDEAS_DB.prepare(
			'INSERT INTO local_email_previews (id, recipient, subject, html, text, created_at) VALUES (?, ?, ?, ?, ?, ?)',
		).bind(
			crypto.randomUUID(),
			email.to,
			email.subject,
			email.html,
			email.text,
			new Date().toISOString(),
		).run();
		return 'preview';
	} catch (error) {
		console.error('Could not save an email to the local preview inbox.', error);
		return 'failed';
	}
}

async function sendConfirmationEmail(
	submission: IdeaSubmission,
	env: WorkerEnvironment,
): Promise<EmailDelivery> {
	const title = escapeHtml(submission.title.trim());
	const name = escapeHtml(submission.name.trim());
	const description = escapeHtml(submission.description.trim()).replace(/\r?\n/g, '<br>');
	const greetingName = name || 'there';
	const subject = 'Thanks for sharing your idea with Kyouroga';
	const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Idea received</title></head>
<body style="margin:0;padding:24px 12px;background:#eef2f6;color:#17283f;font-family:Arial,Helvetica,sans-serif;">
<div style="max-width:680px;margin:0 auto;overflow:hidden;border:1px solid #dce3eb;border-radius:16px;background:#fff;">
<div style="padding:24px 28px;background:#17283f;color:#fff;text-align:center;"><div style="font-size:22px;font-weight:700;letter-spacing:2px;">KYOUROGA</div><div style="margin-top:7px;color:#d3dce8;font-size:12px;letter-spacing:1px;">A NOTE FROM OUR TEAM</div></div>
<div style="padding:32px 28px;"><div style="display:inline-block;border-radius:999px;padding:6px 11px;background:#e6f5eb;color:#216b3a;font-size:12px;font-weight:700;">Idea received</div>
<h1 style="margin:18px 0 12px;color:#17283f;font-size:27px;line-height:1.25;">Thanks for sharing, ${greetingName}.</h1>
<p style="margin:0;color:#52647a;font-size:16px;line-height:1.7;">Your idea, <strong style="color:#17283f;">${title}</strong>, has made it to us. Thanks for taking the time to write it up and send it our way.</p>
<div style="height:1px;margin:24px 0;background:#dce3eb;"></div><h2 style="margin:0 0 9px;color:#17283f;font-size:17px;">What happens next?</h2>
<p style="margin:0;color:#52647a;font-size:15px;line-height:1.7;">We’ll read through it and consider how it might fit with the projects we’re working on. We can’t promise every idea will become a project, but we appreciate hearing what you think would be useful.</p>
<div style="margin-top:18px;border-radius:10px;padding:16px;background:#f1f5f9;"><div style="color:#60738a;font-size:11px;font-weight:700;letter-spacing:.7px;">YOUR IDEA</div>
<div style="margin-top:7px;color:#17283f;font-size:15px;font-weight:700;">${title}</div><div style="margin-top:8px;color:#52647a;font-size:14px;line-height:1.65;">${description}</div>
<div style="margin-top:12px;padding-top:11px;border-top:1px solid #dce3eb;color:#60738a;font-size:12px;">Received successfully</div></div>
<p style="margin:14px 0 0;color:#17283f;font-size:15px;font-weight:700;">The Kyouroga team</p></div>
<div style="padding:21px 20px;background:#f1f5f9;text-align:center;"><div style="color:#17283f;font-size:14px;font-weight:700;">Stay in touch</div>
<div style="margin-top:12px;font-size:13px;"><a href="https://kyouroga.org" style="margin:0 8px;color:#315d9b;text-decoration:none;">Website</a><a href="https://kyouroga.org/projects/" style="margin:0 8px;color:#315d9b;text-decoration:none;">Projects</a><a href="https://github.com/Kyouroga" style="margin:0 8px;color:#315d9b;text-decoration:none;">GitHub</a><a href="mailto:support@kyouroga.org" style="margin:0 8px;color:#315d9b;text-decoration:none;">Contact</a></div>
<div style="height:1px;margin:18px 0 13px;background:#d0dbe7;"></div><div style="color:#60738a;font-size:12px;line-height:1.6;">© 2026 Kyouroga<br>You received this message because you shared an idea with us.</div></div>
</div></body></html>`;
	const text = `Hi ${submission.name.trim()},

Thanks for sharing, "${submission.title.trim()}". Your idea has made it to us, and we appreciate you taking the time to send it.

What happens next?
We’ll read through it and consider how it might fit with the projects we’re working on. We can’t promise every idea will become a project, but we appreciate hearing what you think would be useful.

Your idea:
${submission.description.trim()}

The Kyouroga team

https://kyouroga.org`;
	if (env.LOCAL_EMAIL_PREVIEW === 'true') {
		return saveLocalEmailPreview({ to: submission.email.trim(), subject, html, text }, env);
	}
	const response = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: {
			'Authorization': `Bearer ${env.RESEND_API_KEY}`,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({
			from: env.IDEAS_FROM_EMAIL,
			to: [submission.email.trim()],
			subject: 'Thanks for sharing your idea with Kyouroga',
			html: `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Idea received</title></head>
  <body style="margin:0;padding:24px 12px;background:#eef2f6;color:#17283f;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:680px;margin:0 auto;overflow:hidden;border:1px solid #dce3eb;border-radius:16px;background:#ffffff;">
      <div style="padding:24px 28px;background:#17283f;color:#ffffff;text-align:center;">
        <div style="font-size:22px;font-weight:700;letter-spacing:2px;">KYOUROGA</div>
        <div style="margin-top:7px;color:#d3dce8;font-size:12px;letter-spacing:1px;">A NOTE FROM OUR TEAM</div>
      </div>
      <div style="padding:32px 28px;">
        <div style="display:inline-block;border-radius:999px;padding:6px 11px;background:#e6f5eb;color:#216b3a;font-size:12px;font-weight:700;">Idea received</div>
        <h1 style="margin:18px 0 12px;color:#17283f;font-size:27px;line-height:1.25;">Thanks for sharing, ${greetingName}.</h1>
        <p style="margin:0;color:#52647a;font-size:16px;line-height:1.7;">Your idea, <strong style="color:#17283f;">${title}</strong>, has made it to us. Thanks for taking the time to write it up and send it our way.</p>
        <div style="height:1px;margin:24px 0;background:#dce3eb;"></div>
        <h2 style="margin:0 0 9px;color:#17283f;font-size:17px;">What happens next?</h2>
        <p style="margin:0;color:#52647a;font-size:15px;line-height:1.7;">We’ll read through it and consider how it might fit with the projects we’re working on. We can’t promise every idea will become a project, but we appreciate hearing what you think would be useful.</p>
        <div style="margin-top:18px;border-radius:10px;padding:16px;background:#f1f5f9;">
          <div style="color:#60738a;font-size:11px;font-weight:700;letter-spacing:.7px;">YOUR IDEA</div>
          <div style="margin-top:7px;color:#17283f;font-size:15px;font-weight:700;">${title}</div>
          <div style="margin-top:8px;color:#52647a;font-size:14px;line-height:1.65;">${description}</div>
          <div style="margin-top:12px;padding-top:11px;border-top:1px solid #dce3eb;color:#60738a;font-size:12px;">Received successfully</div>
        </div>
        <p style="margin:14px 0 0;color:#17283f;font-size:15px;font-weight:700;">The Kyouroga team</p>
      </div>
      <div style="padding:21px 20px;background:#f1f5f9;text-align:center;">
        <div style="color:#17283f;font-size:14px;font-weight:700;">Stay in touch</div>
        <div style="margin-top:12px;font-size:13px;">
          <a href="https://kyouroga.org" style="margin:0 8px;color:#315d9b;text-decoration:none;">Website</a>
          <a href="https://kyouroga.org/projects/" style="margin:0 8px;color:#315d9b;text-decoration:none;">Projects</a>
          <a href="https://github.com/Kyouroga" style="margin:0 8px;color:#315d9b;text-decoration:none;">GitHub</a>
          <a href="mailto:support@kyouroga.org" style="margin:0 8px;color:#315d9b;text-decoration:none;">Contact</a>
        </div>
        <div style="height:1px;margin:18px 0 13px;background:#d0dbe7;"></div>
        <div style="color:#60738a;font-size:12px;line-height:1.6;">© 2026 Kyouroga<br>You received this message because you shared an idea with us.</div>
      </div>
    </div>
  </body>
</html>`,
			text: `Hi ${submission.name.trim()},

Thanks for sharing, "${submission.title.trim()}". Your idea has made it to us, and we appreciate you taking the time to send it.

What happens next?
We’ll read through it and consider how it might fit with the projects we’re working on. We can’t promise every idea will become a project, but we appreciate hearing what you think would be useful.

Your idea:
${submission.description.trim()}

The Kyouroga team

https://kyouroga.org`,
		}),
	});

	if (!response.ok) {
		const providerMessage = await response.text();
		console.error('Resend failed to send an idea confirmation.', response.status, providerMessage);
		return 'failed';
	}
	return 'sent';
}

async function submitIdea(request: Request, env: WorkerEnvironment): Promise<Response> {
	if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
		return jsonResponse({ message: 'Please submit the idea using the form.' }, 415);
	}

	let rawBody: string;
	try {
		rawBody = await request.text();
	} catch (error) {
		console.error('Could not read an idea submission request.', error);
		return jsonResponse({ message: 'The submission could not be read. Please check the form and try again.' }, 400);
	}

	if (new TextEncoder().encode(rawBody).length > 7000) {
		return jsonResponse({ message: 'Your submission is too large.' }, 413);
	}

	let body: unknown;
	try {
		body = JSON.parse(rawBody);
	} catch (error) {
		console.error('Could not parse an idea submission request.', error);
		return jsonResponse({ message: 'The submission could not be read. Please check the form and try again.' }, 400);
	}

	if (!isIdeaSubmission(body)) {
		return jsonResponse({ message: 'Please check the required fields and try again.' }, 400);
	}

	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The submission could not be accepted.' }, 403);
	}

	if (env.LOCAL_EMAIL_PREVIEW !== 'true' && (!env.RESEND_API_KEY || !env.IDEAS_FROM_EMAIL)) {
		console.error('Idea submission email settings are missing.');
		return jsonResponse({ message: 'Submissions are temporarily unavailable. Please try again later.' }, 503);
	}

	const clientIp = getClientIp(request);
	if (!clientIp) {
		console.error('Cloudflare did not provide a client IP for idea-submission rate limiting.');
		return jsonResponse({ message: 'Submissions are temporarily unavailable. Please try again later.' }, 503);
	}

	let dailyLimit: { submission_count: number } | null;
	try {
		const ipHash = await sha256(clientIp);
		const submissionDate = new Date().toISOString().slice(0, 10);
		dailyLimit = await env.IDEAS_DB.prepare(
			`INSERT INTO idea_submission_daily_limits (ip_hash, submission_date, submission_count)
			VALUES (?, ?, 1)
			ON CONFLICT(ip_hash) DO UPDATE SET
				submission_date = excluded.submission_date,
				submission_count = CASE
					WHEN idea_submission_daily_limits.submission_date = excluded.submission_date
					THEN idea_submission_daily_limits.submission_count + 1
					ELSE 1
				END
			WHERE idea_submission_daily_limits.submission_date <> excluded.submission_date
				OR idea_submission_daily_limits.submission_count < 2
			RETURNING submission_count`,
		).bind(ipHash, submissionDate).first<{ submission_count: number }>();
	} catch (error) {
		console.error('The daily idea-submission limit check failed.', error);
		return jsonResponse({ message: 'Submissions are temporarily unavailable. Please try again later.' }, 503);
	}
	if (!dailyLimit) {
		return jsonResponse({ message: 'This network has reached the limit of 2 ideas for today. Please try again tomorrow.' }, 429);
	}

	const submission: IdeaSubmission = {
		name: body.name.trim(),
		email: body.email.trim(),
		title: body.title.trim(),
		description: body.description.trim(),
	};
	const id = crypto.randomUUID();
	const createdAt = new Date().toISOString();

	try {
		await env.IDEAS_DB.prepare(
			'INSERT INTO ideas (id, name, email, title, description, created_at) VALUES (?, ?, ?, ?, ?, ?)',
		).bind(id, submission.name, submission.email, submission.title, submission.description, createdAt).run();
	} catch (error) {
		console.error('Could not save an idea submission to D1.', error);
		return jsonResponse({ message: 'We could not save your idea. Please try again later.' }, 503);
	}

	let emailDelivery: EmailDelivery;
	try {
		emailDelivery = await sendConfirmationEmail(submission, env);
		if (emailDelivery === 'failed') {
			return jsonResponse({
				message: 'Your idea was saved, but we could not send the confirmation email. Please contact support@kyouroga.org if you need help.',
				emailSent: false,
			}, 201);
		}
	} catch (error) {
		console.error('An error occurred while sending an idea confirmation.', error);
		return jsonResponse({
			message: 'Your idea was saved, but we could not send the confirmation email. Please contact support@kyouroga.org if you need help.',
			emailSent: false,
		}, 201);
	}

	return jsonResponse({
		message: emailDelivery === 'preview'
			? 'Your idea was saved. The confirmation email is available in the local email preview.'
			: 'Your idea was submitted successfully. A confirmation email is on its way.',
		emailSent: emailDelivery === 'sent',
		emailPreview: emailDelivery === 'preview',
	}, 201);
}

function isIdeaReply(input: unknown): input is { body: string } {
	if (typeof input !== 'object' || input === null) {
		return false;
	}
	const reply = input as Record<string, unknown>;
	return typeof reply.body === 'string'
		&& reply.body.trim().length > 0
		&& reply.body.trim().length <= 5000;
}

async function sendIdeaReplyEmail(
	idea: WorkspaceIdeaRecord,
	member: OrganizationMemberAccount,
	body: string,
	env: WorkerEnvironment,
): Promise<EmailDelivery> {
	const title = escapeHtml(idea.title);
	const name = escapeHtml(idea.name);
	const memberName = escapeHtml(member.name);
	const replyBody = escapeHtml(body).replace(/\r?\n/g, '<br>');
	const emailSubject = `Re: ${idea.title.replace(/[\r\n]+/g, ' ').trim()}`;
	const outgoingEmail: OutgoingEmail = {
		to: idea.email,
		replyTo: env.IDEA_REPLY_TO,
		subject: emailSubject,
		html: `<p>Hi ${name},</p><p>${replyBody}</p><p>— ${memberName}<br>Kyouroga</p><hr><p style="color:#68778b;font-size:13px;">About your idea: <strong>${title}</strong></p>`,
		text: `Hi ${idea.name},\n\n${body}\n\n— ${member.name}\nKyouroga\n\nAbout your idea: ${idea.title}`,
	};
	if (env.LOCAL_EMAIL_PREVIEW === 'true') {
		return saveLocalEmailPreview(outgoingEmail, env);
	}
	const response = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: {
			'Authorization': `******`,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({
			from: env.IDEAS_FROM_EMAIL,
			reply_to: env.IDEA_REPLY_TO,
			to: [outgoingEmail.to],
			subject: outgoingEmail.subject,
			html: outgoingEmail.html,
			text: outgoingEmail.text,
		}),
	});

	if (!response.ok) {
		console.error('Resend failed to send an organization member reply.', response.status);
		return 'failed';
	}
	return 'sent';
}

async function getWorkspaceIdeas(request: Request, env: WorkerEnvironment): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	if (!canAccessIdeas(member)) {
		return jsonResponse({ message: 'Contributors do not have access to idea submissions.' }, 403);
	}
	try {
		const queryResult = await env.IDEAS_DB.prepare(
			'SELECT i.id, i.name, i.email, i.title, i.description, i.created_at, (r.idea_id IS NOT NULL) AS is_read FROM ideas i LEFT JOIN organization_member_idea_reads r ON r.idea_id = i.id AND r.member_id = ? ORDER BY i.created_at DESC',
		).bind(member.id).all<WorkspaceIdeaRecord>();
		return jsonResponse({
			ideas: queryResult.results.map((idea) => ({ ...idea, is_read: Boolean(idea.is_read) })),
		}, 200);
	} catch (error) {
		console.error('Could not load ideas for the organization workspace.', error);
		return jsonResponse({ message: 'Could not load submissions right now.' }, 503);
	}
}

async function markWorkspaceIdeaRead(request: Request, env: WorkerEnvironment, ideaId: string): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The idea could not be updated.' }, 403);
	}
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	if (!canAccessIdeas(member)) {
		return jsonResponse({ message: 'Contributors do not have access to idea submissions.' }, 403);
	}
	try {
		await env.IDEAS_DB.prepare(
			'INSERT INTO organization_member_idea_reads (member_id, idea_id, read_at) SELECT ?, id, ? FROM ideas WHERE id = ? ON CONFLICT(member_id, idea_id) DO NOTHING',
		).bind(member.id, new Date().toISOString(), ideaId).run();
		return jsonResponse({ message: 'Idea marked as read.' }, 200);
	} catch (error) {
		console.error('Could not mark an organization idea as read.', error);
		return jsonResponse({ message: 'The idea could not be updated right now.' }, 503);
	}
}

async function getWorkspaceIdeaConversation(request: Request, env: WorkerEnvironment, ideaId: string): Promise<Response> {
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	if (!canAccessIdeas(member)) {
		return jsonResponse({ message: 'Contributors do not have access to idea submissions.' }, 403);
	}
	try {
		const idea = await env.IDEAS_DB.prepare(
			'SELECT id, name, email, title, description, created_at FROM ideas WHERE id = ?',
		).bind(ideaId).first<WorkspaceIdeaRecord>();
		if (!idea) {
			return jsonResponse({ message: 'That idea could not be found.' }, 404);
		}
		const replies = await env.IDEAS_DB.prepare(
			'SELECT r.id, m.name AS developer_name, r.body, r.created_at, r.email_status FROM idea_replies r JOIN organization_members m ON m.id = r.member_id WHERE r.idea_id = ? ORDER BY r.created_at ASC',
		).bind(ideaId).all<IdeaReplyRecord>();
		return jsonResponse({ idea, replies: replies.results }, 200);
	} catch (error) {
		console.error('Could not load an idea conversation.', error);
		return jsonResponse({ message: 'Could not load this idea right now.' }, 503);
	}
}

async function createIdeaReply(
	request: Request,
	env: WorkerEnvironment,
	ideaId: string,
): Promise<Response> {
	if (!hasSameOrigin(request, env)) {
		return jsonResponse({ message: 'The reply could not be accepted.' }, 403);
	}
	const member = await requireOrganizationMember(request, env);
	if (member instanceof Response) {
		return member;
	}
	if (!canAccessIdeas(member)) {
		return jsonResponse({ message: 'Contributors cannot reply to idea submissions.' }, 403);
	}
	let allowed: boolean;
	try {
		allowed = await checkRateLimit(env.MEMBER_REPLY_LIMITER, member.id);
	} catch {
		return jsonResponse({ message: 'Replies are temporarily unavailable.' }, 503);
	}
	if (!allowed) {
		return jsonResponse({ message: 'You have sent several replies recently. Please wait a minute and try again.' }, 429);
	}
	if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
		return jsonResponse({ message: 'Please enter a reply and try again.' }, 415);
	}
	const replyRequest = await readJsonBody(request, 7000);
	if (!isIdeaReply(replyRequest)) {
		return jsonResponse({ message: 'Replies must be between 1 and 5,000 characters.' }, 400);
	}
	if (env.LOCAL_EMAIL_PREVIEW !== 'true' && (!env.RESEND_API_KEY || !env.IDEAS_FROM_EMAIL || !env.IDEA_REPLY_TO)) {
		console.error('Idea reply email settings are missing.');
		return jsonResponse({ message: 'Reply email is not configured yet.' }, 503);
	}

	let idea: WorkspaceIdeaRecord | null;
	try {
		idea = await env.IDEAS_DB.prepare(
			'SELECT id, name, email, title, description, created_at FROM ideas WHERE id = ?',
		).bind(ideaId).first<WorkspaceIdeaRecord>();
	} catch (error) {
		console.error('Could not find the idea for a member reply.', error);
		return jsonResponse({ message: 'Could not load this idea right now.' }, 503);
	}
	if (!idea) {
		return jsonResponse({ message: 'That idea could not be found.' }, 404);
	}

	const replyId = crypto.randomUUID();
	const createdAt = new Date().toISOString();
	const replyBody = replyRequest.body.trim();
	try {
		await env.IDEAS_DB.prepare(
			'INSERT INTO idea_replies (id, idea_id, member_id, body, created_at, email_status) VALUES (?, ?, ?, ?, ?, ?)',
		).bind(replyId, ideaId, member.id, replyBody, createdAt, 'pending').run();
	} catch (error) {
		console.error('Could not save an organization member reply.', error);
		return jsonResponse({ message: 'Could not save this reply. Please try again.' }, 503);
	}

	let emailDelivery: EmailDelivery = 'failed';
	try {
		emailDelivery = await sendIdeaReplyEmail(idea, member, replyBody, env);
	} catch (error) {
		console.error('An error occurred while sending an organization member reply.', error);
	}
	try {
		await env.IDEAS_DB.prepare(
			'UPDATE idea_replies SET email_status = ? WHERE id = ?',
		).bind(emailDelivery, replyId).run();
	} catch (error) {
		console.error('Could not update idea reply delivery status.', error);
		return jsonResponse({
			message: 'The reply was saved, but its email delivery status could not be confirmed. Check the conversation before sending it again.',
			emailSent: false,
		}, 503);
	}

	return jsonResponse({
		message: emailDelivery === 'sent'
			? 'Reply sent.'
			: emailDelivery === 'preview'
				? 'Reply saved to the local email preview. No email was delivered.'
			: 'The reply was saved, but its email could not be sent. Please check the email settings and try again.',
		emailSent: emailDelivery === 'sent',
		emailPreview: emailDelivery === 'preview',
	}, 201);
}

async function cleanupExpiredIdeaSubmissionLimits(env: WorkerEnvironment): Promise<void> {
	const expirationDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
	try {
		await env.IDEAS_DB.prepare(
			'DELETE FROM idea_submission_daily_limits WHERE submission_date < ?',
		).bind(expirationDate).run();
	} catch (error) {
		console.error('Could not clean up expired idea-submission limits.', error);
	}
}

async function cleanupExpiredOrganizationMemberSecurityEvents(env: WorkerEnvironment): Promise<void> {
	const expirationDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
	try {
		await env.IDEAS_DB.prepare(
			'DELETE FROM organization_member_security_events WHERE created_at <= ?',
		).bind(expirationDate).run();
	} catch (error) {
		console.error('Could not clean up expired organization member security events.', error);
	}
}

async function localEmailPreviewPage(request: Request, env: WorkerEnvironment): Promise<Response> {
	const hostname = new URL(request.url).hostname;
	const localHost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
	if (env.LOCAL_EMAIL_PREVIEW !== 'true' || !localHost) {
		return jsonResponse({ message: 'Not found.' }, 404);
	}
	if (request.method !== 'GET') {
		return apiMethodNotAllowed();
	}

	try {
		const previewQuery = await env.IDEAS_DB.prepare(
			'SELECT id, recipient, subject, html, created_at FROM local_email_previews ORDER BY created_at DESC LIMIT 50',
		).all<{ id: string; recipient: string; subject: string; html: string; created_at: string }>();
		const previews = previewQuery.results.map((email) => `
			<section class="email-preview">
				<header><div><h2>${escapeHtml(email.subject)}</h2><p>To: ${escapeHtml(email.recipient)}</p></div><time>${escapeHtml(email.created_at)}</time></header>
				<div class="preview-variants">
					<div class="preview-desktop"><h3>Desktop preview</h3><iframe title="Desktop email preview" sandbox="" srcdoc="${escapeHtml(email.html)}"></iframe></div>
					<div class="preview-mobile"><h3>Mobile preview</h3><iframe title="Mobile email preview" sandbox="" srcdoc="${escapeHtml(email.html)}"></iframe></div>
				</div>
			</section>
		`).join('');
		const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Local email previews</title><style>
			*{box-sizing:border-box}body{margin:0;padding:32px;background:#eef2f6;color:#17283f;font:15px Arial,Helvetica,sans-serif}.page{max-width:1280px;margin:0 auto}h1{margin:0;font-size:28px}.intro{margin:10px 0 26px;color:#52647a;line-height:1.55}.email-preview{margin:0 0 28px;border:1px solid #dce3eb;border-radius:14px;padding:22px;background:#fff;box-shadow:0 8px 26px rgba(15,23,42,.06)}header{display:flex;justify-content:space-between;gap:16px;margin-bottom:18px}header h2{margin:0 0 7px;font-size:18px}header p,header time{margin:0;color:#52647a;font-size:13px}.preview-variants{display:grid;grid-template-columns:minmax(0,1fr) 410px;align-items:start;gap:20px}.preview-variants h3{margin:0 0 9px;font-size:13px;color:#52647a}.preview-desktop iframe{display:block;width:100%;height:760px;border:1px solid #dce3eb;border-radius:8px;background:#eef2f6}.preview-mobile iframe{display:block;width:390px;max-width:100%;height:760px;border:1px solid #dce3eb;border-radius:8px;background:#eef2f6}@media(max-width:800px){body{padding:18px}.preview-variants{grid-template-columns:1fr}.preview-desktop iframe{height:680px}.preview-mobile iframe{width:390px;height:740px}.email-preview{padding:16px}header{flex-direction:column}}
		</style></head><body><main class="page"><h1>Local email previews</h1><p class="intro">These are saved locally for testing only. No emails have been delivered. ${previewQuery.results.length} preview${previewQuery.results.length === 1 ? '' : 's'} shown.</p>${previews || '<section class="email-preview">No emails yet. Submit an idea or send a reply to create a preview.</section>'}</main></body></html>`;
		return new Response(page, {
			headers: {
				'Content-Type': 'text/html; charset=utf-8',
				'Cache-Control': 'no-store',
				'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
				'X-Content-Type-Options': 'nosniff',
				'Referrer-Policy': 'no-referrer',
			},
		});
	} catch (error) {
		console.error('Could not load local email previews.', error);
		return jsonResponse({ message: 'Could not load local email previews.' }, 503);
	}
}

async function handleLegacyLeadApi(request: Request, env: WorkerEnvironment, url: URL): Promise<Response> {
	const memberUrl = new URL(url);
	memberUrl.pathname = url.pathname.replace('/api/lead/', '/api/member/');
	return handleOrganizationMemberApi(request, env, memberUrl);
}

// Worker entry point: scheduled work runs in the background, while fetch handles browser and API requests.
export default {
	scheduled(_controller: ScheduledController, env: WorkerEnvironment, context: WorkerExecutionContext): void {
		context.waitUntil(completeScheduledOrganizationMemberDeletions(env));
		if (new Date().getUTCMinutes() === 0) {
			context.waitUntil(cleanupExpiredIdeaSubmissionLimits(env));
			context.waitUntil(cleanupExpiredOrganizationMemberSecurityEvents(env));
		}
	},
	async fetch(request: Request, env: WorkerEnvironment): Promise<Response> {
		const url = new URL(request.url);
		// API routes are checked first; anything that remains is passed to the static assets server.
		if (url.pathname === '/__local/email-previews') {
			return localEmailPreviewPage(request, env);
		}
		if (url.pathname.startsWith('/api/lead/')) {
			return handleLegacyLeadApi(request, env, url);
		}
		if (url.pathname === '/api/blog/posts') {
			return request.method === 'GET' ? getPublicBlogPosts(env) : apiMethodNotAllowed();
		}
		const publicBlogImageRoute = url.pathname.match(/^\/api\/blog\/images\/([0-9a-f-]{36})$/i);
		if (publicBlogImageRoute) {
			return request.method === 'GET' ? getPublicBlogImage(env, publicBlogImageRoute[1]) : apiMethodNotAllowed();
		}
		const publicBlogRoute = url.pathname.match(/^\/api\/blog\/posts\/([a-z0-9-]+)$/i);
		if (publicBlogRoute) {
			return request.method === 'GET' ? getPublicBlogPost(env, publicBlogRoute[1]) : apiMethodNotAllowed();
		}
		if (url.pathname === '/api/about/members') {
			return request.method === 'GET' ? getPublicOrganizationMembers(env) : apiMethodNotAllowed();
		}
		const publicAvatarRoute = url.pathname.match(/^\/api\/about\/member-avatars\/([0-9a-f-]{36})$/i);
		if (publicAvatarRoute) {
			return request.method === 'GET'
				? getPublicOrganizationMemberAvatar(env, publicAvatarRoute[1])
				: apiMethodNotAllowed();
		}
		if (url.pathname.startsWith('/api/member/')) {
			return handleOrganizationMemberApi(request, env, url);
		}
		if (url.pathname === '/api/ideas') {
			if (request.method !== 'POST') {
				return jsonResponse({ message: 'Method not allowed.' }, 405);
			}
			return submitIdea(request, env);
		}

		return env.ASSETS.fetch(request);
	},
} satisfies WorkerHandler;
