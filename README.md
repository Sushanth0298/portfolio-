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

### Course video

Create `src/content/videos/my-video.md`:

```markdown
---
title: "Strategy Pattern"
youtube: "VIDEO_ID"        # the part after v= in the YouTube link; leave out for "Coming soon"
track: design-patterns     # which kiosk in the Video Theatre
course: "B.Tech Sem V · Java"
notes: book-my-show-factory-pattern   # optional: slug of a concept article
duration: "12:40"          # optional
order: 2
---
```

The video appears in the island's Video Theatre (on its track's kiosk, and on the big screen
when it is the newest published one) and on `/learn/videos/`. To add a new course, add a track
to `tracks` in `src/data/site.ts`; a new kiosk appears automatically.

### Student voice / review

Create `src/content/reviews/student-name.md` with `author`, `context`, `quote`, and `order`.
The current student voices are taken from reposted LinkedIn posts and are anonymised by default — update `author` and `context` if you want names shown.

## Deploy

`npm run build` produces a static `dist/` folder, which is published to the `gh-pages` branch for GitHub Pages at https://sushanth0298.github.io/portfolio-/.

`astro.config.mjs` sets `site` and `base` for that project-page URL, and `src/utils/base.ts` prefixes internal links and model paths with `import.meta.env.BASE_URL`. `public/.nojekyll` keeps Jekyll from ignoring the `_astro` assets folder. Locally, open http://localhost:4321/portfolio-/ after `npm run build && npm run preview` to match the hosted paths. To deploy to a different domain, update `site`, `base`, and `src/utils/base.ts` accordingly.

## Professor's Island (home page)

`/` is a walkable 3D island built with three.js; the previous home page is at `/classic/`.

- World: `src/scripts/island/world.js` (terrain, buildings, props, collision and interaction spots).
- Game layer: `src/scripts/island/main.js` (character, keyboard/click/touch controls, camera, panels).
- Page and data: `src/pages/index.astro` passes every collection to the island as JSON, so new
  projects, notes, timeline entries, reviews and videos show up on the island without code changes.
- Character: `public/models/professor.json` (mesh, 13-bone skeleton and weights) + `professor.jpg`
  (texture), generated from the character sheet. `src/scripts/island/character.js` plays idle, walk,
  run and wave.
- Click-to-walk: `src/scripts/island/pathfind.js` finds a route around obstacles and over bridges.
  When adding props, keep the ends of each bridge clear.
- Areas can be linked directly: `/#theatre`, `/#workshop`, `/#library`, `/#trail`, `/#home`, `/#dock`.
- Without WebGL or JavaScript the page shows links to the classic pages.

## Design notes

- No public contact details are rendered anywhere (no email, phone, or social links).
- Repository links on project cards are links to the work itself, not contact channels.
- The header title is "Professor" as requested.
- The visual system lives in `src/styles/global.css`; the project-local frontend design skill is in `.opencode/skills/frontend-design/SKILL.md`.
- The home hero renders a deferred three.js galaxy/Earth scene from `src/components/HeroScene.astro`. It respects reduced-motion preferences and degrades gracefully when WebGL is unavailable.
