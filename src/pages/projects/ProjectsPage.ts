import { BasePage } from '../BasePage';

export class ProjectsPage extends BasePage {
  protected getContent(): string {
    return `
      <div class="projects-overview">
        <header class="projects-heading">
          <h1>Projects</h1>
          <p>Explore the works and contributed builds from the Kyouroga community.</p>
        </header>

        <section class="projects-catalog">
          <div class="projects-directory">
            <a class="projects-directory-link" href="/projects/featured">
              <span class="projects-directory-label"><i class="fa-solid fa-star" aria-hidden="true"></i><span>Featured Projects</span></span>
              <span class="projects-directory-description">Selected work and community builds</span>
            </a>
            <a class="projects-directory-link" href="/projects/#experiments">
              <span class="projects-directory-label"><i class="fa-solid fa-flask" aria-hidden="true"></i><span>Experiments</span></span>
              <span class="projects-directory-description">Ideas in progress and technical explorations</span>
            </a>
            <a class="projects-directory-link" href="/projects/open-source">
              <span class="projects-directory-label"><i class="fa-solid fa-code" aria-hidden="true"></i><span>Open Source</span></span>
              <span class="projects-directory-description">Tools made openly for the community</span>
            </a>
            <a class="projects-directory-link" href="/projects/ideas">
              <span class="projects-directory-label"><i class="fa-regular fa-lightbulb" aria-hidden="true"></i><span>Ideas</span></span>
              <span class="projects-directory-description">Have an idea? Let us know.</span>
            </a>
          </div>
        </section>
      </div>
    `;
  }
}
