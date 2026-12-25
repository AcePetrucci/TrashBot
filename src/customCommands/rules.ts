import { BOT_COMMAND_NAMES } from "../invocation/BotCommand.ts";
import { nameKey } from "../persistence/nameKey.ts";

export const NAME_LIMIT = 32;
export const TEXT_LIMIT = 4096;

const FIRST_LETTER = /^\p{L}/u;
const SPACE_OR_BANG = /[\s!]/u;

export const nameProblem = (name: string) => {
  if (name.length > NAME_LIMIT) {
    return "bad";
  }

  if (!FIRST_LETTER.test(name)) {
    return "bad";
  }

  if (SPACE_OR_BANG.test(name)) {
    return "bad";
  }

  if (BOT_COMMAND_NAMES.has(nameKey(name))) {
    return "reserved";
  }

  return null;
};
