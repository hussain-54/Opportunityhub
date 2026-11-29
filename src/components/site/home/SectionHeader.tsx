import { Link } from "@tanstack/react-router";

type Props = {
  title: string;
  seeAllHref?: string;
  seeAllTo?: "/opportunities" | "/blog" | "/deadlines" | "/category/$slug";
  seeAllParams?: { slug: string };
  seeAllSearch?: Record<string, string | boolean | undefined>;
  seeAllLabel?: string;
};

export function SectionHeader({
  title,
  seeAllHref,
  seeAllTo,
  seeAllParams,
  seeAllSearch,
  seeAllLabel = "See all",
}: Props) {
  return (
    <div className="section-heading">
      <h2 className="section-title">{title}</h2>
      {seeAllTo === "/category/$slug" && seeAllParams ? (
        <Link to="/category/$slug" params={seeAllParams} className="see-all">
          {seeAllLabel}
        </Link>
      ) : seeAllTo === "/opportunities" ? (
        <Link to="/opportunities" search={seeAllSearch} className="see-all">
          {seeAllLabel}
        </Link>
      ) : seeAllTo === "/blog" ? (
        <Link to="/blog" className="see-all">
          {seeAllLabel}
        </Link>
      ) : seeAllTo === "/deadlines" ? (
        <Link to="/deadlines" className="see-all">
          {seeAllLabel}
        </Link>
      ) : seeAllHref ? (
        <a href={seeAllHref} className="see-all">
          {seeAllLabel}
        </a>
      ) : null}
    </div>
  );
}
