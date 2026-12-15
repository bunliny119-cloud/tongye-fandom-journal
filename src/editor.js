
import "./style.css";
import "./auth.css";
import { supabase } from "./supabaseClient.js";
import { shell } from "./layout.js";
import { escapeHTML, getErrorMessage, qs } from "./utils.js";

const app = document.querySelector("#app");

async function init() {
  if (!supabase) {
    app.innerHTML = shell(`
      <section class="empty-state">
        <h1>尚未连接数据库</h1>
        <p>请先配置 Supabase。</p>
      </section>
    `);
    return;
  }

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    location.href = `${import.meta.env.BASE_URL}auth.html`;
    return;
  }

  const id = qs("id");
  let entry = null;

  if (id) {
    const { data, error } = await supabase
      .from("entries")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error || !data || data.user_id !== user.id) {
      app.innerHTML = shell(`
        <section class="empty-state">
          <h1>无法编辑这篇记录</h1>
          <p>请确认它属于当前账号。</p>
        </section>
      `);
      return;
    }

    entry = data;
  }

  app.innerHTML = shell(`
    <section class="page-heading">
      <p class="eyebrow">YOUR PRIVATE ARCHIVE</p>
      <h1>${entry ? "编辑记录" : "写下一篇"}</h1>
      <p>新记录默认保存为私密草稿。公开前请确认内容适合被所有访客阅读。</p>
    </section>

    <form class="editor-form" id="editor-form">
      <label>
        标题
        <input
          name="title"
          maxlength="160"
          required
          value="${escapeHTML(entry?.title || "")}"
          placeholder="给这篇记录一个标题"
        >
      </label>

      <div class="form-two">
        <label>
          记录类型
          <select name="entry_type">
            ${["同人文","脑洞","观后感","角色档案","灵感碎片","其他"].map(x =>
              `<option ${entry?.entry_type === x ? "selected" : ""}>${x}</option>`
            ).join("")}
          </select>
        </label>

        <label>
          作品 / fandom
          <input
            name="fandom"
            maxlength="120"
            value="${escapeHTML(entry?.fandom || "")}"
            placeholder="作品名称"
          >
        </label>
      </div>

      <label>
        配对 / 角色（可选）
        <input
          name="pairing"
          maxlength="120"
          value="${escapeHTML(entry?.pairing || "")}"
          placeholder="例如：角色 A × 角色 B"
        >
      </label>

      <label>
        正文
        <textarea
          name="content"
          rows="14"
          maxlength="50000"
          placeholder="把想记录的内容写在这里……"
        >${escapeHTML(entry?.content || "")}</textarea>
      </label>

      <div class="form-two">
        <label>
          可见范围
          <select name="visibility">
            <option value="private" ${!entry || entry.visibility === "private" ? "selected" : ""}>仅自己可见</option>
            <option value="public" ${entry?.visibility === "public" ? "selected" : ""}>公开</option>
          </select>
        </label>

        <label>
          发布状态
          <select name="status">
            <option value="draft" ${!entry || entry.status === "draft" ? "selected" : ""}>草稿</option>
            <option value="published" ${entry?.status === "published" ? "selected" : ""}>已发布</option>
          </select>
        </label>
      </div>

      <p class="small-muted">
        只有同时选择「公开」和「已发布」的作品，才会出现在公开档案中。
      </p>

      <button class="button primary" type="submit">
        保存记录
      </button>

      ${entry ? `
        <button
          class="button secondary"
          type="button"
          id="delete-entry-button"
        >
          删除这篇记录
        </button>
      ` : ""}

      <p class="form-notice" data-notice aria-live="polite"></p>
    </form>
  `, "editor");

  const editorForm = app.querySelector("#editor-form");
  const notice = app.querySelector("[data-notice]");

  // 保存文章
  editorForm.addEventListener("submit", async event => {
    event.preventDefault();

    const form = new FormData(event.currentTarget);

    const payload = {
      user_id: user.id,
      title: String(form.get("title") || "").trim(),
      entry_type: String(form.get("entry_type") || "其他"),
      fandom: String(form.get("fandom") || "").trim(),
      pairing: String(form.get("pairing") || "").trim(),
      content: String(form.get("content") || ""),
      visibility: form.get("visibility") === "public" ? "public" : "private",
      status: form.get("status") === "published" ? "published" : "draft",
      updated_at: new Date().toISOString()
    };

    const result = id
      ? await supabase
          .from("entries")
          .update(payload)
          .eq("id", id)
          .eq("user_id", user.id)
          .select("id")
          .single()
      : await supabase
          .from("entries")
          .insert(payload)
          .select("id")
          .single();

    if (result.error) {
      notice.textContent = getErrorMessage(result.error);
      return;
    }

    location.href =
      `${import.meta.env.BASE_URL}entry.html?id=${encodeURIComponent(result.data.id)}`;
  });

  // 删除文章：仅已有文章显示此按钮
  const deleteButton = app.querySelector("#delete-entry-button");

  if (deleteButton && entry) {
    deleteButton.addEventListener("click", async () => {
      const confirmed = window.confirm(
        "确定要删除这篇记录吗？删除后将无法通过网站恢复，请谨慎操作。"
      );

      if (!confirmed) return;

      deleteButton.disabled = true;
      notice.textContent = "正在删除……";

      try {
        const { data, error } = await supabase
          .from("entries")
          .delete()
          .eq("id", entry.id)
          .eq("user_id", user.id)
          .select("id")
          .single();

        if (error) throw error;

        if (!data) {
          throw new Error("没有删除记录，请确认文章仍属于当前账号。");
        }

        notice.textContent = "删除成功，正在返回我的作品……";

        location.href =
          `${import.meta.env.BASE_URL}archive.html#my-entries`;

      } catch (error) {
        console.error("删除文章失败：", error);
        notice.textContent =
          getErrorMessage(error) || "删除失败，请稍后重试。";
        deleteButton.disabled = false;
      }
    });
  }
}

init();
