# DigiVita 项目看板系统架构设计

## 需求分析

### 核心需求
1. 独立部署在测试服务器，不影响主项目
2. 与 develop 分支同步更新
3. 页面上可修改任务分配，同步回 develop
4. 需求池功能（业务端加需求/Bug）
5. 不暴露源码仓库
6. 显示测试+生产环境地址

### 已知Bug需记录
1. 体检报告识别后，健康档案数据不更新
2. 报告时间永远都是 2026-3-3

---

## 系统架构

```
┌─────────────────────────────────────────────────────────────┐
│                        用户浏览器                            │
└────────────────────┬────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│  Nginx (124.223.139.116)                                    │
│  ├── /           → 主项目前端 (Vue/React)                   │
│  ├── /api/       → 主项目后端 (Node.js:3001)               │
│  └── /dashboard/ → 看板系统 (独立目录)                      │
└────────────────────┬────────────────────────────────────────┘
                     │
        ┌────────────┴────────────┐
        ▼                         ▼
┌───────────────┐      ┌──────────────────────┐
│ 看板前端页面   │      │ 看板后端 API (Node)  │
│ (静态HTML)    │◄────►│ - 读取 dashboard.json│
│ - 交互看板    │      │ - 保存修改           │
│ - 需求池      │      │ - Git 提交           │
└───────────────┘      └──────────────────────┘
                               │
                               ▼
                        ┌──────────────┐
                        │ dashboard.json│
                        │ (数据文件)    │
                        └──────────────┘
                               │
                               ▼
                        ┌──────────────┐
                        │ Git 仓库     │
                        │ (develop分支)│
                        └──────────────┘
```

---

## 数据流设计

### 1. 读取流程
```
用户访问看板 → 前端加载 → 调用 /dashboard/api/data
                    ↓
            后端读取 dashboard.json
                    ↓
            返回给前端渲染
```

### 2. 保存流程
```
用户在看板修改 → 前端 POST /dashboard/api/save
                    ↓
            后端写入 dashboard.json
                    ↓
            自动 git commit & push
                    ↓
            同步到 develop 分支
```

### 3. Git 同步触发
```
GitHub webhook (push to develop)
                    ↓
            测试服务器收到通知
                    ↓
            自动 git pull
                    ↓
            dashboard.json 更新
```

---

## 文件结构

```
/var/www/digivita/
├── frontend/               # 主项目前端
├── backend/               # 主项目后端
├── dashboard/             # 看板系统（新增）
│   ├── index.html         # 看板页面
│   ├── api/               # 后端API
│   │   ├── server.js      # Express服务器
│   │   └── routes.js      # API路由
│   ├── data/              # 数据文件
│   │   └── dashboard.json # 看板数据
│   └── assets/            # 静态资源
└── repo/                  # Git仓库
    └── dashboard.json     # 同步到仓库根目录
```

---

## API 设计

### GET /dashboard/api/data
获取看板数据

**响应：**
```json
{
  "version": "1.0",
  "updatedAt": "2026-04-07T23:00:00Z",
  "environments": {
    "test": {
      "name": "测试环境",
      "url": "http://124.223.139.116",
      "backend": "http://124.223.139.116/api",
      "status": "running"
    },
    "prod": {
      "name": "生产环境",
      "url": "http://47.116.126.16",
      "backend": "http://47.116.126.16/api",
      "status": "running"
    }
  },
  "modules": {
    "zhang": [...],
    "he": [...]
  },
  "backlog": [
    {
      "id": "bug-001",
      "type": "bug",
      "title": "体检报告识别后，健康档案数据不更新",
      "priority": "high",
      "status": "todo",
      "createdAt": "2026-04-07",
      "reporter": "业务端"
    },
    {
      "id": "bug-002",
      "type": "bug",
      "title": "报告时间永远都是2026-3-3",
      "priority": "high",
      "status": "todo",
      "createdAt": "2026-04-07",
      "reporter": "业务端"
    }
  ],
  "milestones": [...]
}
```

### POST /dashboard/api/save
保存看板数据

**请求体：**
```json
{
  "modules": {...},
  "backlog": {...},
  "message": "更新任务分配"
}
```

**响应：**
```json
{
  "success": true,
  "commit": "a1b2c3d",
  "message": "看板更新: 更新任务分配"
}
```

### POST /dashboard/api/backlog/add
添加需求/Bug

**请求体：**
```json
{
  "type": "bug|feature",
  "title": "...",
  "description": "...",
  "priority": "high|medium|low",
  "reporter": "业务端"
}
```

---

## Git 同步机制

### 1. 自动提交脚本
```bash
#!/bin/bash
# save-dashboard.sh

cd /var/www/digivita/repo

# 复制数据到仓库
cp /var/www/digivita/dashboard/data/dashboard.json ./

# 提交
git add dashboard.json
git commit -m "dashboard: $1"
git push origin develop
```

### 2. Webhook 自动更新
```javascript
// 收到 GitHub push webhook
app.post('/webhook/github', (req, res) => {
  const { ref } = req.body;
  if (ref === 'refs/heads/develop') {
    // 执行 git pull
    exec('cd /var/www/digivita/repo && git pull origin develop');
    // 复制 dashboard.json 到看板目录
    exec('cp /var/www/digivita/repo/dashboard.json /var/www/digivita/dashboard/data/');
  }
  res.send('ok');
});
```

---

## 安全设计

1. **不暴露源码仓库**
   - 页面不显示 GitHub 仓库链接
   - API 不返回敏感路径
   - Git 操作在服务器端完成

2. **访问控制**
   - 可选：添加简单的密码保护
   - 或 IP 白名单

3. **数据备份**
   - dashboard.json 在 Git 中版本控制
   - 每次修改都有提交记录

---

## 部署步骤

1. 创建看板目录结构
2. 部署后端 API 服务（端口 3002）
3. 配置 Nginx 反向代理
4. 初始化 dashboard.json
5. 配置 Git 自动同步
6. 添加已知 Bug 到需求池
