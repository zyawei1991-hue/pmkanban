# PMKanban - 项目全景看板 + Bug 上报工具

DigiVita 项目的独立测试工具，**不属于主项目仓库**，仅部署在测试服务器。

## 功能

- 📊 **项目全景看板**：可视化展示模块、里程碑、需求池、开发进度
- 🐛 **Bug 快捷上报**：通过 Nginx 注入到 digivita 页面，测试人员一键截图上报
- 🔄 **Git 同步**：看板数据自动同步到 GitHub（可选）

## 架构

```
测试服务器 Nginx
    ↓ sub_filter 注入
DigiVita 页面 </body> 前插入 <script src="/pmkanban/bug-widget.js">
    ↓
bug-widget.js 加载（悬浮按钮 + 上报面板）
    ↓ 提交到
PMKanban 后端（3003端口）→ bugs.json
```

## 部署

**测试服务器**：`http://124.223.139.116/pmkanban`

```bash
# 1. 部署文件
scp -r * root@124.223.139.116:/opt/pmkanban/

# 2. 安装依赖
ssh root@124.223.139.116 "cd /opt/pmkanban/api && npm install"

# 3. 重启服务
ssh root@124.223.139.116 "pm2 restart pmkanban"

# 4. 配置 Nginx（已配置，见 digivita.conf）
# sub_filter '</body>' '<script src="/pmkanban/bug-widget.js"></script></body>';
```

## 生产隔离

- PMKanban 不在 digivita 仓库，合并 main 分支不会带过去
- 生产服务器 Nginx 无 `sub_filter` 配置，不会注入 bug-widget.js
- 即使误配置，bug-widget.js 文件不存在，加载失败也不影响主页面

## 本地开发

```bash
cd api
npm install
node server.js  # 端口 3003

# 浏览器打开 index.html
```

## API

| 接口 | 说明 |
|------|------|
| POST /api/bug/add | 新增 bug |
| GET /api/bug/list | 获取 bug 列表 |
| GET /api/bug/count | 未处理 bug 数 |
| POST /api/bug/update | 更新 bug 状态 |
| POST /api/bug/upload-screenshot | 上传截图（base64） |
