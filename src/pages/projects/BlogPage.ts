import { BasePage } from '../BasePage';

// The page starts with sample layout markup, then replace it with published posts when the API responds.
export class BlogPage extends BasePage {
  protected getContent(): string {
    return `
      <div class="projects-overview featured-projects blog-page">
        <div class="projects-catalog blog-catalog">
          <article class="blog-featured">
            <div class="blog-featured-art" aria-hidden="true">
              <span class="blog-art-grid"></span>
              <span class="blog-art-mark"><i class="fa-regular fa-newspaper"></i></span>
              <span class="blog-art-orbit blog-art-orbit--one"></span>
              <span class="blog-art-orbit blog-art-orbit--two"></span>
            </div>
            <div class="blog-featured-copy">
              <p class="featured-projects-eyebrow"><i class="fa-regular fa-newspaper" aria-hidden="true"></i>Blog</p>
              <h1>Kyouroga Blog</h1>
              <p>Stories, field notes, project decisions, and ideas from the people building and maintaining Kyouroga.</p>
            </div>
          </article>

          <div class="blog-post-grid" aria-label="Blog posts" data-public-blog-grid>
            <article class="blog-post-card">
              <time datetime="2026-11-18">November 18, 2026</time>
              <h2><a href="#">Building Kyouroga in the open</a></h2>
              <p>How open collaboration, careful feedback, and practical projects shape the way we build software together.</p>
              <div class="blog-post-authors" aria-label="Authors">
                <span class="blog-author-avatar" aria-hidden="true">K</span>
                <span class="blog-author-avatar" aria-hidden="true">L</span>
                <span>Lead Developer and team</span>
              </div>
            </article>

            <article class="blog-post-card">
              <time datetime="2026-11-12">November 12, 2026</time>
              <h2><a href="#">What makes an open-source project useful</a></h2>
              <p>A look at clear documentation, approachable contributions, and the small decisions that make projects easier to maintain.</p>
              <div class="blog-post-authors" aria-label="Authors">
                <span class="blog-author-avatar" aria-hidden="true">K</span>
                <span>Kyouroga team</span>
              </div>
            </article>

            <article class="blog-post-card">
              <time datetime="2026-11-05">November 5, 2026</time>
              <h2><a href="#">A better way to share project progress</a></h2>
              <p>Why honest progress, visible decisions, and steady updates help communities follow the work without guessing.</p>
              <div class="blog-post-authors" aria-label="Authors">
                <span class="blog-author-avatar" aria-hidden="true">L</span>
                <span>Lead Developer</span>
              </div>
            </article>

            <article class="blog-post-card">
              <time datetime="2026-10-29">October 29, 2026</time>
              <h2><a href="#">Lessons from collaborating across projects</a></h2>
              <p>Three practical lessons from connecting ideas, developers, and tools across a growing organization.</p>
              <div class="blog-post-authors" aria-label="Authors">
                <span class="blog-author-avatar" aria-hidden="true">K</span>
                <span>Organization team</span>
              </div>
            </article>

            <article class="blog-post-card">
              <time datetime="2026-10-20">October 20, 2026</time>
              <h2><a href="#">From a small idea to a shared tool</a></h2>
              <p>How a focused problem can become an open project when people contribute context, code, and patient feedback.</p>
              <div class="blog-post-authors" aria-label="Authors">
                <span class="blog-author-avatar" aria-hidden="true">C</span>
                <span>Community contributor</span>
              </div>
            </article>

            <article class="blog-post-card">
              <time datetime="2026-10-12">October 12, 2026</time>
              <h2><a href="#">Welcoming new voices into open source</a></h2>
              <p>Making contribution paths clearer, kinder, and more useful for people learning and building together.</p>
              <div class="blog-post-authors" aria-label="Authors">
                <span class="blog-author-avatar" aria-hidden="true">K</span>
                <span>Lead Developer and team</span>
              </div>
            </article>
          </div>
        </div>
      </div>
    `;
  }

  public initialize(): void {
    // Keep fallback cards visible while the request runs; API failures use a simple retry message.
    const grid = document.querySelector<HTMLElement>('[data-public-blog-grid]');
    if (!grid) return;
    void fetch('/api/blog/posts', { credentials: 'same-origin', cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load articles.');
        return response.json() as Promise<{ posts: Array<{ title: string; slug: string; excerpt: string; published_at: string | null; author_name: string }> }>;
      })
      .then(({ posts }) => {
        // Escape post text before inserting it into the page, even though the API may already validate it.
        if (!posts.length) {
          grid.innerHTML = '<article class="blog-post-card"><h2>No published articles yet</h2><p>Published stories will appear here.</p></article>';
          return;
        }
        grid.innerHTML = posts.map((post) => {
          const date = post.published_at ? new Date(post.published_at) : null;
          const dateText = date ? date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '';
          const dateTime = date ? date.toISOString().slice(0, 10) : '';
          const title = post.title.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[character] || character);
          const excerpt = post.excerpt.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[character] || character);
          const author = post.author_name.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[character] || character);
          const slug = post.slug.replace(/[^a-z0-9-]/gi, '');
          return `<article class="blog-post-card"><time datetime="${dateTime}">${dateText}</time><h2><a href="/blog/${slug}">${title}</a></h2><p>${excerpt}</p><div class="blog-post-authors"><span class="blog-author-avatar" aria-hidden="true">${author.charAt(0).toUpperCase() || 'K'}</span><span>${author}</span></div></article>`;
        }).join('');
      })
      .catch(() => {
        grid.innerHTML = '<article class="blog-post-card"><h2>Articles unavailable</h2><p>Please try again later.</p></article>';
      });
  }
}
