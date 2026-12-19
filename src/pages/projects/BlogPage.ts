import { BasePage } from '../BasePage';
import 'highlight.js/styles/github.css';
import { highlightCodeText } from '../../utils/blogCode';

interface PublicBlogPost {
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  tags: string[];
  cover_image_url: string | null;
  content_html?: string;
  published_at: string | null;
  author_name: string;
  author_names?: string[];
  author_avatars?: Array<{ name: string; avatar_url: string | null }>;
  author_profiles?: Array<{ name: string; title: string; profile_links: string[]; avatar_url: string | null }>;
}

function escapeBlogText(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  })[character] || character);
}

function formatPublishedDate(value: string | null): { text: string; dateTime: string } {
  if (!value) return { text: '', dateTime: '' };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { text: '', dateTime: '' };
  return {
    text: date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }),
    dateTime: date.toISOString().slice(0, 10),
  };
}

function authorSlug(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function getAuthors(post: PublicBlogPost): string {
  const names = post.author_names?.filter((name) => typeof name === 'string' && name.trim()) || [];
  return names.length ? names.join(', ') : post.author_name;
}

export class BlogPage extends BasePage {
  protected getContent(): string {
    const tagMatch = window.location.pathname.match(/^\/blog\/tag\/([^/]+)$/i);
    if (tagMatch) {
      return `
        <div class="projects-overview featured-projects blog-page blog-author-page blog-tag-page">
          <div class="projects-catalog blog-catalog">
            <header class="blog-author-header" data-blog-tag-header aria-live="polite">
              <i class="fa-solid fa-tag blog-tag-header-icon" aria-hidden="true"></i>
              <div class="blog-tag-header-copy">
                <p class="blog-tag-label">Tag</p>
                <h1 data-blog-tag-name><span class="blog-skeleton-line blog-skeleton-line--heading" aria-hidden="true"></span></h1>
              </div>
            </header>
            <div class="blog-post-grid" aria-label="Tagged blog posts" data-public-blog-grid aria-live="polite">
              <article class="blog-post-card blog-post-card--skeleton" aria-hidden="true"><span class="blog-skeleton-line blog-skeleton-line--meta"></span><span class="blog-skeleton-line blog-skeleton-line--title"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body-short"></span><span class="blog-skeleton-avatar"></span></article>
              <article class="blog-post-card blog-post-card--skeleton" aria-hidden="true"><span class="blog-skeleton-line blog-skeleton-line--meta"></span><span class="blog-skeleton-line blog-skeleton-line--title"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body-short"></span><span class="blog-skeleton-avatar"></span></article>
              <article class="blog-post-card blog-post-card--skeleton" aria-hidden="true"><span class="blog-skeleton-line blog-skeleton-line--meta"></span><span class="blog-skeleton-line blog-skeleton-line--title"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body-short"></span><span class="blog-skeleton-avatar"></span></article>
              <article class="blog-post-card blog-post-card--skeleton" aria-hidden="true"><span class="blog-skeleton-line blog-skeleton-line--meta"></span><span class="blog-skeleton-line blog-skeleton-line--title"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body-short"></span><span class="blog-skeleton-avatar"></span></article>
            </div>
          </div>
        </div>
      `;
    }

    const authorMatch = window.location.pathname.match(/^\/blog\/author\/([^/]+)$/i);
    if (authorMatch) {
      return `
        <div class="projects-overview featured-projects blog-page blog-author-page">
          <div class="projects-catalog blog-catalog">
            <header class="blog-author-header" data-blog-author-header aria-live="polite">
              <div class="blog-author-profile">
                <span class="blog-author-profile-avatar blog-skeleton-avatar" data-blog-author-avatar aria-hidden="true"></span>
                <div class="blog-author-profile-copy">
                  <h1 data-blog-author-name><span class="blog-skeleton-line blog-skeleton-line--heading" aria-hidden="true"></span></h1>
                  <p class="blog-author-profile-title" data-blog-author-title></p>
                  <div class="blog-author-profile-links" data-blog-author-links></div>
                </div>
              </div>
            </header>
            <div class="blog-post-grid" aria-label="Author blog posts" data-public-blog-grid aria-live="polite">
              <article class="blog-post-card blog-post-card--skeleton" aria-hidden="true"><span class="blog-skeleton-line blog-skeleton-line--meta"></span><span class="blog-skeleton-line blog-skeleton-line--title"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body-short"></span><span class="blog-skeleton-avatar"></span></article>
              <article class="blog-post-card blog-post-card--skeleton" aria-hidden="true"><span class="blog-skeleton-line blog-skeleton-line--meta"></span><span class="blog-skeleton-line blog-skeleton-line--title"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body-short"></span><span class="blog-skeleton-avatar"></span></article>
              <article class="blog-post-card blog-post-card--skeleton" aria-hidden="true"><span class="blog-skeleton-line blog-skeleton-line--meta"></span><span class="blog-skeleton-line blog-skeleton-line--title"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body-short"></span><span class="blog-skeleton-avatar"></span></article>
              <article class="blog-post-card blog-post-card--skeleton" aria-hidden="true"><span class="blog-skeleton-line blog-skeleton-line--meta"></span><span class="blog-skeleton-line blog-skeleton-line--title"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body-short"></span><span class="blog-skeleton-avatar"></span></article>
            </div>
          </div>
        </div>
      `;
    }

    const articleMatch = window.location.pathname.match(/^\/blog\/([a-z0-9-]+)$/i);
    if (articleMatch) {
      return `
        <div class="projects-overview featured-projects blog-page blog-detail-page">
          <div class="projects-catalog blog-catalog">
            <article class="blog-article blog-article--skeleton" data-public-blog-article aria-live="polite" aria-hidden="true">
              <div class="blog-article-skeleton-topline"><span class="blog-skeleton-line blog-skeleton-line--short"></span><span class="blog-skeleton-line blog-skeleton-line--meta"></span></div>
              <div class="blog-article-skeleton-header"><span class="blog-skeleton-line blog-skeleton-line--title"></span><span class="blog-skeleton-line blog-skeleton-line--heading"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span></div>
              <div class="blog-article-skeleton-cover"></div>
              <div class="blog-article-skeleton-content"><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body-short"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body-short"></span></div>
            </article>
          </div>
        </div>
      `;
    }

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
          <div class="blog-post-grid" aria-label="Blog posts" data-public-blog-grid aria-live="polite">
            <article class="blog-post-card blog-post-card--skeleton" aria-hidden="true"><span class="blog-skeleton-line blog-skeleton-line--meta"></span><span class="blog-skeleton-line blog-skeleton-line--title"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body-short"></span><span class="blog-skeleton-avatar"></span></article>
            <article class="blog-post-card blog-post-card--skeleton" aria-hidden="true"><span class="blog-skeleton-line blog-skeleton-line--meta"></span><span class="blog-skeleton-line blog-skeleton-line--title"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body-short"></span><span class="blog-skeleton-avatar"></span></article>
            <article class="blog-post-card blog-post-card--skeleton" aria-hidden="true"><span class="blog-skeleton-line blog-skeleton-line--meta"></span><span class="blog-skeleton-line blog-skeleton-line--title"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body-short"></span><span class="blog-skeleton-avatar"></span></article>
            <article class="blog-post-card blog-post-card--skeleton" aria-hidden="true"><span class="blog-skeleton-line blog-skeleton-line--meta"></span><span class="blog-skeleton-line blog-skeleton-line--title"></span><span class="blog-skeleton-line blog-skeleton-line--body"></span><span class="blog-skeleton-line blog-skeleton-line--body-short"></span><span class="blog-skeleton-avatar"></span></article>
          </div>
        </div>
      </div>
    `;
  }

  private bindArticleAuthorHoverEffects(article: HTMLElement): void {
    article.querySelectorAll<HTMLElement>('.blog-article-author-avatar-link').forEach((avatarLink) => {
      const index = avatarLink.dataset.authorIndex;
      if (!index) return;
      const nameLink = article.querySelector<HTMLElement>(`.blog-article-author-name[data-author-index="${index}"]`);
      avatarLink.addEventListener('mouseenter', () => nameLink?.classList.add('is-author-hovered'));
      avatarLink.addEventListener('mouseleave', () => nameLink?.classList.remove('is-author-hovered'));
      avatarLink.addEventListener('focus', () => nameLink?.classList.add('is-author-hovered'));
      avatarLink.addEventListener('blur', () => nameLink?.classList.remove('is-author-hovered'));
    });

    article.querySelectorAll<HTMLElement>('.blog-article-author-name').forEach((nameLink) => {
      const index = nameLink.dataset.authorIndex;
      if (!index) return;
      const avatarLink = article.querySelector<HTMLElement>(`.blog-article-author-avatar-link[data-author-index="${index}"]`);
      nameLink.addEventListener('mouseenter', () => avatarLink?.classList.add('is-author-hovered'));
      nameLink.addEventListener('mouseleave', () => avatarLink?.classList.remove('is-author-hovered'));
      nameLink.addEventListener('focus', () => avatarLink?.classList.add('is-author-hovered'));
      nameLink.addEventListener('blur', () => avatarLink?.classList.remove('is-author-hovered'));
    });
  }

  private bindAuthorHoverEffects(grid: HTMLElement): void {
    grid.querySelectorAll<HTMLElement>('.blog-post-author-avatar-link').forEach((avatarLink) => {
      const index = avatarLink.dataset.authorIndex;
      if (!index) return;
      const card = avatarLink.closest<HTMLElement>('.blog-post-card');
      avatarLink.addEventListener('mouseenter', () => {
        card?.querySelector<HTMLElement>(`.blog-post-author-name[data-author-index="${index}"]`)?.classList.add('is-author-hovered');
      });
      avatarLink.addEventListener('mouseleave', () => {
        card?.querySelector<HTMLElement>(`.blog-post-author-name[data-author-index="${index}"]`)?.classList.remove('is-author-hovered');
      });
      avatarLink.addEventListener('focus', () => {
        card?.querySelector<HTMLElement>(`.blog-post-author-name[data-author-index="${index}"]`)?.classList.add('is-author-hovered');
      });
      avatarLink.addEventListener('blur', () => {
        card?.querySelector<HTMLElement>(`.blog-post-author-name[data-author-index="${index}"]`)?.classList.remove('is-author-hovered');
      });
    });

    grid.querySelectorAll<HTMLElement>('.blog-post-author-name').forEach((nameLink) => {
      const index = nameLink.dataset.authorIndex;
      if (!index) return;
      const card = nameLink.closest<HTMLElement>('.blog-post-card');
      nameLink.addEventListener('mouseenter', () => {
        card?.querySelector<HTMLElement>(`.blog-post-author-avatar-link[data-author-index="${index}"]`)?.classList.add('is-author-hovered');
      });
      nameLink.addEventListener('mouseleave', () => {
        card?.querySelector<HTMLElement>(`.blog-post-author-avatar-link[data-author-index="${index}"]`)?.classList.remove('is-author-hovered');
      });
      nameLink.addEventListener('focus', () => {
        card?.querySelector<HTMLElement>(`.blog-post-author-avatar-link[data-author-index="${index}"]`)?.classList.add('is-author-hovered');
      });
      nameLink.addEventListener('blur', () => {
        card?.querySelector<HTMLElement>(`.blog-post-author-avatar-link[data-author-index="${index}"]`)?.classList.remove('is-author-hovered');
      });
    });
  }

  public initialize(): void {
    const tagMatch = window.location.pathname.match(/^\/blog\/tag\/([^/]+)$/i);
    if (tagMatch) {
      const grid = document.querySelector<HTMLElement>('[data-public-blog-grid]');
      if (!grid) return;
      let tagSlugValue = '';
      try { tagSlugValue = decodeURIComponent(tagMatch[1]).toLowerCase(); } catch { tagSlugValue = tagMatch[1].toLowerCase(); }
      void this.loadTagPosts(grid, tagSlugValue);
      return;
    }

    const authorMatch = window.location.pathname.match(/^\/blog\/author\/([^/]+)$/i);
    if (authorMatch) {
      const grid = document.querySelector<HTMLElement>('[data-public-blog-grid]');
      if (!grid) return;
      let authorSlugValue = '';
      try { authorSlugValue = decodeURIComponent(authorMatch[1]).toLowerCase(); } catch { authorSlugValue = authorMatch[1].toLowerCase(); }
      void this.loadAuthorPosts(grid, authorSlugValue);
      return;
    }

    const article = document.querySelector<HTMLElement>('[data-public-blog-article]');
    if (article) {
      const slug = window.location.pathname.slice('/blog/'.length);
      void this.loadArticle(slug, article);
      return;
    }
    const grid = document.querySelector<HTMLElement>('[data-public-blog-grid]');
    if (!grid) return;
    void this.loadPosts(grid);
  }

  private async loadTagPosts(grid: HTMLElement, slug: string): Promise<void> {
    try {
      const response = await fetch('/api/blog/posts', { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw new Error('Could not load tagged posts.');
      const { posts } = await response.json() as { posts: PublicBlogPost[] };
      const taggedPosts = posts.filter((post) => post.tags.some((tag) => authorSlug(tag) === slug));
      const tagName = taggedPosts[0]?.tags.find((tag) => authorSlug(tag) === slug)
        || slug.replace(/-/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
      const heading = document.querySelector<HTMLElement>('[data-blog-tag-name]');
      if (heading) heading.textContent = tagName;
      if (!taggedPosts.length) {
        grid.innerHTML = '<article class="blog-post-card blog-post-empty"><h2>No published posts yet</h2><p>No posts use this tag right now.</p></article>';
        return;
      }
      grid.innerHTML = taggedPosts.map((post) => this.renderPostCard(post)).join('');
      this.bindAuthorHoverEffects(grid);
    } catch {
      grid.innerHTML = '<article class="blog-post-card blog-post-empty"><h2>Tagged posts unavailable</h2><p>Please try again later.</p></article>'; 
    }
  }

  private async loadAuthorPosts(grid: HTMLElement, slug: string): Promise<void> {
    try {
      const response = await fetch('/api/blog/posts', { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw new Error('Could not load author posts.');
      const { posts } = await response.json() as { posts: PublicBlogPost[] };
      const authorPosts = posts.filter((post) => {
        const names = post.author_names?.length ? post.author_names : [post.author_name];
        return names.some((name) => authorSlug(name) === slug);
      });
      const name = authorPosts[0]?.author_avatars?.find((entry) => authorSlug(entry.name) === slug)?.name
        || authorPosts[0]?.author_names?.find((entry) => authorSlug(entry) === slug)
        || posts.find((post) => (post.author_names?.length ? post.author_names : [post.author_name]).some((entry) => authorSlug(entry) === slug))?.author_name
        || slug.replace(/-/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
      const heading = document.querySelector<HTMLElement>('[data-blog-author-name]');
      const title = document.querySelector<HTMLElement>('[data-blog-author-title]');
      const links = document.querySelector<HTMLElement>('[data-blog-author-links]');
      const avatar = document.querySelector<HTMLElement>('[data-blog-author-avatar]');
      const profile = authorPosts[0]?.author_profiles?.find((entry) => authorSlug(entry.name) === slug);
      if (heading) heading.textContent = name;
      if (title) {
        title.textContent = profile?.title || '';
        title.hidden = !profile?.title;
      }
      if (links) {
        links.replaceChildren(...(profile?.profile_links || []).filter((link) => /^https?:\/\//i.test(link)).map((link) => {
          const anchor = document.createElement('a');
          anchor.href = link;
          anchor.target = '_blank';
          anchor.rel = 'noreferrer';
          const lower = link.toLowerCase();
          const icon = lower.includes('linkedin') ? 'fa-brands fa-linkedin' : lower.includes('x.com') || lower.includes('twitter') ? 'fa-brands fa-x-twitter' : lower.includes('github') ? 'fa-brands fa-github' : 'fa-solid fa-link';
          anchor.innerHTML = `<i class="${icon}" aria-hidden="true"></i><span>${lower.includes('linkedin') ? 'LinkedIn' : lower.includes('x.com') || lower.includes('twitter') ? 'X' : lower.includes('github') ? 'GitHub' : 'Website'}</span>`;
          return anchor;
        }));
        links.hidden = links.childElementCount === 0;
      }
      if (avatar) {
        if (profile?.avatar_url) {
          avatar.innerHTML = `<img src="${escapeBlogText(profile.avatar_url)}" alt="${escapeBlogText(name)}" loading="lazy" decoding="async">`;
        } else {
          avatar.textContent = name.charAt(0).toUpperCase() || 'A';
        }
      }
      if (!authorPosts.length) {
        grid.innerHTML = '<article class="blog-post-card blog-post-empty"><h2>No published posts yet</h2><p>This author has no published writing right now.</p></article>';
        return;
      }
      grid.innerHTML = authorPosts.map((post) => this.renderPostCard(post)).join('');
      this.bindAuthorHoverEffects(grid);
    } catch {
      grid.innerHTML = '<article class="blog-post-card blog-post-empty"><h2>Author posts unavailable</h2><p>Please try again later.</p></article>';
    }
  }

  private async loadPosts(grid: HTMLElement): Promise<void> {
    try {
      const response = await fetch('/api/blog/posts', { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw new Error('Could not load blogs.');
      const { posts } = await response.json() as { posts: PublicBlogPost[] };
      if (!posts.length) {
        grid.innerHTML = '<article class="blog-post-card blog-post-empty"><h2>No published blogs yet</h2><p>Published stories will appear here.</p></article>';
        return;
      }
      grid.innerHTML = posts.map((post) => this.renderPostCard(post)).join('');
      this.bindAuthorHoverEffects(grid);
    } catch {
      grid.innerHTML = '<article class="blog-post-card blog-post-empty"><h2>Blogs unavailable</h2><p>Please try again later.</p></article>';
    }
  }

  private renderPostCard(post: PublicBlogPost): string {
    const date = formatPublishedDate(post.published_at);
    const title = escapeBlogText(post.title);
    const excerpt = escapeBlogText((post.excerpt || '').slice(0, 300));
    const authorAvatars = post.author_avatars?.length ? post.author_avatars : (post.author_names?.length ? post.author_names.map((name) => ({ name, avatar_url: null })) : [{ name: post.author_name, avatar_url: null }]);
    const avatarLinks = authorAvatars.map((entry, index) => {
      const name = escapeBlogText(entry.name);
      const href = `/blog/author/${encodeURIComponent(authorSlug(entry.name))}`;
      const avatar = entry.avatar_url
        ? `<img class="blog-author-avatar" src="${escapeBlogText(entry.avatar_url)}" alt="" loading="lazy" decoding="async">`
        : `<span class="blog-author-avatar" aria-hidden="true">${name.charAt(0).toUpperCase() || 'K'}</span>`;
      return `<a class="blog-post-author-avatar-link" data-author-index="${index}" href="${href}" aria-label="View posts by ${name}">${avatar}</a>`;
    }).join('');
    const nameLinks = authorAvatars.map((entry, index) => {
      const name = escapeBlogText(entry.name);
      const href = `/blog/author/${encodeURIComponent(authorSlug(entry.name))}`;
      let separator = '';
      if (index > 0) {
        if (index === authorAvatars.length - 1) separator = authorAvatars.length === 2 ? ' and ' : ', and ';
        else separator = ', ';
      }
      return `${separator}<a class="blog-post-author-name" data-author-index="${index}" href="${href}">${name}</a>`;
    }).join('');
    const authorMarkup = `<span class="blog-post-author"><span class="blog-post-author-avatars">${avatarLinks}</span><span class="blog-post-author-names">${nameLinks}</span></span>`;
    const slug = /^[a-z0-9-]+$/i.test(post.slug) ? post.slug : '';
    return `<article class="blog-post-card"><div class="blog-post-card-copy">${date.dateTime ? `<time datetime="${date.dateTime}">${date.text}</time>` : ''}<h2><a href="/blog/${slug}">${title}</a></h2><p>${excerpt}</p><div class="blog-post-authors">${authorMarkup}</div></div></article>`;
  }

  private async loadArticle(slug: string, article: HTMLElement): Promise<void> {
    if (!/^[a-z0-9-]+$/i.test(slug)) {
      this.renderArticleError(article, 'This blog could not be found.');
      return;
    }
    try {
      const response = await fetch(`/api/blog/posts/${encodeURIComponent(slug)}`, { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) {
        if (response.status === 404) {
          this.renderArticleError(article, 'This blog could not be found.');
          return;
        }
        throw new Error('Could not load this blog.');
      }
      const { post } = await response.json() as { post: PublicBlogPost };
      const date = formatPublishedDate(post.published_at);
      const authors = escapeBlogText(getAuthors(post));
      const tags = post.tags?.length
        ? `<ul class="blog-article-tags" aria-label="Tags">${post.tags.map((tag) => `<li><a href="/blog/tag/${encodeURIComponent(authorSlug(tag))}">${escapeBlogText(tag)}</a></li>`).join('')}</ul>`
        : '';
      const category = `<span class="blog-article-category">${escapeBlogText(post.category || 'Blog')}</span>`;
      const cover = post.cover_image_url
        ? `<figure class="blog-article-cover"><img src="${escapeBlogText(post.cover_image_url)}" alt="${escapeBlogText(post.title)}" decoding="async" fetchpriority="high"></figure>`
        : '';
      const publishedDate = date.dateTime ? `<time class="blog-article-date" datetime="${date.dateTime}">${date.text}</time>` : '';
      const authorEntries = post.author_avatars?.length ? post.author_avatars : (post.author_names?.length ? post.author_names.map((name) => ({ name, avatar_url: null })) : [{ name: post.author_name, avatar_url: null }]);
      const articleAvatarLinks = authorEntries.map((entry, index) => {
        const name = escapeBlogText(entry.name);
        const href = `/blog/author/${encodeURIComponent(authorSlug(entry.name))}`;
        const avatar = entry.avatar_url
          ? `<img class="blog-author-avatar" src="${escapeBlogText(entry.avatar_url)}" alt="" loading="lazy" decoding="async">`
          : `<span class="blog-author-avatar" aria-hidden="true">${name.charAt(0).toUpperCase() || 'K'}</span>`;
        return `<a class="blog-article-author-avatar-link" data-author-index="${index}" href="${href}" aria-label="View posts by ${name}">${avatar}</a>`;
      }).join('');
      const articleNameLinks = authorEntries.map((entry, index) => {
        const name = escapeBlogText(entry.name);
        const href = `/blog/author/${encodeURIComponent(authorSlug(entry.name))}`;
        let separator = '';
        if (index > 0) {
          if (index === authorEntries.length - 1) separator = authorEntries.length === 2 ? ' and ' : ', and ';
          else separator = ', ';
        }
        return `${separator}<a class="blog-article-author-name" data-author-index="${index}" href="${href}">${name}</a>`;
      }).join('');
      const articleAuthorMarkup = `<span class="blog-article-author-cluster"><span class="blog-article-author-avatars">${articleAvatarLinks}</span><span class="blog-article-author-names">${articleNameLinks}</span></span>`;
      const articleText = new DOMParser().parseFromString(post.content_html || '', 'text/html').body.textContent || '';
      const wordCount = articleText.trim().split(/\s+/).filter(Boolean).length;
      const readTime = Math.max(1, Math.ceil(wordCount / 200));
      article.innerHTML = `<div class="blog-article-topline"><a class="blog-back-link" href="/blog">Blog <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></a><div class="blog-article-taxonomy">${category}${tags}</div></div><header class="blog-article-header">${publishedDate}<h1>${escapeBlogText(post.title)}</h1><div class="blog-article-author">${articleAuthorMarkup}</div><div class="blog-article-meta"><span><i class="fa-regular fa-clock" aria-hidden="true"></i> ${readTime} MINUTE READ</span><button class="blog-article-copy-url" type="button" data-blog-copy-url><i class="fa-solid fa-link" aria-hidden="true"></i> Copy URL</button></div></header>${cover}<div class="blog-article-content">${post.content_html || ''}</div>`;
      const articleContent = article.querySelector<HTMLElement>('.blog-article-content');
      const usedHeadingIds = new Set(Array.from(articleContent?.querySelectorAll<HTMLElement>('[id]') || [], (element) => element.id));
      articleContent?.querySelectorAll<HTMLElement>('.blog-heading-1, .blog-heading-2, .blog-heading-3').forEach((heading, index) => {
        if (heading.id) usedHeadingIds.delete(heading.id);
        const baseId = authorSlug(heading.textContent || '') || `section-${index + 1}`;
        let headingId = heading.id || baseId;
        let duplicateIndex = 2;
        while (usedHeadingIds.has(headingId)) headingId = `${baseId}-${duplicateIndex++}`;
        heading.id = headingId;
        usedHeadingIds.add(headingId);

        const headingText = document.createElement('span');
        headingText.className = 'blog-heading-text';
        while (heading.firstChild) headingText.append(heading.firstChild);

        const linkButton = document.createElement('button');
        linkButton.type = 'button';
        linkButton.className = 'blog-heading-copy-link';
        linkButton.setAttribute('aria-label', `Copy link to ${headingText.textContent?.trim() || 'heading'}`);
        linkButton.innerHTML = '<i class="fa-solid fa-link" aria-hidden="true"></i>';
        linkButton.addEventListener('click', async () => {
          try {
            if (!navigator.clipboard?.writeText) return;
            const headingUrl = new URL(window.location.href);
            headingUrl.hash = headingId;
            await navigator.clipboard.writeText(headingUrl.href);
          } catch {
          }
        });
        heading.append(linkButton, headingText);
      });
      articleContent?.querySelectorAll<HTMLImageElement>('img').forEach((sourceImage) => {
        sourceImage.setAttribute('role', 'button');
        sourceImage.setAttribute('tabindex', '0');
        sourceImage.setAttribute('aria-label', 'View image enlarged');

        const openImageZoom = (): void => {
          if (document.querySelector('.blog-article-content-image-zoom')) return;

          const overlay = document.createElement('div');
          overlay.className = 'blog-article-content-image-zoom';
          overlay.setAttribute('role', 'dialog');
          overlay.setAttribute('aria-modal', 'true');
          overlay.setAttribute('aria-label', 'Enlarged blog image');

          const zoomedImage = document.createElement('img');
          zoomedImage.src = sourceImage.currentSrc || sourceImage.src;
          zoomedImage.alt = sourceImage.alt;
          zoomedImage.decoding = 'async';

          const closeButton = document.createElement('button');
          closeButton.type = 'button';
          closeButton.className = 'blog-article-content-image-zoom-close';
          closeButton.setAttribute('aria-label', 'Close enlarged image');
          closeButton.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

          let closeOnEscape: ((event: KeyboardEvent) => void) | null = null;
          const closeImageZoom = (): void => {
            overlay.remove();
            document.body.classList.remove('blog-content-image-open');
            if (closeOnEscape) document.removeEventListener('keydown', closeOnEscape);
            sourceImage.focus();
          };

          closeButton.addEventListener('click', closeImageZoom);
          zoomedImage.addEventListener('click', closeImageZoom);
          overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeImageZoom();
          });
          overlay.append(zoomedImage, closeButton);
          document.body.append(overlay);
          document.body.classList.add('blog-content-image-open');
          closeButton.focus();

          closeOnEscape = (event: KeyboardEvent): void => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            closeImageZoom();
          };
          document.addEventListener('keydown', closeOnEscape);
        };

        sourceImage.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          openImageZoom();
        });
        sourceImage.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openImageZoom();
          }
        });
      });
      articleContent?.querySelectorAll<HTMLTableElement>('table').forEach((table) => {
        const tableWrapper = document.createElement('div');
        tableWrapper.className = 'blog-table-wrap';
        table.before(tableWrapper);
        tableWrapper.append(table);
      });
      articleContent?.querySelectorAll<HTMLPreElement>('pre').forEach((codeBlock) => {
        if (!articleContent.contains(codeBlock)) return;
        let next = codeBlock.nextSibling;
        let blankParagraphs = 0;
        while (next) {
          if (next.nodeType === Node.TEXT_NODE) {
            if (next.textContent?.trim()) break;
            next.remove();
            next = codeBlock.nextSibling;
          } else if (next.nodeType === Node.ELEMENT_NODE && (next as Element).tagName === 'P'
            && !(next.textContent || '').trim()) {
            let following = next.nextSibling;
            while (following?.nodeType === Node.TEXT_NODE && !following.textContent?.trim()) following = following.nextSibling;
            if (following?.nodeType !== Node.ELEMENT_NODE || (following as Element).tagName !== 'PRE') break;
            next.remove();
            blankParagraphs += 1;
            next = following;
          } else if (next.nodeType === Node.ELEMENT_NODE && (next as Element).tagName === 'PRE') {
            codeBlock.textContent = `${codeBlock.textContent || ''}${'\n'.repeat(blankParagraphs + 1)}${next.textContent || ''}`;
            next.remove();
            blankParagraphs = 0;
            next = codeBlock.nextSibling;
          } else {
            break;
          }
        }

        const codeWrapper = document.createElement('div');
        codeWrapper.className = 'blog-code-block';
        const code = document.createElement('code');
        code.className = 'hljs';
        code.innerHTML = highlightCodeText(codeBlock.textContent || '');
        codeBlock.replaceChildren(code);
        const copyCodeButton = document.createElement('button');
        copyCodeButton.type = 'button';
        copyCodeButton.className = 'blog-code-copy';
        copyCodeButton.setAttribute('aria-label', 'Copy code');
        copyCodeButton.title = 'Copy code';
        copyCodeButton.innerHTML = '<i class="fa-solid fa-copy" aria-hidden="true"></i>';
        copyCodeButton.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(codeBlock.textContent || '');
            copyCodeButton.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i>';
            copyCodeButton.setAttribute('aria-label', 'Code copied');
            copyCodeButton.title = 'Code copied';
          } catch {
            copyCodeButton.setAttribute('aria-label', 'Clipboard unavailable');
            copyCodeButton.title = 'Clipboard unavailable';
          }
          window.setTimeout(() => {
            copyCodeButton.innerHTML = '<i class="fa-solid fa-copy" aria-hidden="true"></i>';
            copyCodeButton.setAttribute('aria-label', 'Copy code');
            copyCodeButton.title = 'Copy code';
          }, 1800);
        });
        codeBlock.before(codeWrapper);
        codeWrapper.append(codeBlock, copyCodeButton);
      });
      this.bindArticleAuthorHoverEffects(article);

      const copyButton = article.querySelector<HTMLButtonElement>('[data-blog-copy-url]');
      let copyResetTimer: number | null = null;
      copyButton?.addEventListener('click', async () => {
        try {
          if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable.');
          await navigator.clipboard.writeText(window.location.href);
          copyButton.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Copied';
          if (copyResetTimer !== null) window.clearTimeout(copyResetTimer);
          copyResetTimer = window.setTimeout(() => {
            copyButton.innerHTML = '<i class="fa-solid fa-link" aria-hidden="true"></i> COPY URL';
            copyResetTimer = null;
          }, 2000);
        } catch {
        }
      });
    } catch {
      this.renderArticleError(article, 'This blog is temporarily unavailable. Please try again later.');
    }
  }

  private renderArticleError(article: HTMLElement, message: string): void {
    article.innerHTML = `<div class="blog-article-error"><h1>Blog unavailable</h1><p>${escapeBlogText(message)}</p><a class="member-secondary-button" href="/blog">Back to all blogs</a></div>`;
  }
}
