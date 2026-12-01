import { useEffect, useRef, useState } from 'react';
import { LoadError, Loading, PageIntro, PageSkeleton } from '../components/layout/Chrome';
import { useApi, useTitle } from '../utils/hooks';
import { getPage, getPostsByType } from '../utils/Models';
import Picture from '../components/Picture';

export default function Gallery() {
  const page = useApi(() => getPage('gallery'), []);
  const images = useApi(() => getPostsByType('gallery'), []);
  const [open, setOpen] = useState(null);
  const dialog = useRef(null);
  useTitle(page.data?.title || 'Gallery', page.data?.content);

  const items = images.data?.data ?? [];

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open !== null && !el.open) el.showModal();
    if (open === null && el.open) el.close();
  }, [open]);

  const step = (delta) => setOpen((i) => (i + delta + items.length) % items.length);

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
      <PageIntro title={page.data?.title || 'Gallery'} lead={page.data?.content} />

      {images.error ? (
        <LoadError />
      ) : images.loading ? (
        <Loading />
      ) : (
        <ul className="gallery">
          {items.map((item, i) => (
            <li key={item.id}>
              <button type="button" className="plain-button" onClick={() => setOpen(i)}>
                <Picture
                  src={item.featured}
                  alt={item.title}
                  sizes="(max-width: 600px) 100vw, (max-width: 900px) 50vw, 440px"
                  // The first row is on screen straight away.
                  loading={i < 3 ? 'eager' : 'lazy'}
                  fetchPriority={i === 0 ? 'high' : undefined}
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialog}
        className="lightbox"
        onClose={() => setOpen(null)}
        onClick={(e) => e.target === dialog.current && setOpen(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') step(1);
          if (e.key === 'ArrowLeft') step(-1);
        }}
      >
        {open !== null && items[open] && (
          <>
            <Picture src={items[open].featured} alt={items[open].title} sizes="min(1100px, 100vw)" loading="eager" />
            <div className="lightbox-bar">
              <button type="button" className="plain-button" onClick={() => step(-1)}>
                Previous
              </button>
              <span className="count">
                {open + 1} of {items.length}
              </span>
              <button type="button" className="plain-button" onClick={() => step(1)}>
                Next
              </button>
              <button type="button" className="plain-button" onClick={() => setOpen(null)} autoFocus>
                Close
              </button>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
