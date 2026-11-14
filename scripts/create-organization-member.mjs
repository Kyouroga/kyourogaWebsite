import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID, webcrypto } from 'node:crypto';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { existsSync, mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const target = args.includes('--remote') ? '--remote' : '--local';
const grantAdminStaff = args.includes('--admin-staff');
const unsupportedArguments = args.filter((argument) => !['--remote', '--local', '--admin-staff'].includes(argument));
const email = unsupportedArguments.length === 1 ? unsupportedArguments[0].trim().toLowerCase() : '';
if (unsupportedArguments.length > 1 || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
	console.error('Usage: npm run create-organization-member -- member@example.org [--remote] [--admin-staff]');
	process.exit(1);
}

function ask(prompt) {
	const readline = createInterface({ input: process.stdin, output: process.stdout });
	return new Promise((resolveAnswer) => readline.question(prompt, (answer) => {
		readline.close();
		resolveAnswer(answer.trim());
	}));
}

function askSecret(prompt) {
	if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
		throw new Error('Run this command in an interactive terminal so the password can be entered without echo.');
	}
	return new Promise((resolveSecret, rejectSecret) => {
		let value = '';
		const input = process.stdin;
		const onData = (chunk) => {
			for (const character of chunk.toString('utf8')) {
				if (character === '\u0003') {
					input.setRawMode(false);
					input.pause();
					input.off('data', onData);
					process.stdout.write('\n');
					rejectSecret(new Error('Cancelled.'));
					return;
				}
				if (character === '\r' || character === '\n') {
					input.setRawMode(false);
					input.pause();
					input.off('data', onData);
					process.stdout.write('\n');
					resolveSecret(value);
					return;
				}
				if (character === '\u007f' || character === '\b') {
					value = value.slice(0, -1);
				} else if (character >= ' ') {
					value += character;
				}
			}
		};
		process.stdout.write(prompt);
		input.setRawMode(true);
		input.setEncoding('utf8');
		input.resume();
		input.on('data', onData);
	});
}

function sqlString(value) {
	return `'${value.replaceAll("'", "''")}'`;
}

function validateProfileUrl(label, value) {
	const trimmed = value.trim();
	if (!trimmed) {
		return '';
	}
	let parsed;
	try {
		const withoutProtocol = trimmed.replace(/^https?:\/\//i, '');
		if (/^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
			throw new Error();
		}
		parsed = new URL(`https://${withoutProtocol}`);
	} catch {
		throw new Error(`${label} must be a valid website URL, or left blank.`);
	}
	if (parsed.protocol !== 'https:' || !parsed.hostname.includes('.') || parsed.username || parsed.password || parsed.href.length > 300) {
		throw new Error(`${label} must be a valid website URL no longer than 300 characters.`);
	}
	return parsed.href;
}

try {
	const name = await ask('Member display name: ');
	const role = await ask('Role (Lead Developer, Developer, Collaborator, Contributor): ');
	const bio = await ask('Short public bio: ');
	const profileLinks = [];
	for (let index = 1; index <= 4; index += 1) {
		const link = validateProfileUrl(`Profile link ${index}`, await ask(`Profile link ${index} (optional): `));
		if (link) {
			profileLinks.push(link);
		}
	}
	const publicNote = await ask('Public note for the About page (optional): ');
	if (!name || name.length > 100) {
		throw new Error('Name must be between 1 and 100 characters.');
	}
	if (!['Lead Developer', 'Developer', 'Collaborator', 'Contributor'].includes(role)) {
		throw new Error('Choose Lead Developer, Developer, Collaborator, or Contributor.');
	}
	if (!bio || bio.length > 800) {
		throw new Error('Bio must be between 1 and 800 characters.');
	}
	if (publicNote.length > 60) {
		throw new Error('Public note must be 60 characters or fewer.');
	}
	const password = await askSecret('Member password (at least 14 characters): ');
	const confirmation = await askSecret('Confirm member password: ');
	if (password.length < 14 || password.length > 128) {
		throw new Error('Password must be between 14 and 128 characters.');
	}
	if (password !== confirmation) {
		throw new Error('Passwords do not match.');
	}

	const salt = randomBytes(16);
	const passwordHash = Buffer.from(await webcrypto.subtle.deriveBits({
		name: 'PBKDF2',
		salt,
		iterations: 210_000,
		hash: 'SHA-256',
	}, await webcrypto.subtle.importKey('raw', Buffer.from(password), 'PBKDF2', false, ['deriveBits']), 256)).toString('hex');
	const now = new Date().toISOString();
	const adminStaffValue = grantAdminStaff ? '1' : '0';
	const sql = `INSERT INTO organization_members (id, email, name, role, bio, profile_links, public_note, is_admin_staff, is_public, password_salt, password_hash, is_active, created_at, updated_at, password_changed_at) VALUES (${sqlString(randomUUID())}, ${sqlString(email)}, ${sqlString(name)}, ${sqlString(role)}, ${sqlString(bio)}, ${sqlString(JSON.stringify(profileLinks))}, ${sqlString(publicNote)}, ${adminStaffValue}, 1, ${sqlString(salt.toString('hex'))}, ${sqlString(passwordHash)}, 1, ${sqlString(now)}, ${sqlString(now)}, ${sqlString(now)}) ON CONFLICT(email) DO UPDATE SET name = excluded.name, role = excluded.role, bio = excluded.bio, profile_links = excluded.profile_links, public_note = excluded.public_note, password_salt = excluded.password_salt, password_hash = excluded.password_hash, password_changed_at = excluded.password_changed_at, is_admin_staff = CASE WHEN ${adminStaffValue} = 1 THEN 1 ELSE organization_members.is_admin_staff END, is_active = 1, updated_at = excluded.updated_at;\nDELETE FROM organization_member_sessions WHERE member_id = (SELECT id FROM organization_members WHERE email = ${sqlString(email)});`;
	const wrangler = resolve(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
	const tempDir = mkdtempSync(resolve(tmpdir(), 'kyouroga-member-'));
	const sqlFile = resolve(tempDir, 'create-member.sql');
	try {
		if (target === '--local') {
			execFileSync(process.execPath, [
				wrangler,
				'd1',
				'migrations',
				'apply',
				'kyouroga-idea-submissions',
				'--local',
			], { cwd: root, stdio: 'inherit' });
		}
		writeFileSync(sqlFile, sql, { encoding: 'utf8', mode: 0o600 });
		execFileSync(process.execPath, [
			wrangler,
			'd1',
			'execute',
			'kyouroga-idea-submissions',
			target,
			'--file',
			sqlFile,
		], { cwd: root, stdio: 'inherit' });
	} finally {
		if (existsSync(sqlFile)) {
			unlinkSync(sqlFile);
		}
		if (existsSync(tempDir)) {
			rmdirSync(tempDir);
		}
	}
	console.log(`Organization member account created or reset for ${email} (${target === '--local' ? 'local D1' : 'remote D1'}).`);
	if (grantAdminStaff) {
		console.log('Admin Staff access granted.');
	}
	console.log('Share the password with the member using a separate, secure channel.');
} catch (error) {
	console.error(error instanceof Error ? error.message : 'Could not create the organization member account.');
	process.exitCode = 1;
}
