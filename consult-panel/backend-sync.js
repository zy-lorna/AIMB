// Keep backend-owned examination data current when the backend is a separate tab.
(function () {
  const syncKey = 'post-exam-backend-to-consult-v1';
  let lastPayload = '';

  function syncFromBackend() {
    const payload = localStorage.getItem(syncKey);
    if (!payload || payload === lastPayload) return;
    let records;
    try {
      records = JSON.parse(payload).records;
    } catch {
      return;
    }
    if (!Array.isArray(records)) return;
    lastPayload = payload;
    let changed = false;
    for (const record of records) {
      const current = patients.find(patient => patient.id === record.id);
      if (!current) continue;
      for (const field of ['status', 'category', 'normal', 'informed', 'followDue',
        'closedDate', 'referral', 'items', 'abnormal', 'history', 'backendRecord', 'plans']) {
        current[field] = record[field];
      }
      changed = true;
    }
    if (!changed) return;
    save();
    if (state.view === 'panel' && state.selectedPlan &&
        !patient()?.plans.some(plan => plan.id === state.selectedPlan)) {
      state.selectedPlan = null;
    }
    if (state.view === 'panel' && state.drawer && state.drawerKind === 'exam') {
      renderPanel();
      document.querySelector('#backend-detail-frame')?.contentWindow?.postMessage({
        type: 'consult-open', patient: patient(), tab: state.tab,
        planId: state.selectedPlan
      }, '*');
    } else {
      render();
    }
  }

  window.addEventListener('storage', event => {
    if (event.key === syncKey) syncFromBackend();
  });
  window.addEventListener('focus', syncFromBackend);
  window.addEventListener('pageshow', syncFromBackend);
  syncFromBackend();
})();
