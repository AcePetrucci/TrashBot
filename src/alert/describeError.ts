import { Predicate } from "effect";

export const describeError = (error: unknown) => {
  if (Predicate.hasProperty(error, "_tag")) {
    return {
      tag: String(error._tag),
      message: Predicate.hasProperty(error, "message") ? String(error.message) : "",
    };
  }

  if (error instanceof Error) {
    return { tag: error.name, message: error.message };
  }

  return { tag: "Defect", message: "" };
};
