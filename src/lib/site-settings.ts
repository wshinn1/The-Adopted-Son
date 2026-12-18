import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { unstable_cache } from 'next/cache'

export interface NewsletterSettings {
  heading: string
  subheading: string
  button_text: string
  background_color: string
  background_image_url: string
  text_color: string
  button_bg_color?: string
  button_text_color?: string
  button_hover_bg_color?: string
  button_hover_text_color?: string
}

export interface PopupSettings {
  enabled: boolean
  delay_seconds: number
  reshow_days: number
  heading: string
  subheading: string
  button_text: string
  background_color: string
  text_color: string
  accent_color: string
}

export interface SiteSettings {
  site_name: string
  site_tagline: string
  logo_type: 'text' | 'image'
  logo_url: string
  nav_links: Array<{ label: string; url: string }>
  nav_typography: Record<string, any>
  nav_scroll: Record<string, any>
  footer_text: string
  footer_config: Record<string, any>
  social_links: Array<{ platform: string; url: string }>
  typography: {
    heading_font: string
    body_font: string
  }
  show_newsletter_on_posts: boolean
  newsletter_settings: NewsletterSettings
  share_buttons: {
    enabled: boolean
    facebook: boolean
    twitter: boolean
    linkedin: boolean
    email: boolean
  }
  popup_settings: PopupSettings
  elevenlabs_voice_id: string
}

const defaults: SiteSettings = {
  site_name: 'The Adopted Son',
  site_tagline: 'Daily Devotionals',
  logo_type: 'text',
  logo_url: '',
  nav_links: [
    { label: 'Home', url: '/' },
    { label: 'Devotionals', url: '/devotionals' },
    { label: 'About', url: '/about' },
    { label: 'Give', url: '/give' },
  ],
  nav_typography: {},
  nav_scroll: {},
  footer_text: '© 2026 The Adopted Son. All rights reserved.',
  footer_config: {},
  social_links: [],
  typography: {
    heading_font: 'font-sans',
    body_font: 'font-serif',
  },
  show_newsletter_on_posts: true,
  newsletter_settings: {
    heading: 'Stay Connected',
    subheading: 'Get the latest devotionals and updates delivered to your inbox.',
    button_text: 'Subscribe',
    background_color: '#F5F2ED',
    background_image_url: '',
    text_color: '#1a1a1a',
  },
  share_buttons: {
    enabled: true,
    facebook: true,
    twitter: true,
    linkedin: false,
    email: true,
  },
  popup_settings: {
    enabled: false,
    delay_seconds: 7,
    reshow_days: 4,
    heading: 'Stay Connected',
    subheading: 'Subscribe to receive daily devotionals and spiritual encouragement.',
    button_text: 'Subscribe',
    background_color: '#FFFFFF',
    text_color: '#1a1a1a',
    accent_color: '#8B5A2B',
  },
  elevenlabs_voice_id: '',
}

export interface CtaStripSettings {
  headline: string
  subtext: string
  button_text: string
  button_url: string
  bg_color: string
  text_color: string
  subtext_color: string
  button_bg_color: string
  button_text_color: string
  button_hover_bg_color: string
  show_icon: boolean
  icon_color: string
  enabled_on_devotionals: boolean
  headline_size: string
  subtext_size: string
}

const ctaDefaults: CtaStripSettings = {
  headline: 'Support This Ministry',
  subtext: 'Your generosity helps us create daily devotionals and reach more people.',
  button_text: 'Give Today',
  button_url: '/give',
  bg_color: '#1a1a2e',
  text_color: '#ffffff',
  subtext_color: '#a0a8c0',
  button_bg_color: '#ffffff',
  button_text_color: '#1a1a2e',
  button_hover_bg_color: '#f0f0f0',
  show_icon: true,
  icon_color: 'rgba(255,255,255,0.7)',
  enabled_on_devotionals: false,
  headline_size: '14px',
  subtext_size: '12px',
}

export async function getCtaSettings(): Promise<CtaStripSettings> {
  const { data, error } = await supabaseAdmin
    .from('site_settings')
    .select('key, value')
    .eq('key', 'cta_settings')
    .single()

  if (error || !data) return ctaDefaults

  const parsed = typeof data.value === 'string' ? JSON.parse(data.value) : data.value
  return { ...ctaDefaults, ...parsed }
}

const fetchSiteSettings = unstable_cache(
  async (): Promise<SiteSettings> => {
    const { data, error } = await supabaseAdmin
      .from('site_settings')
      .select('key, value')

    if (error || !data) {
      console.error('Error fetching site settings:', error)
      return defaults
    }

    const settings: Record<string, any> = {}

    for (const row of data) {
      try {
        settings[row.key] = typeof row.value === 'string' ? JSON.parse(row.value) : row.value
      } catch {
        settings[row.key] = row.value
      }
    }

    return {
      site_name: settings.site_name || defaults.site_name,
      site_tagline: settings.site_tagline || defaults.site_tagline,
      logo_type: settings.logo_type || defaults.logo_type,
      logo_url: settings.logo_url || defaults.logo_url,
      nav_links: settings.nav_links || defaults.nav_links,
      nav_typography: settings.nav_typography || defaults.nav_typography,
      nav_scroll: settings.nav_scroll || defaults.nav_scroll,
      footer_text: settings.footer_text || defaults.footer_text,
      social_links: settings.social_links || defaults.social_links,
      typography: settings.typography || defaults.typography,
      show_newsletter_on_posts: settings.show_newsletter_on_posts !== false,
      newsletter_settings: { ...defaults.newsletter_settings, ...settings.newsletter_settings },
      share_buttons: settings.share_buttons || defaults.share_buttons,
      popup_settings: settings.popup_settings || defaults.popup_settings,
      elevenlabs_voice_id: settings.elevenlabs_voice_id || defaults.elevenlabs_voice_id,
      footer_config: settings.footer_config || {},
    }
  },
  ['site-settings'],
  { revalidate: 3600, tags: ['site-settings'] }
)

export async function getSiteSettings(): Promise<SiteSettings> {
  return fetchSiteSettings()
}

export async function getPageWithSections(slug: string) {
  const { data: page, error: pageError } = await supabaseAdmin
    .from('pages')
    .select('*')
    .eq('slug', slug)
    .eq('is_published', true)
    .single()

  if (pageError || !page) {
    return null
  }

  const { data: sections, error: sectionsError } = await supabaseAdmin
    .from('page_sections')
    .select(`
      id,
      template_id,
      data,
      sort_order,
      is_visible,
      section_templates (
        component_name,
        default_data
      )
    `)
    .eq('page_id', page.id)
    .eq('is_visible', true)
    .order('sort_order', { ascending: true })

  if (sectionsError) {
    console.error('Error fetching page sections:', sectionsError)
    return { page, sections: [] }
  }

  return { page, sections: sections || [] }
}

export async function getHomepage() {
  const { data: page, error: pageError } = await supabaseAdmin
    .from('pages')
    .select('*')
    .eq('is_homepage', true)
    .eq('is_published', true)
    .single()

  if (pageError || !page) {
    return getPageWithSections('home')
  }

  const { data: sections, error: sectionsError } = await supabaseAdmin
    .from('page_sections')
    .select(`
      id,
      template_id,
      data,
      sort_order,
      is_visible,
      section_templates (
        component_name,
        default_data
      )
    `)
    .eq('page_id', page.id)
    .eq('is_visible', true)
    .order('sort_order', { ascending: true })

  if (sectionsError) {
    console.error('Error fetching page sections:', sectionsError)
    return { page, sections: [] }
  }

  return { page, sections: sections || [] }
}
