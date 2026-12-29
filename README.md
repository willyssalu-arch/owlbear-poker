# owlbear-poker

用在 [Owlbear Rodeo](https://www.owlbear.rodeo/) 里的扑克牌扩展：全房间共用一副 54 张牌（含大小王），GM 和玩家随时各自抽牌，抽到的牌公开显示在各自的栏目下。

## 功能

- 任何人随时抽任意张数，抽到的牌一直留在自己的栏目里
- GM 可以：全部洗牌（收回所有人的牌重洗）、只洗未抽出的牌堆、把任意玩家栏里选中的牌放回牌堆

## 安装

在 Owlbear Rodeo 的扩展管理里选择添加自定义扩展，填入：

```
https://willyssalu-arch.github.io/owlbear-poker/manifest.json
```

## 本地开发

```
npm install
npm run dev
```

然后在 Owlbear Rodeo 里用 `http://localhost:5173/owlbear-poker/manifest.json` 添加扩展。

`npm run build` 会先做类型检查再构建到 `dist`；推送到 `main` 后由 GitHub Actions 自动发布到 GitHub Pages。
