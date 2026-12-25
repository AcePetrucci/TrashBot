const PLACEHOLDER = /\$\{([^}]*)\}/gu;

export const placeholders = (text: string) => [
  ...new Set(Array.from(text.matchAll(PLACEHOLDER), (match) => match[1] ?? "")),
];

const valuesFor = (names: ReadonlyArray<string>, input: string) => {
  if (names.length === 1) {
    return [input.trim()];
  }

  return input.split(",").map((value) => value.trim());
};

export const fill = (text: string, input: string) => {
  const names = placeholders(text);

  if (names.length === 0) {
    return text;
  }

  const values = valuesFor(names, input);
  const filled = new Map(names.map((name, index) => [name, values[index] ?? ""]));

  if ([...filled.values()].some((value) => value === "")) {
    return null;
  }

  return text.replace(PLACEHOLDER, (_match, name: string) => filled.get(name) ?? "");
};

export const usageLine = (name: string, text: string) =>
  `Use \`!${name} ${placeholders(text)
    .map((placeholder) => `<${placeholder}>`)
    .join(", ")}\`.`;
