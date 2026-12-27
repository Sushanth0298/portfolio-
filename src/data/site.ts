import { withBase } from '../utils/base';

export const site = {
  name: 'Sushanth Suresh',
  title: 'Professor',
  tagline: 'Java engineer, educator, and builder of systems worth understanding.',
  intro:
    'I spent four years building production Java backends. Now I teach — and write down the ideas that make software click: design patterns, system design, and computer networks.',
  location: 'Bangalore, India',
  stats: [
    { value: '4+', label: 'Years in industry' },
    { value: '20+', label: 'Students per batch' },
    { value: '100+', label: 'Hackathon participants' },
    { value: '10k+', label: 'Users on a platform' },
  ],
  tracks: [
    {
      id: 'design-patterns',
      title: 'Design Patterns',
      description: 'Patterns, SOLID principles, and low-level design explained with real systems.',
    },
    {
      id: 'system-design',
      title: 'System Design',
      description: 'Networks, routing, scale, and the decisions behind reliable backends.',
    },
    {
      id: 'java',
      title: 'Java Deep Dives',
      description: 'Collections, concurrency, and Spring concepts from the classroom.',
    },
  ],
};

export const nav = [
  { label: 'Island', href: withBase('/') },
  { label: 'Overview', href: withBase('/classic/') },
  { label: 'About', href: withBase('/about/') },
  { label: 'Projects', href: withBase('/projects/') },
  { label: 'Learn', href: withBase('/learn/') },
  { label: 'Videos', href: withBase('/learn/videos/') },
];
