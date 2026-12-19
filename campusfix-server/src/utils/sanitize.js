import xss from "xss";

const xssOptions = {
  whiteList: {},
  stripIgnoreTag: true,
  stripIgnoreTagBody: ["script", "style"],
};

export function sanitizeText(value) {
  if (typeof value !== "string") return value;
  return xss(value.trim(), xssOptions);
}
