(() => {
  const app = document.querySelector('#app');
  const base = document.body.dataset.base || '.';
  const slug = document.body.dataset.program;
  const state = { openModuleId: null, groupName: 'all', requirement: 'all', query: '' };
  let program;
  let programs;

  const escapeHtml = (value = '') => String(value).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
  const required = (course) => course.requirement.includes('必修');
  const semesterLabel = (value) => {
    if (/^\d+(,\d+)*$/.test(value)) return `第${value.replaceAll(',', '/')}学期`;
    if (value === '春') return '每年春季';
    if (value === '秋') return '每年秋季';
    if (value === '春,秋') return '春秋学期开设';
    return value === '未注明' ? '学期未注明' : value;
  };

  function selectedModule() {
    return program.modules.find((module) => module.id === state.openModuleId) || null;
  }

  function filteredCourses(module) {
    const needle = state.query.trim().toLowerCase();
    return module.groups.flatMap((group) => group.courses)
      .filter((course) => state.groupName === 'all' || course.group === state.groupName)
      .filter((course) => state.requirement === 'all' || (state.requirement === 'required' ? required(course) : !required(course)))
      .filter((course) => !needle || [course.name, course.englishName, course.code, course.group].some((value) => value.toLowerCase().includes(needle)))
      .sort((a, b) => a.semesterOrder - b.semesterOrder || a.name.localeCompare(b.name, 'zh-CN'));
  }

  function courseResultsHtml(module) {
    const courses = filteredCourses(module);
    if (!courses.length) return '<div class="empty-courses"><strong>没有匹配课程</strong><p>试试更短的关键词，或切换课程类别。</p></div>';
    const columns = new Map();
    courses.forEach((course) => columns.set(course.semester, [...(columns.get(course.semester) || []), course]));
    const semesters = [...columns.entries()].sort((a, b) => a[1][0].semesterOrder - b[1][0].semesterOrder || a[0].localeCompare(b[0], 'zh-CN'));
    return `<div class="semester-scroll" tabindex="0" aria-label="按学期排列的课程地图"><div class="semester-grid" style="--module-color:${module.color}">${semesters.map(([semester, items]) => `
      <section class="semester-column"><header><span>${escapeHtml(semesterLabel(semester))}</span><small>卡片合计 ${items.reduce((sum, course) => sum + course.credits, 0)} 学分</small></header><div class="semester-courses">
      ${items.map((course) => `<article class="course-bar ${required(course) ? 'is-required' : 'is-elective'}" style="height:${Math.max(48, course.credits * 48)}px" title="${escapeHtml([course.englishName, course.code, course.remarks].filter(Boolean).join(' · '))}"><div class="course-bar-top"><b>${escapeHtml(course.name)}</b><strong>${course.credits}</strong></div><div class="course-meta"><span>${escapeHtml(course.code)}</span><span>${escapeHtml(course.requirement)}</span></div><small>${escapeHtml(course.group)}</small>${course.remarks ? `<em>${escapeHtml(course.remarks)}</em>` : ''}</article>`).join('')}
      </div></section>`).join('')}</div></div>`;
  }

  function detailHtml() {
    const module = selectedModule();
    if (!module) return '<div class="detail-placeholder"><p>选择上方模块，展开该类别的课程地图。</p></div>';
    const listedCount = module.groups.reduce((sum, group) => sum + group.courses.length, 0);
    const header = `<div class="detail-header" style="--module-color:${module.color}"><div><p class="section-index">02 · 课程展开</p><h2>${escapeHtml(module.name)}<span>${module.credits} 学分</span></h2><p>${escapeHtml(module.description)}</p>${module.note ? `<p class="module-note">提示：${escapeHtml(module.note)}</p>` : ''}</div><div class="requirement-legend" aria-label="修读要求颜色说明"><span><i class="legend-required"></i>必修 · 深色</span><span><i class="legend-elective"></i>选修 · 浅色</span><span class="credit-scale">课程高度 = 学分 × 48px · 0学分活动以最小高度展示</span></div></div>`;
    if (!listedCount) return `${header}<div class="empty-courses"><strong>本文件未逐门列出该模块课程</strong><p>${escapeHtml(module.note || '请以学校通识课程列表及当期选课系统为准。')}</p></div>`;
    return `${header}<div class="course-controls"><div class="group-tabs" role="group" aria-label="课程子类别"><button class="${state.groupName === 'all' ? 'is-active' : ''}" data-group="all" type="button">全部课程</button>${module.groups.map((group) => `<button class="${state.groupName === group.name ? 'is-active' : ''}" data-group="${escapeHtml(group.name)}" type="button">${escapeHtml(group.name)}${group.credits ? ` · ${group.credits}` : ''}</button>`).join('')}</div><div class="filter-row"><label class="course-search"><span class="sr-only">搜索课程</span><input id="course-search" placeholder="搜索课程名或代码" type="search" value="${escapeHtml(state.query)}"></label><div class="requirement-filter" role="group" aria-label="筛选必修或选修">${[['all', '全部'], ['required', '必修'], ['elective', '选修']].map(([value, label]) => `<button class="${state.requirement === value ? 'is-active' : ''}" data-requirement="${value}" type="button">${label}</button>`).join('')}</div><span class="result-count">${filteredCourses(module).length} 门</span></div></div><div id="course-results">${courseResultsHtml(module)}</div>`;
  }

  function bindDetail() {
    document.querySelectorAll('[data-group]').forEach((button) => button.addEventListener('click', () => { state.groupName = button.dataset.group; renderDetail(); }));
    document.querySelectorAll('[data-requirement]').forEach((button) => button.addEventListener('click', () => { state.requirement = button.dataset.requirement; renderDetail(); }));
    const search = document.querySelector('#course-search');
    if (search) search.addEventListener('input', () => {
      state.query = search.value;
      const module = selectedModule();
      document.querySelector('#course-results').innerHTML = courseResultsHtml(module);
      document.querySelector('.result-count').textContent = `${filteredCourses(module).length} 门`;
    });
  }

  function renderDetail() {
    document.querySelector('#course-detail').innerHTML = detailHtml();
    document.querySelectorAll('[data-module]').forEach((button) => {
      const open = button.dataset.module === state.openModuleId;
      button.classList.toggle('is-open', open);
      button.setAttribute('aria-expanded', String(open));
    });
    bindDetail();
  }

  function renderPage() {
    const maxCredits = Math.max(...program.modules.map((module) => module.credits));
    app.className = '';
    app.innerHTML = `<main class="atlas-shell"><header class="atlas-nav"><a class="atlas-home" href="../">← 培养方案总览</a><nav aria-label="切换培养方案">${programs.map((item) => `<a class="${item.slug === program.slug ? 'is-current' : ''}" href="../${item.slug}/">${escapeHtml(item.shortTitle)}</a>`).join('')}</nav></header>
      <section class="program-hero"><div><p class="section-kicker">${escapeHtml(program.englishTitle)}</p><h1>${escapeHtml(program.title)}</h1><p class="program-lead">${escapeHtml(program.lead)}</p></div><dl class="program-facts"><div><dt>总学分</dt><dd>${program.totalCredits}</dd></div><div><dt>修业</dt><dd>${escapeHtml(program.duration)}</dd></div><div><dt>学位</dt><dd>${escapeHtml(program.degree)}</dd></div></dl></section>
      <section class="composition-section" aria-labelledby="composition-title"><div class="section-heading"><div><p class="section-index">01</p><h2 id="composition-title">学分构成</h2></div><p>点击任一模块展开课程。柱高按模块学分比例显示。</p></div><div class="module-towers">${program.modules.map((module) => { const height = 86 + (module.credits / maxCredits) * 190; return `<button aria-controls="course-detail" aria-expanded="${module.id === state.openModuleId}" class="module-button ${module.id === state.openModuleId ? 'is-open' : ''}" data-module="${module.id}" style="--module-color:${module.color};--tower-height:${height}px" type="button"><span class="tower-credit">${module.credits}<small>学分</small></span><span class="tower-body"><b>${escapeHtml(module.shortName)}</b><small>${escapeHtml(module.name)}</small></span></button>`; }).join('')}</div></section>
      <section class="course-detail" id="course-detail" aria-live="polite">${detailHtml()}</section><footer class="atlas-footer"><span>来源：${escapeHtml(program.source)}</span><span>课程开设学期与教学班以当期课表和学院通知为准</span></footer></main>`;
    document.querySelectorAll('[data-module]').forEach((button) => button.addEventListener('click', () => {
      state.openModuleId = state.openModuleId === button.dataset.module ? null : button.dataset.module;
      state.groupName = 'all'; state.requirement = 'all'; state.query = '';
      renderDetail();
      document.querySelector('#course-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
    bindDetail();
  }

  fetch(`${base}/assets/program-data.json`).then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }).then((data) => {
    programs = data;
    program = programs.find((item) => item.slug === slug);
    if (!program) throw new Error('Program not found');
    state.openModuleId = program.modules.reduce((current, candidate) => candidate.groups.some((group) => group.courses.length) && candidate.credits > current.credits ? candidate : current, program.modules[0]).id;
    renderPage();
  }).catch(() => {
    app.className = 'loading-state';
    app.innerHTML = '<strong>课程地图暂时无法载入</strong><p>请刷新页面，或返回培养方案总览后重试。</p><p><a href="../">返回总览</a></p>';
  });
})();
