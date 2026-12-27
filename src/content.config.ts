import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const concepts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/concepts' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    track: z.enum(['design-patterns', 'system-design', 'java']),
    tags: z.array(z.string()).default([]),
    difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']).default('Beginner'),
    order: z.number().default(0),
    draft: z.boolean().default(false),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    year: z.string(),
    category: z.string().default('Project'),
    tech: z.array(z.string()).default([]),
    tags: z.array(z.string()).default([]),
    highlights: z.array(z.string()).default([]),
    repo: z.string().optional(),
    link: z.string().optional(),
    order: z.number().default(0),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

const timeline = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/timeline' }),
  schema: z.object({
    role: z.string(),
    organization: z.string(),
    start: z.string(),
    end: z.string(),
    summary: z.string(),
    highlights: z.array(z.string()).default([]),
    order: z.number().default(0),
  }),
});

const reviews = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/reviews' }),
  schema: z.object({
    author: z.string(),
    context: z.string(),
    quote: z.string(),
    placeholder: z.boolean().default(false),
    order: z.number().default(0),
  }),
});

// Course videos shown in the island's Video Theatre and on /learn/videos/.
// Leave `youtube` out to show the video as "Coming soon".
const videos = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/videos' }),
  schema: z.object({
    title: z.string(),
    youtube: z.string().optional(),
    track: z.string(),
    course: z.string().optional(),
    notes: z.string().optional(),
    duration: z.string().optional(),
    order: z.number().default(0),
    draft: z.boolean().default(false),
  }),
});

export const collections = { concepts, projects, timeline, reviews, videos };
