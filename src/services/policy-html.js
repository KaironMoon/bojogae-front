function escapeHtml(text) {
  return String(text || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function inlineToHtml(nodes) {
  return (nodes || [])
    .map((node) => {
      if (typeof node === "string") return escapeHtml(node);
      if (node?.t === "br") return "<br />";
      if (node?.t === "strong") return `<strong>${inlineToHtml(node.c)}</strong>`;
      return "";
    })
    .join("");
}

function inlineToText(nodes) {
  return (nodes || [])
    .map((node) => {
      if (typeof node === "string") return node;
      if (node?.t === "br") return "\n";
      if (node?.t === "strong") return inlineToText(node.c);
      return "";
    })
    .join("");
}

function blockToHtml(block) {
  if (!block) return "";
  switch (block.t) {
    case "p":
      return `<p>${inlineToHtml(block.c)}</p>`;
    case "note":
      return `<p><em>${inlineToHtml(block.c)}</em></p>`;
    case "ul":
      return `<ul>${(block.c || []).map((item) => `<li>${inlineToHtml(item.c)}</li>`).join("")}</ul>`;
    case "box":
      return `<blockquote>${(block.c || []).map(blockToHtml).join("")}</blockquote>`;
    case "plans": {
      const rows = (block.c || [])
        .map(
          (plan) =>
            `<tr><td><strong>${inlineToHtml(plan.name)}</strong></td><td>${inlineToHtml(plan.desc)}</td></tr>`,
        )
        .join("");
      return `<table><thead><tr><th>요금제</th><th>이용 안내</th></tr></thead><tbody>${rows}</tbody></table>`;
    }
    default:
      return "";
  }
}

export function policyNoticeToText(policyDoc) {
  return inlineToText(policyDoc?.notice?.c).trim();
}

export function policyDocumentToHtml(policyDoc) {
  if (!policyDoc?.sections) return "";
  return policyDoc.sections
    .map((section) => {
      const heading = `<h2>${inlineToHtml(section.heading)}</h2>`;
      const body = (section.blocks || []).map(blockToHtml).join("");
      return `${heading}${body}`;
    })
    .join("\n");
}
