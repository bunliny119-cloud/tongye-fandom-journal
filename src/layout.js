
import { escapeHTML } from "./utils.js";

const base = import.meta.env.BASE_URL;

function page(path = "") {
  return `${base}${path}`;
}

export function header(active = "") {
  const links = [
    ["首页", page(), "home"],
    ["公开档案", page("archive.html"), "archive"],
    ["我的作品", page("archive.html#my-entries"), "my-entries"],
    ["我的收藏", page("bookmarks.html"), "bookmarks"],
    ["写一篇", page("editor.html"), "editor"],
    ["个人资料", page("profile.html"), "profile"]
  ];

  return `
    <header class="site-header">
      <a class="brand" href="${page()}" aria-label="同页首页">
        <span class="brand-mark">同</span><span>同页 <small>FANDOM JOURNAL</small></span>
      </a>
      <nav>${links.map(([label, href, key]) =>
        `<a class="${active === key ? "active" : ""}" href="${href}">${label}</a>`
      ).join("")}</nav>
      <a class="header-login" href="${page("auth.html")}">登录 / 注册</a>
    </header>`;
}

export function footer() {
  return `<footer class="site-footer"><span>同页 · A quiet home for everything you love.</span><span>私人档案，按心意分享。</span></footer>`;
}

export function shell(content, active = "") {
  return `${header(active)}<main class="page-wrap">${content}</main>${footer()}`;
}

export function avatar(url, nickname = "同") {
  return url
    ? `<img class="avatar" src="${escapeHTML(url)}" alt="${escapeHTML(nickname)} 的头像">`
    : `<span class="avatar avatar-fallback">${escapeHTML((nickname || "同").slice(0, 1))}</span>`;
}
