# Sushanth Suresh — Portfolio & Learning Portal

A static portfolio that doubles as a growing learning portal. Built with Astro; all content lives in Markdown files.

## Run locally

Requires Node.js 18+.

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # output in dist/
npm run preview
```

## Add content

Everything you add is a Markdown file in `src/content/`. The frontmatter fields are described in `src/content.config.ts`.

### New concept article

Create `src/content/concepts/my-topic.md`:

```markdown
---
title: "My Topic"
description: "One sentence about what the reader will learn."
track: design-patterns
tags: ["java", "ood"]
difficulty: Beginner
order: 10
---

## The problem
...

## The idea
...

## Real-world example
...

```java
// code
```

## Key takeaways
...
```

`track` must be one of `design-patterns`, `system-design`, or `java`.
Use a ```mermaid fence for diagrams. Set `draft: true` to hide an article.

### New project

Create `src/content/projects/my-project.md` with `title`, `description`, `year`, `tech`, `tags`, `highlights`, and optional `repo` / `link`.

### Timeline entry

Create `src/content/timeline/my-role.md` with `role`, `organization`, `start`, `end`, `summary`, `highlights`, and `order`.

### Student voice / review

Create `src/content/reviews/student-name.md` with `author`, `context`, `quote`, and `order`.
The current student voices are taken from reposted LinkedIn posts and are anonymised by default — update `author` and `context` if you want names shown.

## Deploy

`npm run build` produces a static `dist/` folder. Deploy it to Netlify, Vercel, or GitHub Pages. Update `site` in `astro.config.mjs` to your real domain for the sitemap.

## Design notes

- No public contact details are rendered anywhere (no email, phone, or social links).
- Repository links on project cards are links to the work itself, not contact channels.
- The header title is "Professor" as requested.
- The visual system lives in `src/styles/global.css`; the project-local frontend design skill is in `.opencode/skills/frontend-design/SKILL.md`.
- The home hero renders a deferred three.js galaxy/Earth scene from `src/components/HeroScene.astro`. It respects reduced-motion preferences and degrades gracefully when WebGL is unavailable.
