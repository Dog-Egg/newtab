# 商店物料

在仓库根目录运行 `pnpm run generate:assets`，图片会写入本目录的 `output/`。只更新一张图片时，使用相对于 `output/` 的路径并去掉 `.png` 后缀。

```sh
pnpm run generate:assets -- --only screenshot/es/2
pnpm run generate:assets -- --only promo-small/zh-CN
```

## 新增语言

1. 在 [locales](../site/src/store-assets/locales/) 中复制 `en.json`，用应用支持的语言代码命名，例如 `ja.json`。
2. 翻译文案，保留字段名、场景名和 `{product}` 占位符。构建时会检查缺失或空白的文案。
3. 运行生成命令，检查标题换行和嵌入的应用预览。预览使用应用自身的翻译，语言由文件名决定。

## 新增截图场景

在 [route-utils.mjs](../site/src/store-assets/route-utils.mjs) 的 `scenes` 中增加一项，并在每份翻译的 `scenes` 下补齐对应的 `label` 和 `headline`。`id` 决定图片文件名，`name` 对应翻译键，设置 `searchQuery` 可以在截图前输入搜索词。
