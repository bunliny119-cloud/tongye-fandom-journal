
import "./style.css";
import "./auth.css";
import { supabase } from "./supabaseClient.js";
import { shell } from "./layout.js";
import { escapeHTML, getErrorMessage } from "./utils.js";

const app = document.querySelector("#app");
let mode = "login";

const profileUrl = new URL(
  `${import.meta.env.BASE_URL}profile.html`,
  location.origin
).href;

function render() {
  app.innerHTML = shell(`
    <section class="auth-layout">
      <div class="auth-intro"><p class="eyebrow">WELCOME TO TONGYE</p><h1>你的喜欢，<br><em>有自己的位置。</em></h1><p>创建一个私人空间。你可以一直只写给自己，也可以在准备好时分享。</p></div>
      <div class="auth-panel">
        <div class="auth-tabs">
          <button class="${mode === "login" ? "selected" : ""}" data-mode="login">登录</button>
          <button class="${mode === "signup" ? "selected" : ""}" data-mode="signup">注册</button>
        </div>
        <form id="auth-form">
          ${mode === "signup" ? `<label>昵称<input name="nickname" maxlength="40" required placeholder="给自己取一个昵称"></label>` : ""}
          <label>邮箱<input name="email" type="email" autocomplete="email" required placeholder="name@example.com"></label>
          <label>密码<input name="password" type="password" minlength="8" autocomplete="${mode === "login" ? "current-password" : "new-password"}" required placeholder="至少 8 个字符"></label>
          <button class="button primary full" type="submit">${mode === "login" ? "登录" : "创建账号"}</button>
        </form>
        ${mode === "login" ? `<button class="text-button" id="reset-password">忘记密码？发送重置邮件</button>` : ""}
        <p class="form-notice" data-notice aria-live="polite"></p>
        <p class="small-muted">请使用你能正常收取邮件的邮箱。不要在昵称或简介中填写住址、学校等敏感个人信息。</p>
      </div>
    </section>
  `);
  app.querySelectorAll("[data-mode]").forEach(button => button.addEventListener("click", () => {
    mode = button.dataset.mode; render();
  }));
  app.querySelector("#auth-form").addEventListener("submit", submitAuth);
  app.querySelector("#reset-password")?.addEventListener("click", resetPassword);
}

async function submitAuth(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const email = String(form.get("email") || "").trim();
  const password = String(form.get("password") || "");
  const notice = app.querySelector("[data-notice]");
  if (!supabase) { notice.textContent = "请先配置 Supabase 环境变量。"; return; }
  if (password.length < 8) { notice.textContent = "密码至少需要 8 个字符。"; return; }

  const button = event.currentTarget.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    if (mode === "signup") {
      const nickname = String(form.get("nickname") || "").trim();
      if (!nickname) throw new Error("请填写昵称。");
      const { error } = await supabase.auth.signUp({
        email, password,
        options: { data: { nickname }, emailRedirectTo: profileUrl }
      });
      if (error) throw error;
      notice.textContent = "注册请求已提交。如果项目启用了邮箱确认，请先打开确认邮件，再回来登录。";
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      location.href = profileUrl;
    }
  } catch (error) {
    notice.textContent = getErrorMessage(error);
  } finally {
    button.disabled = false;
  }
}

async function resetPassword() {
  const email = app.querySelector('input[name="email"]')?.value.trim();
  const notice = app.querySelector("[data-notice]");
  if (!email) { notice.textContent = "请先填写邮箱，再点击重置密码。"; return; }
  if (!supabase) { notice.textContent = "请先配置 Supabase。"; return; }
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: profileUrl
  });
  notice.textContent = error ? getErrorMessage(error) : "如果该邮箱已注册，你会收到密码重置邮件。";
}

render();
