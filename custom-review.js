// Custom review projects belong to a plan, never to the source examination report.
(function () {
  'use strict';

  const style = document.createElement('style');
  style.textContent = `.custom-review-field{margin-top:12px}.custom-review-field input{width:100%;max-width:440px}.custom-review-tag{display:inline-block;margin-left:6px;padding:1px 5px;border:1px solid #a5b7c8;border-radius:3px;color:#52697e;font-size:11px;font-weight:400;vertical-align:middle}.custom-review-empty{padding:14px;color:#647489;background:#f5f8fb;border:1px dashed #cbd7e2;border-radius:3px}`;
  document.head.append(style);

  const originalEditor = reviewEditor;
  reviewEditor = function (record, draft) {
    const container = document.createElement('div');
    container.innerHTML = originalEditor(record, draft);
    container.querySelectorAll('.review-plan').forEach((plan, index) => {
      const group = draft.groups[index];
      const field = document.createElement('div');
      field.className = 'form-field custom-review-field';
      field.innerHTML = `<label for="custom-review-${index}">自定义复查项目</label><input id="custom-review-${index}" data-custom-review="${index}" maxlength="50" placeholder="输入本次报告以外的复查项目名称" value="${escapeHTML(group.customName || '')}">`;
      plan.querySelector('.form-grid.review-config').before(field);
    });
    return container.innerHTML;
  };

  document.addEventListener('input', event => {
    const index = event.target.dataset?.customReview;
    if (index === undefined || !state.drawer?.draft?.groups) return;
    state.drawer.draft.groups[Number(index)].customName = event.target.value;
    document.querySelector('#form-error')?.replaceChildren();
  });

  const originalValidateGroups = validateGroups;
  validateGroups = function (record, draft) {
    const names = new Set();
    for (const group of draft.groups) {
      const selected = [...new Set(group.items.map(id => reviewOrderName(record, { items: [id] })))];
      const customName = group.customName?.trim();
      if (customName) selected.push(customName);
      if (!selected.length) continue;
      if (!group.date) return formError('选择或填写复查项目后，请设置复查日期。');
      if (group.date < (draft.date || TODAY) || group.date > addDays(record.report, 365)) return formError('复查日期不得早于告知 / 本次跟踪日期，且不得超过总检日期＋365天。');
      if (group.needsAssistant && !group.assistant) return formError('需要医助通知时，请选择提醒医助。');
      for (const name of selected) {
        const key = name.toLocaleLowerCase('zh-CN');
        if (names.has(key)) return formError('同一次设置中，复查项目不能重复。');
        names.add(key);
      }
    }
    return originalValidateGroups(record, draft);
  };

  function materializeCustomProjects(record, draft) {
    draft.groups.forEach(group => {
      const name = group.customName?.trim();
      if (!name) return;
      const id = `CUSTOM-${group.id}`;
      if (!record.items.some(item => item.id === id)) {
        record.items.push({ id, name, group: name, value: '', unit: '', category: '', reference: '', custom: true });
      }
      if (!group.items.includes(id)) group.items.push(id);
      group.customName = name;
    });
  }

  const originalFinishInform = finishInform;
  finishInform = function () {
    const record = findRecord(state.drawer.id);
    if (state.drawer.draft.category !== record.category && !state.drawer.draft.confirmed) return formError('修改报告类别后，须勾选确认。');
    if (!record.normal && !validateGroups(record, state.drawer.draft)) return;
    materializeCustomProjects(record, state.drawer.draft);
    return originalFinishInform();
  };

  const originalSaveFollow = saveFollow;
  saveFollow = function () {
    if (state.drawer?.mode === 'following') {
      const record = findRecord(state.drawer.id);
      if (!validateGroups(record, state.drawer.draft)) return;
      materializeCustomProjects(record, state.drawer.draft);
    }
    return originalSaveFollow();
  };

  const originalOrderName = reviewOrderName;
  reviewOrderName = function (record, group) {
    const item = record.items.find(entry => group?.items?.includes(entry.id));
    return item?.custom ? `${item.name}（自定义）` : originalOrderName(record, group);
  };

  const originalReportItems = reportDisplayItems;
  reportDisplayItems = function (record) {
    return originalReportItems(record).filter(item => !item.custom);
  };

  const originalComparison = reviewComparisonMarkup;
  reviewComparisonMarkup = function (record, orderKey, orderRows, groupIds, editable) {
    const container = document.createElement('div');
    container.innerHTML = originalComparison(record, orderKey, orderRows, groupIds, editable);
    container.querySelectorAll('.review-compare-group').forEach(element => {
      const group = record.groups.find(entry => entry.id === element.dataset.compareGroup);
      if (!group?.items.some(id => record.items.find(item => item.id === id)?.custom)) return;
      const original = element.querySelector('.review-compare-column');
      if (original) original.innerHTML = '<h4>自定义复查项目</h4><div class="custom-review-empty">本项目由医生添加，无本次体检报告原指标。请核对右侧实际检验检查记录后确认关联。</div>';
    });
    return container.innerHTML;
  };

  if (typeof consultEmbedded !== 'undefined' && consultEmbedded) {
    window.addEventListener('message', event => {
      if (event.source !== parent || event.data?.type !== 'consult-refresh') return;
      const patient = event.data.patient;
      if (!patient?.backendRecord) return;
      const id = `CONSULT-${patient.id}`;
      db.records = db.records.filter(record => record.id !== id);
      db.recalls = db.recalls.filter(recall => recall.recordId !== id);
      const record = structuredClone(patient.backendRecord);
      record.id = id;
      db.records.push(record);
      for (const recall of patient.backendRecord._consultRecalls || []) {
        db.recalls.push({ ...structuredClone(recall), id: `CONSULT-${recall.id}`, recordId: id });
      }
      state.consultPatientId = patient.id;
      state.consultRecordId = id;
      state.drawer = { type: 'detail', id, detailTab: event.data.tab === 'plans' ? 'plans' : 'report' };
      persist();
      detailDrawer();
    });
    window.addEventListener('message', event => {
      if (event.source !== parent || event.data?.type !== 'consult-open') return;
      const patient = event.data.patient;
      const record = db.records.find(entry => entry.id === `CONSULT-${patient?.id}`);
      if (!record) return;
      let changed = false;
      for (const plan of patient.plans || []) {
        if (!plan.item?.endsWith('（自定义）')) continue;
        const item = record.items.find(entry => entry.id === `CONSULT-PLAN-${plan.id}`);
        if (!item || item.custom) continue;
        item.name = plan.item.slice(0, -5);
        item.group = item.name;
        item.category = '';
        item.value = '';
        item.custom = true;
        changed = true;
      }
      if (changed) persist();
    });
  }

  if (STORAGE === 'post-exam-v30-working-copy-20261026-v2') {
    const backendSyncKey = 'post-exam-backend-to-consult-v1';
    const saveBackend = persist;
    persist = function () {
      saveBackend();
      const records = db.records.map(record => ({
        id: record.id,
        status: record.status,
        category: record.category,
        normal: record.normal,
        informed: record.notify?.date || null,
        followDue: record.followDue || null,
        closedDate: record.closedDate || null,
        referral: record.referral || null,
        items: record.items,
        abnormal: record.items.filter(item => item.category).map(item =>
          [item.name, item.value, item.unit].filter(Boolean).join(' ')),
        history: record.history.slice().reverse(),
        backendRecord: {
          ...record,
          _consultRecalls: db.recalls.filter(recall => recall.recordId === record.id)
        },
        plans: record.groups.filter(group => group.items?.length).map(group => {
          const progress = reviewPlanProgress(record, group);
          return {
            id: group.id,
            item: reviewOrderName(record, group),
            date: group.date,
            state: group.cancelled ? '已取消' : progress.label === '已复查' ? '已复查' : '待复查',
            source: group.source || '告知时设置',
            notice: reviewNotificationStatus(record, group),
            created: group.createdAt || '',
            actual: actualReviewDates(record, group)[0] || ''
          };
        })
      }));
      try {
        localStorage.setItem(backendSyncKey, JSON.stringify({ records }));
      } catch {
        toast('已保存后台数据；诊中面板同步空间不足，请清理浏览器演示数据。');
      }
    };
  }
})();
