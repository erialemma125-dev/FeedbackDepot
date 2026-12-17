'use strict';

const app = document.querySelector('#app');
const root = '/api/v1';
const categories = {
  BUG: '软件问题', FEATURE_REQUEST: '功能需求或建议'
};
const statuses = { PENDING: '待处理', PROCESSING: '处理中', COMPLETED: '已完成', REJECTED: '不予处理' };
const releaseChannels = { STABLE: '正式版', BETA: '测试版', OTHER: '其他' };
const releaseFields = {
  softwareVersion: ['软件版本', 64],
  systemEnvironment: ['系统环境', 200],
  reproductionSteps: ['复现步骤', 2000]
};
let renderId = 0;
let joinedGroupRoute;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

class ApiError extends Error {
  constructor(status, detail, fieldErrors = [], code) {
    super(detail || ({
      400: '请检查输入内容是否符合要求。',
      401: '登录状态已失效，请重新登录。',
      403: '请求验证失败，请重试。',
      404: '页面或记录不可用。',
      409: '该操作与已有记录冲突。',
      413: '每个附件最多 2 MB，每条反馈最多 3 个附件。'
    })[status] || '服务暂时不可用，请稍后重试。');
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.code = code;
  }
}

async function request(path, options) {
  const response = await fetch(root + path, options);
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new ApiError(response.status, error.detail, error.fieldErrors, error.code);
  }
  return response.status === 204 ? null : response.json();
}

async function write(path, method, payload) {
  const { headerName, token } = await request('/auth/csrf', { cache: 'no-store' });
  const headers = { [headerName]: token };
  if (payload && !(payload instanceof URLSearchParams) && !(payload instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(payload);
  }
  return request(path, { method, headers, body: payload });
}

function post(path, payload) {
  return write(path, 'POST', payload);
}

function alertBox() {
  return '<p class="error" role="alert"></p>';
}

function onSubmit(selector, submit) {
  document.querySelector(selector).addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type=submit]');
    const alert = form.querySelector('p.error[role=alert]');
    alert.textContent = '';
    button.disabled = true;
    try {
      const data = new FormData(form);
      await submit(Object.fromEntries(data), data);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'FEEDBACK_ALREADY_GROUPED' && form.isConnected) {
        const hash = location.hash;
        await render();
        if (location.hash === hash) {
          const notice = document.createElement('p');
          notice.setAttribute('role', 'alert');
          notice.className = 'notice';
          notice.textContent = '反馈的归组已变化，页面已刷新。';
          (app.querySelector('.admin-drawer-content') || app).prepend(notice);
        }
        return;
      }
      const field = error instanceof ApiError && error.fieldErrors.find(name =>
        Object.hasOwn(releaseFields, name) || name === 'releaseChannel');
      alert.textContent = field ? '请检查' + (releaseFields[field]?.[0] || '发布渠道') + '。'
        : error instanceof ApiError ? error.message : '连接失败，请稍后重试。';
      if (field) {
        const input = form.elements[field];
        const details = input?.closest('details');
        if (details) details.open = true;
        input?.focus();
      }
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

function authForm(registering = false, email = '', message = '') {
  const action = registering ? '注册' : '登录';
  app.innerHTML = `
    <section class="admin-auth" aria-labelledby="auth-title">
      <div class="admin-card">
        <div class="admin-tags"><span class="admin-badge admin-badge-neutral">开发者后台</span></div>
        <h1 id="auth-title">开发者${action}</h1>
        ${message ? `<p class="admin-success" role="status">${escapeHtml(message)}</p>` : ''}
        <form id="account-form" class="admin-form">
          <label>邮箱 <input name="email" type="email" autocomplete="username" maxlength="254" placeholder="name@example.com"
            value="${escapeHtml(email)}" required></label>
          <label for="account-password">密码</label>
          <div class="admin-password">
            <input id="account-password" name="password" type="password" autocomplete="${registering ? 'new-password' : 'current-password'}"
              ${registering ? 'minlength="8" aria-describedby="password-hint"' : ''} maxlength="72" required>
            <button class="admin-quiet" id="password-visibility" type="button" aria-controls="account-password">显示密码</button>
          </div>
          ${registering ? '<p class="admin-form-hint" id="password-hint">至少 8 个字符。</p>' : ''}
          ${alertBox()}
          <button type="submit">${action}</button>
        </form>
        <div class="admin-auth-switch">
          <button class="admin-quiet" id="auth-mode" type="button">${registering ? '已有账号，去登录' : '创建账号'}</button>
        </div>
      </div>
    </section>`;
  const form = app.querySelector('#account-form');
  const password = form.elements.password;
  const mode = app.querySelector('#auth-mode');
  const visibility = app.querySelector('#password-visibility');
  visibility.onclick = () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    visibility.textContent = show ? '隐藏密码' : '显示密码';
  };
  mode.onclick = () => {
    authForm(!registering, form.elements.email.value);
    app.querySelector('#account-form input').focus();
  };
  onSubmit('#account-form', async fields => {
    mode.disabled = true;
    try {
      if (registering) {
        await post('/auth/register', fields);
        if (form.isConnected) {
          authForm(false, fields.email, '账号已创建，请登录。');
          app.querySelector('#account-password').focus();
        }
        return;
      }
      await post('/auth/login', new URLSearchParams(fields));
    } catch (error) {
      if (!registering && error instanceof ApiError && error.status === 401) {
        throw new ApiError(401, '邮箱或密码错误。');
      }
      throw error;
    } finally {
      mode.disabled = false;
    }
    if (!form.isConnected) return;
    if (location.hash.startsWith('#admin/')) {
      render();
    } else {
      navigate('#admin');
    }
  });
}

function channelOptions(selected = '') {
  return '<option value="">未提供</option>' + Object.entries(releaseChannels).map(([key, label]) =>
    `<option value="${key}" ${key === selected ? 'selected' : ''}>${label}</option>`).join('');
}

function filterFrom(params) {
  const mode = params.get('versionMode');
  const version = (params.get('version') || '').trim();
  if (mode === 'exact' && version && [...version].length <= 64) {
    return new URLSearchParams({ versionMode: mode, version });
  }
  return new URLSearchParams(mode === 'missing' ? { versionMode: mode } : {});
}

function listRoute(projectId, page, filter) {
  return `#admin/${projectId}/page/${page}${filter.size ? '?' + filter : ''}`;
}

function detailRoute(projectId, feedbackId, page, filter) {
  const source = new URLSearchParams(filter);
  source.set('page', page);
  return `#admin/${projectId}/detail/${feedbackId}?${source}`;
}

function groupListRoute(projectId, page = 0) {
  const query = new URLSearchParams();
  if (page) query.set('page', page);
  return `#admin/${projectId}/groups${query.size ? '?' + query : ''}`;
}

function groupRoute(projectId, groupId, source = new URLSearchParams()) {
  return `#admin/${projectId}/groups/${groupId}${source.size ? '?' + source : ''}`;
}

function inboxSource(params) {
  const source = filterFrom(params);
  const page = pageNumber(params.get('page'));
  if (page) source.set('page', page);
  return source;
}

function groupApi(projectId) {
  return `/projects/${projectId}/issue-groups`;
}

function memberApi(projectId, groupId, feedbackId) {
  return `${groupApi(projectId)}/${groupId}/members/${feedbackId}`;
}

function pageNumber(value) {
  return /^\d{1,9}$/.test(value) ? Number(value) : 0;
}

function versionOptions(versions, filter) {
  const selected = filter.get('version');
  const available = selected && !versions.includes(selected) ? [selected, ...versions] : versions;
  return `
    <option value="all">全部版本</option>
    <option value="missing" ${filter.get('versionMode') === 'missing' ? 'selected' : ''}>未提供版本</option>
    ${available.map(value => `<option value="exact:${escapeHtml(value)}" ${value === selected ? 'selected' : ''}>
      ${escapeHtml(value)}</option>`).join('')}`;
}

function configureShareLink(project) {
  const form = app.querySelector('#share-form');
  const link = form.querySelector('#share-link');
  const status = form.querySelector('#share-status');
  const softwareVersion = form.elements.softwareVersion;
  function updateLink() {
    const version = softwareVersion.value.trim();
    softwareVersion.setCustomValidity([...version].length > 64 ? '软件版本最多 64 个字符。' : '');
    if (!softwareVersion.validity.valid) {
      link.value = '';
      return;
    }
    const params = new URLSearchParams();
    if (version) params.set('version', version);
    if (form.elements.releaseChannel.value) params.set('channel', form.elements.releaseChannel.value);
    const url = new URL(project.feedbackUrl, location.origin);
    if (params.size) url.hash += '?' + params;
    link.value = url.href;
  }
  link.addEventListener('focus', () => link.select());
  form.addEventListener('input', event => {
    if (event.target === link) return;
    status.textContent = '';
    updateLink();
  });
  onSubmit('#share-form', async () => {
    updateLink();
    if (!link.value) {
      softwareVersion.reportValidity();
      return;
    }
    await copyField(link, status, '分享链接已复制。');
  });
}

async function copyField(field, status, message) {
  try {
    await navigator.clipboard.writeText(field.value);
    status.textContent = message;
  } catch {
    field.focus();
    field.select();
    status.textContent = '文本已选中，请手动复制。';
  }
}


function adminShell(project, section, content, projects = [], source = new URLSearchParams()) {
  const inbox = project ? listRoute(project.id, pageNumber(source.get('page')), filterFrom(source)) : '#admin';
  app.innerHTML = `
    <div class="admin-workspace">
      <aside class="admin-sidebar">
        <a class="brand" href="/">FeedbackDepot</a>
        ${project ? `<div class="admin-project">
          <span class="feedback-project-icon" aria-hidden="true">${escapeHtml([...project.name.trim()][0] || 'F')}</span>
          ${projects.length > 1 ? `<select id="project-select" aria-label="当前项目">${projects.map(item =>
            `<option value="${item.id}" ${item.id === project.id ? 'selected' : ''}>${escapeHtml(item.name)}</option>`
          ).join('')}</select>` : `<strong>${escapeHtml(project.name)}</strong>`}
        </div>` : ''}
        <div class="admin-nav" role="navigation" aria-label="后台导航">
          <a href="${escapeHtml(inbox)}" ${section === 'inbox' ? 'aria-current="page"' : ''}>反馈收件箱</a>
          ${project ? `<a href="${groupListRoute(project.id)}" ${section === 'groups' ? 'aria-current="page"' : ''}>问题组</a>` : ''}
        </div>
        <div class="admin-sidebar-actions">
          <button data-open-project class="admin-quiet" type="button">项目管理</button>
          <form id="logout-form"><button class="admin-quiet" type="submit">退出</button>${alertBox()}</form>
        </div>
      </aside>
      <div class="admin-main">${content}</div>
      <dialog class="admin-dialog" aria-labelledby="project-dialog-title" id="project-dialog">
        <div class="admin-heading">
          <h2 id="project-dialog-title">项目管理</h2>
          ${closeDialogButton()}
        </div>
        ${projects.length ? `<ul class="admin-project-list">${projects.map(item => `
          <li class="admin-project-entry">
            <div><strong>${escapeHtml(item.name)}</strong>
              ${item.description ? `<small class="wrap">${escapeHtml(item.description)}</small>` : ''}
            </div>
            ${item.id === project?.id ? '<span class="admin-badge">当前项目</span>' : `<a class="button secondary"
              href="#admin/${item.id}" aria-label="打开项目 ${escapeHtml(item.name)}">打开项目</a>`}
          </li>`).join('')}</ul>` : ''}
        <details class="admin-project-create" ${projects.length ? '' : 'open'}>
          <summary>创建项目</summary>
          <form id="project-form" class="admin-form">
            <label>软件名称 <input name="name" maxlength="120" required></label>
            <label>软件描述（选填）<textarea name="description" maxlength="500" rows="3"></textarea></label>
            ${alertBox()}
            <div class="admin-actions"><button type="submit">创建项目</button></div>
          </form>
        </details>
      </dialog>
    </div>`;
  const projectDialog = app.querySelector('#project-dialog');
  app.querySelectorAll('[data-open-project]').forEach(button => {
    button.onclick = () => projectDialog.showModal();
  });
  onSubmit('#project-form', async fields => {
    const created = await post('/projects', fields);
    navigate('#admin/' + created.id);
  });
  onSubmit('#logout-form', async () => {
    await post('/auth/logout');
    navigate('#admin');
  });
  app.querySelector('#project-select')?.addEventListener('change', event => navigate('#admin/' + event.target.value));
}

function closeDialogButton(label = '关闭') {
  return `<form method="dialog"><button class="admin-quiet" type="submit">${label}</button></form>`;
}

function statusBadge(status) {
  return `<span class="admin-badge${status === 'PENDING' ? ' admin-badge-pending' : ''}">${statuses[status] || '未知状态'}</span>`;
}

function groupCards(groups, projectId, source) {
  return groups.map(group => `
    <a class="admin-group-card" href="${escapeHtml(groupRoute(projectId, group.id, source))}">
      <strong>${escapeHtml(group.title)}</strong>
      <small>${group.feedbackCount} 条反馈 · ${escapeHtml(versionSummary(group.affectedVersions))}</small>
    </a>`).join('');
}

async function adminView(projects, projectId, page, filter, version, selectedId = null) {
  const project = projects.find(item => String(item.id) === projectId) || projects[0];
  if (project && projectId && String(project.id) !== projectId) {
    page = 0;
    filter = new URLSearchParams();
  }
  const query = new URLSearchParams(filter);
  query.set('page', page);
  const [feedbacks, versionList, groups] = project ? await Promise.all([
    request(`/projects/${project.id}/feedbacks?${query}`),
    request(`/projects/${project.id}/feedbacks/versions`),
    request(`${groupApi(project.id)}?size=3`)
  ]) : [null, null, null];
  if (version !== renderId) return;
  const source = inboxSource(query);
  adminShell(project, 'inbox', `
    <div class="admin-heading">
      <h1>反馈收件箱</h1>
      ${project ? `<div class="admin-actions">
        <a class="button secondary" href="${root}/projects/${project.id}/feedbacks/export" aria-label="下载全部反馈 CSV">下载 CSV</a>
        <button id="open-share" type="button">分享反馈链接</button>
      </div>` : ''}
    </div>
    ${project ? `
      <div class="admin-filter">
        <label for="version-filter">软件版本</label>
        <select id="version-filter">${versionOptions(versionList.versions, filter)}</select>
        ${filter.size ? `<a href="${listRoute(project.id, 0, new URLSearchParams())}">清除筛选</a>` : ''}
        <span>本页 ${feedbacks.items.length} 条反馈</span>
      </div>
      <div class="admin-inbox-grid">
        <div>
          ${feedbacks.items.length ? `<table class="admin-table">
            <thead><tr><th scope="col">反馈标题</th><th scope="col">版本</th><th scope="col">状态</th><th scope="col">提交时间</th></tr></thead>
            <tbody>${feedbacks.items.map(item => `
              <tr${String(item.id) === selectedId ? ' class="admin-selected"' : ''}>
                <td><a href="${escapeHtml(detailRoute(project.id, item.id, page, filter))}">${escapeHtml(item.title)}</a>
                  <small>${categoryLabel(item.category)}</small></td>
                <td>${escapeHtml(item.softwareVersion || '未提供')}</td>
                <td>${statusBadge(item.status)}</td>
                <td><time datetime="${escapeHtml(item.createdAt)}">${escapeHtml(item.createdAt.slice(5, 16).replace('T', ' '))}</time></td>
              </tr>`).join('')}</tbody>
          </table>` : '<p class="empty">此页暂无反馈。</p>'}
          <div class="admin-actions admin-pagination">
            ${page > 0 ? `<a href="${escapeHtml(listRoute(project.id, page - 1, filter))}">上一页</a>` : ''}
            ${feedbacks.hasNext ? `<a href="${escapeHtml(listRoute(project.id, page + 1, filter))}">下一页</a>` : ''}
          </div>
        </div>
        <aside class="admin-group-preview" aria-labelledby="inbox-groups-title">
          <h2 id="inbox-groups-title"><a href="${groupListRoute(project.id)}">问题组</a></h2>
          ${groups.items.length ? groupCards(groups.items, project.id, source) : '<p class="muted">暂无问题组</p>'}
        </aside>
      </div>
      <dialog class="admin-dialog" id="share-dialog" aria-labelledby="share-title">
        <div class="admin-heading"><h2 id="share-title">分享反馈链接</h2>${closeDialogButton()}</div>
        <p class="admin-dialog-context wrap">${escapeHtml(project.name)}</p>
        <form id="share-form" class="admin-form">
          <div class="admin-form-columns">
            <label>预填软件版本（选填） <input name="softwareVersion" placeholder="例如 1.8.2"></label>
            <label>预填发布渠道（选填） <select name="releaseChannel">${channelOptions()}</select></label>
          </div>
          <label>用户提交链接 <textarea id="share-link" rows="2" readonly spellcheck="false">${escapeHtml(new URL(project.feedbackUrl, location.origin).href)}</textarea></label>
          ${alertBox()}
          <div class="admin-actions admin-status-actions">
            <p id="share-status" role="status"></p>
            <button type="submit">复制链接</button>
          </div>
        </form>
      </dialog>` : `<section class="admin-card admin-empty-project">
        <h2>创建你的第一个项目</h2>
        <p class="muted">创建项目后即可分享专属反馈链接。</p>
        <button data-open-project type="button">创建项目</button>
      </section>`}`, projects, source);
  if (!project) return;
  app.querySelector('#open-share').onclick = () => app.querySelector('#share-dialog').showModal();
  configureShareLink(project);
  app.querySelector('#version-filter').addEventListener('change', event => {
    const selected = event.target.value;
    const params = selected.startsWith('exact:')
      ? new URLSearchParams({ versionMode: 'exact', version: selected.slice('exact:'.length) })
      : filterFrom(new URLSearchParams({ versionMode: selected }));
    navigate(listRoute(project.id, 0, params));
  });
}


async function detailView(projectId, feedbackId, params, version) {
  const [item, projects] = await Promise.all([
    request(`/projects/${projectId}/feedbacks/${feedbackId}`), request('/projects')
  ]);
  if (version !== renderId) return;
  const source = inboxSource(params);
  const page = pageNumber(source.get('page'));
  const fromGroup = params.get('group');
  const groupContext = fromGroup === String(item.issueGroupId);
  const back = groupContext ? groupRoute(projectId, fromGroup, source) : listRoute(projectId, page, filterFrom(source));
  const files = item.attachments ?? [];
  if (groupContext) {
    await groupDetailView(projectId, fromGroup, source, version);
  } else {
    await adminView(projects, projectId, page, filterFrom(source), version, feedbackId);
  }
  if (version !== renderId) return;
  app.querySelector('.admin-workspace').insertAdjacentHTML('beforeend', `
    <dialog class="admin-dialog admin-drawer" id="feedback-drawer" aria-labelledby="detail-title">
      <div class="admin-drawer-content">
        <div class="admin-heading">
          <span class="admin-eyebrow">反馈详情</span>
          <a class="admin-close" href="${escapeHtml(back)}"
            aria-label="${groupContext ? '返回问题组' : '返回反馈列表'}">关闭</a>
        </div>
        <h1 id="detail-title" tabindex="-1" autofocus>${escapeHtml(item.title)}</h1>
        <div class="admin-tags">
          ${statusBadge(item.status)}
          <span class="admin-badge">${escapeHtml(item.softwareVersion || '未提供版本')}</span>
          ${item.releaseChannel ? `<span class="admin-badge admin-badge-neutral">${releaseChannels[item.releaseChannel]}</span>` : ''}
        </div>
        <section class="admin-detail-section">
          <h2>问题描述</h2>
          <p class="wrap">${escapeHtml(item.content || '未提供文字说明。')}</p>
          <dl class="admin-metadata">
            <dt>反馈类型</dt><dd>${categoryLabel(item.category)}</dd>
            ${item.systemEnvironment ? `<dt>系统环境</dt><dd class="wrap">${escapeHtml(item.systemEnvironment)}</dd>` : ''}
            ${item.reproductionSteps ? `<dt>复现步骤</dt><dd class="wrap">${escapeHtml(item.reproductionSteps)}</dd>` : ''}
          </dl>
        </section>
        ${files.length ? `<section class="admin-detail-section">
          <h2>附件 · ${files.length} 个</h2>
          <ul class="admin-file-list">${files.map(file => `
            <li class="admin-file">
              <span><strong>${escapeHtml(file.fileName)}</strong>
                <small>${attachmentKind(file.fileName).label} · ${attachmentSize(file.byteSize)}</small></span>
              <button class="admin-quiet" type="button" data-preview-file="${file.id}"
                aria-label="查看 ${escapeHtml(file.fileName)}">查看</button>
            </li>`).join('')}</ul>
        </section>` : ''}
        <dl class="admin-detail-section admin-metadata">
          <dt>反馈编号</dt><dd>${escapeHtml(item.receiptId)}</dd>
          <dt>提交时间</dt><dd><time datetime="${escapeHtml(item.createdAt)}">${escapeHtml(item.createdAt.slice(0, 16).replace('T', ' '))}</time></dd>
          ${item.contactEmail ? `<dt>联系邮箱</dt><dd>${escapeHtml(item.contactEmail)}</dd>` : ''}
        </dl>
      </div>
      <div class="admin-drawer-footer">
        ${item.issueGroupId != null ? `
          <div class="admin-actions">
            <a class="button" href="${escapeHtml(groupRoute(projectId, item.issueGroupId, source))}">查看所属问题组</a>
            <button type="button" class="secondary" data-remove-member="${item.id}"
              data-feedback-title="${escapeHtml(item.title)}">移出问题组</button>
          </div>` : `<div class="admin-actions">
          <button type="button" class="secondary" id="open-new-group">创建问题组</button>
          <button type="button" id="open-join-group">加入问题组</button>
        </div>`}
      </div>
    </dialog>
    ${files.length ? `<dialog class="admin-dialog admin-attachment-dialog" aria-labelledby="attachment-preview-title" id="attachment-preview-dialog">
      <div class="admin-heading">
        <h2 id="attachment-preview-title"></h2>
        ${closeDialogButton()}
      </div>
      <p class="muted" id="attachment-preview-meta"></p>
      <div id="attachment-preview-body"></div>
      <div class="admin-actions">
        <a class="button secondary" id="download-attachment">下载原文件</a>
        ${closeDialogButton('返回反馈')}
      </div>
    </dialog>` : ''}
    ${item.issueGroupId == null ? `
      <dialog class="admin-dialog" id="join-group-dialog" aria-labelledby="join-group-title">
        <div class="admin-heading"><h2 id="join-group-title">加入问题组</h2>${closeDialogButton('取消')}</div>
        <p class="muted wrap">${escapeHtml(item.title)}</p>
        <form id="join-group-form">
          <fieldset class="admin-join-fields">
            <legend class="attachment-status">选择问题组</legend>
            <div id="join-group-options"></div>
            <div class="admin-actions" id="join-group-pages"></div>
          </fieldset>
          <p id="join-group-status" role="status"></p>
          ${alertBox()}
          <div class="admin-actions">
            <button type="submit" id="confirm-join-group" hidden>加入此组</button>
          </div>
        </form>
      </dialog>
      <dialog class="admin-dialog" id="new-group-dialog" aria-labelledby="new-group-title">
        <div class="admin-heading"><h2 id="new-group-title">创建问题组</h2>${closeDialogButton('取消')}</div>
        <p class="admin-dialog-context wrap">将「${escapeHtml(item.title)}」作为第一条原始反馈加入。</p>
        <form id="new-issue-group" class="admin-form">
          ${groupFields(item.title)}
          ${alertBox()}
          <div class="admin-actions"><button type="submit">创建并加入</button></div>
        </form>
      </dialog>` : removeGroupDialog('remove-feedback-dialog')}`);
  const drawer = app.querySelector('#feedback-drawer');
  drawer.addEventListener('cancel', event => {
    event.preventDefault();
    navigate(back);
  });
  drawer.showModal();
  if (files.length) bindAttachmentPreview(drawer, projectId, feedbackId, files);
  if (item.issueGroupId != null) {
    bindGroupRemoval('remove-feedback-dialog', drawer, projectId, item.issueGroupId, version);
    return;
  }
  bindJoinGroup(projectId, feedbackId, source, version);
  if (params.get('join') === '1') app.querySelector('#open-join-group').click();
  app.querySelector('#open-new-group').onclick = () => app.querySelector('#new-group-dialog').showModal();
  onSubmit('#new-issue-group', async fields => {
    const created = await post(groupApi(projectId), { ...fields, feedbackId: item.id });
    if (version === renderId) {
      joinedGroupRoute = groupRoute(projectId, created.id, source);
      navigate(joinedGroupRoute);
    }
  });
}

function attachmentKind(name) {
  const extension = name.split('.').pop().toLowerCase();
  if (extension === 'png') return { label: 'PNG 图片', imageType: 'image/png' };
  if (extension === 'jpg' || extension === 'jpeg') return { label: 'JPEG 图片', imageType: 'image/jpeg' };
  if (extension === 'log' || extension === 'txt') return { label: extension === 'log' ? 'UTF-8 日志' : 'UTF-8 文本', text: true };
  return { label: '原始附件' };
}

function bindAttachmentPreview(drawer, projectId, feedbackId, files) {
  const dialog = app.querySelector('#attachment-preview-dialog');
  const body = dialog.querySelector('#attachment-preview-body');
  const title = dialog.querySelector('h2');
  const meta = dialog.querySelector('#attachment-preview-meta');
  let pending;
  dialog.addEventListener('close', () => {
    pending?.abort();
    body.replaceChildren();
  });
  drawer.querySelectorAll('[data-preview-file]').forEach(button => {
    button.onclick = async () => {
      const file = files.find(item => String(item.id) === button.dataset.previewFile);
      const path = `${root}/projects/${projectId}/feedbacks/${feedbackId}/attachments/${file.id}`;
      const kind = attachmentKind(file.fileName);
      const controller = new AbortController();
      pending = controller;
      title.textContent = file.fileName;
      meta.textContent = `原始附件 · ${kind.label} · ${attachmentSize(file.byteSize)}`;
      dialog.querySelector('#download-attachment').href = path;
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      status.textContent = '正在读取附件…';
      body.replaceChildren(status);
      dialog.showModal();
      try {
        if (!kind.text && !kind.imageType) throw new Error('Preview unavailable');
        const response = await fetch(path, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('Attachment unavailable');
        const bytes = await response.arrayBuffer();
        let preview;
        if (kind.text) {
          preview = document.createElement('pre');
          preview.textContent = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
          preview.tabIndex = 0;
          preview.setAttribute('aria-label', '附件文本');
        } else {
          preview = document.createElement('img');
          preview.alt = file.fileName;
          const url = URL.createObjectURL(new Blob([bytes], { type: kind.imageType }));
          try {
            preview.src = url;
            await preview.decode();
          } finally {
            URL.revokeObjectURL(url);
          }
        }
        if (!controller.signal.aborted && dialog.open) body.replaceChildren(preview);
      } catch {
        if (!controller.signal.aborted && dialog.open) status.textContent = '无法预览此附件，可尝试下载原文件。';
      }
    };
  });
}

function bindJoinGroup(projectId, feedbackId, source, version) {
  const dialog = app.querySelector('#join-group-dialog');
  const fields = dialog.querySelector('fieldset');
  const options = dialog.querySelector('#join-group-options');
  const pages = dialog.querySelector('#join-group-pages');
  const status = dialog.querySelector('#join-group-status');
  const submit = dialog.querySelector('#confirm-join-group');

  async function loadGroups(page) {
    fields.disabled = true;
    submit.hidden = true;
    status.textContent = '正在加载问题组…';
    try {
      const groups = await request(`${groupApi(projectId)}?page=${page}`);
      options.innerHTML = groups.items.map((group, index) => `
        <label class="admin-join-option">
          <input type="radio" name="groupId" value="${group.id}" ${index === 0 ? 'checked' : ''} required>
          <span><strong>${escapeHtml(group.title)}</strong>
          <small>${group.feedbackCount} 条反馈 · 涉及版本 ${escapeHtml(versionSummary(group.affectedVersions))}</small></span>
        </label>`).join('');
      pages.innerHTML = `
        ${page > 0 ? `<button class="secondary" type="button" data-group-page="${page - 1}">上一页</button>` : ''}
        ${groups.hasNext ? `<button class="secondary" type="button" data-group-page="${page + 1}">下一页</button>` : ''}`;
      submit.hidden = groups.items.length === 0;
      status.textContent = groups.items.length ? '' : '此页暂无问题组。可返回反馈创建。';
    } catch (error) {
      options.replaceChildren();
      pages.replaceChildren();
      status.textContent = error instanceof ApiError ? error.message : '问题组加载失败，请关闭后重试。';
    } finally {
      fields.disabled = false;
    }
  }
  pages.onclick = event => {
    const button = event.target.closest('[data-group-page]');
    if (button) loadGroups(Number(button.dataset.groupPage));
  };
  app.querySelector('#open-join-group').onclick = () => {
    if (fields.disabled) return;
    dialog.querySelector('p.error').textContent = '';
    dialog.showModal();
    loadGroups(0);
  };
  onSubmit('#join-group-form', async ({ groupId }) => {
    if (!groupId) return;
    fields.disabled = true;
    try {
      await write(memberApi(projectId, groupId, feedbackId), 'PUT');
      if (version === renderId) {
        joinedGroupRoute = groupRoute(projectId, groupId, source);
        navigate(joinedGroupRoute);
      }
    } finally {
      fields.disabled = false;
    }
  });
}

function groupFields(title, notes = '') {
  return `
    <label>问题组标题 <input name="title" value="${escapeHtml(title)}" required></label>
    <label>排查备注（选填） <textarea name="triageNotes" rows="4">${escapeHtml(notes)}</textarea></label>`;
}

function removeGroupDialog(id) {
  return `<dialog class="admin-dialog" id="${id}" aria-labelledby="${id}-title">
    <div class="admin-heading"><h2 id="${id}-title">移出问题组</h2>${closeDialogButton('取消')}</div>
    <p class="admin-dialog-context wrap" data-member-title></p>
    <p>移出后，原始反馈及其附件仍可在反馈收件箱查看。</p>
    <form id="${id}-form" class="admin-form">
      ${alertBox()}
      <div class="admin-actions"><button type="submit" class="admin-destructive">确认移出</button></div>
    </form>
  </dialog>`;
}

function bindGroupRemoval(id, container, projectId, groupId, version) {
  const dialog = app.querySelector('#' + id);
  let memberId;
  container.querySelectorAll('[data-remove-member]').forEach(button => {
    button.onclick = () => {
      memberId = button.dataset.removeMember;
      dialog.querySelector('[data-member-title]').textContent = button.dataset.feedbackTitle;
      dialog.querySelector('.error').textContent = '';
      dialog.showModal();
    };
  });
  onSubmit('#' + id + '-form', async () => {
    await write(memberApi(projectId, groupId, memberId), 'DELETE');
    await refreshAdminWithStatus(version, '已移出问题组。');
  });
}

async function refreshAdminWithStatus(version, message) {
  if (version !== renderId) return;
  await render();
  if (renderId !== version + 1) return;
  const heading = app.querySelector('.admin-drawer-content .admin-heading')
    || app.querySelector('.admin-main > .admin-heading');
  const status = document.createElement('p');
  status.className = 'admin-success';
  status.setAttribute('role', 'status');
  status.textContent = message;
  heading?.after(status);
}

function versionSummary(versions) {
  return versions.length ? versions.join('、') : '未提供版本';
}


async function groupListView(projectId, params, version) {
  const feedbackId = params.get('feedbackId');
  if (/^\d+$/.test(feedbackId)) {
    history.replaceState(null, '', detailRoute(projectId, feedbackId, 0, new URLSearchParams({ join: '1' })));
    return render();
  }
  const page = pageNumber(params.get('page'));
  const [groups, projects] = await Promise.all([
    request(`${groupApi(projectId)}?page=${page}`), request('/projects')
  ]);
  if (version !== renderId) return;
  const project = projects.find(item => String(item.id) === projectId);
  adminShell(project, 'groups', `
    <div class="admin-heading"><h1>问题组</h1></div>
    <div class="admin-groups-grid">
      ${groups.items.length ? groupCards(groups.items, projectId) : '<p class="empty">暂无问题组。可从反馈详情创建。</p>'}
    </div>
    <div class="admin-actions admin-pagination">
      ${page > 0 ? `<a href="${groupListRoute(projectId, page - 1)}">上一页</a>` : ''}
      ${groups.hasNext ? `<a href="${groupListRoute(projectId, page + 1)}">下一页</a>` : ''}
    </div>`, projects);
}

async function groupDetailView(projectId, groupId, params, version) {
  const [group, projects] = await Promise.all([
    request(`${groupApi(projectId)}/${groupId}`), request('/projects')
  ]);
  if (version !== renderId) return;
  const project = projects.find(item => String(item.id) === projectId);
  const source = inboxSource(params);
  const joined = joinedGroupRoute === location.hash;
  joinedGroupRoute = undefined;
  adminShell(project, 'groups', `
    <div class="admin-heading">
      <h1>${escapeHtml(group.title)}</h1>
      <div class="admin-actions">
        <a class="button secondary" href="${escapeHtml(listRoute(projectId, pageNumber(source.get('page')), filterFrom(source)))}">返回反馈列表</a>
        <button id="preview-triage" type="button">复制排查说明</button>
      </div>
    </div>
    ${joined ? '<p class="admin-success" role="status">已将反馈加入此组</p>' : ''}
    <section class="admin-card">
      <dl class="admin-metadata">
        <dt>涉及版本</dt><dd class="admin-tags">${group.affectedVersions.length ? group.affectedVersions.map(value =>
          `<span class="admin-badge">${escapeHtml(value)}</span>`).join('') : '未提供版本'}</dd>
        <dt>排查备注</dt><dd class="wrap">${escapeHtml(group.triageNotes || '待补充复现线索')}</dd>
      </dl>
      <div class="admin-actions admin-edit"><button class="secondary" id="open-edit-group" type="button">编辑问题组</button></div>
    </section>
    <section class="admin-card">
      <h2>原始反馈</h2>
      ${group.members.length ? `<ul class="admin-member-list">${group.members.map(member => {
        const origin = new URLSearchParams(source);
        origin.set('group', groupId);
        return `<li class="admin-member">
          <div><strong>${escapeHtml(member.title)}</strong>
          <small>${escapeHtml(member.receiptId)} · ${escapeHtml(member.softwareVersion || '未提供版本')}</small></div>
          <a href="#admin/${projectId}/detail/${member.id}?${escapeHtml(origin)}">查看反馈<span class="attachment-status"> ${escapeHtml(member.title)}</span></a>
          <button type="button" class="admin-quiet" data-remove-member="${member.id}"
            data-feedback-title="${escapeHtml(member.title)}" aria-label="移出 ${escapeHtml(member.title)}">移出</button>
        </li>`;
      }).join('')}</ul>` : '<p class="empty">此组暂无反馈。可从反馈详情加入。</p>'}
    </section>
    <dialog class="admin-dialog" id="edit-group-dialog" aria-labelledby="edit-group-title">
      <div class="admin-heading"><h2 id="edit-group-title">编辑问题组</h2>${closeDialogButton('取消')}</div>
      <form id="edit-issue-group" class="admin-form">
        ${groupFields(group.title, group.triageNotes)}
        ${alertBox()}
        <div class="admin-actions"><button type="submit">保存问题组</button></div>
      </form>
    </dialog>
    ${removeGroupDialog('remove-member-dialog')}
    <dialog class="admin-dialog admin-triage-dialog" id="triage-dialog" aria-labelledby="triage-title">
      <div class="admin-heading"><h2 id="triage-title">复制排查说明</h2>${closeDialogButton()}</div>
      <label>纯文本预览 <textarea id="triage-preview" rows="12" readonly></textarea></label>
      <div class="admin-actions admin-triage-actions">
        <p id="triage-status" role="status"></p>
        <button id="copy-triage" type="button">复制</button>
      </div>
    </dialog>`, projects, source);
  const edit = app.querySelector('#edit-group-dialog');
  app.querySelector('#open-edit-group').onclick = () => {
    edit.querySelector('form.admin-form').reset();
    edit.querySelector('.error').textContent = '';
    edit.showModal();
  };
  onSubmit('#edit-issue-group', async fields => {
    await write(`${groupApi(projectId)}/${groupId}`, 'PUT', fields);
    await refreshAdminWithStatus(version, '问题组已保存。');
  });
  bindGroupRemoval('remove-member-dialog', app.querySelector('.admin-main'), projectId, groupId, version);
  const dialog = app.querySelector('#triage-dialog');
  const preview = dialog.querySelector('#triage-preview');
  const status = dialog.querySelector('#triage-status');
  app.querySelector('#preview-triage').onclick = () => {
    const lines = group.members.map(member => {
      const link = new URL(`/#admin/${projectId}/detail/${member.id}`, location.origin);
      return `${member.receiptId} ${link.href}`;
    });
    preview.value = [
      group.title,
      `报告数 ${group.feedbackCount}`,
      `涉及版本 ${versionSummary(group.affectedVersions)}`,
      '',
      '排查备注',
      group.triageNotes || '待补充复现线索',
      '',
      '原始反馈',
      ...(lines.length ? lines : ['暂无反馈'])
    ].join('\n');
    status.textContent = '剪贴板受限时，可手动复制预览中的文本。';
    dialog.showModal();
  };
  dialog.querySelector('#copy-triage').onclick = () => copyField(preview, status, '排查说明已复制。');
}

const maxAttachments = 3;
const maxAttachmentBytes = 2 * 1024 * 1024;
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
const jpegSignature = [255, 216, 255];
const sizeFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });

async function attachmentError(file) {
  if (file.size > maxAttachmentBytes) return '文件超过 2 MB。';
  const name = file.name.trim();
  if (!file.size || !name || name.length > 180 || /[\p{Cc}\p{Cf}]/u.test(name)) {
    return '文件为空或文件名无效。';
  }
  const extension = name.match(/^.+\.(png|jpe?g|log|txt)$/i)?.[1].toLowerCase();
  if (!extension) return '格式不支持。请选择 PNG、JPEG、LOG 或 TXT。';

  try {
    if (extension === 'log' || extension === 'txt') {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (bytes.includes(0)) return '请选择 UTF-8 编码的日志或文本。';
      new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } else {
      const signature = extension === 'png' ? pngSignature : jpegSignature;
      const header = new Uint8Array(await file.slice(0, signature.length + 1).arrayBuffer());
      if (header.length <= signature.length || !signature.every((byte, index) => header[index] === byte)) {
        return '图片内容与文件格式不符。';
      }
    }
  } catch (error) {
    return error instanceof TypeError ? '请选择 UTF-8 编码的日志或文本。' : '无法读取此文件。';
  }
  return '';
}

function attachmentSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return sizeFormatter.format(bytes / 1024) + ' KB';
  return sizeFormatter.format(bytes / (1024 * 1024)) + ' MB';
}

function isFileDrag(event) {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}

function bindAttachments(form) {
  const fieldset = form.querySelector('.attachment-field');
  const zone = fieldset.querySelector('.attachment-drop');
  const title = zone.querySelector('.attachment-instruction');
  const choose = zone.querySelector('button');
  const picker = zone.querySelector('input');
  const list = fieldset.querySelector('.attachment-list');
  const errors = fieldset.querySelector('.attachment-errors');
  const status = fieldset.querySelector('[role=status]');
  const files = [];
  let pending = Promise.resolve();
  let dragDepth = 0;
  const tooMany = '最多添加 3 个附件，请移除一个后重试。';
  let messages = [];

  function showErrors(next) {
    messages = next;
    errors.innerHTML = messages.map(message => `<li>${escapeHtml(message)}</li>`).join('');
  }

  function renderFiles() {
    list.innerHTML = files.map((file, index) => `
      <li class="attachment-file">
        <span class="attachment-meta">
          <span>${escapeHtml(file.name)}</span>
          <small>${attachmentSize(file.size)}</small>
        </span>
        <button type="button" class="attachment-remove" data-file-index="${index}"
          aria-label="移除 ${escapeHtml(file.name)}">移除</button>
      </li>`).join('');
    status.textContent = `已添加 ${files.length} 个附件`;
  }

  function selectFiles(incoming) {
    if (!incoming.length || fieldset.disabled) return;
    pending = pending.then(async () => {
      const nextErrors = new Set();
      for (const file of incoming) {
        const message = await attachmentError(file);
        if (message) {
          nextErrors.add(`「${file.name}」${message}`);
        } else if (files.length >= maxAttachments) {
          nextErrors.add(tooMany);
        } else {
          files.push(file);
        }
      }
      renderFiles();
      showErrors([...nextErrors]);
    });
  }

  function showDragging(active) {
    zone.classList.toggle('is-dragging', active);
    title.textContent = active ? '松开鼠标即可添加' : '拖放文件到这里';
  }

  choose.addEventListener('click', () => picker.click());
  picker.addEventListener('change', () => {
    selectFiles(Array.from(picker.files));
    picker.value = '';
  });
  list.addEventListener('click', event => {
    const remove = event.target.closest('button[data-file-index]');
    if (!remove || fieldset.disabled) return;
    const index = Number(remove.dataset.fileIndex);
    files.splice(index, 1);
    renderFiles();
    showErrors(messages.filter(message => message !== tooMany));
    const buttons = list.querySelectorAll('button');
    (buttons[Math.min(index, buttons.length - 1)] || choose).focus();
  });
  zone.addEventListener('dragenter', event => {
    if (!isFileDrag(event) || fieldset.disabled) return;
    event.preventDefault();
    dragDepth++;
    showDragging(true);
  });
  zone.addEventListener('dragover', event => {
    if (!isFileDrag(event) || fieldset.disabled) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  });
  zone.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) showDragging(false);
  });
  zone.addEventListener('drop', event => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragDepth = 0;
    showDragging(false);
    selectFiles(Array.from(event.dataTransfer.files));
  });

  return {
    setBusy(busy) {
      fieldset.disabled = busy;
    },
    async appendTo(data) {
      await pending;
      data.delete('attachments');
      for (const file of files) data.append('attachments', file);
      return files.length;
    }
  };
}

function protectFeedbackDraft(event) {
  if (event.defaultPrevented || !isFileDrag(event) || !document.getElementById('feedback-form')) return;
  event.preventDefault();
  if (event.type === 'dragover') event.dataTransfer.dropEffect = 'none';
}

async function feedbackForm(slug, params, version) {
  const project = await request('/public/projects/' + slug);
  if (version !== renderId) return;
  const prefilledVersion = (params.get('version') || '').trim();
  const softwareVersion = [...prefilledVersion].length <= 64 && !/[\r\n]/.test(prefilledVersion) ? prefilledVersion : '';
  const channel = params.get('channel');
  const projectInitial = [...project.name.trim()][0] || 'F';
  app.innerHTML = `
    <section class="feedback-flow feedback-card" aria-labelledby="feedback-heading">
        <div class="feedback-project">
          <span class="feedback-project-icon" aria-hidden="true">${escapeHtml(projectInitial)}</span>
          <span class="feedback-project-name">${escapeHtml(project.name)}</span>
          ${softwareVersion ? `<small class="feedback-badge feedback-version">${escapeHtml(softwareVersion)}</small>` : ''}
        </div>
        <h1 id="feedback-heading">提交反馈</h1>
        ${project.description ? `<p class="feedback-description wrap">${escapeHtml(project.description)}</p>` : ''}
        <form id="feedback-form">
          <fieldset class="feedback-category">
            <legend>反馈类型</legend>
            <div class="feedback-choices">
              <label><input type="radio" name="category" value="BUG" required><span>${categories.BUG}</span></label>
              <label><input type="radio" name="category" value="FEATURE_REQUEST"><span>功能建议</span></label>
            </div>
          </fieldset>
          <label class="feedback-field">标题 <input name="title" maxlength="120" placeholder="概括遇到的问题或建议" required></label>
          <label class="feedback-field">问题说明 <textarea name="content" maxlength="5000" rows="3" placeholder="描述发生了什么，或你希望如何改进"></textarea></label>
          <fieldset class="attachment-field">
            <legend>附件（选填）</legend>
            <div class="attachment-drop">
              <span class="attachment-instruction">拖放文件到这里</span>
              <button type="button" class="secondary" aria-describedby="attachment-errors">选择文件</button>
              <input name="attachments" type="file" multiple hidden>
            </div>
            <ul id="attachment-errors" class="attachment-errors" role="alert"></ul>
            <ul class="attachment-list" aria-label="已添加的附件"></ul>
            <p class="attachment-status" role="status"></p>
          </fieldset>
          <details class="feedback-context">
            <summary>补充版本、环境与复现步骤</summary>
            <div class="feedback-context-fields">
              <label class="feedback-field">软件版本（选填） <input name="softwareVersion" value="${escapeHtml(softwareVersion)}"></label>
              <label class="feedback-field">发布渠道（选填） <select name="releaseChannel">${channelOptions(channel)}</select></label>
              <label class="feedback-field">系统环境（选填） <input name="systemEnvironment"></label>
              <label class="feedback-field feedback-context-steps">复现步骤（选填） <textarea name="reproductionSteps" rows="2"></textarea></label>
            </div>
          </details>
          <label class="feedback-field">联系邮箱（选填）<input name="contactEmail" type="email" maxlength="254" autocomplete="email" placeholder="name@example.com"></label>
          <p class="feedback-privacy">反馈文本后续可能用于 AI 分析。提交前请从说明、截图和日志中移除密码等敏感信息。</p>
          ${alertBox()}
          <div class="feedback-actions">
            <button id="cancel-feedback" class="secondary" type="button">取消</button>
            <button type="submit">提交反馈</button>
          </div>
        </form>
    </section>`;
  const cancel = document.querySelector('#cancel-feedback');
  const attachments = bindAttachments(document.querySelector('#feedback-form'));
  cancel.addEventListener('click', () => navigate('#user'));
  onSubmit('#feedback-form', async (fields, data) => {
    for (const [name, [label, max]] of Object.entries(releaseFields)) {
      const value = fields[name].trim();
      if ([...value].length > max) throw new ApiError(400, `${label}最多 ${max} 个字符。`, [name]);
      data.set(name, value);
    }
    cancel.disabled = true;
    attachments.setBusy(true);
    let receipt;
    try {
      const fileCount = await attachments.appendTo(data);
      if (!fields.title.trim() || (!fields.content.trim() && fileCount === 0)) {
        throw new ApiError(400, '请填写标题，并提供详细说明或附件。');
      }
      receipt = await post('/public/projects/' + slug + '/feedbacks', data);
    } finally {
      cancel.disabled = false;
      attachments.setBusy(false);
    }
    if (version !== renderId) return;
    app.innerHTML = `
      <section class="feedback-flow feedback-card feedback-receipt" aria-labelledby="feedback-receipt-heading">
        <span class="feedback-badge">已提交</span>
        <h1 id="feedback-receipt-heading" tabindex="-1">反馈已提交</h1>
        <label class="feedback-field" for="receipt-number">反馈编号</label>
        <div class="feedback-receipt-number">
          <textarea id="receipt-number" rows="1" readonly spellcheck="false">${escapeHtml(receipt.receiptId)}</textarea>
          <button class="secondary" id="copy-receipt" type="button">复制编号</button>
        </div>
        <p class="feedback-copy-status" role="status"></p>
        <div class="feedback-actions">
          <button id="new-feedback" type="button">再提交一条</button>
        </div>
      </section>`;
    app.querySelector('h1').focus();
    app.querySelector('#copy-receipt').onclick = () => copyField(
      app.querySelector('#receipt-number'), app.querySelector('.feedback-copy-status'), '反馈编号已复制。');
    document.querySelector('#new-feedback').onclick = render;
  });
}

async function render() {
  const version = ++renderId;
  const hash = location.hash.replace(/^#\/?/, '');
  const separator = hash.indexOf('?');
  const path = separator === -1 ? hash : hash.slice(0, separator);
  const params = new URLSearchParams(separator === -1 ? '' : hash.slice(separator + 1));
  const [section, id, view, value] = path.split('/');
  app.innerHTML = '<p role="status">正在加载…</p>';

  try {
    if (!section) {
      home();
    } else if (section === 'user') {
      await directory(version);
    } else if (section === 'feedback') {
      await feedbackForm(encodeURIComponent(id || 'missing'), params, version);
    } else if (section === 'admin' && view === 'detail' && /^\d+$/.test(id) && /^\d+$/.test(value)) {
      await detailView(id, value, params, version);
    } else if (section === 'admin' && view === 'groups' && /^\d+$/.test(id)) {
      if (/^\d+$/.test(value)) {
        await groupDetailView(id, value, params, version);
      } else {
        await groupListView(id, params, version);
      }
    } else if (section === 'admin') {
      const projects = await request('/projects');
      if (version !== renderId) return;
      const page = view === 'page' ? pageNumber(value) : 0;
      await adminView(projects, id, page, filterFrom(params), version);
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
document.addEventListener('dragover', protectFeedbackDraft);
document.addEventListener('drop', protectFeedbackDraft);
render();
