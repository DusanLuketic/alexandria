# Writing rules (`en`)

These rules apply to each text that an agent writes in the data folder when the notes language is `en`: notes, topics, proposals and tickets. The rules follow ASD-STE100 Simplified Technical English.

## Words

- Use the simplest common word, with one meaning only: _use_, not _utilize_. _To_, not _in order to_.
- Technical names stay as they are: code identifiers, file paths, endpoints, product names and ticket IDs. Put code identifiers in backticks.
- Use one term for one thing in the full text. If you write _leave request_ one time, do not write _absence form_ later.
- Explain a term that a reader may not know in a few words at the first use.

## Verbs

- Use the active voice: _This change adds a check_, not _A check was added_.
- Use a verb for an action, not a noun: _checks the input_, not _performs a check of the input_.
- Use the present tense for what the system does now. Use the past tense for what happened.
- Do not use the -ing form of a verb as a noun or after a preposition when a simpler form is possible.

## Sentences

- Write one topic in each sentence.
- An instruction has a maximum of 20 words. A description has a maximum of 25 words.
- Write instructions in the imperative: _Run `pnpm db:migrate` before the deploy._
- Put a condition before its instruction: _If the migration fails, restore the backup._
- Use a vertical list for a sequence of steps or a series of items.
- Use a period between two statements. Do not use a semicolon. Use a colon only to introduce a list.

## Paragraphs

- Put the most important information first.
- Write one topic in each paragraph, with a maximum of six sentences.

## Example

Before:

> This proposal is basically about refactoring the approval flow in order to make use of the new service, which was introduced so that conflicts could be detected prior to the write.

After:

> The proposal moves the conflict check into the new service. The service finds conflicts before the write. Approval and creation use the same check.
