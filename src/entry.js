
import "./style.css";
import { supabase } from "./supabaseClient.js";
import { shell, avatar } from "./layout.js";
import { escapeHTML, formatDate, getErrorMessage, qs } from "./utils.js";

const app = document.querySelector("#app");

// GitHub Pages 项目路径
const BASE = "/tongye-fandom-journal/";

function archiveUrl() {
  return `${BASE}archive.html`;
}

function editorUrl(id) {
  return `${BASE}editor.html?id=${encodeURIComponent(id)}`;
}

async function init() {
  const id = qs("id");

  if (!id || !supabase) {
    app.innerHTML = shell(`
      <section class="empty-state">
        <h1>找不到这篇记录</h1>
        <a href="${archiveUrl()}">返回公开档案</a>
      </section>
    `);
    return;
  }

  const { data: { user } } = await supabase.auth.getUser();

  const { data: entry, error } = await supabase
    .from("entries")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !entry) {
    app.innerHTML = shell(`
      <section class="empty-state">
        <h1>这篇记录暂时无法访问</h1>
        <p>它可能已被作者设为私密，或已经不存在。</p>
        <a href="${archiveUrl()}">返回公开档案</a>
      </section>
    `);
    return;
  }

  const isOwner = user?.id === entry.user_id;
  const isPublicPublished =
    entry.visibility === "public" &&
    entry.status === "published";

  if (!(isOwner || isPublicPublished)) {
    app.innerHTML = shell(`
      <section class="empty-state">
        <h1>这篇记录仅作者可见</h1>
        <a href="${archiveUrl()}">返回公开档案</a>
      </section>
    `);
    return;
  }

  const { data: author } = await supabase
    .from("public_profiles")
    .select("id,nickname,avatar_url")
    .eq("id", entry.user_id)
    .maybeSingle();

  let isBookmarked = false;

  // 只有登录用户才能读取自己的收藏状态
  if (user && isPublicPublished) {
    const { data: bookmark, error: bookmarkError } = await supabase
      .from("bookmarks")
      .select("user_id")
      .eq("user_id", user.id)
      .eq("entry_id", entry.id)
      .maybeSingle();

    if (bookmarkError) {
      console.error("读取收藏状态失败：", bookmarkError);
    } else {
      isBookmarked = Boolean(bookmark);
    }
  }

  app.innerHTML = shell(`
    <article class="entry-detail">
      ${isOwner ? `
        <div class="owner-note">
          这是你的记录 · ${escapeHTML(entry.visibility)} / ${escapeHTML(entry.status)}
        </div>
      ` : ""}

      <div class="author-line">
        ${avatar(author?.avatar_url, author?.nickname || "同")}
        <span>${escapeHTML(author?.nickname || "同页创作者")}</span>
        <time>${formatDate(entry.created_at)}</time>
      </div>

      <p class="eyebrow">
        ${escapeHTML(entry.entry_type || "记录")}
        ${entry.fandom ? " · " + escapeHTML(entry.fandom) : ""}
      </p>

      <h1>${escapeHTML(entry.title)}</h1>

      ${entry.pairing ? `
        <p class="detail-pairing">${escapeHTML(entry.pairing)}</p>
      ` : ""}

      <div class="entry-content">
        ${escapeHTML(entry.content || "").replace(/\n/g, "<br>")}
      </div>

      ${user && isPublicPublished ? `
        <button
          class="button secondary"
          id="bookmark-button"
          type="button"
        >
          ${isBookmarked ? "取消收藏" : "☆ 收藏"}
        </button>
        <p id="bookmark-message" class="form-message" aria-live="polite"></p>
      ` : ""}

      ${isOwner ? `
        <a
          class="button secondary"
          href="${editorUrl(entry.id)}"
        >
          编辑这篇记录
        </a>
      ` : ""}
    </article>
  `);

  const bookmarkButton = document.querySelector("#bookmark-button");
  const bookmarkMessage = document.querySelector("#bookmark-message");

  if (!bookmarkButton || !user) return;

  bookmarkButton.addEventListener("click", async () => {
    bookmarkButton.disabled = true;
    bookmarkMessage.textContent = "正在保存…";

    try {
      if (isBookmarked) {
        const { error } = await supabase
          .from("bookmarks")
          .delete()
          .eq("user_id", user.id)
          .eq("entry_id", entry.id);

        if (error) throw error;

        isBookmarked = false;
        bookmarkButton.textContent = "☆ 收藏";
        bookmarkMessage.textContent = "已取消收藏";
      } else {
        const { error } = await supabase
          .from("bookmarks")
          .insert({
            user_id: user.id,
            entry_id: entry.id
          });

        if (error) throw error;

        isBookmarked = true;
        bookmarkButton.textContent = "取消收藏";
        bookmarkMessage.textContent = "收藏成功";
      }
    } catch (error) {
      console.error("收藏操作失败：", error);
      bookmarkMessage.textContent =
        getErrorMessage(error) || "操作失败，请稍后重试";
    } finally {
      bookmarkButton.disabled = false;
    }
  });
}

init();
