export function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

export function getErrorMessage(error) {
  return error?.message || "发生了一点问题，请稍后重试。";
}

export function formatDate(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric", month: "long", day: "numeric"
  }).format(new Date(value));
}

export function qs(name) {
  return new URLSearchParams(location.search).get(name);
}

export function showNotice(target, message, kind = "info") {
  const node = target.querySelector("[data-notice]");
  if (!node) return;
  node.textContent = message;
  node.dataset.kind = kind;
}
