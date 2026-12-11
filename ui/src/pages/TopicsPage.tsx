import { Link } from 'react-router'
import { library } from '@/content/library'
import { usePageTitle } from '@/app/usePageTitle'
import { m } from '@/i18n'

export function TopicsPage() {
  usePageTitle(m.topics.title)
  return (
    <div className="mx-auto w-full max-w-[64rem] px-4 pt-8 pb-20 sm:px-8 sm:pt-14">
      <header className="flex flex-col gap-3">
        <h1 className="font-heading text-[2.6rem] leading-none font-semibold tracking-[-0.02em] sm:text-6xl">{m.topics.title}</h1>
        <p className="max-w-[56ch] font-serif text-lg leading-relaxed text-muted-foreground">
          {m.topics.intro(m.common.counts.topics(library.topics.length))}
        </p>
      </header>

      <ul className="mt-12 grid border-t sm:grid-cols-2">
        {library.topics.map((topic) => (
          <li key={topic.slug} className="flex flex-col gap-2 border-b py-6 sm:odd:border-r sm:odd:pr-8 sm:even:pl-8">
            <h2 className="font-heading text-2xl leading-tight font-semibold tracking-[-0.01em]">
              <Link to={`/topics/${topic.slug}`} className="decoration-primary/50 decoration-1 underline-offset-4 hover:underline">
                {topic.title}
              </Link>
            </h2>
            <p className="text-sm text-muted-foreground tabular-nums">
              {m.topics.counts(m.common.counts.insights(topic.insights.length), m.common.counts.videos(topic.videoSlugs.length))}
              {!topic.hasFile ? m.topics.noFile : ''}
            </p>
            {topic.related.length > 0 ? (
              <p className="text-sm leading-relaxed">
                <span className="text-muted-foreground">{m.topics.related}</span>
                {topic.related.slice(0, 5).map((related, index) => (
                  <span key={related.slug}>
                    {index > 0 ? ', ' : null}
                    <Link to={`/topics/${related.slug}`} className="text-foreground/85 hover:text-primary hover:underline">
                      {library.topicBySlug.get(related.slug)?.title ?? related.slug}
                    </Link>
                  </span>
                ))}
                {topic.related.length > 5 ? <span className="text-muted-foreground">{m.topics.andMore(topic.related.length - 5)}</span> : null}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  )
}
