// Shared fictional cases for the backend and consultation panel.
window.PostExamCustomReviewExamples = {
  cases: [
    { id: 'CUSTOM-HBA1C', name: '柯某明', index: 16, project: '糖化血红蛋白（HbA1c）', value: '6.2', unit: '%', reference: '<5.7', resultDate: '2026-09-27', linked: true },
    { id: 'CUSTOM-UACR', name: '罗某芳', index: 17, project: '尿白蛋白/肌酐比值（uACR）', value: '45', unit: 'mg/g', reference: '<30', resultDate: '2026-09-27', linked: false },
    { id: 'CUSTOM-TSH', name: '叶某华', index: 18, project: '促甲状腺激素（TSH）', value: '3.1', unit: 'µU/mL', reference: '0.4~4.8', resultDate: '2026-09-27', linked: true },
    { id: 'CUSTOM-HBA1C-PENDING', name: '谢某琴', index: 16, project: '糖化血红蛋白（HbA1c）', resultDate: '', linked: false },
    { id: 'CUSTOM-HOLTER', name: '许某宁', index: 18, project: '动态心电图', resultName: '动态心电图结论', value: '以窦性心律为主，未见明显心律失常。', unit: '', reference: '—', resultDate: '2026-09-27', linked: true, resultKind: '文本' }
  ],
  createRecord(template, example) {
    const record = structuredClone(template);
    const itemId = `${example.id}-ITEM`;
    const groupId = `${example.id}-PLAN`;
    const visitId = `${example.id}-RESULT`;
    const suffix = 9201 + this.cases.indexOf(example);
    record.id = example.id;
    record.name = example.name;
    record.identity = `3301**********${suffix}`;
    record.phone = `159****${suffix}`;
    record.items.push({ id: itemId, name: example.project, group: example.project, value: '', unit: '', category: '', reference: '', custom: true });
    const group = { id: groupId, items: [itemId], date: '2026-09-29', needsAssistant: false, assistant: '', lead: 1, source: '持续跟踪时设置', createdAt: '2026-09-23 10:30', reviewDecisions: {}, reviewOrderDecisions: {} };
    record.groups = [group];
    record.activeGroupIds = [groupId];
    record.reviewVisits = [];
    record._consultRecalls = [];
    record.history.push({ date: '2026-09-23 10:30', text: `新增自定义复查项目：${example.project}`, actor: record.doctor });
    if (example.resultDate) {
      const result = { itemId, name: example.resultName || example.project, group: example.project, value: example.value, unit: example.unit, reference: example.reference, abnormal: example.resultKind !== '文本' && example.id !== 'CUSTOM-TSH', resultKind: example.resultKind || '指标' };
      record.reviewVisits.push({ id: visitId, date: `${example.resultDate} 09:20:00`, diagnosis: '门诊复查；演示结果，待医生结合实际报告判断。', items: [result] });
      if (example.linked) {
        const decision = { decision: 'accepted', doctor: record.doctor, at: `${example.resultDate} 11:00`, reason: '' };
        group.reviewDecisions[`${visitId}|${itemId}`] = decision;
        group.reviewOrderDecisions[`${visitId}|${example.project}`] = decision;
      }
    }
    record._consultPlans = [{ id: groupId, item: `${example.project}（自定义）`, date: group.date, state: example.linked ? '已复查' : '待复查', source: group.source, projectSource: '自定义项目', notice: '无需通知', created: group.createdAt, actual: example.linked ? example.resultDate : '' }];
    return record;
  }
};
