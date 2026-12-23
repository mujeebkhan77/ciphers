import { routes } from "./routing.js";
import { messages } from "./i18n.js";
import { effectiveDeadline } from "./tickets.js";

function timeSpan(ms, lang, roundedUp = false) {
  const minutes = Math.max(0, (roundedUp ? Math.ceil : Math.floor)(ms / 60000));
  if (ms < 60000) return lang === "ur" ? "ایک منٹ سے کم" : "less than a minute";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (lang === "ur") return [hours && hours + " گھنٹے", rest && rest + " منٹ"].filter(Boolean).join(" اور ");
  return [hours && hours + (hours === 1 ? " hour" : " hours"), rest && rest + (rest === 1 ? " minute" : " minutes")].filter(Boolean).join(" and ");
}

export function trackingScript(ticket, lang, status, id, now = Date.now()) {
  const route = routes[ticket.category][lang];
  const text = (ticket.privateReport ? messages[lang].safeShared : ticket.demoText?.[lang] ?? ticket.description ?? "").trim().replace(/\s+/g, " ");
  const shortened = text.length > 155 ? text.slice(0, 156).replace(/\s+\S*$/, "").slice(0, 155) + "…" : text;
  const deadline = effectiveDeadline(ticket);
  const confirmed = ticket.history?.findLast(event => event.type === "confirmed");
  const at = confirmed ? new Intl.DateTimeFormat(lang === "ur" ? "ur-PK" : "en-US", {
    dateStyle: "long", timeStyle: "short"
  }).format(confirmed.at) : "";

  if (lang === "ur") {
    const intro = `شکایت نمبر ${id}، ${route.department} کے پاس ہے۔`;
    const detail = shortened ? ` شکایت کا خلاصہ: ${shortened}۔` : "";
    switch (status) {
      case "active":
        return `${intro}${detail} جواب کی آخری مدت میں تقریباً ${timeSpan(deadline - now, lang, true)} باقی ہیں۔ آپ یہاں اس شکایت کی صورتِ حال دیکھ سکتے ہیں۔`;
      case "overdue":
        return `توجہ فرمائیں۔ ${intro} ادارے کی جواب دینے کی مدت ${timeSpan(now - deadline, lang)} پہلے گزر گئی ہے۔${detail} اعلیٰ اتھارٹی ${route.escalation} ہے۔ مقامی شکایت نامہ تیار کرنے کے لیے اعلیٰ اتھارٹی سے رجوع کرنے کا بٹن دبائیں۔`;
      case "pending":
        return `${intro} ادارے نے شکایت حل کی جانچ کے لیے تیار نشان زد کی ہے۔${detail} آپ کی منظوری کے بغیر شکایت بند نہیں ہوگی۔ مسئلہ حل ہو گیا ہے تو حل کی تصدیق کریں، ورنہ شکایت دوبارہ کھولیں۔`;
      case "resolved":
        return `شکایت نمبر ${id}، جو ${route.department} کے پاس تھی، حل ہو چکی ہے۔${at ? ` شہری نے ${at} کو حل کی تصدیق کی۔` : ""} اگر مسئلہ واپس آئے تو شکایت دوبارہ کھول سکتے ہیں۔`;
    }
  }

  const intro = `Ticket ${id} is with ${route.department}.`;
  const detail = shortened ? ` Here’s the issue in brief: ${shortened}${/[.!?…]$/.test(shortened) ? "" : "."}` : "";
  switch (status) {
    case "active":
      return `${intro}${detail} The department has about ${timeSpan(deadline - now, lang, true)} remaining to respond. Your ticket is being tracked here.`;
    case "overdue":
      return `Attention. ${intro} The department missed its response deadline by ${timeSpan(now - deadline, lang)}.${detail} The escalation authority is ${route.escalation}. Choose Escalate to Higher Authority to generate a local escalation slip.`;
    case "pending":
      return `${intro} The department marked this complaint ready for your review.${detail} It will stay open until you approve. Choose Confirm resolved if the issue is fixed, or Reopen complaint if it still needs attention.`;
    case "resolved":
      return `Ticket ${id} with ${route.department} is resolved.${at ? ` The citizen confirmed resolution on ${at}.` : ""} If the issue returns, you can reopen the complaint here.`;
  }
}
