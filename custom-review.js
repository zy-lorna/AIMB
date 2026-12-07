// Custom review projects belong to a plan, never to the source examination report.
(function () {
  'use strict';

  const style = document.createElement('style');
  style.textContent = `.custom-review-field{margin-top:12px}.custom-review-field input{width:100%;max-width:440px}.custom-review-tag{display:inline-block;margin-left:6px;padding:1px 5px;border:1px solid #a5b7c8;border-radius:3px;color:#52697e;font-size:11px;font-weight:400;vertical-align:middle}.custom-review-result .review-compare-pair{display:block}.custom-review-result .review-compare-column{width:100%;height:auto;max-height:250px}`;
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
      element.querySelector('.review-compare-column')?.remove();
      const textNames = new Set(orderRows.filter(row => row.resultKind === '文本').map(row => row.name));
      element.querySelectorAll('.review-compare-column .review-compare-select').forEach(button => {
        if (textNames.has(button.querySelector('strong')?.textContent)) button.querySelector('small')?.replaceWith(document.createTextNode('文本结论'));
      });
    });
    return container.innerHTML;
  };

  const originalOpenReviewItemModal = openReviewItemModal;
  openReviewItemModal = function (recordId, groupId, itemId) {
    originalOpenReviewItemModal(recordId, groupId, itemId);
    const record = findRecord(recordId);
    const group = record?.groups.find(entry => entry.id === groupId);
    if (group?.items.some(id => record.items.find(item => item.id === id)?.custom)) {
      const modal = document.querySelector('#modal-layer');
      modal?.classList.add('custom-review-result');
      modal?.querySelectorAll('.result-order').forEach(order => {
        order.querySelector('.preview-button')?.remove();
      });
      modal?.addEventListener('change', event => {
        if (event.target.matches('.order-targets input')) modal.querySelector('#form-error')?.replaceChildren();
      });
    }
    const textNames = new Set((record?.reviewVisits || []).flatMap(visit => visit.items.filter(row => row.resultKind === '文本').map(row => row.name)));
    document.querySelectorAll('#modal-layer .result-indicator').forEach(element => {
      if (textNames.has(element.textContent.split('：')[0])) element.querySelector('em')?.remove();
    });
  };

  const customReviewExamples = window.PostExamCustomReviewExamples.cases;

  function addCustomReviewExamples() {
    const examples = seed().records;
    let added = false;
    const seen = new Set();
    db.records = db.records.filter(record => {
      if (!record.id.startsWith('CUSTOM-')) return true;
      if (seen.has(record.id)) {
        added = true;
        return false;
      }
      seen.add(record.id);
      return true;
    });
    customReviewExamples.forEach(example => {
      let record = db.records.find(entry => entry.id === example.id);
      const itemId = `${example.id}-ITEM`;
      const groupId = `${example.id}-PLAN`;
      const visitId = `${example.id}-RESULT`;
      if (!record) {
        record = window.PostExamCustomReviewExamples.createRecord(examples[example.index], example);
        db.records.push(record);
        added = true;
      }
      const visits = record.reviewVisits || [];
      record.reviewVisits = visits.filter(visit => !/^(V34|V44)-/.test(visit.id));
      if (record.reviewVisits.length !== visits.length) added = true;
      const existingResult = record.reviewVisits.find(visit => visit.id === visitId)?.items.find(item => item.itemId === itemId);
      if (existingResult && example.resultKind && existingResult.resultKind !== example.resultKind) {
        existingResult.resultKind = example.resultKind;
        added = true;
      }
      if (example.resultDate && record.groups.some(group => group.id === groupId) && !record.reviewVisits?.some(visit => visit.id === visitId)) {
        const result = { itemId, name: example.resultName || example.project, group: example.project, value: example.value, unit: example.unit, reference: example.reference, abnormal: example.resultKind !== '文本' && example.id !== 'CUSTOM-TSH', resultKind: example.resultKind || '指标' };
        record.reviewVisits ??= [];
        record.reviewVisits.push({ id: visitId, date: `${example.resultDate} 09:20:00`, diagnosis: '门诊复查；演示检验结果，待医生结合实际报告判断。', items: [result] });
        const group = record.groups.find(entry => entry.id === groupId);
        if (example.linked && !Object.keys(group.reviewOrderDecisions || {}).length) {
          group.reviewDecisions ??= {};
          group.reviewOrderDecisions ??= {};
          group.reviewDecisions[`${visitId}|${itemId}`] = { decision: 'accepted', doctor: record.doctor, at: `${example.resultDate} 11:00`, reason: '' };
          group.reviewOrderDecisions[`${visitId}|${example.project}`] = { decision: 'accepted', doctor: record.doctor, at: `${example.resultDate} 11:00`, reason: '' };
        }
        added = true;
      }
    });
    if (added) persist();
  }

  if (STORAGE === 'post-exam-v30-working-copy-20261026-v2') {
    addCustomReviewExamples();
    document.addEventListener('click', event => {
      if (event.target.closest?.('[data-action="reset-data"]')) {
        addCustomReviewExamples();
        render();
      }
    });
  }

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
