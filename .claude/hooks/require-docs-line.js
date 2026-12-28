// Claude Code hook (PreToolUse, Bash; see .claude/settings.json): refuses a
// `git commit` whose message has no "Docs:" line with the result of the docs
// check. It can't tell whether the check was thorough, only that its result
// was written down. Commits made outside Claude Code are not affected.
import { readFileSync } from 'node:fs';

const input = JSON.parse(readFileSync(0, 'utf-8'));
const command = String(input.tool_input?.command ?? '');

// `git … commit` where a command can start, not in a quoted search text
const isCommit =
  /(?:^|[;&|(])\s*(?:\w+=\S*\s+)*git(?:\s+-[Cc]\s+\S+|\s+--?\S+)*\s+commit(?![\w-])/mu.test(
    command,
  );
// At the start of a line or of an -m text, followed by a result
const hasDocsLine = /(?:^|["'])Docs:[ \t]*[^\s"']/mu.test(command);
// The message stays as it is, and with it the line it already has
const keepsMessage = /\s--no-edit\b/u.test(command);

if (isCommit && !hasDocsLine && !keepsMessage) {
  process.stderr.write(
    `Commit refused: the message has no "Docs:" line.

Check the docs first (verify skill, step 4): go through every place listed in
CONTRIBUTING.md, "Documentation", and search all file types, template and code
comments included, for the behaviour that changed, by its old wording too.
Then report the result per place to the user, and add one line to the message
(in the command itself, not in a file), for example:

Docs: updated docs/cli.md; checked README, PRD, theme templates: nothing to change

Don't write the line without having done the check.
`,
  );
  process.exitCode = 2;
}
