'use strict';

const app = document.querySelector('#app');
const root = '/api/v1';
const categories = {
  BUG: '软件问题', FEATURE_REQUEST: '功能需求或建议'
};
const statuses = { PENDING: '待处理', PROCESSING: '处理中', COMPLETED: '已完成', REJECTED: '不予处理' };
let renderId = 0;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

class ApiError extends Error {
  constructor(status, detail) {
    super(detail || ({
      400: '请检查输入内容是否符合要求。',
      401: '登录状态已失效，请重新登录。',
      403: '请求验证失败，请重试。',
      404: '页面或记录不可用。',
      409: '该操作与已有记录冲突。',
      413: '每个附件最多 2 MB，每条反馈最多 3 个附件。'
    })[status] || '服务暂时不可用，请稍后重试。');
    this.status = status;
  }
}

async function request(path, options) {
  const response = await fetch(root + path, options);
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new ApiError(response.status, error.detail);
  }
  return response.status === 204 ? null : response.json();
}

async function post(path, payload) {
  const { headerName, token } = await request('/auth/csrf', { cache: 'no-store' });
  const headers = { [headerName]: token };
  if (payload && !(payload instanceof URLSearchParams) && !(payload instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(payload);
  }
  return request(path, { method: 'POST', headers, body: payload });
}

function alertBox() {
  return '<p class="error" role="alert"></p>';
}

function onSubmit(selector, submit) {
  document.querySelector(selector).addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type=submit]');
    const alert = form.querySelector('[role=alert]');
    alert.textContent = '';
    button.disabled = true;
    try {
      const data = new FormData(form);
      await submit(Object.fromEntries(data), data);
    } catch (error) {
      alert.textContent = error instanceof ApiError ? error.message : '连接失败，请稍后重试。';
    } finally {
      button.disabled = false;
    }
  });
}

function navigate(hash) {
  if (location.hash === hash) {
    render();
  } else {
    location.hash = hash;
  }
}

function home() {
  app.innerHTML = `
    <section class="welcome">
      <h1>FeedbackDepot 问题驿站</h1>
      <p class="muted">选择你的身份，进入对应的页面。</p>
      <div class="role-grid">
        <a class="panel role-card" href="#user">
          <strong>我是用户</strong>
          <span>选择软件，反馈问题或提出建议。</span>
        </a>
        <a class="panel role-card" href="#admin">
          <strong>我是开发者</strong>
          <span>管理软件项目，查看和下载用户反馈。</span>
        </a>
      </div>
    </section>`;
}

async function directory(version) {
  const projects = await request('/public/projects');
  if (version !== renderId) return;
  app.innerHTML = `
    <section class="narrow">
      <h1>选择要反馈的软件</h1>
      <div class="panel">
        <label>搜索软件 <input type="search" id="project-search" placeholder="输入软件名称"></label>
        <ul class="directory" id="project-results"></ul>
        <p class="empty" id="directory-empty" role="status" hidden></p>
      </div>
    </section>`;

  const search = document.querySelector('#project-search');
  const result = document.querySelector('#project-results');
  const empty = document.querySelector('#directory-empty');
  function showMatches() {
    const term = search.value.trim().toLocaleLowerCase();
    const matches = projects.filter(project => project.name.toLocaleLowerCase().includes(term));
    result.innerHTML = matches.map(project => `
      <li><a href="#/feedback/${encodeURIComponent(project.slug)}">${escapeHtml(project.name)}</a></li>`).join('');
    empty.hidden = matches.length > 0;
    empty.textContent = projects.length ? '没有找到匹配的软件。' : '目前还没有可提交反馈的软件。';
  }
  search.addEventListener('input', showMatches);
  showMatches();
}

function categoryLabel(category) {
  return category === 'BUG' ? categories.BUG : categories.FEATURE_REQUEST;
}

function authForm(registering = false) {
  const action = registering ? '注册' : '登录';
  app.innerHTML = `
    <section class="panel narrow">
      <h1>开发者${action}</h1>
      <form id="account-form">
        <label>邮箱 <input name="email" type="email" autocomplete="username" maxlength="254" required></label>
        <label>密码 <input name="password" type="password" autocomplete="${registering ? 'new-password' : 'current-password'}"
          ${registering ? 'minlength="8"' : ''} maxlength="72" required></label>
        <div class="actions">
          <button type="submit">${action}</button>
          <button class="secondary" id="auth-mode" type="button">${registering ? '已有账号，去登录' : '创建账号'}</button>
        </div>
        ${alertBox()}
      </form>
    </section>`;
  document.querySelector('#auth-mode').onclick = () => authForm(!registering);
  onSubmit('#account-form', async fields => {
    if (registering) {
      await post('/auth/register', fields);
      authForm();
      document.querySelector('[name=email]').value = fields.email;
      const status = document.createElement('p');
      status.className = 'notice';
      status.setAttribute('role', 'status');
      status.textContent = '账号已创建，请登录。';
      document.querySelector('#account-form').before(status);
      document.querySelector('[name=password]').focus();
      return;
    }
    try {
      await post('/auth/login', new URLSearchParams(fields));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        throw new ApiError(401, '邮箱或密码错误。');
      }
      throw error;
    }
    if (location.hash.startsWith('#admin/')) {
      render();
    } else {
      navigate('#admin');
    }
  });
}

async function adminView(projects, projectId, page, version) {
  const project = projects.find(item => String(item.id) === projectId) || projects[0];
  const feedbacks = project ? await request(`/projects/${project.id}/feedbacks?page=${page}`) : null;
  if (version !== renderId) return;
  app.innerHTML = `
    <div class="row">
      <h1>开发者后台</h1>
      <form id="logout-form"><button type="submit" class="secondary">退出</button>${alertBox()}</form>
    </div>
    <div class="layout">
      <section class="panel">
        <h2>创建项目</h2>
        <form id="project-form">
          <label>软件名称 <input name="name" maxlength="120" required></label>
          <label>软件描述（选填）<textarea name="description" maxlength="500" rows="3"></textarea></label>
          <div class="actions"><button type="submit">创建项目</button></div>
          ${alertBox()}
        </form>
      </section>
      <section class="panel">
        <h2>用户反馈</h2>
        ${project ? `
          <label>当前项目 <select id="project-select">${projects.map(item =>
            `<option value="${item.id}" ${item.id === project.id ? 'selected' : ''}>${escapeHtml(item.name)}</option>`
          ).join('')}</select></label>
          <div class="actions">
            <a class="button" href="${root}/projects/${project.id}/feedbacks/export">下载反馈 CSV</a>
          </div>
          <label>供用户提交的分享链接 <input type="url" readonly value="${escapeHtml(new URL(project.feedbackUrl, location.origin).href)}"></label>
          <div class="project-head">${feedbacks.items.length ? feedbacks.items.map(item => `
            <article class="feedback">
              <a href="#admin/${project.id}/detail/${item.id}">${escapeHtml(item.title)}</a>
              <small>${categoryLabel(item.category)} · ${statuses[item.status]} · ${item.createdAt.slice(0, 10)}</small>
            </article>`).join('') : '<p class="empty">此页暂无反馈。</p>'}</div>
          <div class="actions">
            ${page > 0 ? `<a href="#admin/${project.id}/page/${page - 1}">上一页</a>` : ''}
            ${feedbacks.hasNext ? `<a href="#admin/${project.id}/page/${page + 1}">下一页</a>` : ''}
          </div>
        ` : '<p class="empty">创建项目后会生成专属反馈链接。</p>'}
      </section>
    </div>`;
  onSubmit('#project-form', async fields => {
    const created = await post('/projects', fields);
    navigate('#admin/' + created.id);
  });
  onSubmit('#logout-form', async () => {
    await post('/auth/logout');
    navigate('#admin');
  });
  document.querySelector('#project-select')?.addEventListener('change', event => navigate('#admin/' + event.target.value));
  document.querySelector('input[readonly]')?.addEventListener('focus', event => event.target.select());
}

async function detailView(projectId, feedbackId, version) {
  const item = await request(`/projects/${projectId}/feedbacks/${feedbackId}`);
  if (version !== renderId) return;
  app.innerHTML = `
    <p><a href="#admin/${projectId}">返回反馈列表</a></p>
    <section class="panel">
      <h1>${escapeHtml(item.title)}</h1>
      <p class="muted">${categoryLabel(item.category)} · ${statuses[item.status]}</p>
      ${item.content ? `<p class="wrap">${escapeHtml(item.content)}</p>` : ''}
      <p class="muted wrap">反馈编号 ${escapeHtml(item.receiptId)}</p>
      ${item.contactEmail ? `<p class="wrap">联系邮箱 ${escapeHtml(item.contactEmail)}</p>` : ''}
      ${item.attachments?.length ? `
        <h2>附件</h2>
        <ul class="directory">${item.attachments.map(file => `
          <li><a href="${root}/projects/${projectId}/feedbacks/${feedbackId}/attachments/${file.id}">
            ${escapeHtml(file.fileName)}</a></li>`).join('')}</ul>` : ''}
    </section>`;
}

async function feedbackForm(slug, version) {
  const project = await request('/public/projects/' + slug);
  if (version !== renderId) return;
  app.innerHTML = `
    <div class="narrow">
      <p><a href="#user">选择其他软件</a></p>
      <h1>向 ${escapeHtml(project.name)} 提交反馈</h1>
      ${project.description ? `<p class="muted wrap">${escapeHtml(project.description)}</p>` : ''}
      <section class="panel">
        <form id="feedback-form">
          <label>反馈类型 <select name="category" required>
            <option value="">请选择</option>
            ${Object.entries(categories).map(([key, name]) => `<option value="${key}">${name}</option>`).join('')}
          </select></label>
          <label>反馈标题 <input name="title" maxlength="120" required></label>
          <label>详细说明 <textarea name="content" maxlength="5000" rows="5"></textarea></label>
          <label>图片或日志附件 <input name="attachments" type="file" multiple accept=".png,.jpg,.jpeg,.log,.txt" aria-describedby="file-help"></label>
          <p id="file-help" class="muted">说明和附件至少提供一项。附件最多 3 个，每个不超过 2 MB。支持 PNG、JPEG 图片和 UTF-8 编码的 LOG、TXT。</p>
          <label>联系邮箱（选填）<input name="contactEmail" type="email" maxlength="254" autocomplete="email"></label>
          <p class="notice">反馈文本后续可能用于 AI 分析。提交前请从说明、截图和日志中移除密码等敏感信息。</p>
          <div class="actions">
            <button type="submit">提交反馈</button>
            <button id="cancel-feedback" class="secondary" type="button">取消</button>
          </div>
          ${alertBox()}
        </form>
      </section>
    </div>`;
  const cancel = document.querySelector('#cancel-feedback');
  cancel.addEventListener('click', () => navigate('#user'));
  onSubmit('#feedback-form', async (fields, data) => {
    const files = data.getAll('attachments').filter(file => file.name);
    if (!fields.title.trim() || (!fields.content.trim() && files.length === 0)) {
      throw new ApiError(400, '请填写标题，并提供详细说明或附件。');
    }
    if (files.length > 3 || files.some(file => file.size > 2 * 1024 * 1024)) {
      throw new ApiError(413);
    }
    if (files.length === 0) data.delete('attachments');
    cancel.disabled = true;
    const receipt = await post('/public/projects/' + slug + '/feedbacks', data)
      .finally(() => { cancel.disabled = false; });
    if (version !== renderId) return;
    app.innerHTML = `
      <section class="panel narrow">
        <h1 tabindex="-1">反馈已提交</h1>
        <p class="wrap">反馈编号 ${escapeHtml(receipt.receiptId)}</p>
        <button class="secondary" id="new-feedback">再提交一条</button>
      </section>`;
    app.querySelector('h1').focus();
    document.querySelector('#new-feedback').onclick = render;
  });
}

async function render() {
  const version = ++renderId;
  const [section, id, view, value] = location.hash.replace(/^#\/?/, '').split('/');
  app.innerHTML = '<p role="status">正在加载…</p>';

  try {
    if (!section) {
      home();
    } else if (section === 'user') {
      await directory(version);
    } else if (section === 'feedback') {
      await feedbackForm(encodeURIComponent(id || 'missing'), version);
    } else if (section === 'admin' && view === 'detail' && /^\d+$/.test(id) && /^\d+$/.test(value)) {
      await detailView(id, value, version);
    } else if (section === 'admin') {
      const projects = await request('/projects');
      if (version !== renderId) return;
      const page = view === 'page' && /^\d{1,9}$/.test(value) ? Number(value) : 0;
      await adminView(projects, id, page, version);
    } else {
      home();
    }
  } catch (error) {
    if (version !== renderId) return;
    if (section === 'admin' && error instanceof ApiError && error.status === 401) {
      authForm();
      return;
    }
    app.innerHTML = `<section class="panel narrow">
      <h1>暂时无法打开页面</h1>
      <p>${escapeHtml(error instanceof ApiError ? error.message : '连接失败，请稍后刷新。')}</p>
      <a href="/">返回首页</a>
    </section>`;
  }
}

window.addEventListener('hashchange', render);
render();
