import { BasePage } from '../BasePage';

export class OpenSourcePage extends BasePage {
  protected getContent(): string {
    return `
      <div class="projects-overview featured-projects open-source-page">
        <header class="projects-heading featured-projects-heading">
          <p class="featured-projects-eyebrow"><i class="fa-solid fa-code" aria-hidden="true"></i>Open source</p>
          <h1>Build openly. Make things better.</h1>
          <p>We share practical software and welcome people who want to learn, improve projects, and contribute with care.</p>
        </header>

        <div class="projects-catalog open-source-details">
          <section class="open-source-section" aria-labelledby="open-source-guidelines-title">
            <h2 id="open-source-guidelines-title">Community guidelines</h2>
            <p class="open-source-section-intro">Every project has its own needs. These shared expectations help keep contributions useful, safe, and easy to maintain.</p>
            <div class="open-source-info-grid">
              <article class="open-source-info-card">
                <h3>Be respectful</h3>
                <p>Welcome different experience levels, discuss ideas constructively, and focus feedback on the work.</p>
              </article>
              <article class="open-source-info-card">
                <h3>Keep changes focused</h3>
                <p>Prefer clear, reviewable contributions that solve a specific problem. Discuss larger changes with maintainers first.</p>
              </article>
              <article class="open-source-info-card">
                <h3>Share context</h3>
                <p>Explain the reason for a change and include relevant tests, screenshots, or steps to reproduce when appropriate.</p>
              </article>
            </div>
          </section>

          <section class="open-source-section" aria-labelledby="open-source-policy-title">
            <h2 id="open-source-policy-title">Policies and good practices</h2>
            <ul class="open-source-feature-list">
              <li>Check each repository's license and contribution guide; terms can differ from one project to another.</li>
              <li>Preserve third-party licenses, notices, and attribution when adding or changing dependencies.</li>
              <li>Do not commit passwords, tokens, private keys, or other sensitive information.</li>
              <li>Use the project's issue tracker and pull-request process, and follow any project-specific review requirements.</li>
              <li>Report security concerns privately to the project maintainers rather than publishing sensitive details.</li>
            </ul>
          </section>

          <section class="open-source-section" aria-labelledby="open-source-contribute-title">
            <h2 id="open-source-contribute-title">How to contribute</h2>
            <ol class="open-source-steps">
              <li>Choose a project and read its README, license, and contribution instructions.</li>
              <li>For substantial changes, open an issue or discussion first to align with the maintainers.</li>
              <li>Fork the repository, create a branch, and make a focused change.</li>
              <li>Run the checks recommended by that project and describe what you tested.</li>
              <li>Open a pull request with a concise summary and any relevant context.</li>
            </ol>
          </section>

          <section class="open-source-section open-source-section--projects" aria-labelledby="open-source-projects-title">
            <h2 id="open-source-projects-title">Open-source projects</h2>
            <p class="open-source-section-intro">Our current open-source project is SimpleKiss. Its setup, features, configuration, commands, and project-specific contribution guide are documented on its own page.</p>
            <article class="open-source-project-card">
              <div class="open-source-project-meta">
                <div class="open-source-project-categories">
                  <span>Software</span>
                </div>
                <span class="open-source-project-type">Minecraft Plugin</span>
              </div>
              <div class="open-source-project-copy">
                <h3>SimpleKiss</h3>
                <p>A proximity-based plugin that adds heart effects when players sneak, look at another player, and hold their aim.</p>
              </div>
              <a class="featured-project-link" href="/projects/open-source/simplekiss">
                Explore <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
              </a>
            </article>
          </section>
        </div>
      </div>
    `;
  }
}
