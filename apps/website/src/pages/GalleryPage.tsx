import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { publicApi } from '../services/api';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';

export function GalleryPage() {
  useEffect(() => {
    document.title = 'Gallery | Ijtema India';
  }, []);

  const query = useQuery({
    queryKey: ['public-gallery'],
    queryFn: () => publicApi.getGallery(),
  });

  const mediaItems = query.data?.data?.mediaItems ?? [];
  const eventGalleries = query.data?.data?.eventGalleries ?? [];

  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] sm:text-3xl">
          Official Gallery and Media
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Published posters, site layouts, and official visual updates managed by administrators.
        </p>
      </div>

      {query.isLoading && <LoadingState />}
      {query.isError && <ErrorState onRetry={() => void query.refetch()} />}

      {!query.isLoading &&
        !query.isError &&
        mediaItems.length === 0 &&
        eventGalleries.length === 0 && (
          <EmptyState
            title="No media items published yet"
            description="Official venue posters and photographs uploaded from the admin media library will appear here."
          />
        )}

      {mediaItems.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-[#111827]">Portal Media Library</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {mediaItems.map((item) => (
              <figure
                key={item._id}
                className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white"
              >
                <div className="flex aspect-[16/10] items-center justify-center bg-[#F8FAF9] p-4">
                  <img
                    src={item.url}
                    alt={item.altText}
                    width={400}
                    height={250}
                    loading="lazy"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <figcaption className="border-t border-[#E2E8F0] p-4">
                  <p className="text-sm font-semibold text-[#111827]">{item.title}</p>
                  <p className="mt-1 text-xs text-[#475569]">{item.altText}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {eventGalleries.map((ev) => (
        <section key={ev._id} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="break-words text-lg font-bold text-[#111827]">{ev.title}</h2>
            <Link
              to={`/events/${ev.slug}`}
              className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#064E3B] hover:underline"
            >
              View event
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ev.galleryImages.map((img, i) => (
              <figure
                key={i}
                className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white"
              >
                <img
                  src={img.url}
                  alt={img.alt}
                  width={480}
                  height={320}
                  loading="lazy"
                  className="aspect-[3/2] w-full object-cover"
                />
                {img.caption && (
                  <figcaption className="p-3 text-xs text-[#475569]">{img.caption}</figcaption>
                )}
              </figure>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
