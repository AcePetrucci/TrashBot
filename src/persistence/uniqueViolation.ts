import { Predicate } from "effect";
import type { SqlError } from "effect/sql";

const UNIQUE_FAILED = "UNIQUE constraint failed";

export const isUniqueViolation = ({ reason }: SqlError.SqlError) => {
  if (reason._tag === "UniqueViolation") {
    return true;
  }

  return (
    reason._tag === "ConstraintError" &&
    Predicate.hasProperty(reason.cause, "message") &&
    Predicate.isString(reason.cause.message) &&
    reason.cause.message.includes(UNIQUE_FAILED)
  );
};
