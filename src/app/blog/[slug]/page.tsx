import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Calendar, User, ArrowLeft, Tag, BadgeCheck } from 'lucide-react';
import { SITE_NAME, SITE_URL } from '@/lib/constants';
import { getPostBySlug, getAllSlugs, renderMarkdown } from '@/lib/blog';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import ScanCTA from '@/components/scan/ScanCTA';

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getAllSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) return { title: 'Not Found' };

  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: `${SITE_URL}/blog/${slug}` },
    openGraph: {
      title: post.title,
      description: post.description,
      type: 'article',
      publishedTime: post.date,
      modifiedTime: post.modified,
      authors: [post.author],
      tags: post.tags,
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: post.description,
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = getPostBySlug(slug);

  if (!post) notFound();

  const contentHtml = renderMarkdown(post.content);

  // JSON-LD for article
  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.description,
    author: {
      '@type': 'Organization',
      name: post.author,
    },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_URL,
    },
    datePublished: post.date,
    dateModified: post.modified,
    ...(post.reviewer && {
      editor: {
        '@type': 'Person',
        name: post.reviewer,
        ...(post.reviewerUrl && { url: `${SITE_URL}${post.reviewerUrl}` }),
      },
    }),
    mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
    keywords: post.tags.join(', '),
  };

  // FAQPage JSON-LD — what AI answer engines and Google "People also ask" pull from
  const faqJsonLd =
    post.faqs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: post.faqs.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: {
              '@type': 'Answer',
              text: f.a,
            },
          })),
        }
      : null;

  // ItemList JSON-LD — ranked entities in comparison/listicle guides
  const itemListJsonLd =
    post.items.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: post.title,
          itemListElement: post.items.map((item, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: item.name,
            ...(item.description && { description: item.description }),
            ...(item.url && { url: item.url }),
          })),
        }
      : null;

  return (
    <>
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Blog', href: '/blog' },
          { label: post.title },
        ]}
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd).replace(/</g, '\\u003c') }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c') }}
        />
      )}
      {itemListJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd).replace(/</g, '\\u003c') }}
        />
      )}

      <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Back link */}
        <Link
          href="/blog"
          className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-[var(--cyan)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Blog
        </Link>

        {/* Header */}
        <header className="mb-8">
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              Published {new Date(post.date).toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
                timeZone: 'UTC',
              })}
            </span>
            {post.modified !== post.date && (
              <span className="flex items-center gap-1">
                <BadgeCheck className="h-4 w-4" />
                Reviewed and updated {new Date(post.modified).toLocaleDateString('en-US', {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                  timeZone: 'UTC',
                })}
              </span>
            )}
            <span className="flex items-center gap-1">
              <User className="h-4 w-4" />
              {post.author}
            </span>
          </div>

          {post.reviewer && (
            <div className="mt-5 rounded-lg border border-border bg-card/60 p-4 text-sm">
              <p className="font-medium text-foreground">
                Reviewed by{' '}
                {post.reviewerUrl ? (
                  <Link href={post.reviewerUrl} className="text-[var(--cyan)] hover:underline">
                    {post.reviewer}
                  </Link>
                ) : (
                  post.reviewer
                )}
              </p>
              {post.reviewerTitle && (
                <p className="mt-1 text-muted-foreground">{post.reviewerTitle}</p>
              )}
              <p className="mt-2 text-xs text-muted-foreground">
                CyberBench separates original publication dates from substantive review dates and
                discloses operator relationships in the guide.
              </p>
            </div>
          )}

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {post.title}
          </h1>

          <p className="mt-4 text-lg text-muted-foreground">
            {post.description}
          </p>

          {post.tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--cyan)]/10 px-3 py-1 text-xs text-[var(--cyan)]"
                >
                  <Tag className="h-3 w-3" />
                  {tag}
                </span>
              ))}
            </div>
          )}
        </header>

        {/* Content */}
        <div
          className="prose-cyberbench"
          dangerouslySetInnerHTML={{ __html: contentHtml }}
        />

        {/* Scan CTA */}
        <div className="mt-12">
          <ScanCTA variant="banner" />
        </div>

        {/* Back to blog */}
        <div className="mt-8 border-t border-border pt-8">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1 text-sm text-[var(--cyan)] hover:text-[var(--cyan-light)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to all posts
          </Link>
        </div>
      </article>
    </>
  );
}
