# 账号+姓名生成器

免费在线账号、姓名生成器，全程在浏览器本地运行，不上传任何数据。

**在线使用：https://zhscq.pages.dev/**

## 功能

- 账号生成：中文 / 英文 / 数字自由组合
  - **拼音输出**：中文词可转无声调拼音（`pinyin.json` 映射），适配只收字母的平台
  - **平台预设**：游戏 ID / 英文用户名 / 邮箱前缀 / 中文昵称 / 拼音账号，一键套用组合
  - 双词组合、分隔符（无 / `_` / `.` / `-`）、英文大小写、数字位数（3 / 4 / 6 位）、总长度上限
  - 批量生成（1–50 个，自动去重），一行一个，可一键复制全部或导出 TXT
- 姓名生成：男性 / 女性，单字 / 双字
  - 支持指定姓氏（包括复姓，如「欧阳」），留空则随机
  - 批量生成、复制、导出 TXT
- 密码生成：长度 8–64，大小写 / 数字 / 符号开关，可排除易混字符（0/O/1/l/I）
  - 使用 `crypto.getRandomValues` 安全随机；密码**不会**写入历史记录和收藏
- 历史记录与收藏：保存在本机浏览器（localStorage），可分别导出或清空，不会上传服务器
- PWA：可添加到主屏幕，Service Worker 缓存核心资源，断网也能打开使用

## 本地运行

纯静态站点，无构建步骤。任选一种方式：

```bash
# 方式一：直接用浏览器打开 index.html（词库以相对路径加载，需通过 http 打开时最稳妥）
python3 -m http.server 8000
# 然后访问 http://localhost:8000

# 方式二：部署到 Cloudflare Pages / GitHub Pages / 任意静态托管，上传全部文件即可
```

## 文件说明

| 文件 | 说明 |
| --- | --- |
| `index.html` | 页面结构 |
| `app.js` | 全部生成逻辑 |
| `style.css` | 样式 |
| `chinese-words.json` | 中文词库（165） |
| `english-words.json` | 英文词库（175） |
| `family-name.json` | 姓氏库（100） |
| `Male-name.json` / `Female-name.json` | 男 / 女名字用字库 |
| `pinyin.json` | 中文词 -> 拼音映射（与中文词库一一对应） |
| `manifest.json` / `sw.js` | PWA 配置与离线缓存 |

扩充词库只需往对应 JSON 数组里加词，页面会自动加载。

## 隐私

生成、历史、收藏全部只发生在本地浏览器，不发送到任何服务器。

## License

MIT

![GIF](/images/zhscq.gif)

![image](/images/zh1.png)
