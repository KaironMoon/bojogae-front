// Normalize numeric/string draft premiums so number inputs never receive comma-formatted strings.
export function normalizeDraftPremium(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : null;
  if (typeof value === "string") {
    const cleaned = value.replace(/[\s,]/g, "");
    return /^\d+(?:\.\d{1,2})?$/.test(cleaned) ? cleaned : null;
  }
  return null;
}

// Preserve edits made while the document request was in flight.
export function mergeContractDraft(current, baseline, draft, editing = false, sourceCustomer) {
  const next = { ...current };
  for (const [field, rawValue] of Object.entries(draft)) {
    if (field === "parties" || (editing && field === "establishment_date")) continue;
    const value = field === "premium" ? normalizeDraftPremium(rawValue) : rawValue;
    if (JSON.stringify(current[field]) === JSON.stringify(baseline[field])) next[field] = value;
  }
  if (draft.parties?.length && JSON.stringify(current.parties) === JSON.stringify(baseline.parties)) {
    const remaining = current.parties.map(person => person.customer_id === sourceCustomer?.customer_id && !person.name
      ? { ...person, ...sourceCustomer, role: person.role } : person);
    const people = draft.parties.map(person => {
      const index = remaining.findIndex(p => (p.role === person.role || p.customer_id)
        && ((!p.name && !p.customer_id) || p.name?.trim() === person.name?.trim()));
      const original = index < 0 ? {} : remaining.splice(index, 1)[0];
      return { ...original, ...person, customer_id: original.customer_id || null, same_as_holder: false, details_confirmed: true };
    });
    next.parties = [...remaining.filter(p => p.customer_id), ...people, ...remaining.filter(p => !p.customer_id && p.name)].slice(0, 20);
  }
  return next;
}

export function applyContractDraft(current, baseline, draft, editing, sourceCustomer, previous) {
  const restored = { ...current };
  const original = { ...baseline };
  if (previous) {
    for (const field of Object.keys(previous.after)) {
      if (JSON.stringify(previous.before[field]) === JSON.stringify(previous.after[field])) continue;
      if (JSON.stringify(restored[field]) === JSON.stringify(previous.after[field])) restored[field] = previous.before[field];
      if (JSON.stringify(original[field]) === JSON.stringify(previous.after[field])) original[field] = previous.before[field];
    }
  }
  return { before: restored, after: mergeContractDraft(restored, original, draft, editing, sourceCustomer) };
}
