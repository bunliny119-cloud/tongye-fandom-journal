
import "./style.css";
import { supabase } from "./supabaseClient.js";
import { shell, avatar } from "./layout.js";
import { escapeHTML, formatDate, getErrorMessage } from "./utils.js";

const app = document.querySelector("#app");

// GitHub Pages 项目路径
const BASE = "/tongye-fandom-journal/";

function entryUrl(id) {
  return `${BASE}entry.html?id=${encodeURIComponent(id)}`;
}

function editorUrl() {
  return `${BASE}editor.html`;
}

async function init() {
  if (!supabase) {
    app.innerHTML = shell(`
      <section class="empty-state">
        <h1>公开档案</h1>
        <p>配置 Supabase 后即可浏览已发布的公开作品。</p>
      </section>
    `, "archive");
    return;
  }

  const { data: { user } } = await supabase.auth.getUser();

  app.innerHTML = shell(`
    <section class="page-heading">
      <p class="eyebrow">YOUR COLLECTION</p>
      <h1>我的作品</h1>
      <p>这里收录你自己的草稿、私密作品和已发布作品。</p>
    </section>
    <p class="small-muted">正在加载……</p>
  `, "archive");

  let myEntries = [];

  if (user) {
    const { data, error } = await supabase
      .from("entries")
      .select("id,title,content,entry_type,fandom,visibility,status,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      app.innerHTML = shell(`
        <section class="empty-state">
          <h1>无法读取我的作品</h1>
          <p>${escapeHTML(getErrorMessage(error))}</p>
        </section>
      `, "archive");
      return;
    }

    myEntries = data || [];
  }

  const myCards = myEntries.map(entry => `
    <article class="entry-card">
      <p class="eyebrow">
        ${escapeHTML(entry.entry_type || "记录")}
        · ${entry.visibility === "public" ? "公开" : "私密"}
        · ${entry.status === "published" ? "已发布" : "草稿"}
      </p>

      <h2>
        <a href="${entryUrl(entry.id)}">
          ${escapeHTML(entry.title)}
        </a>
      </h2>

      <p>${escapeHTML((entry.content || "").slice(0, 150))}</p>
      <time>${formatDate(entry.created_at)}</time>

      <p>
        <a class="read-more" href="${entryUrl(entry.id)}">
          查看作品 →
        </a>
      </p>

      <p>
        <a class="read-more" href="${BASE}editor.html?id=${encodeURIComponent(entry.id)}">
          编辑作品
        </a>
      </p>
    </article>
  `).join("");

  const { data: publicEntries, error: publicError } = await supabase
    .from("entries")
    .select("id,user_id,title,content,entry_type,fandom,pairing,created_at")
    .eq("visibility", "public")
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(60);

  if (publicError) {
    app.innerHTML = shell(`
      <section class="empty-state">
        <h1>无法读取公开档案</h1>
        <p>${escapeHTML(getErrorMessage(publicError))}</p>
      </section>
    `, "archive");
    return;
  }

  const ids = [...new Set((publicEntries || []).map(item => item.user_id))];
  let authors = [];

  if (ids.length) {
    const { data } = await supabase
      .from("public_profiles")
      .select("id,nickname,avatar_url")
      .in("id", ids);

    authors = data || [];
  }

  const authorMap = new Map(
    authors.map(item => [item.id, item])
  );

  const publicCards = (publicEntries || []).map(entry => {
    const author = authorMap.get(entry.user_id);

    return `
      <article class="entry-card">
        <div class="author-line">
          ${avatar(author?.avatar_url, author?.nickname || "同")}
          <span>${escapeHTML(author?.nickname || "同页创作者")}</span>
          <time>${formatDate(entry.created_at)}</time>
        </div>

        <p class="eyebrow">
          ${escapeHTML(entry.entry_type || "记录")}
          ${entry.fandom ? " · " + escapeHTML(entry.fandom) : ""}
        </p>

        <h2>
          <a href="${entryUrl(entry.id)}">
            ${escapeHTML(entry.title)}
          </a>
        </h2>

        ${entry.pairing ? `<p class="small-muted">${escapeHTML(entry.pairing)}</p>` : ""}

        <p>${escapeHTML((entry.content || "").slice(0, 150))}</p>

        <a class="read-more" href="${entryUrl(entry.id)}">
          阅读记录 →
        </a>
      </article>
    `;
  }).join("");

  app.innerHTML = shell(`
    <section class="page-heading" id="my-entries">
      <p class="eyebrow">YOUR COLLECTION</p>
      <h1>我的作品</h1>
      <p>只有你自己能查看这里的私人作品和草稿。</p>
    </section>

    <section class="entry-grid">
      ${myCards || `
        <div class="empty-state">
          <h2>还没有作品</h2>
          <p>写下第一篇记录，让它留在你的档案里。</p>
          <a class="button primary" href="${editorUrl()}">
            写一篇
          </a>
        </div>
      `}
    </section>

    <section class="page-heading" id="public-archive">
      <p class="eyebrow">COMMUNITY ARCHIVE</p>
      <h1>公开档案</h1>
      <p>这里只展示作者主动公开并发布的作品。</p>
    </section>

    <section class="entry-grid">
      ${publicCards || `
        <div class="empty-state">
          <h2>这里还很安静</h2>
          <p>暂时没有公开发布的作品。</p>
        </div>
      `}
    </section>
  `, "archive");
}

init();
