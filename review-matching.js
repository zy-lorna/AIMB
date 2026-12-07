// Shared result matching for the backend and consultation panel.
window.PostExamReviewMatching = (() => {
  const aliases = { 血糖: '生化', 血脂: '生化', 影像检查: 'B超' };
  const normalize = value => aliases[String(value || '').trim()] || String(value || '').trim();
  const day = value => Date.parse(String(value || '').slice(0, 10) + 'T00:00:00Z');
  const hasResult = row => {
    const value = String(row.value ?? '').trim();
    return value && !['—', '-', '复查结果'].includes(value);
  };
  const isCustom = (record, group) => group.items.some(id => record.items.find(item => item.id === id)?.custom);

  function orders(record, group) {
    const planned = day(group.date);
    if (!Number.isFinite(planned)) return [];
    const start = planned - 30 * 86400000;
    const end = planned + 30 * 86400000;
    return (record.reviewVisits || []).filter(visit => {
      const date = day(visit.date);
      return !visit.medicationOnly && date >= start && date <= end;
    }).flatMap(visit => {
      const byName = new Map();
      (visit.items || []).forEach(row => {
        const name = String(row.group || '').trim();
        if (!name) return;
        if (!byName.has(name)) byName.set(name, []);
        byName.get(name).push(row);
      });
      return [...byName].filter(([, rows]) => rows.some(hasResult))
        .map(([name, rows]) => ({ key: visit.id + '|' + name, name, date: visit.date, rows }));
    }).sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name, 'zh-CN'));
  }

  function matches(record, group) {
    if (isCustom(record, group)) return [];
    const items = group.items.map(id => record.items.find(item => item.id === id)).filter(Boolean);
    return orders(record, group).filter(order => items.some(item =>
      normalize(order.name) === normalize(item.group) ||
      order.rows.some(row => hasResult(row) && String(row.name || '').trim() === String(item.name || '').trim())
    ));
  }

  function confirmed(record, group) {
    if (!isCustom(record, group)) return matches(record, group);
    return orders(record, group).filter(order => group.reviewOrderDecisions?.[order.key]?.decision === 'accepted');
  }

  return { orders, matches, confirmed, isCustom };
})();
