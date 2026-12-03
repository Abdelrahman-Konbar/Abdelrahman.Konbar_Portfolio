import type { CaseStudyBlock, MediaAsset } from "../content/types";
import { useSignedMediaUrl } from "../content/useSignedMediaUrl";
import { MediaPlaceholder } from "./MediaPlaceholder";
import { FormattedText } from "./FormattedText";

function SignedMedia({ media, label }: { media: MediaAsset; label: string }) {
  const url = useSignedMediaUrl(media.id);
  return (
    <MediaPlaceholder
      src={url}
      alt={media.alt}
      label={label}
      ratio="16 / 9"
      className="rounded-2xl"
    />
  );
}

/** Renders only published, typed blocks. Empty block collections leave the approved template untouched. */
export function CaseStudyBlocks({
  blocks,
  inline = false,
}: {
  blocks?: readonly CaseStudyBlock[];
  inline?: boolean;
}) {
  if (!blocks?.length) return null;
  return (
    <section
      aria-label="Case study details"
      className={inline ? "mt-10 text-inherit" : "border-t border-ink/10 bg-canvas text-ink"}
    >
      <div
        className={
          inline ? "space-y-10" : "mx-auto max-w-[960px] space-y-10 px-5 py-24 sm:px-8 lg:px-12"
        }
      >
        {blocks
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((block) => {
            if (block.type === "heading")
              return block.level === 3 ? (
                <h3 key={block.id} className="font-display text-3xl font-medium tracking-[-0.03em]">
                  <FormattedText value={block.text} as="span" />
                </h3>
              ) : (
                <h2 key={block.id} className="font-display text-5xl font-medium tracking-[-0.04em]">
                  <FormattedText value={block.text} as="span" />
                </h2>
              );
            if (block.type === "richText")
              return (
                <FormattedText
                  key={block.id}
                  value={block.body}
                  className="max-w-3xl text-lg leading-relaxed"
                />
              );
            if (block.type === "quote")
              return (
                <figure key={block.id} className="border-l-2 border-iris pl-6">
                  <blockquote className="font-display text-3xl leading-tight tracking-[-0.03em]">
                    {block.quote}
                  </blockquote>
                  {block.attribution && (
                    <figcaption className="mt-4 text-sm text-ink/60">
                      {block.attribution}
                    </figcaption>
                  )}
                </figure>
              );
            if (block.type === "callout")
              return (
                <aside
                  key={block.id}
                  className="rounded-2xl border border-ink/10 bg-ink/[0.03] p-6"
                >
                  <h3 className="font-display text-2xl">{block.title}</h3>
                  <FormattedText value={block.body} className="mt-3 leading-relaxed" />
                </aside>
              );
            if (block.type === "outcomes")
              return (
                <ul key={block.id} className="grid gap-4 md:grid-cols-2">
                  {block.items.map((item) => (
                    <li key={item} className="rounded-2xl border border-ink/10 p-6 text-lg">
                      {item}
                    </li>
                  ))}
                </ul>
              );
            if (block.type === "image" && block.media)
              return (
                <figure key={block.id}>
                  <SignedMedia media={block.media} label="Case study image" />
                  {(block.caption || block.media.caption) && (
                    <figcaption className="mt-3 text-sm text-ink/60">
                      {block.caption || block.media.caption}
                    </figcaption>
                  )}
                </figure>
              );
            if (block.type === "gallery")
              return (
                <div key={block.id} className="grid gap-4 md:grid-cols-2">
                  {block.images.map((media) => (
                    <figure key={media.id}>
                      <SignedMedia media={media} label="Case study image" />
                      {(block.captions?.[media.id] || media.caption) && (
                        <figcaption className="mt-3 text-sm text-ink/60">
                          {block.captions?.[media.id] || media.caption}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              );
            if (block.type === "diagram" && block.media)
              return (
                <figure key={block.id}>
                  <SignedMedia media={block.media} label="Workflow diagram" />
                  {block.description && (
                    <figcaption className="mt-3 text-sm text-ink/60">
                      {block.description}
                    </figcaption>
                  )}
                </figure>
              );
            if (block.type === "comparison")
              return (
                <div key={block.id} className="grid gap-4 md:grid-cols-2">
                  {block.before && (
                    <SignedMedia media={block.before} label={block.beforeLabel || "Before"} />
                  )}
                  {block.after && (
                    <SignedMedia media={block.after} label={block.afterLabel || "After"} />
                  )}
                </div>
              );
            // Decision blocks deliberately do not fabricate a decision from an ID.
            return null;
          })}
      </div>
    </section>
  );
}
