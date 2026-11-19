import { BasePage } from '../BasePage';

export class FeaturedProjectsPage extends BasePage {
  protected getContent(): string {
    return `
      <div class="projects-overview featured-projects">
        <header class="projects-heading featured-projects-heading">
          <p class="featured-projects-eyebrow"><i class="fa-solid fa-star" aria-hidden="true"></i>Featured projects</p>
          <h1>Projects from Kyouroga</h1>
          <p>Explore software, websites, and community projects we build and continue to support.</p>
        </header>

        <div class="projects-catalog featured-project-content">
          <section class="featured-project-section" aria-labelledby="software-projects-title">
            <header class="featured-project-section-heading">
              <h2 id="software-projects-title">Software</h2>
            </header>
            <article class="featured-project-card featured-project-card--simplekiss featured-project-card--compact">
              <div class="featured-project-copy">
                <div class="featured-project-meta">
                  <span>Minecraft Plugin</span>
                  <span class="featured-project-status"><i aria-hidden="true"></i>Ongoing updates</span>
                </div>
                <h3>SimpleKiss</h3>
                <p>A proximity-based Minecraft plugin that adds kiss effects when players sneak and look at each other.</p>
                <div class="featured-project-actions">
                  <a class="featured-project-link" href="https://modrinth.com/plugin/simplekiss" target="_blank" rel="noopener noreferrer">
                    Modrinth <span class="featured-project-modrinth-icon" aria-hidden="true"></span>
                  </a>
                  <a class="featured-project-link" href="https://github.com/Kyouroga/SimpleKiss" target="_blank" rel="noopener noreferrer">
                    GitHub <i class="fa-brands fa-github" aria-hidden="true"></i>
                  </a>
                </div>
              </div>
            </article>
          </section>

          <section class="featured-project-section" aria-labelledby="website-projects-title">
            <header class="featured-project-section-heading">
              <h2 id="website-projects-title">Website</h2>
            </header>
            <div class="featured-project-list" aria-label="Website projects">
              <article class="featured-project-card featured-project-card--dont-copy">
                <div class="featured-project-copy">
                  <div class="featured-project-meta">
                    <span>Informational Website</span>
                    <span class="featured-project-status"><i aria-hidden="true"></i>In development</span>
                  </div>
                  <h3>Don't Copy!</h3>
                  <p>An informational website about originality and the importance of making work that's truly your own.</p>
                  <div class="featured-project-actions">
                    <button class="featured-project-link" type="button" disabled aria-label="Website coming soon">
                      Website <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                    </button>
                    <a class="featured-project-link" href="https://github.com/Kyouroga/dontcopy" target="_blank" rel="noopener noreferrer">
                      GitHub <i class="fa-brands fa-github" aria-hidden="true"></i>
                    </a>
                  </div>
                </div>
              </article>

              <article class="featured-project-card featured-project-card--frenreign">
                <div class="featured-project-copy">
                  <div class="featured-project-meta">
                    <span>Community Website</span>
                    <span class="featured-project-status"><i aria-hidden="true"></i>In development</span>
                  </div>
                  <h3>FrenReign</h3>
                  <p>A website for the FrenReign Minecraft server, with updates and details for its community.</p>
                  <div class="featured-project-actions">
                    <button class="featured-project-link" type="button" disabled aria-label="Website coming soon">
                      Website <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                    </button>
                    <a class="featured-project-link" href="https://github.com/Kyouroga/FrenReignWebsite" target="_blank" rel="noopener noreferrer">
                      GitHub <i class="fa-brands fa-github" aria-hidden="true"></i>
                    </a>
                  </div>
                </div>
              </article>
            </div>
          </section>
        </div>
      </div>
    `;
  }
}
