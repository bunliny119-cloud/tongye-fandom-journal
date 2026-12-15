import "./style.css";
import { supabase } from "./supabaseClient.js";
import { shell } from "./layout.js";
import { escapeHTML } from "./utils.js";

const app = document.querySelector("#app");

async function renderApp() {
  if (!supabase) {
    app.innerHTML = shell(`
      <section class="hero">
        <p class="eyebrow">A QUIET HOME FOR EVERYTHING YOU LOVE</p>
        <h1>把喜欢的故事，<br><em>安放在同一页。</em></h1>
        <p class="hero-copy">一个属于你的同人档案空间。先安心收藏，再决定是否分享。</p>
        <div class="hero-actions"><a class="button primary" href="/auth.html">进入同页</a><a class="button secondary" href="/archive.html">浏览公开档案</a></div>
      </section>
      <section class="notice-card"><strong>还差一步</strong><p>请配置 Supabase 环境变量，完成后即可启用登录、保存与公开浏览。</p></section>
    `, "home");
    return;
  }

  const { data: { user } } = await supabase.auth.getUser();
  let welcome = "欢迎来到同页";
  if (user) {
    const { data } = await supabase.from("profiles").select("nickname").eq("id", user.id).maybeSingle();
    welcome = `欢迎回来，${escapeHTML(data?.nickname || user.user_metadata?.nickname || "创作者")}`;
  }
  app.innerHTML = shell(`
    <section class="hero">
      <p class="eyebrow">YOUR PERSONAL FANDOM ARCHIVE</p>
      <h1>${welcome}<br><em>让喜欢有处可去。</em></h1>
      <p class="hero-copy">记录灵感、整理作品、收藏那些对你重要的片刻。默认仅自己可见，分享由你决定。</p>
      <div class="hero-actions">
        <a class="button primary" href="${user ? "/editor.html" : "/auth.html"}">${user ? "写下新记录" : "登录 / 注册"}</a>
        <a class="button secondary" href="/archive.html">看看公开档案</a>
      </div>
    </section>
    <section class="feature-grid">
      <article class="feature-card"><span>01</span><h2>私人优先</h2><p>新记录默认是草稿与私密状态，只有你能看见。</p></article>
      <article class="feature-card"><span>02</span><h2>按心意分享</h2><p>只有主动设为公开并发布的作品，才会进入公开档案。</p></article>
      <article class="feature-card"><span>03</span><h2>慢慢整理</h2><p>用作品类型、作品名、配对与标签，整理自己的喜爱。</p></article>
    </section>
  `, "home");
}

renderApp();
if (supabase) supabase.auth.onAuthStateChange(() => renderApp());
