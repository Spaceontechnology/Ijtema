import {
  DEFAULT_FOOTER_LEGAL_ITEMS,
  DEFAULT_FOOTER_QUICK_ITEMS,
  DEFAULT_HEADER_MENU_ITEMS,
  type MenuDTO,
  type MenuItemDTO,
  type MenuLocation,
} from '@ijtema/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  GripVertical,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { apiRequest } from '../services/adminApi';
import { useToastStore } from '../stores/useToastStore';
import { TableSkeleton } from './AdminUI';

type EditableLocation = 'header' | 'footer_quick' | 'footer_legal';

const MENU_LOCATIONS_META: Array<{
  location: EditableLocation;
  label: string;
  defaultName: string;
  description: string;
  defaults: MenuItemDTO[];
}> = [
  {
    location: 'header',
    label: 'Primary Header',
    defaultName: 'Primary Header Navigation',
    description: 'Links shown in the main website top bar and mobile drawer.',
    defaults: DEFAULT_HEADER_MENU_ITEMS,
  },
  {
    location: 'footer_quick',
    label: 'Footer Directory',
    defaultName: 'Footer Quick Links',
    description: 'Links shown under the Directory column in the website footer.',
    defaults: DEFAULT_FOOTER_QUICK_ITEMS,
  },
  {
    location: 'footer_legal',
    label: 'Footer Quick Links',
    defaultName: 'Footer Legal & Info',
    description: 'Links shown under the Quick Links column in the website footer.',
    defaults: DEFAULT_FOOTER_LEGAL_ITEMS,
  },
];

const ROUTE_PRESETS: Array<{ label: string; href: string }> = [
  { label: 'Home', href: '/' },
  { label: 'All Ijtema', href: '/ijtema' },
  { label: 'Calendar', href: '/calendar' },
  { label: 'Announcements', href: '/announcements' },
  { label: 'Blog', href: '/blog' },
  { label: 'States', href: '/states' },
  { label: 'Districts', href: '/districts' },
  { label: 'Gallery', href: '/gallery' },
  { label: 'Guidelines', href: '/guidelines' },
  { label: 'FAQs', href: '/faqs' },
  { label: 'Become a Volunteer', href: '/volunteer' },
  { label: 'Contact', href: '/contact' },
  { label: 'About Us', href: '/pages/about-us' },
  { label: 'Privacy Policy', href: '/pages/privacy-policy' },
  { label: 'Terms and Conditions', href: '/pages/terms-and-conditions' },
  { label: 'Disclaimer', href: '/pages/disclaimer' },
];

function isValidHref(val: string): boolean {
  const trimmed = val.trim();
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:')
  );
}

function normalizeDraftItems(items: MenuItemDTO[]): MenuItemDTO[] {
  return [...items]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((item, idx) => ({
      label: item.label,
      href: item.href,
      order: idx + 1,
      isExternal: Boolean(item.isExternal || /^https?:\/\//i.test(item.href)),
      isVisible: item.isVisible !== false,
    }));
}

export function NavigationMenuManager({ embedded = false }: { embedded?: boolean }) {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const instanceId = useId();

  const [activeLocation, setActiveLocation] = useState<EditableLocation>('header');
  const [drafts, setDrafts] = useState<Record<EditableLocation, MenuItemDTO[]>>({
    header: [...DEFAULT_HEADER_MENU_ITEMS],
    footer_quick: [...DEFAULT_FOOTER_QUICK_ITEMS],
    footer_legal: [...DEFAULT_FOOTER_LEGAL_ITEMS],
  });
  const [dirtyMap, setDirtyMap] = useState<Record<EditableLocation, boolean>>({
    header: false,
    footer_quick: false,
    footer_legal: false,
  });

  const [newLabel, setNewLabel] = useState('');
  const [newHref, setNewHref] = useState('');
  const [newExternal, setNewExternal] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const query = useQuery({
    queryKey: ['admin-menus'],
    queryFn: () => apiRequest<MenuDTO[]>('/admin/menus'),
  });

  const serverMenusMap = useMemo(() => {
    const map = new Map<MenuLocation, MenuDTO>();
    for (const m of query.data?.data ?? []) {
      map.set(m.location, m);
    }
    return map;
  }, [query.data]);

  useEffect(() => {
    if (!query.data?.data) return;
    setDrafts((prev) => {
      const next = { ...prev };
      for (const meta of MENU_LOCATIONS_META) {
        if (!dirtyMap[meta.location]) {
          const found = serverMenusMap.get(meta.location);
          next[meta.location] = found
            ? normalizeDraftItems(found.items)
            : [...meta.defaults];
        }
      }
      return next;
    });
  }, [query.data, serverMenusMap, dirtyMap]);

  const saveMut = useMutation({
    mutationFn: ({
      location,
      name,
      items,
    }: {
      location: EditableLocation;
      name: string;
      items: MenuItemDTO[];
    }) =>
      apiRequest<MenuDTO>(`/admin/menus/${location}`, {
        method: 'PUT',
        body: JSON.stringify({
          name,
          items: items.map((it, idx) => ({
            label: it.label.trim(),
            href: it.href.trim(),
            order: idx + 1,
            isExternal: Boolean(it.isExternal || /^https?:\/\//i.test(it.href.trim())),
            isVisible: it.isVisible !== false,
          })),
        }),
      }),
    onSuccess: (res, vars) => {
      const savedItems = normalizeDraftItems(res.data.items ?? vars.items);
      setDrafts((prev) => ({ ...prev, [vars.location]: savedItems }));
      setDirtyMap((prev) => ({ ...prev, [vars.location]: false }));
      pushToast({
        title: `${vars.name} saved`,
        description: `${savedItems.length} links updated on the public site.`,
        variant: 'success',
      });
      void qc.invalidateQueries({ queryKey: ['admin-menus'] });
    },
    onError: (err) => {
      pushToast({
        title: 'Menu save failed',
        description: (err as Error).message,
        variant: 'error',
      });
    },
  });

  const activeMeta =
    MENU_LOCATIONS_META.find((m) => m.location === activeLocation) ?? MENU_LOCATIONS_META[0];
  const activeMenuName = serverMenusMap.get(activeLocation)?.name || activeMeta.defaultName;
  const activeItems = drafts[activeLocation] ?? [];
  const isDirty = dirtyMap[activeLocation];

  const updateActiveItems = (updater: (prev: MenuItemDTO[]) => MenuItemDTO[]) => {
    setDrafts((prev) => {
      const updated = updater(prev[activeLocation] ?? []).map((item, idx) => ({
        ...item,
        order: idx + 1,
      }));
      return { ...prev, [activeLocation]: updated };
    });
    setDirtyMap((prev) => ({ ...prev, [activeLocation]: true }));
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= activeItems.length) return;
    updateActiveItems((list) => {
      const copy = [...list];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const reorderDrop = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    updateActiveItems((list) => {
      const copy = [...list];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  };

  const updateField = (index: number, patch: Partial<MenuItemDTO>) => {
    updateActiveItems((list) =>
      list.map((item, idx) => {
        if (idx !== index) return item;
        const merged = { ...item, ...patch };
        if (patch.href !== undefined && /^https?:\/\//i.test(patch.href.trim())) {
          merged.isExternal = true;
        }
        return merged;
      }),
    );
  };

  const removeItem = (index: number) => {
    updateActiveItems((list) => list.filter((_, idx) => idx !== index));
  };

  const handleAddItem = () => {
    const label = newLabel.trim();
    const href = newHref.trim();
    if (!label) {
      setAddError('Enter a link label (for example: All Ijtema).');
      return;
    }
    if (!href || !isValidHref(href)) {
      setAddError('Link URL must start with /, https://, http://, mailto:, or tel:.');
      return;
    }
    setAddError(null);
    updateActiveItems((list) => [
      ...list,
      {
        label,
        href,
        order: list.length + 1,
        isExternal: newExternal || /^https?:\/\//i.test(href),
        isVisible: true,
      },
    ]);
    setNewLabel('');
    setNewHref('');
    setNewExternal(false);
  };

  const handleQuickPreset = (preset: { label: string; href: string }) => {
    setAddError(null);
    updateActiveItems((list) => [
      ...list,
      {
        label: preset.label,
        href: preset.href,
        order: list.length + 1,
        isExternal: false,
        isVisible: true,
      },
    ]);
  };

  const handleDiscard = () => {
    const serverMenu = serverMenusMap.get(activeLocation);
    setDrafts((prev) => ({
      ...prev,
      [activeLocation]: serverMenu
        ? normalizeDraftItems(serverMenu.items)
        : [...activeMeta.defaults],
    }));
    setDirtyMap((prev) => ({ ...prev, [activeLocation]: false }));
    setAddError(null);
  };

  const handleResetDefaults = () => {
    setDrafts((prev) => ({
      ...prev,
      [activeLocation]: [...activeMeta.defaults],
    }));
    setDirtyMap((prev) => ({ ...prev, [activeLocation]: true }));
    setAddError(null);
  };

  const handleSave = () => {
    for (let i = 0; i < activeItems.length; i += 1) {
      const item = activeItems[i];
      if (!item.label.trim()) {
        pushToast({
          title: 'Missing link label',
          description: `Item #${i + 1} needs a visible label before saving.`,
          variant: 'error',
        });
        return;
      }
      if (!isValidHref(item.href)) {
        pushToast({
          title: 'Invalid link URL',
          description: `Item "${item.label}" must start with /, https://, http://, mailto:, or tel:.`,
          variant: 'error',
        });
        return;
      }
    }
    saveMut.mutate({
      location: activeLocation,
      name: activeMenuName,
      items: activeItems,
    });
  };

  if (query.isLoading) return <TableSkeleton />;

  if (query.isError) {
    return (
      <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" aria-hidden="true" />
          <div className="space-y-3">
            <div>
              <h2 className="text-base font-bold text-[#111827]">Could not load navigation menus</h2>
              <p className="mt-1 text-sm text-[#475569]">
                {(query.error as Error)?.message || 'Unable to reach /admin/menus.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#111827] hover:bg-[#F8FAF9]"
            >
              Retry Loading Menus
            </button>
          </div>
        </div>
      </div>
    );
  }

  const visiblePreview = activeItems.filter((item) => item.isVisible !== false && item.label.trim());

  return (
    <section
      aria-labelledby={`${instanceId}-heading`}
      className="space-y-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={`${instanceId}-heading`} className="flex items-center gap-2 text-base font-bold text-[#111827]">
            <Globe className="h-4 w-4 text-[#064E3B]" aria-hidden="true" />
            <span>{embedded ? 'Navigation Menu & Navbar Arrangement' : 'Arrange, Add & Remove Links'}</span>
          </h2>
          <p className="mt-1 text-xs text-[#475569]">
            Reorder links with Up/Down or drag handles, edit labels and paths, toggle visibility, or add new links. Click Save Menu to apply changes live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDirty && (
            <span className="rounded-lg border border-[#D8B979] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#92400E]">
              Unsaved changes
            </span>
          )}
        </div>
      </div>

      {/* Menu Location Tabs */}
      <div
        role="tablist"
        aria-label="Navigation menu locations"
        className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3"
      >
        {MENU_LOCATIONS_META.map((meta) => {
          const selected = activeLocation === meta.location;
          const count = (drafts[meta.location] ?? []).length;
          const tabDirty = dirtyMap[meta.location];
          return (
            <button
              key={meta.location}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setActiveLocation(meta.location);
                setAddError(null);
              }}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors ${
                selected
                  ? 'border-[#064E3B] bg-[#064E3B] text-white'
                  : 'border-[#E2E8F0] bg-[#F8FAF9] text-[#111827] hover:border-[#CBD5E1] hover:bg-white'
              }`}
            >
              <span>{meta.label}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-xs font-bold ${
                  selected ? 'bg-white/20 text-white' : 'bg-white text-[#475569]'
                }`}
              >
                {count}
              </span>
              {tabDirty && (
                <span
                  aria-label="has unsaved changes"
                  className={`h-2 w-2 rounded-full ${selected ? 'bg-[#D8B979]' : 'bg-[#064E3B]'}`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Location description + Live Preview */}
      <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3.5">
        <p className="text-xs font-medium text-[#475569]">{activeMeta.description}</p>
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="mr-1 text-xs font-bold uppercase tracking-wide text-[#475569]">
            Live Preview:
          </span>
          {visiblePreview.length === 0 ? (
            <span className="text-xs font-medium text-[#475569]">
              No visible links in this menu
            </span>
          ) : (
            visiblePreview.map((it, idx) => (
              <span
                key={`${it.href}-${idx}`}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#064E3B]"
              >
                <span>{it.label}</span>
                {it.isExternal && <ExternalLink className="h-3 w-3" aria-hidden="true" />}
              </span>
            ))
          )}
        </div>
      </div>

      {/* Menu Items List */}
      {activeItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAF9] p-6 text-center">
          <p className="text-sm font-semibold text-[#111827]">No navigation links in {activeMeta.label}</p>
          <p className="mt-1 text-xs text-[#475569]">
            Use the form below to add a custom link, click a page preset, or restore the default links.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5" aria-label={`${activeMeta.label} links`}>
          {activeItems.map((item, idx) => {
            const labelInputId = `${instanceId}-${activeLocation}-label-${idx}`;
            const hrefInputId = `${instanceId}-${activeLocation}-href-${idx}`;
            const itemName = item.label.trim() || `Item ${idx + 1}`;
            const isHidden = item.isVisible === false;

            return (
              <li
                key={`${activeLocation}-${idx}`}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                }}
                onDrop={() => {
                  if (dragIdx !== null) reorderDrop(dragIdx, idx);
                  setDragIdx(null);
                }}
                onDragEnd={() => setDragIdx(null)}
                className={`flex flex-col gap-3 rounded-xl border p-3 transition-colors md:flex-row md:items-center ${
                  dragIdx === idx
                    ? 'border-[#064E3B] bg-[#E8F5EC]/50'
                    : isHidden
                      ? 'border-[#E2E8F0] bg-[#F8FAF9]/60 opacity-85'
                      : 'border-[#E2E8F0] bg-[#F8FAF9]'
                }`}
              >
                {/* Reorder & Index Controls */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className="hidden cursor-grab items-center justify-center text-[#475569] sm:inline-flex"
                    title="Drag to reorder"
                    aria-hidden="true"
                  >
                    <GripVertical className="h-4 w-4" />
                  </span>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold text-[#111827]">
                    {idx + 1}
                  </span>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    aria-label={`Move ${itemName} up`}
                    title="Move up"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#111827] hover:bg-[#E8F5EC] hover:text-[#064E3B] disabled:opacity-40"
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === activeItems.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    aria-label={`Move ${itemName} down`}
                    title="Move down"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#111827] hover:bg-[#E8F5EC] hover:text-[#064E3B] disabled:opacity-40"
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Label & Path Inputs */}
                <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor={labelInputId} className="mb-1 block text-xs font-semibold text-[#475569]">
                      Label
                    </label>
                    <input
                      id={labelInputId}
                      value={item.label}
                      onChange={(e) => updateField(idx, { label: e.target.value })}
                      placeholder="Link label"
                      className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm font-semibold text-[#111827]"
                    />
                  </div>
                  <div>
                    <label htmlFor={hrefInputId} className="mb-1 block text-xs font-semibold text-[#475569]">
                      Path or URL
                    </label>
                    <input
                      id={hrefInputId}
                      value={item.href}
                      onChange={(e) => updateField(idx, { href: e.target.value })}
                      placeholder="/ijtema or https://..."
                      className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-white px-3 font-mono text-xs text-[#111827]"
                    />
                  </div>
                </div>

                {/* Visibility, External & Remove Controls */}
                <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateField(idx, { isVisible: isHidden })}
                    aria-label={isHidden ? `Show ${itemName}` : `Hide ${itemName}`}
                    aria-pressed={!isHidden}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
                      isHidden
                        ? 'border-[#E2E8F0] bg-white text-[#475569]'
                        : 'border-[#064E3B]/30 bg-[#E8F5EC] text-[#064E3B]'
                    }`}
                  >
                    {isHidden ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Hidden</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Visible</span>
                      </>
                    )}
                  </button>

                  <label className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#111827]">
                    <input
                      type="checkbox"
                      checked={Boolean(item.isExternal)}
                      onChange={(e) => updateField(idx, { isExternal: e.target.checked })}
                    />
                    <span>New tab</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    aria-label={`Remove ${itemName}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-semibold text-[#B91C1C] hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Add New Link Section */}
      <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#111827]">Add Navigation Link</h3>
          <span className="text-xs text-[#475569]">Add a custom link or pick a site route</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-4">
            <label
              htmlFor={`${instanceId}-new-label`}
              className="mb-1 block text-xs font-semibold text-[#475569]"
            >
              Link Label
            </label>
            <input
              id={`${instanceId}-new-label`}
              value={newLabel}
              onChange={(e) => {
                setNewLabel(e.target.value);
                if (addError) setAddError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddItem();
                }
              }}
              placeholder="e.g. States Directory"
              className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm text-[#111827]"
            />
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor={`${instanceId}-new-href`}
              className="mb-1 block text-xs font-semibold text-[#475569]"
            >
              Destination Path or URL
            </label>
            <input
              id={`${instanceId}-new-href`}
              value={newHref}
              onChange={(e) => {
                setNewHref(e.target.value);
                if (addError) setAddError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddItem();
                }
              }}
              placeholder="/states or https://..."
              className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-white px-3 font-mono text-xs text-[#111827]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#111827]">
              <input
                type="checkbox"
                checked={newExternal}
                onChange={(e) => setNewExternal(e.target.checked)}
              />
              <span>External</span>
            </label>
          </div>

          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={handleAddItem}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white hover:bg-[#047857]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {addError && (
          <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
            {addError}
          </p>
        )}

        <div className="pt-1">
          <p className="mb-2 text-xs font-semibold text-[#475569]">Quick-add existing portal page:</p>
          <div className="flex flex-wrap gap-1.5">
            {ROUTE_PRESETS.map((preset) => (
              <button
                key={preset.href}
                type="button"
                onClick={() => handleQuickPreset(preset)}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#111827] hover:border-[#064E3B] hover:text-[#064E3B]"
              >
                <Plus className="h-3 w-3 text-[#064E3B]" aria-hidden="true" />
                <span>{preset.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Footer Save / Reset Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#111827] hover:bg-[#F8FAF9]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
            <span>Reset Default Order</span>
          </button>

          {isDirty && (
            <button
              type="button"
              onClick={handleDiscard}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#475569] hover:text-[#111827]"
            >
              Discard Changes
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={saveMut.isPending}
          onClick={handleSave}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#064E3B] px-6 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          <span>{saveMut.isPending ? 'Saving Menu...' : `Save ${activeMeta.label}`}</span>
        </button>
      </div>
    </section>
  );
}
