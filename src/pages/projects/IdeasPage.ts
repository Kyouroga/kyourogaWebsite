import { BasePage } from '../BasePage';

export class IdeasPage extends BasePage {
  protected getContent(): string {
    return `
      <div class="projects-overview featured-projects ideas-page">
        <header class="projects-heading featured-projects-heading">
          <p class="featured-projects-eyebrow"><i class="fa-regular fa-lightbulb" aria-hidden="true"></i>Ideas</p>
          <h1>Have an idea? Let us know.</h1>
          <p>Have a thought for a project, a feature, or a way we could make something better? We’d love to hear it.</p>
        </header>

        <div class="projects-catalog ideas-content open-source-details">
          <section class="open-source-section" aria-labelledby="ideas-share-title">
            <h2 id="ideas-share-title">What would you like to see?</h2>
            <p class="open-source-section-intro">Big plans and small suggestions are both welcome. A little context helps us understand what you have in mind.</p>
            <div class="open-source-info-grid">
              <article class="open-source-info-card">
                <h3>The idea</h3>
                <p>Tell us what you’d like to see or what could work better.</p>
              </article>
              <article class="open-source-info-card">
                <h3>Who it helps</h3>
                <p>Let us know who might use it and what problem it could solve.</p>
              </article>
              <article class="open-source-info-card">
                <h3>Anything else</h3>
                <p>Include examples, links, or details that could help bring the idea to life.</p>
              </article>
            </div>
          </section>

          <section class="open-source-section ideas-contact-section" aria-labelledby="ideas-contact-title">
            <h2 id="ideas-contact-title">Send us your idea</h2>
            <p class="open-source-section-intro">Fill in the form below with what you’re thinking. We’ll save your idea and email you a confirmation.</p>
            <div class="ideas-submission-layout">
              <form class="ideas-form" data-ideas-form>
                <div class="ideas-form-fields">
                  <div class="ideas-form-field">
                    <label for="idea-name">Your name</label>
                    <input id="idea-name" name="name" type="text" autocomplete="name" maxlength="100" required />
                  </div>
                  <div class="ideas-form-field">
                    <label for="idea-email">Email address</label>
                    <input id="idea-email" name="email" type="email" autocomplete="email" maxlength="254" required />
                  </div>
                  <div class="ideas-form-field ideas-form-field--full">
                    <label for="idea-title">Idea title</label>
                    <input id="idea-title" name="title" type="text" maxlength="120" required />
                  </div>
                  <div class="ideas-form-field ideas-form-field--full">
                    <label for="idea-description">Tell us about your idea</label>
                    <textarea id="idea-description" name="description" rows="7" maxlength="5000" aria-describedby="idea-description-hint" required></textarea>
                    <small id="idea-description-hint">What would you like to see, who could it help, and what problem might it solve?</small>
                  </div>
                </div>
                <p class="ideas-form-privacy">Your idea and email address will be stored so we can review your submission and send you a confirmation.</p>
                <div class="ideas-form-actions">
                  <button class="featured-project-link" type="submit">
                    Share idea <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
                  </button>
                  <p class="ideas-form-status" data-ideas-status role="status" aria-live="polite"></p>
                </div>
              </form>
              <aside class="ideas-side-panel" aria-labelledby="ideas-side-title">
                <div class="ideas-side-illustration" aria-hidden="true">
                  <span class="ideas-side-orbit ideas-side-orbit--one"></span>
                  <span class="ideas-side-orbit ideas-side-orbit--two"></span>
                  <span class="ideas-side-icon"><i class="fa-regular fa-lightbulb"></i></span>
                  <i class="ideas-side-spark ideas-side-spark--one fa-solid fa-sparkles"></i>
                  <i class="ideas-side-spark ideas-side-spark--two fa-solid fa-star"></i>
                </div>
                <div class="ideas-side-copy">
                  <p class="ideas-side-eyebrow">Good things start somewhere</p>
                  <h3 id="ideas-side-title">A small thought can spark something useful.</h3>
                  <p>You don’t need a perfect plan. Just share what could be better, and we’ll take it from there.</p>
                </div>
                <div class="ideas-side-note">
                  <i class="fa-regular fa-comment-dots" aria-hidden="true"></i>
                  <p>No need to have it all figured out. A few sentences is enough to get started.</p>
                </div>
              </aside>
            </div>
          </section>
        </div>
      </div>
    `;
  }
}
