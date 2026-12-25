import { Effect } from "effect";
import { ExpectedError } from "./Invocation.ts";
import type { Message } from "./Message.ts";

export const expected = (reply: Message) => Effect.fail(new ExpectedError({ reply }));
