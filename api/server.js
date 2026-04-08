/**
 * PMKanban 全景项目管理看板后端 API
 * 提供数据读取、保存、Git同步、图片上传功能
 * 独立系统，和 DigiVita 主项目分离
 */

const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const { exec } = require('child_process');
const util = require('util');
const multer = require('multer');

const execAsync = util.promisify(exec);
const app = express();
const PORT = process.env.PORT || 3003;  // 使用 3003 端口，避免和 digivita-dashboard(3002) 冲突

// 路径配置
const DATA_DIR = path.join(__dirname, '..', 'data');
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const DATA_FILE = path.join(DATA_DIR, 'dashboard.json');
// PMKanban 数据仓库路径（独立存储，不和 DigiVita 主项目共享）
const REPO_DIR = '/opt/pmkanban-data';
const REPO_DATA_FILE = path.join(REPO_DIR, 'dashboard.json');

// 确保上传目录存在
if (!fsSync.existsSync(UPLOADS_DIR)) {
  fsSync.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// 配置 multer 存储
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, 'backlog-' + uniqueSuffix + ext);
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB 限制
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('只允许上传图片文件'));
    }
  }
});

// 中间件
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR));

// 确保数据目录存在
async function ensureDataDir() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
  } catch (err) {
    console.error('创建数据目录失败:', err);
  }
}

// 初始化数据文件
async function initDataFile() {
  try {
    await fs.access(DATA_FILE);
  } catch {
    // 文件不存在，创建默认数据
    const defaultData = {
      version: "1.0",
      updatedAt: new Date().toISOString(),
      environments: {
        test: {
          name: "测试环境",
          url: "http://124.223.139.116",
          backend: "http://124.223.139.116/api",
          status: "running",
          description: "开发测试使用"
        },
        prod: {
          name: "生产环境",
          url: "http://47.116.126.16",
          backend: "http://47.116.126.16/api",
          status: "running",
          description: "正式线上环境"
        }
      },
      modules: {
        zhang: [
          { id: 1, name: "📊 图表可视化", desc: "健康数据图表、运动趋势报表", priority: "medium", deadline: "2026-04-22", status: "todo" },
          { id: 2, name: "🏃 运动计划系统", desc: "智能运动计划生成、执行跟踪", priority: "medium", deadline: "2026-04-25", status: "todo" },
          { id: 3, name: "⌚ 智能硬件设备数据接入", desc: "手环、体重秤等设备API对接", priority: "low", deadline: "2026-05-01", status: "todo" },
          { id: 4, name: "📱 移动端适配", desc: "响应式设计、移动端组件库", priority: "high", deadline: "2026-04-15", status: "in-progress" },
          { id: 5, name: "🧠 AI 算法增强", desc: "健康建议算法优化、个性化推荐", priority: "low", deadline: "2026-05-05", status: "todo" }
        ],
        he: [
          { id: 6, name: "🏢 企业微信接入", desc: "微信对话、多端用户数据一体", priority: "high", deadline: "2026-04-15", status: "in-progress", notes: "当前最高优先级任务" },
          { id: 7, name: "💾 数据同步优化", desc: "DataSyncService完善、多端数据冲突解决", priority: "medium", deadline: "2026-04-25", status: "todo" },
          { id: 8, name: "🛠️ Admin后台扩展", desc: "用户管理、内容审核、运营报表", priority: "medium", deadline: "2026-04-25", status: "todo" },
          { id: 9, name: "📨 消息推送中心", desc: "WebSocket消息推送增强、离线消息存储", priority: "low", deadline: "2026-05-05", status: "todo" }
        ]
      },
      backlog: [
        {
          id: "bug-001",
          type: "bug",
          title: "体检报告识别后，健康档案数据不更新",
          description: "用户上传体检报告后，OCR识别成功，但健康档案页面没有自动更新数据",
          priority: "high",
          status: "todo",
          createdAt: "2026-04-07",
          reporter: "业务端",
          assignee: null,
          images: []
        },
        {
          id: "bug-002",
          type: "bug",
          title: "报告时间永远都是2026-3-3",
          description: "所有体检报告识别后，显示的报告时间都是固定的2026年3月3日，不是实际报告日期",
          priority: "high",
          status: "todo",
          createdAt: "2026-04-07",
          reporter: "业务端",
          assignee: null,
          images: []
        }
      ],
      milestones: [
        { date: "2026-03-24", event: "后端文件修复（移动云盘同步导致损坏）" },
        { date: "2026-03-27", event: "CC（Claude Code）开发环境配置完成" },
        { date: "2026-03-29", event: "GitHub 仓库建立 + 飞书通知集成" },
        { date: "2026-03-31", event: "双人协作方案确定 + 企微接入启动" },
        { date: "2026-04-15", event: "企微接入完成 + 移动端适配上线（计划）" },
        { date: "2026-05-01", event: "Beta 版本公开测试（计划）" }
      ]
    };
    await fs.writeFile(DATA_FILE, JSON.stringify(defaultData, null, 2));
  }
}

// ===== API 路由 =====

// 获取看板数据
app.get('/api/data', async (req, res) => {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf8');
    res.json(JSON.parse(data));
  } catch (err) {
    console.error('读取数据失败:', err);
    res.status(500).json({ error: '读取数据失败' });
  }
});

// 保存看板数据
app.post('/api/save', async (req, res) => {
  try {
    const { modules, backlog, milestones, message } = req.body;
    
    // 读取现有数据
    const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
    
    // 更新数据
    if (modules) data.modules = modules;
    if (backlog) data.backlog = backlog;
    if (milestones) data.milestones = milestones;
    data.updatedAt = new Date().toISOString();
    
    // 保存到文件
    await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
    
    // 同步到仓库
    try {
      await fs.copyFile(DATA_FILE, REPO_DATA_FILE);
      
      // Git 提交
      const commitMsg = message || '更新看板数据';
      await execAsync(`cd ${REPO_DIR} && git add dashboard.json && git commit -m "dashboard: ${commitMsg}" && git push origin develop`, {
        timeout: 30000
      });
      
      res.json({ 
        success: true, 
        message: '保存成功并同步到Git',
        updatedAt: data.updatedAt
      });
    } catch (gitErr) {
      console.error('Git同步失败:', gitErr);
      res.json({ 
        success: true, 
        message: '保存成功，但Git同步失败',
        warning: gitErr.message
      });
    }
  } catch (err) {
    console.error('保存数据失败:', err);
    res.status(500).json({ error: '保存数据失败: ' + err.message });
  }
});

// 添加需求/Bug
app.post('/api/backlog/add', async (req, res) => {
  try {
    const { type, title, description, priority, reporter, images } = req.body;
    
    if (!title) {
      return res.status(400).json({ error: '标题不能为空' });
    }
    
    const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
    
    const newItem = {
      id: `${type}-${Date.now()}`,
      type: type || 'feature',
      title,
      description: description || '',
      priority: priority || 'medium',
      status: 'todo',
      createdAt: new Date().toISOString().split('T')[0],
      reporter: reporter || '匿名',
      assignee: null,
      images: images || [],
      assignedToKanban: false
    };
    
    data.backlog = data.backlog || [];
    data.backlog.unshift(newItem);
    data.updatedAt = new Date().toISOString();
    
    await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
    
    // 同步到仓库
    try {
      await fs.copyFile(DATA_FILE, REPO_DATA_FILE);
      await execAsync(`cd ${REPO_DIR} && git add dashboard.json && git commit -m "dashboard: 添加${type === 'bug' ? 'Bug' : '需求'} - ${title}" && git push origin develop`, {
        timeout: 30000
      });
    } catch (gitErr) {
      console.error('Git同步失败:', gitErr);
    }
    
    res.json({ success: true, item: newItem });
  } catch (err) {
    console.error('添加失败:', err);
    res.status(500).json({ error: '添加失败: ' + err.message });
  }
});

// 删除需求池项
app.post('/api/backlog/delete', async (req, res) => {
  try {
    const { id } = req.body;
    
    if (!id) {
      return res.status(400).json({ error: 'ID不能为空' });
    }
    
    const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
    
    // 找到要删除的项
    const item = data.backlog.find(b => b.id === id);
    if (!item) {
      return res.status(404).json({ error: '记录不存在' });
    }
    
    // 删除关联的图片
    if (item.images && item.images.length > 0) {
      for (const imageUrl of item.images) {
        try {
          const filename = path.basename(imageUrl);
          const filepath = path.join(UPLOADS_DIR, filename);
          if (fsSync.existsSync(filepath)) {
            fsSync.unlinkSync(filepath);
          }
        } catch (e) {
          console.error('删除图片失败:', e);
        }
      }
    }
    
    // 从 backlog 中删除
    data.backlog = data.backlog.filter(b => b.id !== id);
    data.updatedAt = new Date().toISOString();
    
    await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
    
    // 同步到仓库
    try {
      await fs.copyFile(DATA_FILE, REPO_DATA_FILE);
      await execAsync(`cd ${REPO_DIR} && git add dashboard.json && git commit -m "dashboard: 删除需求/Bug - ${id}" && git push origin develop`, {
        timeout: 30000
      });
    } catch (gitErr) {
      console.error('Git同步失败:', gitErr);
    }
    
    res.json({ success: true });
  } catch (err) {
    console.error('删除失败:', err);
    res.status(500).json({ error: '删除失败: ' + err.message });
  }
});

// 图片上传接口
app.post('/api/upload', upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: '没有上传文件' });
    }
    
    // 构建图片URL
    const imageUrl = `/dashboard/uploads/${req.file.filename}`;
    
    res.json({ 
      success: true, 
      url: imageUrl,
      filename: req.file.filename
    });
  } catch (err) {
    console.error('上传失败:', err);
    res.status(500).json({ error: '上传失败: ' + err.message });
  }
});

// 更新任务状态
app.post('/api/task/update', async (req, res) => {
  try {
    const { module, taskId, updates } = req.body;
    
    const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
    
    if (data.modules[module]) {
      const task = data.modules[module].find(t => t.id === taskId);
      if (task) {
        Object.assign(task, updates);
        data.updatedAt = new Date().toISOString();
        await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
        
        // 同步到仓库
        try {
          await fs.copyFile(DATA_FILE, REPO_DATA_FILE);
          await execAsync(`cd ${REPO_DIR} && git add dashboard.json && git commit -m "dashboard: 更新任务 ${task.name}" && git push origin develop`, {
            timeout: 30000
          });
        } catch (gitErr) {
          console.error('Git同步失败:', gitErr);
        }
        
        return res.json({ success: true, task });
      }
    }
    
    res.status(404).json({ error: '任务不存在' });
  } catch (err) {
    console.error('更新失败:', err);
    res.status(500).json({ error: '更新失败: ' + err.message });
  }
});

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// 错误处理中间件
app.use((err, req, res, next) => {
  console.error('API错误:', err);
  res.status(500).json({ error: err.message || '服务器内部错误' });
});

// 启动服务器

// ========== Bug 上报接口（追加到 server.js 末尾，在 start() 之前） ==========

const BUG_FILE = path.join(DATA_DIR, 'bugs.json');

// 确保 bugs.json 存在
async function ensureBugFile() {
  try {
    await fs.access(BUG_FILE);
  } catch {
    await fs.writeFile(BUG_FILE, JSON.stringify({ bugs: [] }, null, 2), 'utf8');
  }
}

async function readBugs() {
  await ensureBugFile();
  const raw = await fs.readFile(BUG_FILE, 'utf8');
  return JSON.parse(raw);
}

async function writeBugs(data) {
  await fs.writeFile(BUG_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// 上传截图（base64 → 文件）
app.post('/api/bug/upload-screenshot', async (req, res) => {
  try {
    const { image } = req.body;
    if (!image || !image.startsWith('data:image')) {
      return res.status(400).json({ success: false, message: '无效图片数据' });
    }
    const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
    const filename = `bugshot-${Date.now()}.jpg`;
    const filepath = path.join(UPLOADS_DIR, filename);
    await fs.writeFile(filepath, Buffer.from(base64Data, 'base64'));
    res.json({ success: true, url: `/pmkanban/uploads/${filename}` });
  } catch (err) {
    console.error('截图上传失败:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// 新增 bug
app.post('/api/bug/add', async (req, res) => {
  try {
    const data = await readBugs();
    const bug = {
      id: `bug-${Date.now()}`,
      ...req.body,
      status: req.body.status || 'new',
      createdAt: req.body.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    data.bugs.unshift(bug);
    await writeBugs(data);
    res.json({ success: true, bug });
  } catch (err) {
    console.error('新增bug失败:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// 获取所有 bug
app.get('/api/bug/list', async (req, res) => {
  try {
    const data = await readBugs();
    const { status, type, priority } = req.query;
    let bugs = data.bugs || [];
    if (status) bugs = bugs.filter(b => b.status === status);
    if (type) bugs = bugs.filter(b => b.type === type);
    if (priority) bugs = bugs.filter(b => b.priority === priority);
    res.json({ success: true, bugs, total: bugs.length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 未处理 bug 数量（用于 badge）
app.get('/api/bug/count', async (req, res) => {
  try {
    const data = await readBugs();
    const count = (data.bugs || []).filter(b => !['closed', 'verified'].includes(b.status)).length;
    res.json({ success: true, count });
  } catch {
    res.json({ success: true, count: 0 });
  }
});

// 更新 bug 状态
app.post('/api/bug/update', async (req, res) => {
  try {
    const { id, status, assignee, comment } = req.body;
    const data = await readBugs();
    const bug = data.bugs.find(b => b.id === id);
    if (!bug) return res.status(404).json({ success: false, message: 'Bug不存在' });
    if (status) bug.status = status;
    if (assignee) bug.assignee = assignee;
    if (comment) {
      bug.comments = bug.comments || [];
      bug.comments.push({ text: comment, time: new Date().toISOString() });
    }
    bug.updatedAt = new Date().toISOString();
    await writeBugs(data);
    res.json({ success: true, bug });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 删除 bug
app.post('/api/bug/delete', async (req, res) => {
  try {
    const { id } = req.body;
    const data = await readBugs();
    data.bugs = data.bugs.filter(b => b.id !== id);
    await writeBugs(data);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});
async function start() {
  await ensureDataDir();
  await initDataFile();
  
  app.listen(PORT, () => {
    console.log(`看板API服务启动在端口 ${PORT}`);
    console.log(`数据文件: ${DATA_FILE}`);
    console.log(`上传目录: ${UPLOADS_DIR}`);
  });
}

start().catch(console.error);
