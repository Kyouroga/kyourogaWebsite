import { BasePage } from './BasePage';

export class ResourcesPage extends BasePage {
	protected getContent(): string {
		return `
			<div class="projects-overview">
				<header class="projects-heading">
					<h1>Resources</h1>
					<p>Explore documentation, community updates, and stories from Kyouroga.</p>
				</header>

				<section class="projects-catalog">
					<div class="projects-directory">
						<article class="projects-directory-link resource-directory-card">
							<span class="projects-directory-label"><i class="fa-regular fa-file-lines" aria-hidden="true"></i><span>Documentation</span></span>
							<span class="projects-directory-description">Documentation is being prepared.</span>
						</article>
						<article class="projects-directory-link resource-directory-card">
							<span class="projects-directory-label"><i class="fa-solid fa-users" aria-hidden="true"></i><span>Community</span></span>
							<span class="projects-directory-description">Community resources are coming soon.</span>
						</article>
						<article class="projects-directory-link resource-directory-card">
							<span class="projects-directory-label"><i class="fa-solid fa-bullhorn" aria-hidden="true"></i><span>Updates</span></span>
							<span class="projects-directory-description">Organization updates are coming soon.</span>
						</article>
						<a class="projects-directory-link" href="/blog">
							<span class="projects-directory-label"><i class="fa-regular fa-newspaper" aria-hidden="true"></i><span>Blog</span></span>
							<span class="projects-directory-description">News and stories from Kyouroga.</span>
						</a>
					</div>
				</section>
			</div>
		`;
	}
}
