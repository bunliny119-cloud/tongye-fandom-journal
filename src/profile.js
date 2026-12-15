import "./style.css";
import "./auth.css";
import { supabase } from "./supabaseClient.js";
import { shell, avatar } from "./layout.js";
import { escapeHTML, getErrorMessage } from "./utils.js";

const app = document.querySelector("#app");

async function init() {
  if (!supabase) {
    app.innerHTML = shell(`<section class="empty-state"><h1>尚未连接数据库</h1><p>请先配置 Supabase 环境变量。</p></section>`);
    return;
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) { location.href = "/auth.html"; return; }

  const { data: profile, error } = await supabase.from("profiles")
    .select("id,nickname,avatar_url,bio").eq("id", user.id).maybeSingle();
  if (error) {
    app.innerHTML = shell(`<section class="empty-state"><h1>无法读取个人资料</h1><p>${escapeHTML(getErrorMessage(error))}</p></section>`);
    return;
  }

  app.innerHTML = shell(`
    <section class="page-heading"><p class="eyebrow">YOUR SPACE</p><h1>个人资料</h1><p>这些信息用于管理你的账号。简介不会自动展示在公开作品页。</p></section>
    <section class="profile-panel">
      <div class="profile-top">${avatar(profile?.avatar_url, profile?.nickname || "同")}<div><h2>${escapeHTML(profile?.nickname || "你的昵称")}</h2><p class="small-muted">${escapeHTML(user.email || "")}</p></div></div>
      <form id="profile-form">
        <label>昵称<input name="nickname" maxlength="40" required value="${escapeHTML(profile?.nickname || user.user_metadata?.nickname || "")}"></label>
        <label>个人简介<textarea name="bio" maxlength="500" rows="4" placeholder="写一点只属于自己的介绍">${escapeHTML(profile?.bio || "")}</textarea></label>
        <button class="button primary" type="submit">保存资料</button>
      </form>
      <div class="avatar-upload"><label>更换头像<input id="avatar-file" type="file" accept="image/png,image/jpeg,image/webp"></label><p class="small-muted">支持 PNG、JPG、WebP，最大 2MB。头像将通过公开头像地址显示。</p></div>
      <p class="form-notice" data-notice aria-live="polite"></p>
      <div class="profile-actions"><a class="button secondary" href="/archive.html">浏览公开档案</a><button class="button ghost" id="signout">退出登录</button></div>
    </section>
  `, "profile");

  
app.querySelector("#profile-form").addEventListener("submit", async event => {
  event.preventDefault();

  const form = new FormData(event.currentTarget);
  const nickname = String(form.get("nickname") || "").trim();
  const bio = String(form.get("bio") || "").trim();

  const { error } = await supabase.from("profiles")
    .update({
      nickname,
      bio,
      updated_at: new Date().toISOString()
    })
    .eq("id", user.id);

  const notice = app.querySelector("[data-notice]");

  notice.textContent = error
    ? `${error.code || ""} ${error.message || ""} ${error.details || ""} ${error.hint || ""}`
    : "资料已保存。";

  if (!error) {
    await supabase.auth.updateUser({ data: { nickname } });
  }
});


  app.querySelector("#avatar-file").addEventListener("change", uploadAvatar);
  app.querySelector("#signout").addEventListener("click", async () => {
    await supabase.auth.signOut(); location.href = "/";
  });

  async function uploadAvatar(event) {
    const file = event.target.files?.[0];
    const notice = app.querySelector("[data-notice]");
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      notice.textContent = "请选择 PNG、JPG 或 WebP 图片。"; return;
    }
    if (file.size > 2 * 1024 * 1024) { notice.textContent = "图片不能超过 2MB。"; return; }
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, {
      cacheControl: "3600", upsert: false, contentType: file.type
    });
    if (uploadError) { notice.textContent = getErrorMessage(uploadError); return; }
    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    const { error: updateError } = await supabase.from("profiles")
      .update({ avatar_url: data.publicUrl, updated_at: new Date().toISOString() }).eq("id", user.id);
    notice.textContent = updateError ? getErrorMessage(updateError) : "头像已更新。刷新页面后即可看到新头像。";
  }
}

init();
