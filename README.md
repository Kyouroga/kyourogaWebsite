# Kyouroga Website

The Kyouroga website, including the public Ideas form and a private workspace
for organization members.

## What you need

- Node.js and npm
- A Cloudflare account for deployment
- A Resend account and a verified sender address for live email

## Run the site locally

1. Install the project dependencies:

   ```sh
   npm install
   ```

2. Start the local site:

   ```sh
   npm run dev
   ```

   This applies the database migrations to a local Cloudflare D1 database,
   then starts the Vite development server and the local Worker. Vite serves
   the site with hot reload at <http://localhost:8787> and proxies API and
   email-preview requests to the Worker at <http://localhost:8788>. The dev
   server is also available to devices on your local network for mobile testing.

3. Open the public pages:

   - About the organization: <http://localhost:8787/about>
   - Submit an idea: <http://localhost:8787/projects/ideas>

   Local mode saves idea confirmations and developer replies to a preview
   inbox instead of sending email. Open
   <http://localhost:8787/__local/email-previews> to view the desktop and
   mobile email layouts.

### Test on a phone

1. Connect your phone and development computer to the same Wi-Fi network.
2. On Windows, run `ipconfig` in a terminal and find the **IPv4 Address**
   under your active Wi-Fi adapter (for example, `192.168.1.25`).
3. With `npm run dev` still running, open
   `http://192.168.1.25:8787` on your phone, replacing the example address
   with your computer's IPv4 address. You can open a specific page by adding
   its path, such as `/about` or `/projects/ideas`.

If Windows asks whether Node.js can communicate on a network, allow access on
private networks. If the page does not load, check that both devices are on
the same Wi-Fi and that your network does not isolate connected devices. This
address is for testing on your local network; it is not a public deployment.

### Test the organization workspace locally

From an interactive terminal in the project folder, create a local account:

```sh
npm run create-organization-member -- member@example.org
```

The command applies any pending local database migrations before creating the
account, so the local site does not need to be running. Enter the member's name,
role, public bio, up to four optional profile links, and a public note of up to
60 characters, then set their password. Sign in at
<http://localhost:8787/workspace>. Public roles are Lead Developer, Developer,
Collaborator, and Contributor. Members can edit their own bio, public note, and
up to four profile links, and can change their own password in Account settings.
Lead Developers can view other Lead Developers in the directory but cannot
edit or remove their accounts. They can manage members below their role, including
names, public roles, and public visibility. Admin Staff is an independent,
private permission that can be granted to any member; it allows the same
management actions as a Lead Developer, including managing Lead Developers and
assigning that role. Admin Staff is not displayed as a public role. Hidden
profiles do not appear on the About page. Profile-link icons are selected
automatically from the destination service, with a generic website icon for
other sites.

An existing Admin Staff member can grant this permission in the workspace:
open **Organization**, then use the member manager to add a member with
**Admin Staff access** checked, or select an existing member and check
**Admin Staff access** in their account editor. Lead Developers without Admin
Staff access cannot grant it. To bootstrap the first Admin Staff account in a
database, add `--admin-staff` to the account command:

```sh
npm run create-organization-member -- member@example.org --admin-staff
```

Add `--remote` as well only when intentionally granting Admin Staff in
production. The command grants the permission when supplied; rerunning it
without the option does not revoke existing Admin Staff access.

Lead Developers, Developers, and Collaborators can view and reply to ideas.
Lead Developers and Admin Staff can create member accounts from the Organization
page by entering a name, email, public role, and initial password. Managers can
compose organization emails from the Inbox header and send them to all or
selected members. Contributors can access the workspace inbox and their
organization emails, but cannot
view or reply to ideas. External incoming email is not connected.

Share passwords using a separate, secure channel. Accounts are invite-only;
there is no public registration. Profile changes appear on the About page.
Account settings include profile details, account information and a deletion
request, appearance and accessibility preferences, password management, active
session review/revocation, and a 90-day security log.
Inbox counters show unread ideas and organization emails. Opening an idea or
email marks it as read for the signed-in member.

The account command uses the local database by default. Only add `--remote`
when you intentionally want to create or reset an account in the production
database.

### Local database and email notes

- Local ideas, accounts, and email previews are stored under
  `.wrangler/state` and remain there when you stop the server.
- Delete `.wrangler/state` only if you intentionally want to remove all local
  test data.
- Frontend TypeScript and CSS changes update automatically through Vite. The
  local Worker also reloads when its server-side code changes.
- By default, local tests do not send real emails. To test real delivery,
  create a `.dev.vars` file with `RESEND_API_KEY`, `IDEAS_FROM_EMAIL`, and
  `IDEA_REPLY_TO`, build the site with `npm run build`, then run
  `npx wrangler dev --local` instead of `npm run dev`. Never commit `.dev.vars`
  or share its secret values.

## Build the site

Run the TypeScript check and create the production assets:

```sh
npm run build
```

## Deploy to Cloudflare

This project is configured as a **Cloudflare Worker with static assets, a D1
database, and an R2 bucket**. The Worker handles the Ideas API and organization
workspace. A static-only Cloudflare Pages deployment will not run those APIs.

### 1. Sign in to Cloudflare

From the project directory, authenticate Wrangler:

```sh
npx wrangler login
```

### 2. Create and connect the production database

Create a D1 database:

```sh
npx wrangler d1 create kyouroga-idea-submissions
```

Wrangler prints a database ID. Replace
`REPLACE_WITH_D1_DATABASE_ID` in `wrangler.jsonc` with that ID, then apply the
database migrations:

```sh
npx wrangler d1 migrations apply kyouroga-idea-submissions --remote
```

The migrations create the tables used for ideas, organization member accounts
and profiles, login sessions, replies, per-member idea read status, profile
links, private announcement inboxes, account-security activity, profile
pictures, and short-lived Discord OAuth states. The
workspace migration transfers existing lead developer accounts and their
replies into the organization member tables, then removes the separate lead
developer tables.

### 3. Configure member profile pictures

Create the private R2 bucket configured in `wrangler.jsonc`:

```sh
npx wrangler r2 bucket create kyouroga-member-avatars
```

Profile picture uploads are limited to 2 MiB and accepted image types are PNG,
JPEG, and WebP. The Worker serves uploaded images through authenticated or
public-profile routes; do not enable public bucket access.

To enable Discord avatars, create a Discord Developer Application and add this
redirect URL to its OAuth2 redirects:

```text
https://<your-site-domain>/api/member/profile/discord/callback
```

Configure the application Client ID and Client Secret as Worker secrets. The
Client ID is not a password, but keeping both in secrets lets the same setup
work across environments:

```sh
npx wrangler secret put DISCORD_CLIENT_ID
npx wrangler secret put DISCORD_CLIENT_SECRET
```

The OAuth flow requests only the `identify` scope and does not retain Discord
access tokens.

### 4. Configure email delivery

Verify a sender address or domain in Resend. Then, from the project directory,
set the following Worker secrets. Wrangler will prompt for each value:

```sh
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put IDEAS_FROM_EMAIL
npx wrangler secret put IDEA_REPLY_TO
```

Use the Resend API key for `RESEND_API_KEY`, a Resend-verified sender for
`IDEAS_FROM_EMAIL` (for example, `Kyouroga <ideas@your-verified-domain.org>`),
and the mailbox that should receive replies for `IDEA_REPLY_TO` (currently
`support@kyouroga.org`).

### 5. Build and deploy the Worker

```sh
npm run build
npx wrangler deploy
```

To deploy automatically from GitHub, connect the repository using **Cloudflare
Workers Builds** and configure:

- **Build command:** `npm run build`
- **Deploy command:** `npx wrangler deploy`

Do not configure this project as a static-only Pages site.

### 5. Invite organization members

After the production database is connected and its migrations have been applied,
create an account for each organization member from an interactive terminal:

```sh
npm run create-organization-member -- member@example.org --remote
```

Enter their public name, role, bio, optional profile links and a note of up to
60 characters, then set a password. Send it separately using a secure channel.
To also grant private Admin Staff access, include `--admin-staff`:

```sh
npm run create-organization-member -- member@example.org --remote --admin-staff
```

Members sign in at
`/workspace` to access the ideas inbox and organization emails addressed to them.
They can update their bio, note, and up to four links. Lead Developers control names and assign roles below Lead Developer; Admin
Staff can manage all member roles, including adding or removing Lead Developers.
Lead Developers and Admin Staff can manage member visibility and send private
private workspace emails from the Inbox's Emails section. Public profiles appear on
`/about`; account details and password hashes are not shown. Members can change
their passwords from Profile settings in the workspace. Running the
command again for the same email updates that profile, resets its password,
and signs out existing sessions.

### Production checks

- Submit a test idea and confirm that it appears in the organization workspace.
- Confirm that the submitter receives the confirmation email.
- Sign in as an organization member and send a reply; confirm that it reaches the
  submitter and that replies go to the `IDEA_REPLY_TO` mailbox.
- Do not use the local email preview page to verify production email delivery.

## Security notes

- Idea submissions are limited to two per client IP address per UTC day, so
  using incognito or clearing browser data does not reset the limit. D1 stores a
  SHA-256 hash of the IP for this check and removes expired counters after
  30 days.
- Workspace sign-ins are rate-limited by both IP address and account.
- Replies are rate-limited.
- Workspace sessions use an `HttpOnly`, `Secure`, `SameSite=Strict` cookie and
  expire after eight hours. Members can update only their own public profile;
  account creation is invite-only.

- To disable a member account and revoke its sessions, run:

  ```sh
  npx wrangler d1 execute kyouroga-idea-submissions --remote --command "UPDATE organization_members SET is_active = 0 WHERE email = 'member@example.org'; DELETE FROM organization_member_sessions WHERE member_id = (SELECT id FROM organization_members WHERE email = 'member@example.org');"
  ```

- Do not add public signup or expose account password hashes or session
  records through the API.
- Anyone with access to the Cloudflare D1 database can manage ideas and
  developer accounts and public member profiles. Limit that access to trusted
  administrators and protect Cloudflare accounts with multi-factor
  authentication.

## Contributing

Contributions are welcome through pull requests. Please keep third-party
licenses and attribution notices intact.

## License

Original Kyouroga code and materials are available under the Apache License
2.0. See `LICENSE`, `NOTICE`, and `THIRD-PARTY-NOTICES.md` for license and
attribution details.
