import { PageIntro, PageSkeleton } from '../components/layout/Chrome';
import { useApi, useTitle } from '../utils/hooks';
import { getPage, getPostsByType } from '../utils/Models';
import Picture from '../components/Picture';

export default function About() {
  const page = useApi(() => getPage('about'), []);
  const story = useApi(() => getPostsByType('about-tab'), []);
  const team = useApi(() => getPostsByType('team-member'), []);
  const quotes = useApi(() => getPostsByType('testimonial'), []);
  useTitle('About', page.data?.content);

  // Hold the page until its intro is in, so the text doesn't push the page down when it arrives.
  if ([page].some((part) => part.loading && !part.data)) {
    return (
      <div className="wrap page">
        <PageSkeleton />
      </div>
    );
  }

  return (
    <div className="wrap page">
      <PageIntro title={page.data?.title || 'About'} lead={page.data?.content} />

      <section className="about-story">
        {page.data?.featured && (
          <Picture
            src={page.data.featured}
            className="about-image"
            sizes="(max-width: 760px) 100vw, 540px"
            loading="eager"
            fetchPriority="high"
          />
        )}
        <div className="about-points">
          {(story.data?.data ?? []).map((item) => (
            <div key={item.id}>
              <h2 className="heading">{item.title}</h2>
              <p className="caption">{item.excerpt}</p>
            </div>
          ))}
        </div>
      </section>

      {(team.data?.data ?? []).length > 0 && (
        <section className="section">
          <h2 className="heading section-head">The people in the showroom</h2>
          <ul className="team">
            {team.data.data.map((person) => (
              <li key={person.id}>
                <Picture src={person.featured} sizes="(max-width: 520px) 100vw, 320px" />
                <h3 className="piece-title">{person.title}</h3>
                <p className="caption">{person.metas.profession}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(quotes.data?.data ?? []).length > 0 && (
        <section className="section">
          <h2 className="heading section-head">What visitors say</h2>
          <div className="quotes">
            {quotes.data.data.map((q) => (
              <figure key={q.id}>
                <blockquote>
                  <p>{q.content}</p>
                </blockquote>
                <figcaption className="caption">
                  {q.title}, {q.metas.profession}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
