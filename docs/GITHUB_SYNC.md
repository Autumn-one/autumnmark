# GitHub 与本机 Git 同步

在「设置 → 同步」选择文件夹与 Git，首次使用先核对变更预览。换电脑时可以选不同的本地文件夹，再连接同一仓库、分支和子目录。默认分支在首次同步后固定。使用公开仓库时，任何人都能看到上传的内容和提交历史。

## 选择连接方式

| 方式 | 操作 | 所需环境 |
| --- | --- | --- |
| GitHub 授权 | 点击「连接 GitHub」，将应用显示的短码输入 GitHub 网页并授权。成功后设置窗口会回到前台。首次使用可点「管理仓库授权」，为同步应用选择仓库，再刷新列表。 | 发行版配置了独立的 GitHub App，账号对目标仓库有写权限。组织仓库可能需要管理员批准。 |
| 本机 Git | 选择 SSH 或 HTTPS，粘贴克隆地址。建议先在终端确认可访问目标仓库。 | 已安装 Git。SSH 使用本机密钥代理、主机别名和已信任主机。HTTPS 使用本机已配置的凭据助手。后台任务不会询问密码。 |
| 手动令牌 | 粘贴仓库地址并填写有目标仓库读写权限的个人访问令牌。 | 支持 HTTPS 的 Git 服务。无需安装 Git。 |

GitHub 仓库支持 `https://github.com/owner/notes.git`、`git@github.com:owner/notes.git` 和 `ssh://git@github.com/owner/notes.git`。GitHub 的 SSH 443 入口也可转换。自定义端口和 SSH 主机别名请使用匹配的协议。连接信息下方会显示实际使用的地址。

同步只处理选定目录里符合规则的文件，使用应用独立的仓库缓存，不在用户项目里切分支、暂存或提交。编辑已有绑定可以改用另一种连接方式，目标仓库、分支和子目录须一致。断开 GitHub 登录会移除本机同步授权，其他使用此登录的同步项需重新连接。主题 Star 验证保持独立。可在 GitHub 的应用设置中撤销授权。

## 为自己的构建配置 GitHub App

1. 在 [GitHub 开发者设置](https://github.com/settings/apps/new) 创建 GitHub App，启用 Device Flow。将仓库 Contents 设为 Read and write，保留必要的 Metadata 只读权限，关闭 Webhook。供其他账号安装的发行版需允许其他账号安装应用。
2. 使用独立的公开 Client ID 和应用链接中的 slug。不要使用 Star 解锁的 OAuth App，也不要把 Client Secret 或私钥打进应用。
3. 将 `AUTUMNMARK_GITHUB_SYNC_CLIENT_ID` 与 `AUTUMNMARK_GITHUB_SYNC_APP_SLUG` 设为运行环境变量或 GitHub Actions 仓库变量，重启主进程或重新构建。未配置时仍可选择本机 Git 或手动令牌。
4. 用测试账号确认设备码登录、安装选仓、只显示可写仓库、断开和重新连接。使用测试仓库验证首次推送和第二台设备拉取，避免用重要文档做首次联调。

参见 [GitHub App 设备授权](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app) 与 [GitHub 仓库权限](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app)。
