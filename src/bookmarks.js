
import "./style.css";
import { supabase } from "./supabaseClient.js";
import { shell, avatar } from "./layout.js";
import { escapeHTML, formatDate } from "./utils.js";

const app = document.querySelector("#app");

// GitHub Pages 项目路径
const BASE = "/tongye-fandom-journal/";

function pageUrl(path = "") {
  return `${BASE}${path}`;
}

async function init() {
  if (!supabase) {
    app.innerHTML = shell(`
      <section class="empty-state">
        <h1>暂时无法连接</h1>
        <p>请检查 Supabase 配置。</p>
      </section>
    `, "bookmarks");
    return;
  }

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    app.innerHTML = shell(`
      <section class="empty-state">
        <h1>请先登录</h1>
        <p>登录后即可查看自己的收藏。</p>
        <a class="button" href="${pageUrl("auth.html")}">登录 / 注册</a>
      </section>
    `, "bookmarks");
    return;
  }

  const { data: bookmarks, error } = await supabase
    .from("bookmarks")
    .select("entry_id, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("读取收藏失败：", error);
    app.innerHTML = shell(`
      <section class="empty-state">
        <h1>收藏暂时无法加载</h1>
        <p>请刷新页面后重试。</p>
      </section>
    `, "bookmarks");
    return;
  }

  const entryIds = (bookmarks || []).map(item => item.entry_id);

  if (entryIds.length === 0) {
    app.innerHTML = shell(`
      <section class="empty-state">
        <h1>我的收藏</h1>
        <p>这里还没有收藏的作品。</p>
        <a href="${pageUrl("archive.html")}">去公开档案看看</a>
      </section>
    `, "bookmarks");
    return;
  }

  const { data: entries, error: entriesError } = await supabase
    .from("entries")
    .select("id,title,entry_type,fandom,pairing,content,created_at,user_id")
    .in("id", entryIds)
    .eq("visibility", "public")
    .eq("status", "published");

  if (entriesError) {
    console.error("读取收藏作品失败：", entriesError);
    app.innerHTML = shell(`
      <section class="empty-state">
        <h1>作品暂时无法加载</h1>
        <p>请稍后刷新页面。</p>
      </section>
    `, "bookmarks");
    return;
  }

  const authorIds = [...new Set((entries || []).map(entry => entry.user_id))];

  let authors = [];

  if (authorIds.length > 0) {
    const { data } = await supabase
      .from("public_profiles")
      .select("id,nickname,avatar_url")
      .in("id", authorIds);

    authors = data || [];
  }

  const bookmarkMap = new Map(
    (bookmarks || []).map(item => [item.entry_id, item.created_at])
  );

  const authorMap = new Map(
    authors.map(author => [author.id, author])
  );

  const visibleEntries = (entries || []).sort((a, b) =>
    new Date(bookmarkMap.get(b.id)) - new Date(bookmarkMap.get(a.id))
  );

  app.innerHTML = shell(`
    <section class="archive-section">
      <div class="section-heading">
        <p class="eyebrow">YOUR COLLECTION</p>
        <h1>我的收藏</h1>
        <p>把喜欢的作品，留在自己的小小档案里。</p>
      </div>

      <div class="entry-grid">
        ${visibleEntries.map(entry => {
          const author = authorMap.get(entry.user_id);

          return `
            <article class="entry-card">
              <a
                class="entry-card-link"
                href="${pageUrl(`entry.html?id=${encodeURIComponent(entry.id)}`)}"
              >
                <div class="author-line">
                  ${avatar(author?.avatar_url, author?.nickname || "同")}
                  <span>${escapeHTML(author?.nickname || "同页创作者")}</span>
                </div>

                <p class="eyebrow">
                  ${escapeHTML(entry.entry_type || "记录")}
                  ${entry.fandom ? " · " + escapeHTML(entry.fandom) : ""}
                </p>

                <h2>${escapeHTML(entry.title)}</h2>

                ${entry.pairing ? `
                  <p class="detail-pairing">${escapeHTML(entry.pairing)}</p>
                ` : ""}

                <p>${escapeHTML((entry.content || "").slice(0, 100))}</p>
              </a>

              <div class="entry-card-footer">
                <time>收藏于 ${formatDate(bookmarkMap.get(entry.id))}</time>
                <button
                  class="button secondary remove-bookmark"
                  type="button"
                  data-entry-id="${escapeHTML(entry.id)}"
                >
                  取消收藏
                </button>
              </div>
            </article>
          `;
        }).join("")}
      </div>
    </section>
  `, "bookmarks");

  document.querySelectorAll(".remove-bookmark").forEach(button => {
    button.addEventListener("click", async () => {
      const entryId = button.dataset.entryId;
      button.disabled = true;

      const { error } = await supabase
        .from("bookmarks")
        .delete()
        .eq("user_id", user.id)
        .eq("entry_id", entryId);

      if (error) {
        console.error("取消收藏失败：", error);
        button.disabled = false;
        button.textContent = "操作失败，请重试";
        return;
      }

      button.closest(".entry-card").remove();

      const remaining = document.querySelectorAll(".entry-card").length;

      if (remaining === 0) {
        app.innerHTML = shell(`
          <section class="empty-state">
            <h1>我的收藏</h1>
            <p>这里还没有收藏的作品。</p>
            <a href="${pageUrl("archive.html")}">去公开档案看看</a>
          </section>
        `, "bookmarks");
      }
    });
  });
}

init();
