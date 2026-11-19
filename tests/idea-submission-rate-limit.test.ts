import { describe, expect, it } from 'vitest';
import worker from '../src/worker';

const ideaPayload = {
	name: 'Idea submitter',
	email: 'idea@example.org',
	title: 'A project idea',
	description: 'A detailed project idea for testing.',
};

function createEnvironment() {
	const submissionsByIp = new Map<string, { date: string; count: number }>();
	const statements: Array<{ query: string; values: string[] }> = [];
	let savedIdeas = 0;
	const environment = {
		ASSETS: { fetch: async () => new Response() },
		IDEAS_DB: {
			prepare(query: string) {
				const values: string[] = [];
				const statement = {
					bind(...boundValues: string[]) {
						values.push(...boundValues);
						return statement;
					},
					async run() {
						statements.push({ query, values });
						if (query.includes('INSERT INTO ideas')) savedIdeas += 1;
						return {};
					},
					async first<T>() {
						statements.push({ query, values });
						if (query.includes('INSERT INTO idea_submission_daily_limits')) {
							const [ipHash, date] = values;
							const current = submissionsByIp.get(ipHash);
							if (current?.date === date && current.count >= 2) return null;
							const count = current?.date === date ? current.count + 1 : 1;
							submissionsByIp.set(ipHash, { date, count });
							return { submission_count: count } as T;
						}
						return null;
					},
					async all<T>() {
						return { results: [] as T[] };
					},
				};
				return statement;
			},
			async batch() {
				return [];
			},
		},
		MEMBER_LOGIN_LIMITER: { limit: async () => ({ success: true }) },
		MEMBER_ACCOUNT_LOGIN_LIMITER: { limit: async () => ({ success: true }) },
		MEMBER_REPLY_LIMITER: { limit: async () => ({ success: true }) },
		RESEND_API_KEY: '',
		IDEAS_FROM_EMAIL: '',
		IDEA_REPLY_TO: '',
		LOCAL_EMAIL_PREVIEW: 'true',
	};
	return {
		environment: environment satisfies Parameters<typeof worker.fetch>[1],
		statements,
		getSavedIdeas: () => savedIdeas,
	};
}

function submitIdeaRequest(ip?: string): Request {
	return new Request('https://kyouroga.example/api/ideas', {
		method: 'POST',
		headers: {
			Origin: 'https://kyouroga.example',
			'Content-Type': 'application/json',
			...(ip ? { 'CF-Connecting-IP': ip } : {}),
		},
		body: JSON.stringify(ideaPayload),
	});
}

describe('idea submission daily limit', () => {
	it('allows two submissions per IP and blocks further submissions for that day', async () => {
		const { environment, statements, getSavedIdeas } = createEnvironment();
		const first = await worker.fetch(submitIdeaRequest('192.0.2.1'), environment);
		const second = await worker.fetch(submitIdeaRequest('192.0.2.1'), environment);
		const third = await worker.fetch(submitIdeaRequest('192.0.2.1'), environment);
		const otherIp = await worker.fetch(submitIdeaRequest('192.0.2.2'), environment);
		const result = await third.json() as { message: string };
		const limitChecks = statements.filter(({ query }) => query.includes('INSERT INTO idea_submission_daily_limits'));

		expect(first.status).toBe(201);
		expect(second.status).toBe(201);
		expect(third.status).toBe(429);
		expect(result.message).toContain('limit of 2 ideas for today');
		expect(otherIp.status).toBe(201);
		expect(getSavedIdeas()).toBe(3);
		expect(limitChecks).toHaveLength(4);
		expect(limitChecks[0].values[0]).toMatch(/^[a-f0-9]{64}$/);
		expect(limitChecks[0].values[0]).toBe(limitChecks[1].values[0]);
		expect(limitChecks[0].values[0]).not.toBe(limitChecks[3].values[0]);
	});

	it('fails closed when Cloudflare does not provide the client IP', async () => {
		const { environment, getSavedIdeas } = createEnvironment();
		const response = await worker.fetch(submitIdeaRequest(), environment);
		const result = await response.json() as { message: string };

		expect(response.status).toBe(503);
		expect(result.message).toContain('temporarily unavailable');
		expect(getSavedIdeas()).toBe(0);
	});
});
