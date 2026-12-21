# AGENTS.md — Good Coconut 好好椰官网

给在这个仓里干活的 AI 助手和同事。先读完这页再动手。

## 先看这条：正式站的代码不在 `main`

- 正式站的代码在 **`preview-original` 分支**。`main` 是 2026-11 初的早期稿，比它旧很多。
- 要改网站：`git checkout preview-original`，从它开分支。别在 `main` 上改页面。
- `main` 上的 `README.md`、`DEPLOYMENT.md`、`DESIGN.md` 是早期记录（里面的「私有仓库」「wei34」「深青色、淡黄」都是旧说法）。配色和版式以 `preview-original` 上的 `DESIGN.md` 为准。

## 这是什么

- Good Coconut 好好椰的官网（Fyno 内部店号 025）。两家店：Flushing 和 FiDi。
- 正式域名：https://goodcoconutusa.com （`www` 跳到根域名）。
- 没有框架：`build.mjs` 把内容拼成静态页，输出到 `public/`。联系表单走 `api/contact.js`。
- `good-coconut.vercel.app` 是最早的草稿站，已经不用，别拿它当预览。

## 怎么上线

- 正式站跑在 Fyno 的 Vercel 项目上。这个项目没有连 GitHub，推分支不会自动上线（2026-12-21 核对）。
- 上线由 Fyno 手动部署：改动合进 `preview-original` 后，Fyno 发一次生产部署，再打开正式域名回读。
- 同事和外部助手：开 PR 指向 `preview-original`，写清改了什么。不用自己部署。

## 菜单每天自动同步

- 每天上午有一个自动任务跑 `sync-menu.py`：按两家店各自的 Chowbus 点单页更新菜名、价格、新品、下架，然后提交到 `preview-original` 并上线。
- 所以菜名和价格别手改，改了第二天会被换回去。要改去改 Chowbus。
- 自己修过、不想被换回的菜单图：在菜单 json 里给那张图标 `"own": true`。
- 两份菜单：`menu-content.json`（Flushing）、`menu-wall-street.json`（FiDi）。价格跟网上点单价，不跟店内菜单。

## 本地怎么跑（Node 22，都在 `preview-original` 上）

```sh
npm run build        # node build.mjs，生成全部页面
npm start            # 本地预览 http://127.0.0.1:4185 ，端口被占用就 PORT=别的端口
npm run check        # 语法检查
npm test             # 接口测试，用模拟发信，不会真发邮件
python3 sync-menu.py --dry   # 只看菜单和 Chowbus 的差别，不写文件
```

加了新菜单图：`node build.mjs` → `python3 opt-images.py` → 再 `node build.mjs`。别双击 HTML 看；关预览只关自己起的进程。

## 改哪里

- 门店地址、电话、时间、点单链接、首屏新品：`content.mjs`（首屏新品只改 `newItems`）。
- 页面模板：`build.mjs`、`menu.mjs`、`gallery.mjs`。样式和交互：`public/styles.css`、`public/app.js`、`public/menu.css`、`public/menu.js`。

## 不能碰

- 不写内联脚本，不加外部脚本：`vercel.json` 的安全头只放行同源脚本和已列出的统计域名。统计代码是同源的 `public/ga.js`，别删。
- 不加「不收录」（noindex）。不删 `vercel.json` 里的跳转。不提交密钥，`.env` 不进仓。
- 不编评价、门店照片、价格。不写「低糖、低卡」「唯一」这类说法。不写老板姓名和私人联系方式。

## 交付前检查

1. `npm run build`、`npm run check`、`npm test` 通过。
2. 手机尺寸看每个改过的页：iPhone 390 宽、安卓 360 宽。没有横向滚动，图不破，按钮字不变蓝。这是模拟，汇报里写明，请人用真手机再看。
3. 标题不许一个词单独占一行。菜单图同一类要同场景、同杯碗大小。
4. 点单、电话、导航按钮逐个点，两家店的链接别串。
5. 上线后回读正式域名：改动在，两份菜单都能开。
