const HIGH_SURROGATE_END = /[\uD800-\uDBFF]$/u;

export const CUT_MARK = "…";

export const cutText = (text: string, limit: number) => {
  if (text.length <= limit) {
    return text;
  }

  const head = text.slice(0, limit - 1);

  if (HIGH_SURROGATE_END.test(head)) {
    return `${head.slice(0, -1)}${CUT_MARK}`;
  }

  return `${head}${CUT_MARK}`;
};
