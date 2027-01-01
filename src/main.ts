import './styles/base.css';
import './styles/components.css';
import './styles/themes.css';
import { initializeAboutDirectory } from './pages/AboutDirectory';
import { AboutPage } from './pages/AboutPage';
import { BlogPage } from './pages/projects/BlogPage';
import { FeaturedProjectsPage } from './pages/projects/FeaturedProjectsPage';
import { IdeasPage } from './pages/projects/IdeasPage';
import { initializeWorkspaceInbox } from './pages/WorkspaceInbox';
import { OrganizationWorkspacePage } from './pages/OrganizationWorkspacePage';
import { initializeOrganizationWorkspace } from './pages/OrganizationWorkspace';
import { OpenSourcePage } from './pages/projects/OpenSourcePage';
import { ProjectsPage } from './pages/projects/ProjectsPage';
import { ResourcesPage } from './pages/ResourcesPage';
import { SimpleKissPage } from './pages/projects/opensource/SimpleKissPage';

void document.fonts.ready.catch((error: unknown) => {
	console.error('Could not preload navigation icon fonts.', error);
});

console.warn(
	'%cSTOP: AUTHORIZED USE ONLY',
	'color: #b91c1c; font-size: 24px; font-weight: 900; padding: 6px 0;',
);
console.warn(
	'%cThis browser console is for authorized diagnostics. Do not paste code or commands here. Use this website only as authorized.',
	'color: #b91c1c; font-size: 14px; font-weight: 700;',
);

// This is the entry point for the whole site: find the page container, then choose what to render below.
const app = document.querySelector<HTMLDivElement>('#app');

if (app) {
	// Strip trailing slashes so routes such as /projects/ behave the same as /projects.
	const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
	const isProjectsPage = currentPath === '/projects';
	const isAboutPage = currentPath === '/about';
	const isIdeasPage = currentPath === '/projects/ideas';
	const isOldWorkspaceRoute = currentPath === '/lead-developers' || currentPath === '/lead-developers/login';
	const isWorkspaceRoute = isOldWorkspaceRoute || currentPath === '/workspace' || currentPath === '/workspace/login' || currentPath === '/workspace/inbox' || currentPath === '/workspace/settings' || currentPath.startsWith('/workspace/settings/') || currentPath === '/workspace/management' || currentPath === '/workspace/account' || currentPath === '/workspace/blog';
	if (isOldWorkspaceRoute) {
		window.history.replaceState(null, '', '/workspace');
	}
	const isFeaturedProjectsPage = currentPath === '/projects/featured';
	const isOpenSourcePage = currentPath === '/projects/open-source';
	const isSimpleKissPage = currentPath === '/projects/open-source/simplekiss';
	const isResourcesPage = currentPath === '/resource';
	const isBlogPage = currentPath === '/blog' || /^\/blog\/[a-z0-9-]+$/i.test(currentPath) || /^\/blog\/author\/[^/]+$/i.test(currentPath) || /^\/blog\/tag\/[^/]+$/i.test(currentPath);
	const projectsPage = new ProjectsPage();
	const resourcesPage = new ResourcesPage();
	const ideasPage = new IdeasPage();
	const aboutPage = new AboutPage();
	const organizationWorkspacePage = new OrganizationWorkspacePage();
	const featuredProjectsPage = new FeaturedProjectsPage();
	const openSourcePage = new OpenSourcePage();
	const simpleKissPage = new SimpleKissPage();
	const blogPage = new BlogPage();
	// Each page is responsible for its own markup; this part only decides which page belongs at the current URL.
	const renderMainContent = () => {
		if (isProjectsPage) {
			return projectsPage.render();
		}
		if (isAboutPage) {
			return aboutPage.render();
		}
		if (isIdeasPage) {
			return ideasPage.render();
		}
		if (isWorkspaceRoute) {
			return organizationWorkspacePage.render();
		}
		if (isFeaturedProjectsPage) {
			return featuredProjectsPage.render();
		}
		if (isOpenSourcePage) {
			return openSourcePage.render();
		}
		if (isSimpleKissPage) {
			return simpleKissPage.render();
		}
		if (isBlogPage) {
			return blogPage.render();
		}
		if (isResourcesPage) {
			return resourcesPage.render();
		}
		return `
			<section class="hero" id="about">
				<div class="hero-content">
					<p class="eyebrow"><span class="hero-eyebrow-mark" aria-hidden="true"></span>Open-Collaboration Organization</p>
					<h1 class="hero-message">An open-source organization focused on creating useful software, supporting developers, and fostering collaboration through open-source development.</h1>
					<div class="hero-actions">
						<a class="hero-about-link" href="/about">About Kyouroga <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a>
						<a class="hero-github-link" href="https://github.com/Kyouroga" target="_blank" rel="noreferrer"><i class="fa-brands fa-github" aria-hidden="true"></i> GitHub <i class="fa-solid fa-arrow-up-right-from-square hero-external-icon" aria-hidden="true"></i></a>
					</div>
				</div>
				<div class="hero-visual" aria-hidden="true">
					<div class="hero-mark-frame"><img src="/kyouroga-logo.svg" alt="" /></div>
				</div>
			</section>
			<section class="home-highlights" aria-label="Kyouroga highlights">
				<section class="home-principles" aria-labelledby="principles-title">
					<div class="home-section-heading">
						<h2 id="principles-title">What guides our work</h2>
						<p>We make software people can use, learn from, and make their own. That starts with a few simple principles.</p>
					</div>
					<div class="principles-layout">
						<div class="principles-grid" role="list" aria-label="Kyouroga principles">
							<button class="principle-card is-active" type="button" role="listitem" aria-pressed="true" data-principle="practicality">
								<i class="fa-solid fa-compass-drafting" aria-hidden="true"></i>
								<strong>Practicality</strong>
								<span>Start with a real need, then keep the solution focused.</span>
							</button>
							<button class="principle-card" type="button" role="listitem" aria-pressed="false" data-principle="openness">
								<i class="fa-solid fa-code-branch" aria-hidden="true"></i>
								<strong>Openness</strong>
								<span>Make it easy to see how our projects work and join in.</span>
							</button>
							<button class="principle-card" type="button" role="listitem" aria-pressed="false" data-principle="collaboration">
								<i class="fa-solid fa-user-group" aria-hidden="true"></i>
								<strong>Collaboration</strong>
								<span>Welcome people who want to share ideas or lend a hand.</span>
							</button>
							<button class="principle-card" type="button" role="listitem" aria-pressed="false" data-principle="growth">
								<i class="fa-solid fa-arrow-trend-up" aria-hidden="true"></i>
								<strong>Growth</strong>
								<span>Listen, learn as we go, and make each project better.</span>
							</button>
						</div>
						<div class="principle-detail" aria-live="polite">
							<span class="principle-detail-label">In practice</span>
							<p data-principle-detail>We'd rather solve one real problem well than add features for their own sake.</p>
						</div>
					</div>
				</section>

				<article class="building-card">
					<div class="building-card-overview">
						<div class="building-card-header">
							<div class="building-project-switcher" data-active-project="dont-copy" role="group" aria-label="Choose a building project">
								<button class="building-project-option is-active" type="button" aria-pressed="true" data-building-project="dont-copy">Don't Copy!</button>
								<button class="building-project-option" type="button" aria-pressed="false" data-building-project="frenreign">FrenReign</button>
							</div>
							<div>
								<p class="building-card-kicker">On the workbench</p>
								<h2 data-building-title></h2>
							</div>
							<span class="building-status"><i aria-hidden="true"></i> In Development</span>
						</div>
						<p class="building-card-description" data-building-description></p>
						<div class="building-progress" data-building-progress aria-label="Development progress">
							<div class="building-progress-label"><span>Development</span><strong data-building-percent></strong></div>
							<div class="building-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span data-building-progress-fill></span></div>
						</div>
					</div>
					<section class="building-approach" aria-labelledby="approach-title">
						<div class="home-section-heading">
							<h2 id="approach-title">How we build</h2>
							<p>We start with something that could work better, then build and share a way to improve it.</p>
						</div>
						<ul class="approach-list">
							<li class="approach-step">
								<div><strong>Start with a real need</strong><p>Figure out who it's for and what would make a difference.</p></div>
							</li>
							<li class="approach-step">
								<div><strong>Build and try it out</strong><p>Get the useful parts working, then see what needs fixing.</p></div>
							</li>
							<li class="approach-step">
								<div><strong>Share what we've made</strong><p>Welcome feedback and contributions, and make changes that help.</p></div>
							</li>
						</ul>
					</section>
				</article>
			</section>
		`;
	};

	// Build the shared page shell once, then place the route-specific content in the main area.
	app.innerHTML = `
	
		<!-- Temporary notice: remove this banner when the website is complete. -->
		<div class="site-notice" role="status">This website is not finished yet.</div>
		
		<header class="site-header">
			<a class="organization" href="/" aria-label="Kyouroga home">
				<img class="organization-mark" src="/kyouroga-logo.svg" alt="" />
				<span class="organization-name">KYOUROGA</span>
			</a>
			<button class="mobile-menu-toggle" type="button" aria-label="Open navigation" aria-expanded="false">
				<span></span><span></span><span></span>
			</button>
			<nav class="site-nav" aria-label="Main navigation">
				<div class="nav-menu-group">

				<div class="nav-menu" data-nav="projects">
					<a class="nav-menu-trigger" href="/projects" aria-expanded="false">Projects <i class="fa-solid fa-chevron-down" aria-hidden="true"></i></a>
					<div class="nav-menu-panel">
						<div class="nav-menu-panel-inner">
							<div class="nav-menu-column">
								<a href="/projects/featured"><span class="nav-menu-icon" aria-hidden="true"><i class="fa-solid fa-star"></i></span><span class="nav-menu-copy"><strong>Featured projects</strong><small>Explore what we are building</small></span></a>
								<a href="/projects/open-source"><span class="nav-menu-icon" aria-hidden="true"><i class="fa-solid fa-code-branch"></i></span><span class="nav-menu-copy"><strong>Open source</strong><small>Tools made for the community</small></span></a>
							</div>
							<div class="nav-menu-column">
								<a href="/projects/ideas"><span class="nav-menu-icon" aria-hidden="true"><i class="fa-regular fa-lightbulb"></i></span><span class="nav-menu-copy"><strong>Ideas</strong><small>Have an idea? Let us know.</small></span></a>
							</div>
						</div>
					</div>
				</div>

				<div class="nav-menu" data-nav="resources">
					<a href="/resource" class="nav-menu-trigger" aria-expanded="false" aria-haspopup="true" aria-controls="resources-menu-panel">Resources <i class="fa-solid fa-chevron-down" aria-hidden="true"></i></a>
					<div class="nav-menu-panel" id="resources-menu-panel">
						<div class="nav-menu-panel-inner">
							<div class="nav-menu-column">
								<a href="/resource/" data-disabled-nav aria-disabled="true"><span class="nav-menu-icon" aria-hidden="true"><i class="fa-regular fa-file-lines"></i></span><span class="nav-menu-copy"><strong>Documentation</strong><small>Learn how everything works</small></span></a>
								<a href="/blog"><span class="nav-menu-icon" aria-hidden="true"><i class="fa-regular fa-newspaper"></i></span><span class="nav-menu-copy"><strong>Blog</strong><small>News and stories from Kyouroga</small></span></a>
							</div>
							<div class="nav-menu-column">
								<a href="/resource/" data-disabled-nav aria-disabled="true"><span class="nav-menu-icon" aria-hidden="true"><i class="fa-solid fa-users"></i></span><span class="nav-menu-copy"><strong>Community</strong><small>Meet and collaborate with others</small></span></a>
								<a href="/resource/" data-disabled-nav aria-disabled="true"><span class="nav-menu-icon" aria-hidden="true"><i class="fa-solid fa-bullhorn"></i></span><span class="nav-menu-copy"><strong>Updates</strong><small>News from the organization</small></span></a>
							</div>
						</div>
					</div>
				</div>
				</div>
				<a class="header-button" href="https://github.com/Kyouroga" target="_blank" rel="noreferrer">GitHub</a>
				<a class="header-button" href="mailto:support@kyouroga.org">Contact us</a>
			</nav>
		</header>
		<div class="mobile-nav-backdrop" aria-hidden="true"></div>
		<aside class="mobile-nav" aria-label="Mobile navigation" aria-hidden="true" inert>
			<div class="mobile-nav-panels">
				<div class="mobile-nav-links mobile-nav-panel mobile-nav-main-panel">
					<button class="mobile-nav-link" type="button" data-mobile-panel="projects">Projects <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
					<button class="mobile-nav-link" type="button" data-mobile-panel="resources">Resources <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
				</div>
				<div class="mobile-nav-links mobile-nav-panel" data-mobile-panel-view="projects" aria-hidden="true" inert>
					<div class="mobile-nav-subheader"><button class="mobile-nav-back" type="button" aria-label="Back to mobile navigation"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i> Back</button><a href="/projects/">View all projects <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a></div>
					<p class="mobile-nav-section-title">Projects</p>
					<a class="mobile-nav-link" href="/projects/featured">Featured projects <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></a>
					<a class="mobile-nav-link" href="/projects/open-source">Open source <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></a>
					<a class="mobile-nav-link" href="/projects/ideas" style="border-bottom: none;">Ideas <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></a>
				</div>
				<div class="mobile-nav-links mobile-nav-panel" data-mobile-panel-view="resources" aria-hidden="true" inert>
					<div class="mobile-nav-subheader"><button class="mobile-nav-back" type="button" aria-label="Back to mobile navigation"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i> Back</button><a href="/resource">View all resources <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a></div>
					<p class="mobile-nav-section-title">Resources</p>
					<a class="mobile-nav-link" href="/blog">Blog <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></a>
					<a class="mobile-nav-link" href="/resource/#documentation" data-disabled-nav aria-disabled="true">Documentation <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></a>
					<a class="mobile-nav-link" href="/resource/#community" data-disabled-nav aria-disabled="true">Community <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></a>
					<a class="mobile-nav-link" href="/resource/#updates" data-disabled-nav aria-disabled="true" style="border-bottom: none;">Updates <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></a>
				</div>
			</div>
			<div class="mobile-nav-actions">
				<a class="mobile-nav-action mobile-nav-action-secondary" href="https://github.com/Kyouroga" target="_blank" rel="noreferrer">GitHub <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a>
				<a class="mobile-nav-action mobile-nav-action-primary" href="mailto:support@kyouroga.org">Contact us</a>
			</div>
		</aside>

		<main class="${isProjectsPage || isAboutPage || isIdeasPage || isWorkspaceRoute || isFeaturedProjectsPage || isOpenSourcePage || isSimpleKissPage || isResourcesPage || isBlogPage ? 'project-page' : 'home-page'}">
			${renderMainContent()}
			${isWorkspaceRoute ? '' : `
			<aside class="community-callout" aria-label="Get involved with Kyouroga">
				<div class="community-callout-heading">
					<h2>Build something useful with us.</h2>
					<div class="community-callout-actions">
						<a class="community-callout-action" href="https://github.com/Kyouroga" target="_blank" rel="noopener noreferrer">
							<i class="fa-solid fa-code-branch" aria-hidden="true"></i>
							<span><strong>Contribute</strong><small>Improve projects and help shape what comes next.</small></span>
							<i class="fa-solid fa-arrow-up-right-from-square community-callout-arrow" aria-hidden="true"></i>
						</a>
						<a class="community-callout-action" href="/projects/ideas">
							<i class="fa-regular fa-lightbulb" aria-hidden="true"></i>
							<span><strong>Send ideas</strong><small>Share a thought, feature, or useful improvement.</small></span>
							<i class="fa-solid fa-arrow-right community-callout-arrow" aria-hidden="true"></i>
						</a>
						<a class="community-callout-action" href="https://discord.gg/nRTwgNBX6Z" target="_blank" rel="noopener noreferrer">
							<i class="fa-brands fa-discord" aria-hidden="true"></i>
							<span><strong>Join Discord</strong><small>Meet the community and follow the work.</small></span>
							<i class="fa-solid fa-arrow-up-right-from-square community-callout-arrow" aria-hidden="true"></i>
						</a>
					</div>
				</div>
				<div class="community-callout-visual" aria-hidden="true">
					<span class="community-callout-orbit community-callout-orbit--one"></span>
					<span class="community-callout-orbit community-callout-orbit--two"></span>
					<span class="community-callout-visual-card"><i class="fa-solid fa-code-pull-request"></i></span>
				</div>
			</aside>
			`}
		</main>

		<footer class="site-footer" aria-label="Footer">
			<div class="site-footer-nav">
				<div class="site-footer-brand">Kyouroga</div>
				<nav class="site-footer-groups" aria-label="Footer navigation">
					<div class="site-footer-group">
						<h2>Projects</h2>
						<a href="/projects/featured">Featured Projects</a>
						<a href="/projects/open-source">Open-Source</a>
						<a href="/projects/ideas">Ideas</a>
					</div>
					<div class="site-footer-group">
						<h2>Resources</h2>
						<a href="/resource/" data-disabled-nav aria-disabled="true">Documentation</a>
						<a href="/resource/" data-disabled-nav aria-disabled="true">Updates</a>
						<a href="/resource/" data-disabled-nav aria-disabled="true">Community</a>
					</div>
					<div class="site-footer-group">
						<h2>Organization</h2>
						<a href="/about">About</a>
						<a href="/blog">Blog</a>
					</div>
				</nav>
			</div>
			<img class="site-footer-logo" src="/kyouroga-logo-outline.svg" alt="" />
			<div class="site-footer-bottom">
				<span class="site-footer-copyright">© 2027 Kyouroga</span>
				<div class="site-footer-actions">
					<a class="footer-utility-link" href="/privacy-policy">Privacy policy</a>
					<span class="footer-divider" aria-hidden="true"><svg viewBox="0 0 1 14" focusable="false"><path d="M0.5 0v14" /></svg></span>
					<button class="footer-utility-link" type="button" data-open-preferences aria-label="Open color and accessibility preferences">Preferences</button>
					<span class="footer-divider" aria-hidden="true"><svg viewBox="0 0 1 14" focusable="false"><path d="M0.5 0v14" /></svg></span>
					<button class="footer-utility-link" type="button" data-open-privacy-choices><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 14" aria-hidden="true" class="privacy-choices-icon"><path fill-rule="evenodd" clip-rule="evenodd" fill="#fff" d="M7.4 12.8h6.8l3.1-11.6H7.4C4.2 1.2 1.6 3.8 1.6 7s2.6 5.8 5.8 5.8z"></path><path fill-rule="evenodd" clip-rule="evenodd" fill="#06f" d="M22.6 0H7.4C3.5 0 .4 3.1.4 7s3.1 7 7 7h15.2c3.9 0 7-3.1 7-7s-3.1-7-7-7zM1.6 7c0-3.2 2.6-5.8 5.8-5.8h9.9l-3.1 11.6H7.4C4.2 12.8 1.6 10.2 1.6 7z"></path><path fill="#fff" d="M24.6 4c.2.2.2.6 0 .8L22.5 7l2.2 2.2c.2.2.2.6 0 .8-.2.2-.6.2-.8 0l-2.2-2.2L19.5 10c-.2.2-.6.2-.8 0-.2-.2-.2-.6 0-.8L20.8 7l-2.2-2.2c-.2-.2-.2-.6 0-.8.2-.2.6-.2.8 0l2.2 2.2L23.8 4c.2-.2.6-.2.8 0z"></path><path fill="#06f" d="M12.7 4.1c.2.2.3.6.1.8L8.6 9.8c-.1.1-.2.2-.3.2-.2.1-.5.1-.7-.1L5.4 7.7c-.2-.2-.2-.6 0-.8.2-.2.6-.2.8 0L8 8.6l3.8-4.5c.2-.2.6-.2.9 0z"></path></svg>Privacy choices</button>
				</div>
			</div>
		</footer>

		<div class="privacy-choices-cookie-modal-backdrop" aria-hidden="true"></div>
		<div class="privacy-choices-cookie-modal-overlay is-privacy" role="dialog" aria-modal="true" aria-hidden="true" aria-label="Cookie Options">
			<div class="privacy-choices-cookie-modal">
				<div class="privacy-choices-cookie-modal-header">
					<button class="privacy-choices-cookie-modal-close" type="button" data-close-privacy-choices aria-label="Close privacy choices"><svg viewBox="0 0 24 24" focusable="false"><path d="m5 5 14 14M19 5 5 19" /></svg></button>
				</div>

				<div class="privacy-choices-cookie-modal-grid">
					<h2 class="privacy-choices-cookie-modal-title">Cookie Options</h2>
					<section class="privacy-choices-panel" id="privacy-choices-panel">
						<div class="cookie-consent-header">
							<p>
								Kyouroga uses cookies and similar technologies to remember your preferences and understand how the website is used. Choose which optional features you want to allow. You can change your choices at any time. <br><a href="/privacy-policy">Read the cookie-policy.</a>
							</p>
						</div>

						<div class="cookie-consent-body">
							<div class="cookie-consent-heading">
								<h4>Manage Preferences</h4>
							</div>

							<div class="cookie-choice-row is-always-active" role="button" tabindex="0" aria-expanded="false" aria-controls="cookie-description-necessary">
								<div class="cookie-choice-copy">
									<button type="button" class="cookie-choice-expand" tabindex="-1" aria-expanded="false" aria-controls="cookie-description-necessary"><span class="cookie-choice-mark">+</span><span class="cookie-choice-label"><strong>Necessary</strong></span></button>
								</div>
								<span class="cookie-choice-state">Always Active</span>
								<p class="cookie-choice-description" id="cookie-description-necessary" hidden>These cookies are needed for core site functions and cannot be switched off.</p>
							</div>

							<div class="cookie-choice-row" role="button" tabindex="0" aria-expanded="false" aria-controls="cookie-description-functional">
								<div class="cookie-choice-copy">
									<button type="button" class="cookie-choice-expand" tabindex="-1" aria-expanded="false" aria-controls="cookie-description-functional"><span class="cookie-choice-mark">+</span><span class="cookie-choice-label"><strong>Functional</strong></span></button>
								</div>
								<button type="button" class="cookie-toggle is-on" aria-pressed="true" aria-label="Toggle functional cookies"><span class="cookie-toggle-knob"></span></button>
								<p class="cookie-choice-description" id="cookie-description-functional" hidden>These cookies remember preferences that make your visit more personal.</p>
							</div>

							<div class="cookie-choice-row" role="button" tabindex="0" aria-expanded="false" aria-controls="cookie-description-performance">
								<div class="cookie-choice-copy">
									<button type="button" class="cookie-choice-expand" tabindex="-1" aria-expanded="false" aria-controls="cookie-description-performance"><span class="cookie-choice-mark">+</span><span class="cookie-choice-label"><strong>Performance</strong></span></button>
								</div>
								<button type="button" class="cookie-toggle is-on" aria-pressed="true" aria-label="Toggle performance cookies"><span class="cookie-toggle-knob"></span></button>
								<p class="cookie-choice-description" id="cookie-description-performance" hidden>This may include aggregated information such as page visits, page load times, time spent on pages, and browser or device types.</p>
							</div>
						</div>

					</section>
				</div>

				<div class="cookie-consent-actions">
					<button type="button" class="cookie-action is-secondary">Clear optional</button>
					<button type="button" class="cookie-action is-primary">Save choices</button>
				</div>
			</div>
		</div>

		<div class="preferences-modal-backdrop" aria-hidden="true"></div>
		<div class="preferences-modal-overlay" role="dialog" aria-modal="true" aria-hidden="true" aria-label="Color and accessibility preferences">
			<div class="preferences-modal">
				<div class="preferences-modal-header">
					<button class="preferences-modal-close" type="button" data-close-preferences aria-label="Close preferences"><svg viewBox="0 0 24 24" focusable="false"><path d="m5 5 14 14M19 5 5 19" /></svg></button>
				</div>
				<div class="preferences-content">
					<h2 class="preferences-modal-title">Preferences Setting</h2>
					<div class="preferences-modal-description">
						<p>Choose the colors, text size, contrast, and motion settings that make Kyouroga easier and more comfortable for you to use.</p>
						<section class="preferences-section" aria-labelledby="color-choice-title">
						<div class="preferences-section-heading">
							<h3 id="color-choice-title">Color</h3>
							<p>Choose the colors that feel clearest to you.</p>
						</div>
						<div class="color-choice-list">
							<button class="color-choice" type="button" data-preference-choice="light" aria-pressed="false"><span><strong>Light</strong><small>Bright surfaces and dark text</small></span></button>
							<button class="color-choice" type="button" data-preference-choice="dark" aria-pressed="false"><span><strong>Dark</strong><small>Dark surfaces and light text</small></span></button>
							<button class="color-choice" type="button" data-preference-choice="system" aria-pressed="false"><span aria-hidden="true"><strong>System</strong><small>Follow your device preference</small></span></button>
						</div>
						</section>

						<section class="preferences-section" aria-labelledby="accessibility-choice-title">
						<div class="preferences-section-heading">
							<h3 id="accessibility-choice-title">Accessibility</h3>
							<p>Make the site easier to read and use.</p>
						</div>
						<div class="accessibility-choice-list">
							<button class="accessibility-choice" type="button" data-accessibility-choice="large-text" aria-pressed="false"><span><strong>Larger text</strong><small>Increase reading size across the site</small></span><span class="accessibility-choice-state">Off</span></button>
							<button class="accessibility-choice" type="button" data-accessibility-choice="high-contrast" aria-pressed="false"><span><strong>Stronger contrast</strong><small>Make text and borders easier to distinguish</small></span><span class="accessibility-choice-state">Off</span></button>
							<button class="accessibility-choice" type="button" data-accessibility-choice="reduced-motion" aria-pressed="false"><span><strong>Reduce motion</strong><small>Limit transitions and moving effects</small></span><span class="accessibility-choice-state">Off</span></button>
						</div>
						</section>
					</div>
				</div>
			</div>
		</div>
	`;

	if (isAboutPage) {
		void initializeAboutDirectory(app);
	}
	if (isBlogPage) {
		blogPage.initialize();
	}
	if (isWorkspaceRoute) {
		const workspaceInbox = initializeWorkspaceInbox(
			app,
			() => app.dispatchEvent(new Event('workspace-session-expired')),
		);
		initializeOrganizationWorkspace(app, workspaceInbox);
	}

	const privacyChoicesBackdrop = app.querySelector<HTMLElement>('.privacy-choices-cookie-modal-backdrop');
	const privacyChoicesModal = app.querySelector<HTMLElement>('.privacy-choices-cookie-modal-overlay');
	const privacyChoicesOpenButtons = app.querySelectorAll<HTMLButtonElement>('[data-open-privacy-choices]');
	const privacyChoicesCloseButton = app.querySelector<HTMLButtonElement>('[data-close-privacy-choices]');
	const preferenceOpenButton = app.querySelector<HTMLButtonElement>('[data-open-preferences]');
	const preferenceModal = app.querySelector<HTMLElement>('.preferences-modal-overlay');
	const preferenceBackdrop = app.querySelector<HTMLElement>('.preferences-modal-backdrop');
	const preferenceCloseButton = app.querySelector<HTMLButtonElement>('[data-close-preferences]');
	const preferenceChoiceButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('[data-preference-choice]'));
	const accessibilityChoiceButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('[data-accessibility-choice]'));
	const pageScrollLocks = new Set<string>();
	let pageScrollY = 0;
	const setPageScrollLock = (reason: string, isLocked: boolean) => {
		if (isLocked) {
			if (pageScrollLocks.has(reason)) return;
			if (pageScrollLocks.size === 0) {
				pageScrollY = window.scrollY;
				document.documentElement.classList.add('menu-open');
				document.body.classList.add('menu-open');
				document.body.style.setProperty('--mobile-menu-scroll-y', `${-pageScrollY}px`);
			}
			pageScrollLocks.add(reason);
			return;
		}

		if (!pageScrollLocks.has(reason)) return;
		pageScrollLocks.delete(reason);
		if (pageScrollLocks.size === 0) {
			document.body.classList.remove('menu-open');
			document.body.style.removeProperty('--mobile-menu-scroll-y');
			window.scrollTo(0, pageScrollY);
			document.documentElement.classList.remove('menu-open');
		}
	};
	const buildingProjectButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('[data-building-project]'));
	const buildingProjectSwitcher = app.querySelector<HTMLElement>('.building-project-switcher');
	const buildingTitle = app.querySelector<HTMLElement>('[data-building-title]');
	const buildingDescription = app.querySelector<HTMLElement>('[data-building-description]');
	const buildingProgress = app.querySelector<HTMLElement>('[data-building-progress]');
	const buildingPercent = app.querySelector<HTMLElement>('[data-building-percent]');
	const buildingProgressFill = app.querySelector<HTMLElement>('[data-building-progress-fill]');
	const principleButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('[data-principle]'));
	const principleDetail = app.querySelector<HTMLElement>('[data-principle-detail]');
	const ideasForm = app.querySelector<HTMLFormElement>('[data-ideas-form]');
	const ideasStatus = app.querySelector<HTMLElement>('[data-ideas-status]');
	const cookieToggles = Array.from(app.querySelectorAll<HTMLButtonElement>('.cookie-toggle'));
	const cookieChoiceExpanders = Array.from(app.querySelectorAll<HTMLButtonElement>('.cookie-choice-expand'));
	const saveCookieChoicesButton = app.querySelector<HTMLButtonElement>('.cookie-action.is-primary');
	const clearCookieChoicesButton = app.querySelector<HTMLButtonElement>('.cookie-action.is-secondary');
	const privacyChoicesGrid = app.querySelector<HTMLElement>('.privacy-choices-cookie-modal-grid');
	const cookieConsentName = 'kyouroga-cookie-consent';

	ideasForm?.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (!ideasForm.reportValidity()) {
			return;
		}

		const submitButton = ideasForm.querySelector<HTMLButtonElement>('button[type="submit"]');
		const formData = new FormData(ideasForm);
		const payload = Object.fromEntries(formData.entries());
		if (ideasStatus) {
			ideasStatus.textContent = 'Submitting your idea…';
			ideasStatus.removeAttribute('data-error');
		}
		if (submitButton) {
			submitButton.disabled = true;
		}

		try {
			const response = await fetch('/api/ideas', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload),
			});
			const submissionResponse = await response.json() as { message?: string };
			if (!response.ok) {
				throw new Error(submissionResponse.message || 'We could not submit your idea. Please try again.');
			}

			if (ideasStatus) {
				ideasStatus.textContent = submissionResponse.message || 'Your idea was submitted successfully. A confirmation email is on its way.';
			}
			ideasForm.reset();
		} catch (error) {
			if (ideasStatus) {
				ideasStatus.textContent = error instanceof Error ? error.message : 'Something went wrong. Please try again.';
				ideasStatus.setAttribute('data-error', 'true');
			}
		} finally {
			if (submitButton) {
				submitButton.disabled = false;
			}
		}
	});

	const buildingProjects: Record<string, { title: string; description: string; progress: number }> = {
		'dont-copy': {
			title: "Don't Copy!",
			description: 'A learning site that encourages original thinking and helps people make their work their own.',
			progress: 54,
		},
		frenreign: {
			title: 'FrenReign Website',
			description: 'A fair Minecraft survival server with steady progression and plenty to come back for.',
			progress: 78,
		},
	};
	const savedBuildingProject = localStorage.getItem('kyouroga-building-project');
	const initialBuildingProject = savedBuildingProject && buildingProjects[savedBuildingProject] ? savedBuildingProject : 'dont-copy';

	const selectBuildingProject = (projectKey: string) => {
		const project = buildingProjects[projectKey];
		if (!project || !buildingTitle || !buildingDescription || !buildingProgress || !buildingPercent || !buildingProgressFill) return;
		buildingProjectButtons.forEach((button) => {
			const isActive = button.dataset.buildingProject === projectKey;
			button.classList.toggle('is-active', isActive);
			button.setAttribute('aria-pressed', String(isActive));
		});
		buildingProjectSwitcher?.setAttribute('data-active-project', projectKey);
		buildingTitle.textContent = project.title;
		buildingDescription.textContent = project.description;
		buildingPercent.textContent = `${project.progress}%`;
		buildingProgress.setAttribute('aria-label', `Development progress: ${project.progress} percent`);
		buildingProgressFill.style.width = `${project.progress}%`;
		buildingProgressFill.parentElement?.setAttribute('aria-valuenow', String(project.progress));
		localStorage.setItem('kyouroga-building-project', projectKey);
	};

	selectBuildingProject(initialBuildingProject);
	buildingProjectButtons.forEach((button) => {
		button.addEventListener('click', () => {
			const projectKey = button.dataset.buildingProject;
			if (projectKey) selectBuildingProject(projectKey);
		});
	});

	const principleDetails: Record<string, string> = {
		practicality: "We'd rather solve one real problem well than add features for their own sake.",
		openness: 'Most of our projects use the MIT License, so you can use and adapt them for personal or commercial work with attribution.',
		collaboration: 'Contributions and fresh perspectives are welcome. The work gets better when more people can help shape it.',
		growth: "A first version doesn't have to be perfect. We test, listen, and keep improving.",
	};
	const principleKeys = Object.keys(principleDetails);
	const savedPrinciple = localStorage.getItem('kyouroga-principle');
	const initialPrinciple = savedPrinciple && principleDetails[savedPrinciple] ? savedPrinciple : 'practicality';
	let principleSweepReversed = false;
	let principleInterval: number | undefined;
	let principleInteractionTimeout: number | undefined;

	const selectPrinciple = (selectedPrinciple: string, animate: boolean) => {
		const selectedButton = principleButtons.find((button) => button.dataset.principle === selectedPrinciple);
		if (!selectedButton || !principleDetail) return;
		principleButtons.forEach((item) => {
			const isActive = item === selectedButton;
			item.classList.toggle('is-active', isActive);
			item.setAttribute('aria-pressed', String(isActive));
		});
		principleDetail.textContent = principleDetails[selectedPrinciple];
		localStorage.setItem('kyouroga-principle', selectedPrinciple);
		if (animate) {
			principleSweepReversed = !principleSweepReversed;
			principleDetail.classList.toggle('is-reversed', principleSweepReversed);
			void principleDetail.offsetWidth;
			principleDetail.classList.add('is-changing');
		}
	};

	const startPrincipleCycle = (): void => {
		if (principleInterval !== undefined) window.clearInterval(principleInterval);
		principleInterval = window.setInterval(() => {
			const activePrinciple = principleButtons.find((button) => button.classList.contains('is-active'))?.dataset.principle;
			const activeIndex = activePrinciple ? principleKeys.indexOf(activePrinciple) : -1;
			const nextIndex = activeIndex >= 0 ? (activeIndex + 1) % principleKeys.length : 0;
			selectPrinciple(principleKeys[nextIndex], true);
		}, 15000);
	};

	selectPrinciple(initialPrinciple, true);
	if (document.visibilityState === 'visible') startPrincipleCycle();
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible') {
			startPrincipleCycle();
		} else if (principleInterval !== undefined) {
			window.clearInterval(principleInterval);
			principleInterval = undefined;
		}
	});

	principleButtons.forEach((button) => {
		button.addEventListener('click', () => {
			const selectedPrinciple = button.dataset.principle;
			if (!selectedPrinciple) return;
			selectPrinciple(selectedPrinciple, true);
			if (principleInterval !== undefined) window.clearInterval(principleInterval);
			principleInterval = undefined;
			if (principleInteractionTimeout !== undefined) window.clearTimeout(principleInteractionTimeout);
			principleInteractionTimeout = window.setTimeout(() => {
				principleInteractionTimeout = undefined;
				const activePrinciple = principleButtons.find((item) => item.classList.contains('is-active'))?.dataset.principle;
				const activeIndex = activePrinciple ? principleKeys.indexOf(activePrinciple) : -1;
				const nextIndex = activeIndex >= 0 ? (activeIndex + 1) % principleKeys.length : 0;
				selectPrinciple(principleKeys[nextIndex], true);
				startPrincipleCycle();
			}, 20000);
		});
	});
	const containModalScroll = (modal: HTMLElement | null) => {
		modal?.addEventListener('wheel', (event) => event.stopPropagation(), { capture: true });
		modal?.addEventListener('touchmove', (event) => event.stopPropagation(), { capture: true, passive: true });
	};

	containModalScroll(privacyChoicesModal?.querySelector<HTMLElement>('.privacy-choices-cookie-modal') ?? null);
	containModalScroll(preferenceModal?.querySelector<HTMLElement>('.preferences-modal') ?? null);

	const updatePrivacyChoicesScrollState = () => {
		if (!privacyChoicesGrid) return;
		privacyChoicesGrid.classList.toggle('has-scrollbar', privacyChoicesGrid.scrollHeight > privacyChoicesGrid.clientHeight);
	};

	const setCookieToggleState = (toggle: HTMLButtonElement, isOn: boolean) => {
		toggle.classList.toggle('is-on', isOn);
		toggle.setAttribute('aria-pressed', String(isOn));
	};

	const readCookieConsent = () => {
		const consentCookie = document.cookie.split('; ').find((cookie) => cookie.startsWith(`${cookieConsentName}=`));
		if (!consentCookie) return {};
		try {
			return JSON.parse(decodeURIComponent(consentCookie.slice(cookieConsentName.length + 1))) as Record<string, boolean>;
		} catch {
			return {};
		}
	};

	const saveCookieConsent = (consent: Record<string, boolean>) => {
		document.cookie = `${cookieConsentName}=${encodeURIComponent(JSON.stringify(consent))}; Max-Age=31536000; Path=/; SameSite=Lax`;
	};

	const readCurrentCookieChoices = () => {
		const consent = cookieToggles.reduce<Record<string, boolean>>((choices, toggle) => {
			const category = toggle.getAttribute('aria-label')?.replace(/^Toggle\s+|\s+cookies$/gi, '').toLowerCase();
			if (category) choices[category] = toggle.classList.contains('is-on');
			return choices;
		}, {});
		return consent;
	};

	const defaultCookieConsent = readCurrentCookieChoices();
	const applyCookieConsent = (consent: Record<string, boolean>) => {
		cookieToggles.forEach((toggle) => {
			const category = toggle.getAttribute('aria-label')?.replace(/^Toggle\s+|\s+cookies$/gi, '').toLowerCase();
			if (category) setCookieToggleState(toggle, consent[category] ?? defaultCookieConsent[category] ?? false);
		});
	};
	applyCookieConsent(readCookieConsent());
	cookieToggles.forEach((toggle) => {
		toggle.addEventListener('click', () => setCookieToggleState(toggle, !toggle.classList.contains('is-on')));
	});

	const toggleCookieDescription = (expander: HTMLButtonElement) => {
			const descriptionId = expander.getAttribute('aria-controls');
			const description = descriptionId ? document.getElementById(descriptionId) : null;
			if (!description) return false;
			const isExpanded = expander.getAttribute('aria-expanded') === 'true';
			expander.setAttribute('aria-expanded', String(!isExpanded));
			description.hidden = isExpanded;
			requestAnimationFrame(updatePrivacyChoicesScrollState);
			return !isExpanded;
	};

	cookieChoiceExpanders.forEach((expander) => {
		expander.addEventListener('click', () => toggleCookieDescription(expander));
	});

	app.querySelectorAll<HTMLElement>('.cookie-choice-row').forEach((row) => {
		const expander = row.querySelector<HTMLButtonElement>('.cookie-choice-expand');
		if (!expander) return;
		row.addEventListener('click', (event) => {
			if ((event.target as HTMLElement).closest('.cookie-toggle, .cookie-choice-expand')) return;
			toggleCookieDescription(expander);
		});
		row.addEventListener('keydown', (event) => {
			if (event.key !== 'Enter' && event.key !== ' ') return;
			event.preventDefault();
			toggleCookieDescription(expander);
		});
	});

	saveCookieChoicesButton?.addEventListener('click', () => {
		saveCookieConsent(readCurrentCookieChoices());
		setPrivacyChoicesModalState(false);
	});

	clearCookieChoicesButton?.addEventListener('click', () => {
		cookieToggles.forEach((toggle) => setCookieToggleState(toggle, false));
	});

	const getSystemTheme = () => window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

	let themeChangeVersion = 0;
	const setTheme = (nextTheme: 'light' | 'dark' | 'system') => {
		const currentThemeChange = ++themeChangeVersion;
		document.documentElement.classList.add('theme-changing');
		const resolvedTheme = nextTheme === 'system' ? getSystemTheme() : nextTheme;
		document.documentElement.dataset.theme = resolvedTheme;
		localStorage.setItem('kyouroga-theme', nextTheme);
		requestAnimationFrame(() => {
			requestAnimationFrame(() => {
				if (currentThemeChange === themeChangeVersion) {
					document.documentElement.classList.remove('theme-changing');
				}
			});
		});
		if (preferenceOpenButton) {
			preferenceOpenButton.textContent = 'Preferences';
			preferenceOpenButton.setAttribute('aria-label', 'Open color and accessibility preferences');
		}
	};

	const savedTheme = localStorage.getItem('kyouroga-theme');
	const initialTheme = savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system' ? savedTheme : 'light';
	setTheme(initialTheme);

	const setPreferenceModalState = (isOpen: boolean) => {
		if (preferenceModal) setPageScrollLock('preferences-modal', isOpen);
		preferenceModal?.classList.toggle('is-open', isOpen);
		preferenceBackdrop?.classList.toggle('is-visible', isOpen);
		preferenceModal?.setAttribute('aria-hidden', String(!isOpen));
	};

	const setAccessibilityChoiceState = (choice: HTMLButtonElement, isOn: boolean) => {
		const key = choice.dataset.accessibilityChoice;
		if (!key) return;
		accessibilityChoiceButtons
			.filter((button) => button.dataset.accessibilityChoice === key)
			.forEach((button) => {
				button.classList.toggle('is-on', isOn);
				button.setAttribute('aria-pressed', String(isOn));
				const state = button.querySelector<HTMLElement>('.accessibility-choice-state');
				if (state) state.textContent = isOn ? 'On' : 'Off';
			});
		document.documentElement.classList.toggle(`accessibility-${key}`, isOn);
		localStorage.setItem(`kyouroga-${key}`, String(isOn));
	};

	preferenceChoiceButtons.forEach((choice) => {
		choice.addEventListener('click', () => {
			const selectedPreference = choice.dataset.preferenceChoice;
			if (selectedPreference === 'light' || selectedPreference === 'dark' || selectedPreference === 'system') {
				setTheme(selectedPreference);
				preferenceChoiceButtons.forEach((button) =>
					button.setAttribute('aria-pressed', String(button.dataset.preferenceChoice === selectedPreference)),
				);
			}
		});
	});

	const activeTheme = localStorage.getItem('kyouroga-theme') ?? initialTheme;
	preferenceChoiceButtons.forEach((choice) => choice.setAttribute('aria-pressed', String(choice.dataset.preferenceChoice === activeTheme)));
	accessibilityChoiceButtons.forEach((choice) => {
		const key = choice.dataset.accessibilityChoice;
		setAccessibilityChoiceState(choice, key ? localStorage.getItem(`kyouroga-${key}`) === 'true' : false);
		choice.addEventListener('click', () => setAccessibilityChoiceState(choice, !choice.classList.contains('is-on')));
	});

	preferenceOpenButton?.addEventListener('click', () => setPreferenceModalState(true));
	preferenceCloseButton?.addEventListener('click', () => setPreferenceModalState(false));
	preferenceBackdrop?.addEventListener('click', () => setPreferenceModalState(false));

	const setPrivacyChoicesModalState = (isOpen: boolean) => {
		if (!isOpen) applyCookieConsent(readCookieConsent());
		if (privacyChoicesModal) setPageScrollLock('privacy-choices-modal', isOpen);
		privacyChoicesModal?.classList.toggle('is-open', isOpen);
		privacyChoicesBackdrop?.classList.toggle('is-visible', isOpen);
		privacyChoicesModal?.setAttribute('aria-hidden', String(!isOpen));
		if (isOpen) requestAnimationFrame(updatePrivacyChoicesScrollState);
	};

	privacyChoicesOpenButtons.forEach((button) => {
		button.addEventListener('click', () => {
			setPrivacyChoicesModalState(true);
		});
	});

	privacyChoicesCloseButton?.addEventListener('click', () => setPrivacyChoicesModalState(false));
	privacyChoicesBackdrop?.addEventListener('click', () => setPrivacyChoicesModalState(false));
	window.addEventListener('resize', updatePrivacyChoicesScrollState);

	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') {
			setPrivacyChoicesModalState(false);
			setPreferenceModalState(false);
		}
	});

	const closeDesktopNavMenus = () => {
		app.querySelectorAll<HTMLElement>('.nav-menu').forEach((menu) => {
			menu.classList.remove('is-open');
			menu.classList.remove('is-hovered');
			const trigger = menu.querySelector<HTMLElement>('.nav-menu-trigger');
			if (trigger) trigger.setAttribute('aria-expanded', 'false');
		});
	};

	app.querySelectorAll<HTMLAnchorElement>('.nav-menu-panel a').forEach((link) => {
		link.addEventListener('click', () => {
			closeDesktopNavMenus();
		});
	});

	const navGroup = app.querySelector<HTMLElement>('.nav-menu-group');
	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') {
			closeDesktopNavMenus();
			app.querySelectorAll('.nav-menu').forEach((menu) => menu.classList.add('is-dismissed'));
		}
	});
	document.addEventListener('pointerdown', (event) => {
		if (navGroup && event.target instanceof Node && !navGroup.contains(event.target)) {
			closeDesktopNavMenus();
		}
	});
	let hoverCloseTimer: number | undefined;
	const cancelHoverClose = () => {
		if (hoverCloseTimer !== undefined) window.clearTimeout(hoverCloseTimer);
	};
	const clearProjectHover = () => {
		app.querySelectorAll('.nav-menu').forEach((menu) => {
			menu.classList.remove('is-hovered');
			const trigger = menu.querySelector<HTMLElement>('.nav-menu-trigger');
			if (trigger && !menu.classList.contains('is-open')) trigger.setAttribute('aria-expanded', 'false');
		});
	};
	const activateNavMenuHover = (menu: HTMLElement) => {
		cancelHoverClose();
		app.querySelectorAll('.nav-menu').forEach((otherMenu) => {
			if (otherMenu !== menu) {
				otherMenu.classList.remove('is-hovered');
				const trigger = otherMenu.querySelector<HTMLElement>('.nav-menu-trigger');
				if (trigger && !otherMenu.classList.contains('is-open')) {
					trigger.setAttribute('aria-expanded', 'false');
				}
			}
		});
		menu.classList.remove('is-dismissed');
		menu.classList.add('is-hovered');
		const trigger = menu.querySelector<HTMLElement>('.nav-menu-trigger');
		if (trigger) trigger.setAttribute('aria-expanded', 'true');
	};

	if (navGroup) {
		navGroup.addEventListener('pointerover', (event) => {
			const target = event.target as Element | null;
			const hoveredMenu = target?.closest('.nav-menu') as HTMLElement | null;
			if (!hoveredMenu) return;
			if (hoveredMenu.dataset.nav === 'projects' || hoveredMenu.dataset.nav === 'resources') {
				activateNavMenuHover(hoveredMenu);
				return;
			}
			clearProjectHover();
		});
		navGroup.addEventListener('pointerleave', () => {
			cancelHoverClose();
			hoverCloseTimer = window.setTimeout(() => clearProjectHover(), 120);
		});
	}

	const mobileMenu = app.querySelector<HTMLElement>('.mobile-nav');
	const mobileMenuToggle = app.querySelector<HTMLButtonElement>('.mobile-menu-toggle');
	const mobileMenuClose = app.querySelector<HTMLButtonElement>('.mobile-nav-close');
	const mobileMenuBackdrop = app.querySelector<HTMLElement>('.mobile-nav-backdrop');
	const mobileNavPanels = app.querySelector<HTMLElement>('.mobile-nav-panels');
	const mobileNavPanelButtons = app.querySelectorAll<HTMLButtonElement>('[data-mobile-panel]');
	const mobileNavBackButtons = app.querySelectorAll<HTMLButtonElement>('.mobile-nav-back');
	let mobileNavResetTimer: number | undefined;
	let lastMobileMenuToggleAt = 0;
	const mobileMenuToggleCooldownMs = 220;

	app.querySelectorAll<HTMLAnchorElement>('[data-disabled-nav]').forEach((link) => {
		link.addEventListener('click', (event) => event.preventDefault());
	});

	const setMobileMenu = (isOpen: boolean) => {
		if (isOpen) {
			setMobileNavPanel(null);
			setPageScrollLock('mobile-navigation', true);
			if (mobileNavPanels) mobileNavPanels.scrollTop = 0;
			if (mobileMenu) mobileMenu.scrollTop = 0;
		} else {
			setPageScrollLock('mobile-navigation', false);
		}
		mobileMenu?.classList.toggle('is-open', isOpen);
		mobileMenuBackdrop?.classList.toggle('is-visible', isOpen);
		mobileMenu?.setAttribute('aria-hidden', String(!isOpen));
		if (mobileMenu) mobileMenu.inert = !isOpen;
		mobileMenuToggle?.classList.toggle('is-open', isOpen);
		mobileMenuToggle?.setAttribute('aria-expanded', String(isOpen));
		mobileMenuToggle?.setAttribute('aria-label', isOpen ? 'Close navigation' : 'Open navigation');
	};

	const resetMobileNavState = () => {
		if (!mobileNavPanels) return;
		mobileNavPanels.classList.add('is-resetting');
		mobileNavPanels.classList.remove('is-projects');
		mobileNavPanels.classList.remove('is-resources');
		mobileNavPanels.querySelectorAll<HTMLElement>('[data-mobile-panel-view]').forEach((view) => {
			view.setAttribute('aria-hidden', 'true');
		});
		requestAnimationFrame(() => {
			mobileNavPanels.classList.remove('is-resetting');
		});
	};

	const setMobileNavPanel = (panel: string | null) => {
		mobileNavPanels?.classList.toggle('is-projects', panel === 'projects');
		mobileNavPanels?.classList.toggle('is-resources', panel === 'resources');
		mobileNavPanels?.querySelectorAll<HTMLElement>('.mobile-nav-panel').forEach((view) => {
			const isActive = panel === null
				? view.classList.contains('mobile-nav-main-panel')
				: view.dataset.mobilePanelView === panel;
			view.setAttribute('aria-hidden', String(!isActive));
			view.inert = !isActive;
		});
	};

	const closeMobileMenu = () => {
		if (mobileNavResetTimer !== undefined) window.clearTimeout(mobileNavResetTimer);
		mobileMenu?.classList.remove('is-closing');
		resetMobileNavState();
		setMobileMenu(false);
	};

	mobileMenuToggle?.addEventListener('click', () => {
		const now = Date.now();
		if (now - lastMobileMenuToggleAt < mobileMenuToggleCooldownMs) {
			return;
		}
		lastMobileMenuToggleAt = now;
		if (mobileNavResetTimer !== undefined) window.clearTimeout(mobileNavResetTimer);
		mobileMenu?.classList.remove('is-closing');
		const shouldOpen = !mobileMenu?.classList.contains('is-open');
		if (shouldOpen) {
			resetMobileNavState();
			if (mobileNavPanels) mobileNavPanels.scrollTop = 0;
			if (mobileMenu) mobileMenu.scrollTop = 0;
		}
		setMobileMenu(shouldOpen);
	});
	mobileMenuClose?.addEventListener('click', closeMobileMenu);
	mobileMenuBackdrop?.addEventListener('click', closeMobileMenu);
	mobileNavPanelButtons.forEach((button) => button.addEventListener('click', () => setMobileNavPanel(button.dataset.mobilePanel ?? null)));
	mobileNavBackButtons.forEach((button) => button.addEventListener('click', () => setMobileNavPanel(null)));
	mobileMenu?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
		setMobileNavPanel(null);
		setMobileMenu(false);
	}));
}
