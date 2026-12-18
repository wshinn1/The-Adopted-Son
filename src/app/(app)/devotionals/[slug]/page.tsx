import BlogPostPage from '@/components/blog/BlogPostPage'
import HamburgerHeader from '@/components/HamburgerHeader'
import BigFooter from '@/components/BigFooter'
import type { FooterConfig } from '@/components/BigFooter'
import NewsletterSignUp from '@/components/sections/NewsletterSignUp'
import CtaStrip from '@/components/sections/CtaStrip'
import ReadingProgress from '@/components/ReadingProgress'
import { getDevotionalBySlug, getDevotionals, devotionalToPost } from '@/lib/devotional-mapper'
import { getSiteSettings, getCtaSettings } from '@/lib/site-settings'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'

export const revalidate = 3600

export async function generateStaticParams() {
  const devotionals = await getDevotionals(supabaseAdmin, { published: true, limit: 1000 })
  return devotionals.map((d) => ({ slug: d.slug }))
}

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const devotional = await getDevotionalBySlug(supabaseAdmin, slug)

  const title = devotional?.seo_title || devotional?.title
    ? `${devotional?.seo_title || devotional?.title} — The Adopted Son`
    : 'Devotional'
  const description = devotional?.seo_description || devotional?.excerpt || 'A daily devotional from The Adopted Son'
  const keywords = devotional?.seo_keywords?.split(',').map(k => k.trim()).filter(Boolean) || []

  let ogImageUrl = 'https://www.theadoptedson.com/og-image.jpg'
  if (devotional?.cover_image_url) {
    if (devotional.cover_image_url.startsWith('http')) {
      ogImageUrl = devotional.cover_image_url
    } else {
      ogImageUrl = `https://www.theadoptedson.com${devotional.cover_image_url.startsWith('/') ? '' : '/'}${devotional.cover_image_url}`
    }
  }

  return {
    title,
    description,
    keywords: keywords.length > 0 ? keywords : ['devotional', 'Christian', 'faith', 'daily reading', 'The Adopted Son'],
    authors: devotional?.author_name ? [{ name: devotional.author_name }] : [{ name: 'The Adopted Son' }],
    creator: devotional?.author_name || 'The Adopted Son',
    publisher: 'The Adopted Son',
    openGraph: {
      title,
      description,
      type: 'article',
      publishedTime: devotional?.published_at || undefined,
      authors: devotional?.author_name ? [devotional.author_name] : ['The Adopted Son'],
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: devotional?.title ?? 'The Adopted Son Devotional',
        },
      ],
      siteName: 'The Adopted Son',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
      creator: '@theadoptedson',
    },
    alternates: {
      canonical: `https://www.theadoptedson.com/devotionals/${slug}`,
    },
  }
}

export default async function DevotionalPage({ params }: Props) {
  const { slug } = await params
  const [settings, ctaSettings] = await Promise.all([
    getSiteSettings(),
    getCtaSettings(),
  ])

  const devotional = await getDevotionalBySlug(supabaseAdmin, slug)

  if (!devotional || !devotional.is_published) {
    notFound()
  }

  const relatedDevotionals = await getDevotionals(supabaseAdmin, { limit: 4, published: true })
  const relatedPosts = relatedDevotionals
    .filter(d => d.id !== devotional.id)
    .slice(0, 3)
    .map(devotionalToPost)

  const post = {
    id: devotional.id,
    title: devotional.title,
    slug: devotional.slug,
    excerpt: devotional.excerpt,
    content: devotional.content as Record<string, unknown> | null,
    cover_image_url: devotional.cover_image_url,
    cover_image_caption: devotional.cover_image_caption,
    scripture_reference: devotional.scripture_reference,
    scripture_text: devotional.scripture_text,
    category: devotional.category,
    tags: devotional.tags,
    read_time_minutes: devotional.read_time_minutes,
    published_at: devotional.published_at,
    authors: devotional.authors,
    author_name: devotional.author_name ?? 'The Adopted Son',
    tts_audio_url: (devotional as unknown as Record<string, unknown>).tts_audio_url as string | null ?? null,
    tts_enabled: (devotional as unknown as Record<string, unknown>).tts_enabled as boolean | null ?? false,
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: devotional.title,
    description: devotional.excerpt || '',
    image: devotional.cover_image_url || 'https://www.theadoptedson.com/og-image.jpg',
    datePublished: devotional.published_at,
    dateModified: devotional.updated_at || devotional.published_at,
    author: {
      '@type': 'Person',
      name: devotional.author_name || 'The Adopted Son',
    },
    publisher: {
      '@type': 'Organization',
      name: 'The Adopted Son',
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.theadoptedson.com/logo.png',
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `https://www.theadoptedson.com/devotionals/${devotional.slug}`,
    },
  }

  return (
    <div className="min-h-screen bg-white">
      <ReadingProgress />
      <HamburgerHeader
        siteName={settings.site_name}
        logoType={settings.logo_type}
        logoUrl={settings.logo_url || undefined}
        navLinks={settings.nav_links}
        navTypography={settings.nav_typography}
        navScroll={settings.nav_scroll}
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="h-20" />

      {ctaSettings.enabled_on_devotionals && (
        <CtaStrip data={ctaSettings} />
      )}

      <BlogPostPage post={post} shareSettings={settings.share_buttons} voiceId={settings.elevenlabs_voice_id || undefined} />

      {ctaSettings.enabled_on_devotionals && (
        <CtaStrip data={ctaSettings} />
      )}

      {settings.show_newsletter_on_posts && (
        <NewsletterSignUp
          data={{
            heading: settings.newsletter_settings?.heading || 'Stay Connected',
            subheading: settings.newsletter_settings?.subheading || 'Get daily devotionals and spiritual encouragement delivered to your inbox.',
            button_text: settings.newsletter_settings?.button_text || 'Subscribe',
            success_message: 'Thank you for subscribing! Check your inbox for confirmation.',
            background_color: settings.newsletter_settings?.background_color || '#F5F2ED',
            background_image_url: settings.newsletter_settings?.background_image_url || '',
            text_color: settings.newsletter_settings?.text_color || '#1a1a1a',
            button_bg_color: settings.newsletter_settings?.button_bg_color,
            button_text_color: settings.newsletter_settings?.button_text_color,
            button_hover_bg_color: settings.newsletter_settings?.button_hover_bg_color,
            button_hover_text_color: settings.newsletter_settings?.button_hover_text_color,
          }}
        />
      )}

      {relatedPosts.length > 0 && (
        <div className="border-t border-neutral-200">
          <div className="max-w-6xl mx-auto px-6 lg:px-8 py-16">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-2xl font-bold text-neutral-900">More Devotionals</h2>
              <Link
                href="/devotionals"
                className="text-sm font-medium text-neutral-600 hover:text-neutral-900 transition-colors"
              >
                View all
              </Link>
            </div>
            <div className="grid gap-8 md:grid-cols-3">
              {relatedPosts.map((relatedPost) => (
                <Link key={relatedPost.id} href={`/devotionals/${relatedPost.handle}`} className="group">
                  <article>
                    <div className="aspect-[4/3] relative rounded-lg overflow-hidden mb-4">
                      <Image
                        src={typeof relatedPost.featuredImage === 'string'
                          ? relatedPost.featuredImage
                          : relatedPost.featuredImage.src}
                        alt={relatedPost.title}
                        fill
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                        unoptimized
                      />
                    </div>
                    <h3 className="font-semibold text-neutral-900 group-hover:text-blue-600 transition-colors line-clamp-2">
                      {relatedPost.title}
                    </h3>
                    <p className="mt-2 text-sm text-neutral-500 line-clamp-2">
                      {relatedPost.excerpt}
                    </p>
                  </article>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {(settings.footer_config as FooterConfig)?.show_on_devotionals && (
        <BigFooter
          config={settings.footer_config as FooterConfig}
          siteName={settings.site_name}
          logoType={settings.logo_type}
          logoUrl={settings.logo_url || undefined}
        />
      )}
    </div>
  )
}
