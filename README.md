# 同页 · Fandom Journal v4

一个以私人档案为默认状态的同人记录网站。前端使用 Vite + 原生 JavaScript，后端使用 Supabase Auth、PostgreSQL、RLS 与 Storage。

## 核心规则

- 新记录默认 `visibility = private`、`status = draft`。
- 只有 `visibility = public` 且 `status = published` 的作品可被访客和其他用户读取。
- 作者可以读取自己的私密作品和草稿。
- 公开作品只展示作者昵称与头像；简介保存在私有 `profiles` 表，不会出现在公开资料表。
- 本版本不包含评论或私信功能。
- 收藏表只允许收藏者本人读取自己的收藏关系。
- 浏览器端只使用 Supabase Publishable Key。禁止使用 `service_role` 或 Secret Key。

## 1. 准备 Supabase

1. 在 Supabase 创建一个项目。
2. 打开 SQL Editor，将 `supabase/schema.sql` 全部复制并执行。
3. 在 Project Settings / API 中取得 Project URL 和 Publishable Key（旧项目也可能显示 anon key）。
4. 复制 `.env.example` 为 `.env.local`，填入：

```bash
VITE_SUPABASE_URL=https://你的项目ID.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=你的PublishableKey
```

不要把 `.env.local` 提交到公开仓库。

## 2. 本地运行

需要 Node.js 20.19+ 或 22.12+。

```bash
npm install
npm run dev
```

打开 Vite 显示的本地地址。正式构建：

```bash
npm run build
npm run preview
```

## 3. 配置 Auth

在 Supabase Authentication 设置中：
- 配置 Site URL 为本地开发地址（例如 `http://localhost:5173`），部署后改成实际网站域名。
- 将 `/profile.html` 加入允许的 Redirect URLs。
- 如启用邮箱确认，请按邮件提示完成确认后再登录。
- 生产环境建议启用强密码策略、邮件发送服务与速率限制。

## 4. 数据表与隐私说明

- `profiles`：本人可读写，包含私有 bio。
- `public_profiles`：只含 id、nickname、avatar_url，供公开作品展示作者身份；由数据库触发器同步。
- `entries`：作者可访问自己的所有作品；其他人只能访问公开且已发布作品。
- `bookmarks`：仅收藏者本人可读取。
- `avatars`：公开头像桶；用户只能写入自己的 UUID 文件夹。头像 URL 是公开可访问的，不要上传私人照片或含敏感信息的图片。

SQL 是面向新 Supabase 项目的起始 schema。若项目已有表或 policies，先备份并审计旧策略；Supabase 的 permissive policies 会按 OR 合并，旧的宽松 policy 可能覆盖新策略。不要在含有重要数据的项目上未经审查直接运行。

## 5. 上线前必须测试

建议使用两个独立测试账号 A、B，并另开无痕访客窗口：

1. A 注册后新建一篇私密草稿。
2. B 和访客不能读取 A 的私密草稿（直接请求 entries 表也应被 RLS 拒绝/过滤）。
3. A 将作品设为 public + published 后，B 和访客可读取。
4. A 改回 private 或 draft 后，B 和访客立即不能再读取。
5. B 不能更新或删除 A 的作品。
6. B 不能读取 A 的 `profiles.bio`；只能从 `public_profiles` 读取公开昵称与头像。
7. B 不能读取 A 的 bookmarks。
8. A 不能在 B 的头像目录上传或删除文件。

## 当前版本范围

已包含：注册、登录、忘记密码邮件、个人资料、头像上传、作品创建/编辑、公开档案、作品详情、退出登录。

暂未包含：评论、私信、全文搜索、标签管理界面、收藏 UI、管理员后台、富文本编辑器、图片附件、举报系统、内容审核流程。

## 安全提醒

这是一个可继续开发的 v4 起始项目，不代表已经完成独立安全审计或生产级渗透测试。公开发布内容前，请先完成 README 中的双账号 RLS 测试。不要在网站上填写真实住址、学校、电话号码等敏感个人信息。
