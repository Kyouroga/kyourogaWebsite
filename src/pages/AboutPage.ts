import { BasePage } from './BasePage';

export class AboutPage extends BasePage {
	protected getContent(): string {
		return `
			<div class="about-page">
				<header class="about-hero">
					<p class="about-eyebrow">About the organization</p>
					<h1>Useful software, made better by sharing.</h1>
					<p class="about-lead">Kyouroga is an open-source organization where developers share what they know, support one another, and make useful things for people.</p>
					<div class="about-hero-actions">
						<a class="about-button about-button--primary" href="#about-members-title">Meet our members <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a>
						<a class="about-button about-button--quiet" href="https://github.com/Kyouroga" target="_blank" rel="noopener noreferrer">Find us on GitHub <i class="fa-brands fa-github" aria-hidden="true"></i></a>
					</div>
				</header>

				<section class="about-section about-introduction" aria-labelledby="about-what-title">
					<div class="about-section-label"><span>Who we are</span></div>
					<div class="about-introduction-copy">
						<h2 id="about-what-title">A community built around sharing knowledge and doing thoughtful work.</h2>
						<p>Kyouroga brings people together to learn, collaborate, and contribute in the open. We want our community to be welcoming to people with different backgrounds and experience, whether they are sharing an idea, learning from someone else, or helping with the work.</p>
						<p>We believe open source is at its best when people can understand how something works, make it their own, and help it grow. That means valuing clear communication, useful documentation, and a considerate approach to collaboration.</p>
						<p>We aim to make participation approachable and give people room to learn as they go. Every member brings a different perspective, and that variety helps shape a stronger organization.</p>
					</div>
				</section>

				<section class="about-section about-working" aria-labelledby="about-working-title">
					<div class="about-section-label"><span>What matters to us</span></div>
					<div class="about-working-content">
						<div class="about-section-heading">
							<h2 id="about-working-title">The principles behind our community.</h2>
							<p>These values guide how we work with one another and welcome people into Kyouroga.</p>
						</div>
						<ul class="about-principles" aria-label="Kyouroga community principles">
							<li><div><h3>Share openly</h3><p>Make knowledge easier to find, understand, and build on.</p></div></li>
							<li><div><h3>Learn together</h3><p>Make room for questions, feedback, and different experience levels.</p></div></li>
							<li><div><h3>Work with care</h3><p>Be thoughtful about the people who use, maintain, and contribute.</p></div></li>
							<li><div><h3>Welcome new voices</h3><p>Value different perspectives and treat people with respect.</p></div></li>
						</ul>
					</div>
				</section>

				<section class="about-members-section" aria-labelledby="about-members-title">
					<div class="about-members-content">
						<div class="about-section-heading about-members-heading">
							<div><h2 id="about-members-title">Meet the Kyouroga team.</h2><p>A community of people sharing their skills, ideas, and time to help Kyouroga grow.</p></div>
						</div>
						<p class="about-members-status" data-about-members-status role="status" aria-live="polite" hidden>Loading member profiles…</p>
						<div class="about-member-grid" data-about-member-grid aria-live="polite">
							<div class="about-member-card about-member-card--skeleton" aria-hidden="true"><div class="about-member-card-heading"><span class="app-skeleton app-skeleton-avatar"></span><span class="app-skeleton-copy"><span class="app-skeleton-line app-skeleton-line--title"></span><span class="app-skeleton-line app-skeleton-line--short"></span></span></div><span class="app-skeleton-line app-skeleton-line--role"></span><span class="app-skeleton-line app-skeleton-line--body"></span><span class="app-skeleton-line app-skeleton-line--body-short"></span><span class="app-skeleton-actions"></span></div>
							<div class="about-member-card about-member-card--skeleton" aria-hidden="true"><div class="about-member-card-heading"><span class="app-skeleton app-skeleton-avatar"></span><span class="app-skeleton-copy"><span class="app-skeleton-line app-skeleton-line--title"></span><span class="app-skeleton-line app-skeleton-line--short"></span></span></div><span class="app-skeleton-line app-skeleton-line--role"></span><span class="app-skeleton-line app-skeleton-line--body"></span><span class="app-skeleton-line app-skeleton-line--body-short"></span><span class="app-skeleton-actions"></span></div>
							<div class="about-member-card about-member-card--skeleton" aria-hidden="true"><div class="about-member-card-heading"><span class="app-skeleton app-skeleton-avatar"></span><span class="app-skeleton-copy"><span class="app-skeleton-line app-skeleton-line--title"></span><span class="app-skeleton-line app-skeleton-line--short"></span></span></div><span class="app-skeleton-line app-skeleton-line--role"></span><span class="app-skeleton-line app-skeleton-line--body"></span><span class="app-skeleton-line app-skeleton-line--body-short"></span><span class="app-skeleton-actions"></span></div>
							<div class="about-member-card about-member-card--skeleton" aria-hidden="true"><div class="about-member-card-heading"><span class="app-skeleton app-skeleton-avatar"></span><span class="app-skeleton-copy"><span class="app-skeleton-line app-skeleton-line--title"></span><span class="app-skeleton-line app-skeleton-line--short"></span></span></div><span class="app-skeleton-line app-skeleton-line--role"></span><span class="app-skeleton-line app-skeleton-line--body"></span><span class="app-skeleton-line app-skeleton-line--body-short"></span><span class="app-skeleton-actions"></span></div>
						</div>
					</div>
				</section>
			</div>
		`;
	}
}
