import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { publicApi } from '../services/api';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';
import { usePageSeo } from '../utils/seo';

export function GalleryPage() {
  usePageSeo({
    title: 'Ijtema Campus & Gathering Photo Gallery | Ijtema India',
    description:
      'Official site layouts, pandal arrangements, and approved photos from Tablighi Jamaat Ijtema gatherings across India.',
    canonicalPath: '/gallery',
  });

  const query = useQuery({
    queryKey: ['public-gallery'],
    queryFn: () => publicApi.getGallery(),
  });

  const mediaItems = query.data?.data?.mediaItems ?? [];
  const eventGalleries = query.data?.data?.eventGalleries ?? [];

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Gallery' }]}
        title="Official Gallery and Media"
        description="Published posters, site layouts, and official visual updates managed by administrators."
      />

      <div className="bg-[#F8FAF9] py-8 sm:py-10">
        <div className="mx-auto max-w-[1280px] space-y-8 px-4 sm:px-6">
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
              <h2 className="text-xl font-bold text-[#111827]">Portal Media Library</h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {mediaItems.map((item) => (
                  <figure
                    key={item._id}
                    className="overflow-hidden rounded-2xl border border-[#CBD5E1]/90 bg-white transition-colors hover:border-[#064E3B]/45"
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
            <section key={ev._id} className="space-y-3 border-t border-[#E2E8F0] pt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="break-words text-xl font-bold text-[#111827]">{ev.title}</h2>
                <Link
                  to={`/events/${ev.slug}`}
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#064E3B] hover:border-[#064E3B]"
                >
                  View event
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {ev.galleryImages.map((img, i) => (
                  <figure
                    key={i}
                    className="overflow-hidden rounded-2xl border border-[#CBD5E1]/90 bg-white"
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
      </div>
    </div>
  );
}
