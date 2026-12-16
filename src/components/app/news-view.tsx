"use client";

import { useState, type KeyboardEvent } from "react";
import {
  ArrowRight,
  Bookmark,
  Books,
  Clock,
  Compass,
  GraduationHat,
  Heart,
  Newspaper,
  Search,
  Sparkles,
  Trending,
} from "@getpapillon/papicons";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { cn, readingTime, relativeShortDate, sanitizeHtml, stripHtml } from "@/lib/utils";
import type { NewsItem } from "@/lib/types";
import { useAppStore } from "@/stores/use-app-store";

const NEWS_GRADIENTS = [
  "linear-gradient(135deg, color-mix(in oklab, var(--primary) 82%, #082019) 0%, var(--primary-dark) 100%)",
  "linear-gradient(135deg, #2A6FDB 0%, #153A7A 100%)",
  "linear-gradient(135deg, #D98A1C 0%, #7A4A0B 100%)",
  "linear-gradient(135deg, #7C4DDB 0%, #3E2479 100%)",
  "linear-gradient(135deg, #D64074 0%, #74203E 100%)",
  "linear-gradient(135deg, #0F9B8E 0%, #0A4A44 100%)",
];

function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return Math.abs(hash);
}

function gradientFor(item: NewsItem): string {
  return NEWS_GRADIENTS[hashString(`${item.category}|${item.id}`) % NEWS_GRADIENTS.length];
}

function iconForCategory(category: string) {
  const value = category.toLowerCase();
  if (value.includes("cdi") || value.includes("livre") || value.includes("lecture")) return Books;
  if (value.includes("orient")) return Compass;
  if (value.includes("sport")) return Trending;
  if (value.includes("projet") || value.includes("solid")) return Heart;
  if (value.includes("vie") || value.includes("établissement") || value.includes("etablissement")) return GraduationHat;
  return Newspaper;
}

function authorParts(author: string): { firstName: string; lastName: string } {
  const parts = author.trim().split(/\s+/).filter(Boolean);
  return { firstName: parts[0] ?? "P", lastName: parts[1] ?? "" };
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function NewsView() {
  const data = useAppStore((state) => state.data);
  const markNewsRead = useAppStore((state) => state.markNewsRead);

  const [category, setCategory] = useState("Toutes");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!data) return null;

  const news = data.news;
  const categories = ["Toutes", ...Array.from(new Set(news.map((item) => item.category).filter(Boolean)))];
  const unreadCount = news.filter((item) => !item.read).length;
  const selected = selectedId ? news.find((item) => item.id === selectedId) ?? null : null;

  const needle = normalizeText(query.trim());
  const filtered = news
    .filter((item) => category === "Toutes" || item.category === category)
    .filter((item) => {
      if (!needle) return true;
      const haystack = normalizeText(`${item.title} ${item.excerpt} ${item.category} ${item.author}`);
      return haystack.includes(needle);
    })
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.date.localeCompare(a.date));

  const showFeatured = category === "Toutes" && needle.length === 0 && filtered.length > 0;
  const featured = showFeatured ? filtered[0] : null;
  const rest = showFeatured ? filtered.slice(1) : filtered;

  function openArticle(item: NewsItem) {
    setSelectedId(item.id);
    markNewsRead(item.id);
  }

  const hasFilters = category !== "Toutes" || query.trim().length > 0;

  return (
    <div>
      <PageHeader
        eyebrow="Vie scolaire"
        title="Actualités"
        description="Les informations de ton établissement, du CDI, de l'orientation et des projets, mises en page pour être lues."
        actions={
          news.length > 0 ? (
            <div className="flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-2 text-[0.8rem] font-medium text-muted shadow-soft">
              <Newspaper aria-hidden className="size-4 text-primary" />
              {unreadCount > 0 ? (
                <span>
                  <span className="font-semibold text-foreground">{unreadCount}</span> non lue{unreadCount > 1 ? "s" : ""}{" "}
                  sur {news.length}
                </span>
              ) : (
                <span>Tout est lu</span>
              )}
            </div>
          ) : undefined
        }
      />

      {news.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          title="Aucune actualité pour le moment"
          description="Les publications de ton établissement apparaîtront ici dès leur mise en ligne."
          className="py-16"
        />
      ) : (
        <>
          {/* Recherche & catégories */}
          <div className="mb-5 flex flex-col gap-3">
            <div className="relative w-full sm:max-w-sm">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Rechercher une actualité…"
                aria-label="Rechercher une actualité"
                className="h-11 w-full rounded-full border border-border bg-surface pr-4 pl-10 text-[0.88rem] text-foreground shadow-soft outline-none transition-[border-color,box-shadow] placeholder:text-muted/60 focus:border-primary focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary)_13%,transparent)]"
              />
            </div>

            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {categories.map((item) => {
                const active = category === item;
                const count =
                  item === "Toutes" ? news.length : news.filter((article) => article.category === item).length;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCategory(item)}
                    aria-pressed={active}
                    className={cn(
                      "pill-3d inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[0.82rem] font-medium",
                      active && "pill-3d-active",
                    )}
                  >
                    <span className="relative z-10">{item}</span>
                    <span className={cn("relative z-10 text-[0.7rem] font-semibold tabular-nums", active ? "opacity-70" : "text-muted/70")}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Search}
              title="Aucune actualité trouvée"
              description="Essaie d'autres mots-clés ou explore toutes les catégories."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setCategory("Toutes");
                  }}
                >
                  Réinitialiser la recherche
                </Button>
              }
              className="py-14"
            />
          ) : (
            <>
              {featured && <FeaturedArticle item={featured} onOpen={openArticle} />}

              {rest.length > 0 && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {rest.map((item) => (
                    <NewsCard key={item.id} item={item} onOpen={openArticle} />
                  ))}
                </div>
              )}

              {hasFilters && (
                <p className="mt-5 px-1 text-center text-[0.78rem] text-muted">
                  {filtered.length} actualité{filtered.length > 1 ? "s" : ""} affichée{filtered.length > 1 ? "s" : ""} sur{" "}
                  {news.length}
                </p>
              )}
            </>
          )}
        </>
      )}

      <Modal
        open={selectedId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
        hideHeader
        title={selected?.title ?? "Actualité"}
        description={selected ? `${selected.category} · ${selected.author}` : "Article"}
        className="max-w-2xl"
      >
        {selected && <ArticleContent item={selected} onClose={() => setSelectedId(null)} />}
      </Modal>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Article à la une                              */
/* -------------------------------------------------------------------------- */

function FeaturedArticle({ item, onOpen }: { item: NewsItem; onOpen: (item: NewsItem) => void }) {
  const author = authorParts(item.author);
  const CategoryIcon = iconForCategory(item.category);
  const minutes = readingTime(item.content);

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen(item);
    }
  }

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(item)}
      onKeyDown={handleKeyDown}
      aria-label={`Lire l'actualité : ${item.title}`}
      className="group relative mb-5 grid cursor-pointer overflow-hidden rounded-[1.75rem] border border-border bg-surface text-left shadow-soft transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-lifted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:grid-cols-[1.15fr_0.85fr]"
    >
      <div className="flex min-w-0 flex-col gap-3.5 p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[0.7rem] font-semibold text-primary-ink">
            {item.category}
          </span>
          {!item.read && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-1 text-[0.66rem] font-semibold text-on-primary">
              <span className="size-1.5 rounded-full bg-white" />
              Nouveau
            </span>
          )}
          {item.pinned && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2.5 py-1 text-[0.66rem] font-semibold text-amber-700 dark:text-amber-300">
              <Bookmark aria-hidden className="size-3" />À la une
            </span>
          )}
          <span className="text-[0.76rem] text-muted first-letter:uppercase">{relativeShortDate(item.date)}</span>
        </div>

        <h2 className="text-[1.55rem] leading-[1.12] font-semibold tracking-[-0.03em] text-balance transition-colors group-hover:text-primary sm:text-[1.95rem]">
          {item.title}
        </h2>
        <p className="line-clamp-3 max-w-2xl text-[0.94rem]/relaxed text-muted">{stripHtml(item.excerpt)}</p>

        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2.5 pt-3">
          <span className="inline-flex items-center gap-2 text-[0.82rem] font-medium">
            <Avatar firstName={author.firstName} lastName={author.lastName} className="size-8 text-[0.64rem] ring-0" />
            <span className="max-w-[180px] truncate">{item.author}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[0.78rem] text-muted">
            <Clock aria-hidden className="size-3.5" />
            {minutes} min de lecture
          </span>
          <span className="ml-auto inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-[0.84rem] font-medium text-on-primary shadow-[0_12px_26px_-14px_var(--primary)] transition-all duration-300 group-hover:gap-3">
            Lire l&apos;article
            <ArrowRight aria-hidden className="size-4" />
          </span>
        </div>
      </div>

      <div className="relative hidden min-h-[280px] overflow-hidden md:block" style={{ background: gradientFor(item) }}>
        <div aria-hidden className="absolute inset-0 bg-grid opacity-10" />
        <div aria-hidden className="absolute -top-10 -right-10 size-48 rounded-full bg-white/15 blur-2xl" />
        <div aria-hidden className="absolute -bottom-16 -left-10 size-48 rounded-full bg-black/20 blur-2xl" />
        <CategoryIcon
          aria-hidden
          className="absolute right-6 bottom-6 size-36 -rotate-6 text-white/25 transition-transform duration-500 group-hover:scale-105 group-hover:rotate-0"
        />
        <div className="absolute top-6 left-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/12 px-3 py-1.5 text-[0.72rem] font-medium text-white backdrop-blur-md">
          <Sparkles aria-hidden className="size-3.5" />
          {item.category}
        </div>
        <div className="absolute bottom-6 left-6 max-w-[220px] rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-white backdrop-blur-md">
          <p className="text-[0.62rem] font-semibold tracking-[0.12em] text-white/60 uppercase">Publié par</p>
          <p className="mt-0.5 truncate text-[0.86rem] font-semibold">{item.author}</p>
        </div>
      </div>
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Carte actualité                              */
/* -------------------------------------------------------------------------- */

function NewsCard({ item, onOpen }: { item: NewsItem; onOpen: (item: NewsItem) => void }) {
  const CategoryIcon = iconForCategory(item.category);
  const minutes = readingTime(item.content);
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className="group flex w-full flex-col overflow-hidden rounded-[1.5rem] border border-border bg-surface text-left shadow-soft transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-foreground/15 hover:shadow-lifted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="relative block h-28 shrink-0 overflow-hidden" style={{ background: gradientFor(item) }}>
        <span aria-hidden className="absolute inset-0 block bg-grid opacity-10" />
        <span aria-hidden className="absolute -top-8 -right-6 block size-28 rounded-full bg-white/15 blur-2xl" />
        <CategoryIcon
          aria-hidden
          className="absolute -right-3 -bottom-4 size-28 rotate-6 text-white/25 transition-transform duration-500 group-hover:scale-105 group-hover:rotate-0"
        />
        <span className="absolute bottom-3.5 left-4 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/20 px-2.5 py-1 text-[0.66rem] font-semibold text-white backdrop-blur-sm">
          {item.category}
        </span>
        {!item.read && (
          <span
            className="absolute top-3.5 right-3.5 grid size-6 place-items-center rounded-full bg-white/20 backdrop-blur-sm"
            aria-label="Non lue"
          >
            <span className="size-2 rounded-full bg-white shadow-[0_0_0_3px_rgba(255,255,255,0.22)]" />
          </span>
        )}
      </span>

      <span className="flex flex-1 flex-col gap-2 p-5">
        <span className="line-clamp-2 text-[1.02rem] leading-snug font-semibold tracking-tight transition-colors group-hover:text-primary">
          {item.title}
        </span>
        <span className="line-clamp-3 flex-1 text-[0.84rem]/relaxed text-muted">{stripHtml(item.excerpt)}</span>
        <span className="mt-1 flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-[0.72rem] text-muted">
          <span className="truncate">{item.author}</span>
          <span className="inline-flex shrink-0 items-center gap-1.5">
            <Clock aria-hidden className="size-3.5" />
            {relativeShortDate(item.date)} · {minutes} min
          </span>
        </span>
      </span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*                             Article (modale)                               */
/* -------------------------------------------------------------------------- */

function ArticleContent({ item, onClose }: { item: NewsItem; onClose: () => void }) {
  const author = authorParts(item.author);
  const CategoryIcon = iconForCategory(item.category);
  const minutes = readingTime(item.content);

  return (
    <article>
      <div className="relative flex h-40 items-end overflow-hidden px-6 pt-14 pb-5 sm:h-44 sm:px-8" style={{ background: gradientFor(item) }}>
        <div aria-hidden className="absolute inset-0 bg-grid opacity-10" />
        <div aria-hidden className="absolute -top-12 -right-8 size-48 rounded-full bg-white/15 blur-2xl" />
        <CategoryIcon aria-hidden className="absolute top-5 right-16 size-28 rotate-6 text-white/20" />
        <div className="relative flex flex-wrap items-center gap-2 pr-16">
          <span className="rounded-full border border-white/20 bg-white/15 px-3 py-1 text-[0.72rem] font-semibold text-white backdrop-blur-sm">
            {item.category}
          </span>
          {item.pinned && (
            <span className="rounded-full border border-white/20 bg-black/20 px-3 py-1 text-[0.72rem] font-medium text-white backdrop-blur-sm">
              À la une
            </span>
          )}
        </div>
      </div>

      <div className="px-6 py-6 sm:px-8 sm:py-7">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.78rem] text-muted">
          <span className="first-letter:uppercase">{relativeShortDate(item.date)}</span>
          <span className="size-1 rounded-full bg-border" aria-hidden />
          <span className="inline-flex items-center gap-1.5">
            <Clock aria-hidden className="size-3.5" />
            {minutes} min de lecture
          </span>
        </div>

        <h2 className="mt-2.5 text-[1.55rem] leading-[1.15] font-semibold tracking-[-0.03em] text-balance sm:text-[1.8rem]">
          {item.title}
        </h2>

        <div className="mt-4 flex items-center gap-3 border-b border-border pb-5">
          <Avatar firstName={author.firstName} lastName={author.lastName} className="size-10" />
          <div className="min-w-0">
            <p className="truncate text-[0.88rem] font-semibold">{item.author}</p>
            <p className="text-[0.76rem] text-muted">Publié dans {item.category}</p>
          </div>
        </div>

        <div
          className="rich-content mt-5 text-[0.95rem]"
          // Contenu HTML assaini par sanitizeHtml (liste blanche stricte de balises).
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.content || `<p>${item.excerpt}</p>`) }}
        />

        <div className="mt-8 flex items-center justify-between gap-3 border-t border-border pt-5">
          <p className="text-[0.76rem] text-muted">PapillonWeb · {item.category}</p>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Fermer
          </Button>
        </div>
      </div>
    </article>
  );
}
