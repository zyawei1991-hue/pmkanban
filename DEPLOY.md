# PMKanban 全景项目管理看板 - 部署文档

## 本次更新内容

### 1. 移动端适配优化
- 全面响应式设计，支持手机/平板/桌面
- 移动端底部安全区域适配
- 触摸友好的按钮尺寸
- 横向滚动看板（移动端）
- 图片预览弹窗

### 2. 需求池增强
- ✅ 支持拖拽需求到任务看板
- ✅ 支持上传图片（最多5张，每张5MB）
- ✅ 支持删除需求
- ✅ 移动端快速分配按钮
- ✅ 已分配需求自动隐藏

---

## 服务器部署步骤

**⚠️ 注意：PMKanban 是独立系统，和 DigiVita 主项目完全分离！**

### 1. 上传文件到服务器

```bash
# 在本地打包
cd C:\Users\USER848878\WorkBuddy\Claw\dashboard-system

# 上传到服务器（用 PowerShell 或 Git Bash）
scp -i "C:\Users\USER848878\Downloads\dgvt (1).pem" -r .\* root@124.223.139.116:/opt/pmkanban/
```

### 2. 服务器端安装依赖

```bash
ssh -i "C:\Users\USER848878\Downloads\dgvt (1).pem" root@124.223.139.116

cd /opt/pmkanban/api

# 安装依赖
npm install express cors multer
```

### 3. 创建 uploads 目录

```bash
mkdir -p /opt/pmkanban/uploads
chmod 755 /opt/pmkanban/uploads
```

### 4. 更新 Nginx 配置

编辑 `/etc/nginx/conf.d/pmkanban.conf`（新建独立配置文件）：

```nginx
server {
    listen 80;
    server_name 124.223.139.116;
    
    # PMKanban 看板系统
    location /pmkanban {
        alias /opt/pmkanban;
        index index.html;
        try_files $uri $uri/ =404;
    }

    # PMKanban API
    location /pmkanban/api {
        proxy_pass http://localhost:3003;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # PMKanban 上传的图片
    location /pmkanban/uploads {
        alias /opt/pmkanban/uploads;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
}
```

重载 Nginx：
```bash
nginx -t && systemctl reload nginx
```

### 5. 启动 PMKanban API 服务

```bash
cd /opt/pmkanban/api

# 用 PM2 启动（进程名 pmkanban，和 digivita-backend 完全区分）
pm2 start server.js --name pmkanban

# 保存 PM2 配置
pm2 save
pm2 startup
```

### 6. 验证部署

访问：http://124.223.139.116/pmkanban

---

## 首次部署额外步骤

如果是全新部署，需要初始化 Git 仓库用于数据备份：

```bash
# 创建数据目录
mkdir -p /opt/pmkanban-data
cd /opt/pmkanban-data

# 初始化 Git 仓库（用于备份看板数据）
git init
git config user.email "pmkanban@local"
git config user.name "PMKanban"

# 创建初始数据文件
cp /opt/pmkanban/data/dashboard.json ./dashboard.json
git add dashboard.json
git commit -m "Initial dashboard data"

# 如果有远程仓库，添加并推送
# git remote add origin <your-repo-url>
# git push -u origin main
```

---

## 文件结构

```
/opt/pmkanban/                  # ← PMKanban 独立目录
├── index.html                  # 看板页面
├── api/
│   └── server.js               # 后端API
├── data/
│   └── dashboard.json          # 数据文件
├── uploads/                    # 图片上传目录
└── DEPLOY.md                   # 本文件
```

---

## 功能说明

### 需求池拖拽功能
1. 在需求池列表中长按/拖拽需求项
2. 拖到下方任务看板的对应列（待办/进行中/审核中/已完成）
3. 释放后需求会自动转换为任务，并分配给张总
4. 已分配的需求会从需求池中隐藏

### 图片上传功能
1. 点击"提需求"按钮
2. 填写需求信息
3. 点击截图区域或拖拽图片上传
4. 支持最多5张图片，每张不超过5MB
5. 提交后图片会显示在需求项中

### 移动端操作
- 手机上访问会自动适配
- 看板列支持横向滑动
- 每个需求项有快速分配按钮

---

## 常见问题

### Q: 图片上传失败？
A: 检查 uploads 目录权限：`chmod 755 /opt/pmkanban/uploads`

### Q: API 无法访问？
A: 检查 PM2 状态：`pm2 status`，检查端口是否被占用：`lsof -i :3002`

### Q: DigiVita 和 PMKanban 有什么区别？
| 项目 | 路径 | PM2进程名 | 访问地址 | 用途 |
|-----|------|----------|---------|------|
| **DigiVita** 主项目 | `/var/www/digivita/` | `digivita-backend` | http://124.223.139.116 | 健康管理平台 |
| **PMKanban** 看板 | `/opt/pmkanban/` | `pmkanban` | http://124.223.139.116/pmkanban | 项目管理看板 |

### Q: 数据存储在哪里？
PMKanban 使用独立的数据目录 `/opt/pmkanban-data/`，通过 Git 备份，和 DigiVita 完全隔离

### Q: 拖拽不工作？
A: 确保使用了 HTTPS 或在 localhost 访问（某些浏览器限制）
