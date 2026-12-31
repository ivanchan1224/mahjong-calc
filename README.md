# 雀神计算器 (Mahjong Calc)

支持多规则（日本立直、国标大众、广东香港、四川血战、台湾 16 张）的麻将听牌练习与拍照算牌 App（React Native + Expo + Supabase）。

## 功能亮点
1. **随机听牌练习**：自由练习、60秒竞速、无尽闯关（3条命），涵盖入门、进阶与清一色高难多面听。
2. **截图 / 拍照算牌器**：支持相机拍照、相册/游戏截图识别（Gemini Vision Edge Function）及本地手动点牌纠错，支持副露（吃/碰/明杠/暗杠）、花牌、场风/自风、川麻定缺，自动计算听牌、剩余张数、何切建议与向听进张。
3. **账号与全球排行榜**：基于 Supabase Auth 与 Postgres 的分规则 × 分模式（竞速/无尽）赛季/周榜/总榜；未配置云端时自动启用本地存储模式。

## 快速开始与试玩
1. 安装依赖后运行测试：
   ```bash
   npm test
   ```
2. 启动 Expo 开发服务器：
   ```bash
   npx expo start
   ```
   - 手机安装 **Expo Go**，扫描终端二维码即可真机试玩。
   - 若手机与电脑不在同一局域网，运行 `npx expo start --tunnel`。
3. （可选）开启云端账号、全球排行榜与 AI 拍照识别：
   - 在 Supabase 新建项目，执行 `supabase/schema.sql`。
   - 复制 `.env.example` 为 `.env`，填入 `EXPO_PUBLIC_SUPABASE_URL` 和 `EXPO_PUBLIC_SUPABASE_ANON_KEY`。
   - 部署识图 Edge Function 并配置 Gemini Key：
     ```bash
     supabase functions deploy recognize-mahjong
     supabase secrets set GEMINI_API_KEY=你的GeminiKey
     ```
