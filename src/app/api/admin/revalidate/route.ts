import { revalidatePath, revalidateTag } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .single()
  if (!profile?.is_admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await request.json().catch(() => ({}))
  const toRevalidate: string[] = body.paths ?? ['/']
  const tags: string[] = body.tags ?? []

  for (const p of toRevalidate) {
    revalidatePath(p)
  }
  for (const t of tags) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(revalidateTag as any)(t)
  }

  return NextResponse.json({ revalidated: toRevalidate, tags })
}
