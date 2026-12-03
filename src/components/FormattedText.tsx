import { Fragment, type ElementType, type ReactNode } from "react";

type FormattedTextProps = {
  value?: string;
  as?: ElementType;
  className?: string;
};

function inline(value: string): ReactNode[] {
  const parts = value.split(/(\*\*[^*]+\*\*|__[^_]+__)/g);
  return parts.map((part, index) => {
    const bold = /^(\*\*|__)(.+)\1$/.exec(part);
    return bold ? <strong key={index}>{bold[2]}</strong> : <Fragment key={index}>{part}</Fragment>;
  });
}

/** Safe, small markdown-like renderer for editorial text. It never evaluates HTML. */
export function FormattedText({ value = "", as: Tag = "div", className }: FormattedTextProps) {
  const lines = value.replace(/\r\n?/g, "\n").split("\n");
  if (Tag === "span") {
    return (
      <span className={className}>
        {lines.map((line, index) => (
          <Fragment key={index}>
            {index > 0 && <br />}
            {inline(line)}
          </Fragment>
        ))}
      </span>
    );
  }
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; text: string }[] = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push(
      <p key={`p-${blocks.length}`}>
        {paragraph.map((line, index) => (
          <Fragment key={index}>
            {index > 0 && <br />}
            {inline(line)}
          </Fragment>
        ))}
      </p>,
    );
    paragraph = [];
  };
  const flushList = () => {
    if (!list.length) return;
    const ordered = list[0].ordered;
    const List = ordered ? "ol" : "ul";
    blocks.push(
      <List key={`list-${blocks.length}`} className="list-inside space-y-2">
        {list.map((item, index) => (
          <li key={index}>{inline(item.text)}</li>
        ))}
      </List>,
    );
    list = [];
  };

  for (const line of lines) {
    const heading = /^(#{1,3})\s+(.+)$/.exec(line.trim());
    const bullet = /^[-*]\s+(.+)$/.exec(line.trim());
    const numbered = /^\d+[.)]\s+(.+)$/.exec(line.trim());
    if (!line.trim()) {
      flushParagraph();
      flushList();
    } else if (heading) {
      flushParagraph();
      flushList();
      const Heading = heading[1].length === 1 ? "h2" : "h3";
      blocks.push(<Heading key={`h-${blocks.length}`}>{inline(heading[2])}</Heading>);
    } else if (bullet || numbered) {
      flushParagraph();
      const ordered = Boolean(numbered);
      if (list.length && list[0].ordered !== ordered) flushList();
      list.push({ ordered, text: (bullet ?? numbered)![1] });
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();

  return <Tag className={className}>{blocks}</Tag>;
}
