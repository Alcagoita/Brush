# KAN-592: a model proposes, the owner decides

`cloudflare/extraction/triage_places.py` asks a small model on Cloudflare's AI what a doubtful place is. It runs by hand, never from the app or the Worker, and writes nothing to the places database.

| Command | What it does |
|---|---|
| `score <run>` | Asks about the owner's decisions of KAN-590 and counts right, wrong and no answer |
| `propose <run> <places.csv>` | Writes `<run>.tsv`, one proposal a line with an empty verdict. Refuses Portugal, which is finished |
| `accept <run>.tsv --ticket KAN-… --decided YYYY-MM-DD` | Adds the lines marked `approve` to the test set |

A proposal with the wrong shape, or one the model is not sure of, is no answer.

**Cost.** Each call is counted in the run file before it is made. The default cap is 200 neurons a day, over all runs: what the surprise paintings (KAN-685) always leave of the 10,000 free ones. `--cap` changes it for one run. The cap counts the runs of one checkout: two worktrees do not see each other.

**Reviewing.** Only the verdict is read from the review file; the place and the proposal come from the run file beside it, so commit both. A line whose name, type or brand was changed is refused: reject it instead. A leading `'` only keeps a spreadsheet from reading the value as a formula.

## First score, 2027-01-02

`@cf/zai-org/glm-4.7-flash`, 286 cases that a name and a category can answer, one try, 601 neurons. Full list: [owner-decisions-glm-4.7-flash.md](owner-decisions-glm-4.7-flash.md).

**When it was sure, it was right 59 times and wrong 116.** It gave no usable answer to the other 111. Not good enough to propose anything.

54 of those 111 were thrown away for their shape. Ten of them asked again showed why: types that are not on the list ("optician", "tailor"), or a shop kind without `store:`. Had all 54 been right, it would still be wrong in about half of its answers.

- It does not know which brands changed name.
- It kept 37 of the 40 van-hire desks inside shops, which the question told it to skip.
- It makes things up with confidence: Santini a butcher, Tous a lottery chain, 5àsec a hardware chain.
- Its best result is estate sellers: 18 of 22 skipped.

**Not scored:** cuisine. The test set has no decision about one, and the tool does not propose one. Places that need a position or a neighbour (landmarks, copies) are left out too.
