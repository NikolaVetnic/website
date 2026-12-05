import { Link } from "react-router";
import widgets from "virtual:desktop-widgets";

import { formatPostDate, getPostPath } from "~/blog/posts";
import { getSiteSections } from "~/classic/sections";
import { FeaturedLink } from "~/components/Desktop/DesktopWidgets";
import { SITE_DESCRIPTION, SITE_NAME } from "~/meta";
import "./ClassicHome.css";

const SECTIONS = getSiteSections();

// The classic view's home page, where the desktop would be: who the site is by, the newest post and the featured card
// (the desktop's widgets), and every page of the site as a tree, each section under its app. Shown only in the
// classic view (ClassicHome.css), while no window is open.
function ClassicHome() {
  const { latestPost, featured } = widgets;

  return (
    <div className="classic-home">
      <div className="classic-home__inner">
        <section className="classic-home__intro">
          <h1 className="classic-home__title">{SITE_NAME}</h1>
          <p className="classic-home__lead">{SITE_DESCRIPTION}</p>
        </section>
        {latestPost || featured ? (
          <div className="classic-home__news">
            {latestPost && (
              <article className="classic-home__card">
                <p className="classic-home__kicker">Latest from the blog</p>
                <h2 className="classic-home__card-title">
                  <Link to={getPostPath(latestPost.slug)}>{latestPost.title}</Link>
                </h2>
                <p className="classic-home__text">{latestPost.summary}</p>
                <p className="classic-home__date">{formatPostDate(latestPost.date)}</p>
              </article>
            )}
            {featured && (
              <article className="classic-home__card classic-home__card--featured">
                {featured.image && (
                  <img className="classic-home__image" src={featured.image} alt="" width={96} height={96} />
                )}
                <div>
                  <p className="classic-home__kicker">Featured</p>
                  <h2 className="classic-home__card-title">{featured.title}</h2>
                  <p className="classic-home__text">{featured.text}</p>
                  <div className="classic-home__card-footer">
                    <span className="classic-home__date">{formatPostDate(featured.date)}</span>
                    <FeaturedLink featured={featured} className="classic-home__button" />
                  </div>
                </div>
              </article>
            )}
          </div>
        ) : null}
        <section aria-labelledby="classic-home-pages">
          <h2 id="classic-home-pages" className="classic-home__heading">
            Everything on the site
          </h2>
          <ul className="classic-home__sections">
            {SECTIONS.map(({ app, path, pages }) => (
              <li key={app.id} className="classic-home__section">
                <Link className="classic-home__section-link" to={path}>
                  <img src={app.icon} alt="" width={32} height={32} draggable={false} />
                  {app.title}
                </Link>
                <p className="classic-home__description">{app.description}</p>
                {pages.length > 0 && (
                  <ul className="classic-home__pages">
                    {pages.map((page) => (
                      <li key={page.path}>
                        <Link className="classic-home__page" to={page.path}>
                          {page.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

export default ClassicHome;
