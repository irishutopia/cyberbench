import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';

const BLOG_DIR = path.join(process.cwd(), 'content', 'blog');

export interface FaqItem {
  q: string;
  a: string;
}

export interface RankedItem {
  name: string;
  description?: string;
  url?: string;
}

export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  author: string;
  date: string;
  modified: string;
  reviewer: string | null;
  reviewerTitle: string | null;
  reviewerUrl: string | null;
  image: string | null;
  tags: string[];
  content: string;
  faqs: FaqItem[];
  items: RankedItem[];
}

export interface BlogPostMeta {
  slug: string;
  title: string;
  description: string;
  author: string;
  date: string;
  modified: string;
  reviewer: string | null;
  reviewerTitle: string | null;
  reviewerUrl: string | null;
  image: string | null;
  tags: string[];
}

export function getAllPosts(): BlogPostMeta[] {
  if (!fs.existsSync(BLOG_DIR)) return [];

  const files = fs.readdirSync(BLOG_DIR).filter((f) => f.endsWith('.md'));

  const posts = files.map((file) => {
    const raw = fs.readFileSync(path.join(BLOG_DIR, file), 'utf-8');
    const { data } = matter(raw);

    return {
      slug: data.slug || file.replace(/\.md$/, ''),
      title: data.title || 'Untitled',
      description: data.description || '',
      author: data.author || 'CyberBench Team',
      date: data.date || '',
      modified: data.modified || data.date || '',
      reviewer: data.reviewer || null,
      reviewerTitle: data.reviewerTitle || null,
      reviewerUrl: data.reviewerUrl || null,
      image: data.image || null,
      tags: data.tags || [],
    };
  });

  // Sort by date descending
  return posts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export function getPostBySlug(slug: string): BlogPost | null {
  if (!fs.existsSync(BLOG_DIR)) return null;

  const files = fs.readdirSync(BLOG_DIR).filter((f) => f.endsWith('.md'));

  for (const file of files) {
    const raw = fs.readFileSync(path.join(BLOG_DIR, file), 'utf-8');
    const { data, content } = matter(raw);
    const postSlug = data.slug || file.replace(/\.md$/, '');

    if (postSlug === slug) {
      return {
        slug: postSlug,
        title: data.title || 'Untitled',
        description: data.description || '',
        author: data.author || 'CyberBench Team',
        date: data.date || '',
        modified: data.modified || data.date || '',
        reviewer: data.reviewer || null,
        reviewerTitle: data.reviewerTitle || null,
        reviewerUrl: data.reviewerUrl || null,
        image: data.image || null,
        tags: data.tags || [],
        content,
        faqs: data.faqs || [],
        items: data.items || [],
      };
    }
  }

  return null;
}

export function getAllSlugs(): string[] {
  return getAllPosts().map((p) => p.slug);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderTextFormatting(value: string): string {
  return escapeHtml(value)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

function renderInline(value: string): string {
  const linkPattern = /\[([^\]]+)\]\(([^)]+)\)/g;
  let output = '';
  let cursor = 0;

  for (const match of value.matchAll(linkPattern)) {
    const matchIndex = match.index ?? 0;
    output += renderTextFormatting(value.slice(cursor, matchIndex));

    const rawHref = match[2].trim();
    const safeHref = /^(?:https?:\/\/|mailto:|\/|#)/.test(rawHref) ? rawHref : '#';
    output += `<a href="${escapeHtml(safeHref)}" class="text-[var(--cyan)] hover:underline">${renderTextFormatting(match[1])}</a>`;
    cursor = matchIndex + match[0].length;
  }

  return output + renderTextFormatting(value.slice(cursor));
}

function tableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const cells = tableCells(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

// Repository-owned Markdown is escaped before formatting and rendered as complete block elements.
export function renderMarkdown(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const blocks: string[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (heading) {
      const level = heading[1].length === 3 ? 3 : 2;
      const classes = level === 3
        ? 'mt-8 mb-3 text-xl font-semibold text-foreground'
        : `mt-10 mb-4 ${heading[1].length === 1 ? 'text-3xl' : 'text-2xl'} font-bold text-foreground`;
      blocks.push(`<h${level} class="${classes}">${renderInline(heading[2])}</h${level}>`);
      index += 1;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      blocks.push('<hr class="my-8 border-border" />');
      index += 1;
      continue;
    }

    if (trimmed.startsWith('|') && index + 1 < lines.length && isTableSeparator(lines[index + 1])) {
      const headers = tableCells(trimmed);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].trim().startsWith('|') && lines[index].trim()) {
        rows.push(tableCells(lines[index]));
        index += 1;
      }
      const headerHtml = headers
        .map((cell) => `<th scope="col" class="border border-border bg-card px-3 py-2 text-left text-sm font-semibold text-foreground">${renderInline(cell)}</th>`)
        .join('');
      const bodyHtml = rows
        .map((row) => `<tr>${row.map((cell) => `<td class="border border-border px-3 py-2 text-sm text-muted-foreground">${renderInline(cell)}</td>`).join('')}</tr>`)
        .join('');
      blocks.push(`<div class="my-6 overflow-x-auto"><table class="w-full border-collapse"><thead><tr>${headerHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`);
      continue;
    }

    const unordered = /^-\s+(.+)$/.exec(trimmed);
    if (unordered) {
      const items: string[] = [];
      while (index < lines.length) {
        const item = /^-\s+(.+)$/.exec(lines[index].trim());
        if (!item) break;
        items.push(`<li class="text-muted-foreground">${renderInline(item[1])}</li>`);
        index += 1;
      }
      blocks.push(`<ul class="my-4 ml-6 list-disc space-y-1">${items.join('')}</ul>`);
      continue;
    }

    const ordered = /^\d+\.\s+(.+)$/.exec(trimmed);
    if (ordered) {
      const items: string[] = [];
      while (index < lines.length) {
        const item = /^\d+\.\s+(.+)$/.exec(lines[index].trim());
        if (!item) break;
        items.push(`<li class="text-muted-foreground">${renderInline(item[1])}</li>`);
        index += 1;
      }
      blocks.push(`<ol class="my-4 ml-6 list-decimal space-y-1">${items.join('')}</ol>`);
      continue;
    }

    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith('>')) {
        quoteLines.push(lines[index].trim().replace(/^>\s?/, ''));
        index += 1;
      }
      blocks.push(`<blockquote class="my-6 border-l-4 border-[var(--cyan)] pl-4 text-muted-foreground"><p>${renderInline(quoteLines.join(' '))}</p></blockquote>`);
      continue;
    }

    const paragraphLines: string[] = [];
    while (index < lines.length) {
      const candidate = lines[index].trim();
      if (!candidate || /^(#{1,3})\s+/.test(candidate) || /^---+$/.test(candidate) || /^-\s+/.test(candidate) || /^\d+\.\s+/.test(candidate) || candidate.startsWith('>')) break;
      if (candidate.startsWith('|') && index + 1 < lines.length && isTableSeparator(lines[index + 1])) break;
      paragraphLines.push(candidate);
      index += 1;
    }
    blocks.push(`<p class="my-4 leading-relaxed text-muted-foreground">${paragraphLines.map(renderInline).join('<br />')}</p>`);
  }

  return blocks.join('\n');
}
