/**
 * DigiVita Bug 上报悬浮工具 v2
 * 通过 Nginx sub_filter 注入到测试环境页面
 * 不属于 digivita 仓库，不会部署到生产
 */
(function () {
  'use strict';

  const API = '/pmkanban/api';
  const UPLOAD_API = '/pmkanban/api/upload';
  const KANBAN_URL = '/pmkanban/index.html';
  const LS_NAME_KEY = 'dvt_bug_reporter_name';

  if (document.getElementById('dvt-bug-fab')) return;

  function loadHtml2Canvas(cb) {
    if (window.html2canvas) { cb(); return; }
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
    s.onload = cb;
    s.onerror = () => cb();
    document.head.appendChild(s);
  }

  // ── 样式 ──────────────────────────────────────────────────
  const style = document.createElement('style');
  style.textContent = `
    #dvt-bug-fab {
      position: fixed; bottom: 80px; right: 16px; z-index: 99999;
      width: 48px; height: 48px; border-radius: 50%;
      background: #e53e3e; color: #fff; font-size: 22px;
      border: none; cursor: pointer; box-shadow: 0 4px 12px rgba(229,62,62,.5);
      display: flex; align-items: center; justify-content: center;
      transition: transform .2s;
    }
    #dvt-bug-fab:hover { transform: scale(1.1); }
    #dvt-badge {
      position: absolute; top: -4px; right: -4px;
      background: #f6ad55; color: #fff; font-size: 10px; font-weight: 700;
      border-radius: 10px; padding: 1px 5px; display: none; min-width: 16px; text-align: center;
    }
    #dvt-bug-overlay {
      position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 99998;
      display: none;
    }
    #dvt-bug-panel {
      position: fixed; top: 0; right: -100vw; width: min(400px, 100vw);
      height: 100dvh; height: 100vh;
      background: #fff; z-index: 99999;
      box-shadow: -4px 0 24px rgba(0,0,0,.15);
      display: flex; flex-direction: column;
      transition: right .3s cubic-bezier(.4,0,.2,1);
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: 14px;
    }
    #dvt-bug-panel.open { right: 0; }

    /* 顶部 header */
    .dvt-header {
      background: #e53e3e; color: #fff; flex-shrink: 0;
      padding: 12px 16px;
    }
    .dvt-header-top {
      display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;
    }
    .dvt-header h3 { margin: 0; font-size: 15px; font-weight: 700; }
    .dvt-close-btn {
      background: rgba(255,255,255,.2); border: none; color: #fff;
      width: 30px; height: 30px; border-radius: 50%; cursor: pointer; font-size: 18px;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    /* 看板快捷入口 */
    .dvt-kanban-link {
      display: flex; align-items: center; gap: 8px;
      background: rgba(255,255,255,.15); border-radius: 8px;
      padding: 8px 12px; text-decoration: none; color: #fff;
      font-size: 12px; transition: background .15s;
    }
    .dvt-kanban-link:hover { background: rgba(255,255,255,.25); }
    .dvt-kanban-link .dvt-kl-icon { font-size: 18px; }
    .dvt-kanban-link .dvt-kl-text { flex: 1; }
    .dvt-kanban-link .dvt-kl-title { font-weight: 600; font-size: 13px; }
    .dvt-kanban-link .dvt-kl-sub { font-size: 11px; opacity: .8; margin-top: 1px; }
    .dvt-kanban-link .dvt-kl-arrow { font-size: 14px; opacity: .7; }

    /* 滚动内容区 */
    .dvt-body {
      flex: 1; overflow-y: auto; padding: 14px 16px;
      /* 确保内容不被底部按钮遮住 */
      padding-bottom: 8px;
    }
    .dvt-body::-webkit-scrollbar { width: 4px; }
    .dvt-body::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 2px; }

    /* 底部固定按钮区 */
    .dvt-footer {
      flex-shrink: 0; padding: 12px 16px;
      border-top: 1px solid #e2e8f0;
      background: #fff;
    }
    .dvt-submit-btn {
      width: 100%; padding: 13px; background: #e53e3e; color: #fff;
      border: none; border-radius: 10px; font-size: 14px; font-weight: 700;
      cursor: pointer; transition: background .2s;
    }
    .dvt-submit-btn:hover { background: #c53030; }
    .dvt-submit-btn:disabled { background: #fc8181; cursor: not-allowed; }

    /* 表单元素 */
    .dvt-fg { margin-bottom: 12px; }
    .dvt-fg label { display: block; font-size: 12px; font-weight: 600; color: #4a5568; margin-bottom: 5px; }
    .dvt-fg input, .dvt-fg textarea, .dvt-fg select {
      width: 100%; border: 1.5px solid #e2e8f0; border-radius: 8px;
      padding: 8px 10px; font-size: 13px; color: #2d3748; outline: none;
      transition: border-color .2s; box-sizing: border-box; background: #fff;
    }
    .dvt-fg input:focus, .dvt-fg textarea:focus { border-color: #e53e3e; }
    .dvt-fg textarea { resize: vertical; min-height: 72px; }

    /* 类型/优先级按钮 */
    .dvt-btns { display: flex; flex-wrap: wrap; gap: 6px; }
    .dvt-tb {
      padding: 5px 11px; border-radius: 20px; border: 1.5px solid #e2e8f0;
      font-size: 12px; cursor: pointer; background: #fff; color: #4a5568; transition: all .15s;
    }
    .dvt-tb.active { background: #e53e3e; border-color: #e53e3e; color: #fff; }
    .dvt-pb {
      flex: 1; padding: 5px 0; border-radius: 8px; border: 1.5px solid #e2e8f0;
      font-size: 12px; cursor: pointer; background: #fff; text-align: center; transition: all .15s;
    }
    .dvt-pb[data-p="high"].active  { background: #fed7d7; border-color: #e53e3e; color: #c53030; }
    .dvt-pb[data-p="medium"].active { background: #fefcbf; border-color: #d69e2e; color: #744210; }
    .dvt-pb[data-p="low"].active   { background: #c6f6d5; border-color: #38a169; color: #276749; }

    /* 截图区 */
    .dvt-shot-area {
      border: 2px dashed #e2e8f0; border-radius: 10px; padding: 10px;
      text-align: center; background: #f7fafc; margin-bottom: 12px;
    }
    .dvt-shot-area img { max-width: 100%; border-radius: 6px; max-height: 140px; object-fit: cover; }
    .dvt-shot-btns { display: flex; gap: 6px; margin-top: 8px; justify-content: center; flex-wrap: wrap; }
    .dvt-btn-sm {
      padding: 5px 11px; border-radius: 6px; border: 1.5px solid #e2e8f0;
      font-size: 12px; cursor: pointer; background: #fff; color: #4a5568; transition: all .15s;
    }
    .dvt-btn-sm:hover { border-color: #e53e3e; color: #e53e3e; }
    .dvt-btn-sm.loading { opacity: .6; pointer-events: none; }

    /* 环境信息 */
    .dvt-env {
      background: #f7fafc; border-radius: 8px; padding: 8px 10px;
      font-size: 11px; color: #718096; line-height: 1.8;
    }
    .dvt-env strong { color: #4a5568; }

    /* Toast */
    .dvt-toast {
      position: fixed; bottom: 100px; left: 50%; transform: translateX(-50%);
      z-index: 100000; background: #2d3748; color: #fff;
      padding: 9px 18px; border-radius: 20px; font-size: 13px;
      opacity: 0; transition: opacity .3s; pointer-events: none; white-space: nowrap;
    }
    .dvt-toast.show { opacity: 1; }
  `;
  document.head.appendChild(style);

  // ── HTML ──────────────────────────────────────────────────
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <button id="dvt-bug-fab" title="上报 Bug / 需求">🐛<span id="dvt-badge"></span></button>
    <div id="dvt-bug-overlay"></div>
    <div id="dvt-bug-panel">

      <!-- 顶部 header -->
      <div class="dvt-header">
        <div class="dvt-header-top">
          <h3>🐛 问题上报</h3>
          <button class="dvt-close-btn" id="dvt-close">×</button>
        </div>
        <!-- 看板快捷入口 -->
        <a class="dvt-kanban-link" href="${KANBAN_URL}" target="_blank">
          <span class="dvt-kl-icon">📊</span>
          <span class="dvt-kl-text">
            <div class="dvt-kl-title">项目全景看板</div>
            <div class="dvt-kl-sub">查看开发进度 · 需求池 · 里程碑</div>
          </span>
          <span class="dvt-kl-arrow">↗</span>
        </a>
      </div>

      <!-- 滚动内容区 -->
      <div class="dvt-body">

        <!-- 截图 -->
        <div class="dvt-shot-area" id="dvt-shot-area">
          <div id="dvt-shot-ph" style="color:#a0aec0;font-size:12px;">📸 点击截图，或上传图片</div>
          <img id="dvt-shot-img" style="display:none;" />
          <div class="dvt-shot-btns">
            <button class="dvt-btn-sm" id="dvt-capture">📸 自动截图</button>
            <label class="dvt-btn-sm" style="cursor:pointer;">
              📎 上传图片
              <input type="file" id="dvt-file" accept="image/*" style="display:none;" multiple />
            </label>
            <button class="dvt-btn-sm" id="dvt-clear-shot" style="display:none;">✕ 清除</button>
          </div>
          <div id="dvt-extras" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;"></div>
        </div>

        <!-- 提交人 -->
        <div class="dvt-fg">
          <label>👤 提交人 <span style="color:#a0aec0;font-weight:400;">（可选）</span></label>
          <input type="text" id="dvt-reporter" placeholder="你的名字或昵称" />
        </div>

        <!-- 类型 -->
        <div class="dvt-fg">
          <label>类型</label>
          <div class="dvt-btns" id="dvt-types">
            <button class="dvt-tb active" data-t="bug">🐛 Bug</button>
            <button class="dvt-tb" data-t="feature">✨ 需求</button>
            <button class="dvt-tb" data-t="ui">🎨 UI</button>
            <button class="dvt-tb" data-t="optimize">⚡ 优化</button>
          </div>
        </div>

        <!-- 优先级 -->
        <div class="dvt-fg">
          <label>优先级</label>
          <div class="dvt-btns" id="dvt-priorities">
            <button class="dvt-pb active" data-p="high">🔴 高</button>
            <button class="dvt-pb" data-p="medium">🟡 中</button>
            <button class="dvt-pb" data-p="low">🟢 低</button>
          </div>
        </div>

        <!-- 标题 -->
        <div class="dvt-fg">
          <label>标题 <span style="color:#e53e3e;">*</span></label>
          <input type="text" id="dvt-title" placeholder="一句话描述问题" />
        </div>

        <!-- 描述 -->
        <div class="dvt-fg">
          <label>详细描述</label>
          <textarea id="dvt-desc" placeholder="复现步骤、期望结果、实际结果..."></textarea>
        </div>

        <!-- 环境信息 -->
        <div class="dvt-fg">
          <label>🖥️ 环境信息（自动采集）</label>
          <div class="dvt-env" id="dvt-env"></div>
        </div>

      </div><!-- /dvt-body -->

      <!-- 底部固定提交按钮 -->
      <div class="dvt-footer">
        <button class="dvt-submit-btn" id="dvt-submit">🚀 提交上报</button>
      </div>

    </div><!-- /dvt-bug-panel -->
    <div class="dvt-toast" id="dvt-toast"></div>
  `;
  document.body.appendChild(wrap);

  // ── 状态 ──────────────────────────────────────────────────
  let shotBase64 = null;
  let extraFiles = [];
  let selType = 'bug';
  let selPriority = 'high';
  let envInfo = {};

  // ── DOM ───────────────────────────────────────────────────
  const fab       = document.getElementById('dvt-bug-fab');
  const overlay   = document.getElementById('dvt-bug-overlay');
  const panel     = document.getElementById('dvt-bug-panel');
  const closeBtn  = document.getElementById('dvt-close');
  const captureBtn= document.getElementById('dvt-capture');
  const fileInput = document.getElementById('dvt-file');
  const clearBtn  = document.getElementById('dvt-clear-shot');
  const shotImg   = document.getElementById('dvt-shot-img');
  const shotPh    = document.getElementById('dvt-shot-ph');
  const extras    = document.getElementById('dvt-extras');
  const submitBtn = document.getElementById('dvt-submit');
  const toast     = document.getElementById('dvt-toast');

  // ── 工具 ──────────────────────────────────────────────────
  function showToast(msg, ms = 3000) {
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), ms);
  }

  function getBrowser() {
    const ua = navigator.userAgent;
    if (ua.includes('Chrome') && !ua.includes('Edg')) return 'Chrome ' + (ua.match(/Chrome\/([\d.]+)/)?.[1] || '');
    if (ua.includes('Firefox')) return 'Firefox ' + (ua.match(/Firefox\/([\d.]+)/)?.[1] || '');
    if (ua.includes('Safari') && !ua.includes('Chrome')) return 'Safari';
    if (ua.includes('Edg')) return 'Edge';
    return ua.slice(0, 40);
  }

  function collectEnv() {
    envInfo = {
      url: location.href,
      time: new Date().toLocaleString('zh-CN'),
      browser: getBrowser(),
      os: navigator.platform,
      screen: `${screen.width}×${screen.height}`,
      viewport: `${window.innerWidth}×${window.innerHeight}`,
    };
    document.getElementById('dvt-env').innerHTML =
      `<strong>页面：</strong>${envInfo.url}<br>` +
      `<strong>时间：</strong>${envInfo.time}<br>` +
      `<strong>浏览器：</strong>${envInfo.browser}<br>` +
      `<strong>系统：</strong>${envInfo.os}<br>` +
      `<strong>分辨率：</strong>${envInfo.screen} / 视口 ${envInfo.viewport}`;
  }

  // ── 开关面板 ──────────────────────────────────────────────
  function open() {
    collectEnv();
    const reporter = document.getElementById('dvt-reporter');
    reporter.value = localStorage.getItem(LS_NAME_KEY) || '';
    overlay.style.display = 'block';
    panel.classList.add('open');
    document.body.style.overflow = 'hidden';
    loadHtml2Canvas(() => { if (window.html2canvas) doCapture(); });
  }

  function close() {
    overlay.style.display = 'none';
    panel.classList.remove('open');
    document.body.style.overflow = '';
  }

  fab.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', close);

  // ── 截图 ──────────────────────────────────────────────────
  function doCapture() {
    captureBtn.textContent = '截图中...';
    captureBtn.classList.add('loading');
    fab.style.display = 'none';
    overlay.style.display = 'none';
    panel.style.display = 'none';

    setTimeout(() => {
      html2canvas(document.body, {
        useCORS: true, scale: 1, logging: false,
        ignoreElements: el => el.id && el.id.startsWith('dvt-'),
      }).then(canvas => {
        shotBase64 = canvas.toDataURL('image/jpeg', 0.75);
        shotImg.src = shotBase64;
        shotImg.style.display = 'block';
        shotPh.style.display = 'none';
        clearBtn.style.display = '';
      }).catch(() => showToast('自动截图失败，请手动上传'))
        .finally(() => {
          fab.style.display = '';
          overlay.style.display = 'block';
          panel.style.display = 'flex';
          captureBtn.textContent = '📸 重新截图';
          captureBtn.classList.remove('loading');
        });
    }, 200);
  }

  captureBtn.addEventListener('click', () => {
    loadHtml2Canvas(() => window.html2canvas ? doCapture() : showToast('截图库加载失败，请手动上传'));
  });

  clearBtn.addEventListener('click', () => {
    shotBase64 = null;
    shotImg.style.display = 'none'; shotImg.src = '';
    shotPh.style.display = '';
    clearBtn.style.display = 'none';
    captureBtn.textContent = '📸 自动截图';
  });

  // ── 手动上传 ──────────────────────────────────────────────
  fileInput.addEventListener('change', e => {
    extraFiles = extraFiles.concat(Array.from(e.target.files || [])).slice(0, 4);
    renderExtras();
    fileInput.value = '';
  });

  function renderExtras() {
    extras.innerHTML = '';
    extraFiles.forEach((f, i) => {
      const url = URL.createObjectURL(f);
      const d = document.createElement('div');
      d.style.cssText = 'position:relative;width:64px;height:64px;';
      d.innerHTML = `<img src="${url}" style="width:64px;height:64px;object-fit:cover;border-radius:6px;border:1.5px solid #e2e8f0;">
        <button onclick="window._dvtRmExtra(${i})" style="position:absolute;top:-5px;right:-5px;width:16px;height:16px;border-radius:50%;background:#e53e3e;color:#fff;border:none;cursor:pointer;font-size:10px;line-height:16px;text-align:center;">×</button>`;
      extras.appendChild(d);
    });
  }
  window._dvtRmExtra = i => { extraFiles.splice(i, 1); renderExtras(); };

  // ── 类型/优先级 ───────────────────────────────────────────
  document.getElementById('dvt-types').addEventListener('click', e => {
    const b = e.target.closest('.dvt-tb'); if (!b) return;
    document.querySelectorAll('.dvt-tb').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); selType = b.dataset.t;
  });
  document.getElementById('dvt-priorities').addEventListener('click', e => {
    const b = e.target.closest('.dvt-pb'); if (!b) return;
    document.querySelectorAll('.dvt-pb').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); selPriority = b.dataset.p;
  });

  // ── 提交 ──────────────────────────────────────────────────
  submitBtn.addEventListener('click', async () => {
    const title    = document.getElementById('dvt-title').value.trim();
    const desc     = document.getElementById('dvt-desc').value.trim();
    const reporter = document.getElementById('dvt-reporter').value.trim();
    if (!title) { showToast('⚠️ 请填写标题'); return; }

    submitBtn.disabled = true;
    submitBtn.textContent = '提交中...';

    try {
      if (reporter) localStorage.setItem(LS_NAME_KEY, reporter);

      // 上传自动截图
      let screenshotUrl = null;
      if (shotBase64) {
        try {
          const r = await fetch(`${API}/bug/upload-screenshot`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ image: shotBase64 }),
          });
          const d = await r.json();
          if (d.url) screenshotUrl = d.url;
        } catch {}
      }

      // 上传手动图片
      const extraUrls = [];
      for (const f of extraFiles) {
        try {
          const fd = new FormData(); fd.append('image', f);
          const r = await fetch(UPLOAD_API, { method: 'POST', body: fd });
          const d = await r.json();
          if (d.url) extraUrls.push(d.url);
        } catch {}
      }

      // 提交
      const r = await fetch(`${API}/bug/add`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title, description: desc, type: selType, priority: selPriority,
          reporter: reporter || '匿名', env: envInfo,
          screenshotUrl, extraImages: extraUrls,
          status: 'new', createdAt: new Date().toISOString(),
        }),
      });
      const d = await r.json();
      if (!d.success) throw new Error(d.message || '提交失败');

      showToast('✅ 上报成功！');
      resetForm();
      close();
      updateBadge();
    } catch (err) {
      showToast('❌ ' + err.message);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = '🚀 提交上报';
    }
  });

  function resetForm() {
    shotBase64 = null; extraFiles = [];
    shotImg.style.display = 'none'; shotImg.src = '';
    shotPh.style.display = '';
    clearBtn.style.display = 'none';
    captureBtn.textContent = '📸 自动截图';
    extras.innerHTML = '';
    document.getElementById('dvt-title').value = '';
    document.getElementById('dvt-desc').value = '';
    document.querySelectorAll('.dvt-tb').forEach((b, i) => b.classList.toggle('active', i === 0));
    document.querySelectorAll('.dvt-pb').forEach((b, i) => b.classList.toggle('active', i === 0));
    selType = 'bug'; selPriority = 'high';
  }

  // ── Badge ─────────────────────────────────────────────────
  async function updateBadge() {
    try {
      const r = await fetch(`${API}/bug/count`);
      const d = await r.json();
      const badge = document.getElementById('dvt-badge');
      if (d.count > 0) {
        badge.textContent = d.count > 99 ? '99+' : d.count;
        badge.style.display = 'block';
      } else {
        badge.style.display = 'none';
      }
    } catch {}
  }

  setTimeout(updateBadge, 1500);

})();
