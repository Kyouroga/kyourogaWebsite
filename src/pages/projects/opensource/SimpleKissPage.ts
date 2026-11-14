import { BasePage } from '../../BasePage';

export class SimpleKissPage extends BasePage {
  protected getContent(): string {
    return `
      <div class="projects-overview featured-projects open-source-page">
        <header class="projects-heading featured-projects-heading">
          <p class="featured-projects-eyebrow"><i class="fa-solid fa-code" aria-hidden="true"></i>Contributor guide</p>
          <h1>Contribute to SimpleKiss</h1>
          <p>Everything you need to prepare your environment, make a focused change, verify it, and submit a useful pull request.</p>
          <div class="open-source-page-actions">
            <a class="featured-project-link" href="https://github.com/Kyouroga/SimpleKiss" target="_blank" rel="noopener noreferrer">
              Open repository <i class="fa-brands fa-github" aria-hidden="true"></i>
            </a>
            <a class="featured-project-link" href="https://github.com/Kyouroga/SimpleKiss/blob/main/docs/CONTRIBUTING.md" target="_blank" rel="noopener noreferrer">
              Contribution Guide <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
            </a>
          </div>
        </header>

        <div class="projects-catalog open-source-details">
          <aside class="open-source-note-panel" aria-label="Gradle note">
            <i class="fa-solid fa-circle-info" aria-hidden="true"></i>
            <p>This project uses Gradle. You do not need to install Gradle separately.</p>
          </aside>

          <section class="open-source-section" aria-labelledby="simplekiss-architecture-title">
            <h2 id="simplekiss-architecture-title">Project modules</h2>
            <p class="open-source-section-intro">Platform modules use different shared components. This map summarizes the Gradle dependencies, rather than implying every platform starts the same way.</p>
            <div class="project-architecture" aria-label="SimpleKiss module dependency map">
              <div class="project-architecture-layer">
                <h3>Platform integrations</h3>
                <div class="project-architecture-platforms">
                  <article class="project-architecture-node">
                    <strong>Paper / Bukkit</strong>
                    <p>Uses Bootstrap, Universal, and Common</p>
                  </article>
                  <article class="project-architecture-node">
                    <strong>BungeeCord</strong>
                    <p>Uses Common</p>
                  </article>
                  <article class="project-architecture-node">
                    <strong>Velocity</strong>
                    <p>Uses Universal and Common</p>
                  </article>
                </div>
              </div>
              <div class="project-architecture-layer">
                <h3>Shared modules</h3>
                <div class="project-architecture-shared">
                  <article class="project-architecture-node">
                    <strong>Bootstrap</strong>
                    <p>Starts and reloads shared services; uses Universal and Common</p>
                  </article>
                  <article class="project-architecture-node">
                    <strong>Universal</strong>
                    <p>Compatibility checks and status reporting; uses Common</p>
                  </article>
                </div>
              </div>
              <div class="project-architecture-layer project-architecture-core">
                <h3>Shared core</h3>
                <article class="project-architecture-node">
                  <strong>Common</strong>
                  <p>Configuration, services, API, and update state</p>
                </article>
              </div>
            </div>
            <p class="open-source-note">Bootstrap is a dependency of Paper/Bukkit, not BungeeCord or Velocity. Each platform has its own entry point and uses only the shared modules listed above.</p>
          </section>

          <section class="open-source-section" aria-labelledby="simplekiss-flow-title">
            <h2 id="simplekiss-flow-title">Contribution workflow</h2>
            <p class="open-source-section-intro">A contribution moves from a clear idea to a tested change that maintainers can review.</p>
            <ol class="contribution-flow" aria-label="Fork, implement, verify, and submit a pull request">
              <li><span class="contribution-flow-step">01</span><h3>Fork</h3><p>Create a fork and a branch for one change.</p></li>
              <li><span class="contribution-flow-step">02</span><h3>Implement</h3><p>Keep the change focused and in the right module.</p></li>
              <li><span class="contribution-flow-step">03</span><h3>Verify</h3><p>Run project tests and build checks locally.</p></li>
              <li><span class="contribution-flow-step">04</span><h3>Submit</h3><p>Open a pull request with a summary and test notes.</p></li>
            </ol>
          </section>

          <section class="open-source-section" aria-labelledby="simplekiss-prerequisites-title">
            <h2 id="simplekiss-prerequisites-title">What you need</h2>
            <div class="open-source-table-wrap">
              <table class="open-source-table">
                <thead><tr><th scope="col">Requirement</th><th scope="col">Details</th><th scope="col">Why it matters</th></tr></thead>
                <tbody>
                  <tr><td>JDK 25 or newer</td><td>Use JDK 25+ for the current Paper 26.3 API dependency.</td><td>Required to build against the current API. The generated plugin bytecode remains Java 21-compatible.</td></tr>
                  <tr><td>Gradle wrapper</td><td>Run the wrapper included in the repository root.</td><td>No separate Gradle installation is needed; it uses the project's expected Gradle version.</td></tr>
                  <tr><td>Git and GitHub</td><td>Fork the repository and work on a branch.</td><td>Keeps your changes separate and lets you submit them for review.</td></tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="open-source-section" aria-labelledby="simplekiss-modules-title">
            <h2 id="simplekiss-modules-title">Where changes belong</h2>
            <p class="open-source-section-intro">SimpleKiss has shared logic and platform-specific integrations. Put a change in the narrowest module that owns it.</p>
            <div class="open-source-table-wrap">
              <table class="open-source-table">
                <thead><tr><th scope="col">Module</th><th scope="col">Responsibility</th><th scope="col">Use it for</th></tr></thead>
                <tbody>
                  <tr><td><code>common</code></td><td>Shared configuration, services, API, and update state.</td><td>Behavior intended to be shared across supported platforms.</td></tr>
                  <tr><td><code>bootstrap</code>, <code>universal</code></td><td>Shared service startup, reload, compatibility, and status reporting.</td><td>Common lifecycle and platform compatibility work.</td></tr>
                  <tr><td><code>bukkit</code></td><td>Paper/Bukkit plugin and commands.</td><td>Paper-specific events, commands, or integration.</td></tr>
                  <tr><td><code>bungee</code></td><td>BungeeCord integration.</td><td>BungeeCord-specific behavior.</td></tr>
                  <tr><td><code>velocity</code></td><td>Velocity integration.</td><td>Velocity-specific behavior.</td></tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="open-source-section" aria-labelledby="simplekiss-checks-title">
            <h2 id="simplekiss-checks-title">Run local checks</h2>
            <p class="open-source-section-intro">Run these from the repository root before opening a pull request. On Windows, use <code>.\gradlew.bat</code>; on macOS or Linux, use <code>./gradlew</code>.</p>
            <div class="open-source-table-wrap">
              <table class="open-source-table">
                <thead><tr><th scope="col">Check</th><th scope="col">Command</th><th scope="col">Purpose</th></tr></thead>
                <tbody>
                  <tr><td>Tests</td><td><code>.\gradlew.bat test</code></td><td>Run the project's automated tests.</td></tr>
                  <tr><td>Full build</td><td><code>.\gradlew.bat clean build</code></td><td>Build all supported platform jars into <code>target/</code>.</td></tr>
                  <tr><td>Platform jar verification</td><td><code>.\gradlew.bat clean verifyPlatformJars</code></td><td>Check required shared classes are packaged in generated platform jars.</td></tr>
                  <tr><td>Single platform</td><td><code>.\gradlew.bat :bukkit:build</code><br /><code>.\gradlew.bat :bungee:build</code><br /><code>.\gradlew.bat :velocity:build</code></td><td>Build only the platform module you changed. Run the matching command.</td></tr>
                </tbody>
              </table>
            </div>
            <p class="open-source-note">If Gradle reports the wrong Java version, set <code>JAVA_HOME</code> to a JDK 25 installation, then retry. Build commands and test commands are both useful: a successful build alone does not replace tests.</p>
          </section>

          <section class="open-source-section" aria-labelledby="simplekiss-style-title">
            <h2 id="simplekiss-style-title">Code and pull request checklist</h2>
            <div class="open-source-table-wrap">
              <table class="open-source-table">
                <thead><tr><th scope="col">Area</th><th scope="col">Please check</th></tr></thead>
                <tbody>
                  <tr><td>Code style</td><td>Lowercase package names; PascalCase classes; camelCase methods and variables; descriptive names and focused methods.</td></tr>
                  <tr><td>Design</td><td>Keep code simple, avoid magic numbers, and put shared behavior in <code>common</code> rather than duplicating platform logic.</td></tr>
                  <tr><td>Documentation</td><td>Update relevant docs when behavior or build steps change; explain non-obvious behavior in comments.</td></tr>
                  <tr><td>Pull request</td><td>Describe what changed, why it is needed, and which tests/builds you ran. Keep unrelated changes out of the PR.</td></tr>
                </tbody>
              </table>
            </div>
          </section>

          <div class="open-source-doc-links" aria-label="SimpleKiss contributor resources">
            <a href="https://github.com/Kyouroga/SimpleKiss/blob/main/docs/CONTRIBUTING.md" target="_blank" rel="noopener noreferrer">Contributing guide</a>
            <a href="https://github.com/Kyouroga/SimpleKiss/blob/main/docs/GRADLE.md" target="_blank" rel="noopener noreferrer">Gradle and Java notes</a>
          </div>
        </div>
      </div>
    `;
  }
}
