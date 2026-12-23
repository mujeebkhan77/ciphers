export const routes = {
  water: {
    hours: 24,
    en: { department: "WASA Lahore", office: "Water Operations Wing", escalation: "MD WASA / DC Office" },
    ur: { department: "واسا لاہور", office: "واٹر آپریشنز ونگ", escalation: "ایم ڈی واسا / ڈپٹی کمشنر کا دفتر" }
  },
  electricity: {
    hours: 12,
    en: { department: "LESCO", office: "Sub-Division Complaints Desk", escalation: "SE LESCO / Ombudsman" },
    ur: { department: "لیسکو", office: "سب ڈویژن شکایات ڈیسک", escalation: "سپرنٹنڈنگ انجینئر لیسکو / محتسب" }
  },
  hospital: {
    hours: 6,
    en: { department: "Health Department", office: "OPD Duty Desk", escalation: "Secretary Health" },
    ur: { department: "محکمہ صحت", office: "او پی ڈی ڈیوٹی ڈیسک", escalation: "سیکریٹری صحت" }
  },
  sanitation: {
    hours: 24,
    en: { department: "LWMC", office: "Zone Sanitation Desk", escalation: "CEO LWMC" },
    ur: { department: "ایل ڈبلیو ایم سی", office: "زون صفائی ڈیسک", escalation: "چیف ایگزیکٹو، ایل ڈبلیو ایم سی" }
  },
  safety: {
    hours: 4,
    en: { department: "Women Protection Cell", office: "Safe Focal Desk", escalation: "Ombudsperson / Higher Authority" },
    ur: { department: "خواتین تحفظ سیل", office: "تحفظ رابطہ ڈیسک", escalation: "محتسب / اعلیٰ اتھارٹی" }
  }
};

export function createRoutePreview({ cards, empty, details, status }) {
  let category;

  function render(language, copy) {
    for (const card of cards) {
      card.setAttribute("aria-pressed", String(card.dataset.category === category));
    }

    const route = routes[category];
    empty.hidden = Boolean(route);
    details.hidden = !route;
    if (!route) return;

    const fields = { ...route[language], deadline: `${route.hours} ${copy.hours}` };
    for (const entry of details.querySelectorAll("[data-route]")) {
      entry.textContent = fields[entry.dataset.route];
    }

    const announcement = `${copy.routed}. ${fields.department}.`;
    if (status.textContent !== announcement) status.textContent = announcement;
  }

  return {
    render,
    select(key, language, copy) {
      category = key;
      render(language, copy);
    }
  };
}
