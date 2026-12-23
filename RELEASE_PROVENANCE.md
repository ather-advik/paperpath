# Release provenance and eligibility

**Status.** The rules and local implementation sequence are documented. Entrant eligibility, the complete pre-event inventory, final publication rights and approval remain unconfirmed. Keep submission pending until those checks are resolved.

## Official rules checked December 23, 2026

| Check | Verified rule | PaperPath status |
| --- | --- | --- |
| Deadline | December 27, 2026, noon Eastern time, equivalent to 22:30 IST | Deadline verified |
| Event window | Kickoff December 19 at noon ET. The overview says building starts and submissions open December 20 at noon ET. The rules require substantial creation during the hackathon and disclosure of additions to pre-existing work | Representative local build records fall after both dates. Complete chronology and any reused PaperPath work require entrant confirmation |
| Student team | One to four current high school, undergraduate, or graduate students. All team members must be named. Geographic and organizer-related exclusions apply | Roster, student status and applicability of exclusions pending |
| Age and consent | Rules specify age 13 or the applicable legal age of consent. An entrant under 18 needs parent or legal guardian permission | Entrant confirmation pending |
| Prior entry | October 2026 ForgeHacks projects require clearly disclosed significant new work to be eligible for resubmission. One entry per team | Prior submission and team entry status pending |
| AI coding assistance | AI coding tools are permitted. The product’s practical use of AI is assessed separately | Disclosure is in AI_ASSISTANCE.md |
| Code and video | GitHub source with a clear README, public or privately shared with organizers for judging. Public demo video of no more than three minutes. Written project details, one track, title and short description | Local draft and source available. Verified links and submission approval pending |
| Submission rights | Team retains ownership and grants organizers and sponsors permission to promote the submitted materials in connection with the event | Rights and project license require owner approval |

[Official rules](https://forgehacks-december-2026.devpost.com/rules) · [Event schedule and submission requirements](https://forgehacks-december-2026.devpost.com/#requirements)

## Observed development history

The session records show the user providing the concept, requirements, acceptance criteria and feedback. The coordinated coding agents then implemented the initial browser app, OCR, synthetic fixtures and models, audited failure modes, and added the competition completeness review. The independent verification workstream checked keyboard focus and the staged suggestion interaction, challenged the benchmark interpretation, and verified the revised UI in Edge. The final model was selected on development data before the independent challenge was evaluated. [AI assistance](AI_ASSISTANCE.md) · [Competition handoff](PROMPT_4_HANDOFF.md) · [Benchmark comparison](BENCHMARK_COMPARISON.md) · [Verification](TEST_REPORT.md)

| Local artifact | Observed creation time in UTC |
| --- | --- |
| Initial development state | 2026-12-23 08:18:30 |
| Application entry `src/App.tsx` | 2026-12-23 08:20:15 |
| Original model archive `src/ml/historical-model.json` | 2026-12-23 09:09:07 |
| Audited model archive `src/ml/audited-model.json` | 2026-12-23 10:15:17 |
| Competition challenge JSON | 2026-12-23 10:17:15 |
| Competition research screenshot | 2026-12-23 10:25:26 |

These are observed Windows file creation metadata and corroborate the recorded sequence. They can be affected by copy and restore operations. The workspace had no discoverable Git history before release preparation. A release commit records packaging and cannot reconstruct prior commit dates. The dated parent directory describes the existing Town Story Engine workspace and does not establish a PaperPath development date. The previously existing Town Story Engine repository is outside the PaperPath deliverable. Upstream dependencies and Tesseract language assets predate the project and are identified separately. Original fixtures are fictional. The previously investigated FUNSD dataset was excluded. [Dataset attribution](DATASET_ATTRIBUTION.md) · [Dependency review](SECURITY.md)

Before submitting, confirm who is entering, current student status, applicable age and consent, previous participation, and any PaperPath material created before the event. Ask organizers to interpret ambiguous timing or material reuse if any emerges from authentic records. Preserve only shareable excerpts of those records in the public evidence package.

## Sponsor eligibility

The published Vixentio prize considers cooperation between multiple coding agents during development as well as products that coordinate agents. PaperPath has legitimate examples of scoped agents reporting model, design, and accessibility findings to an integration owner, including the repeated-label focus fix and accepted-link disclosure. Describe those examples and provide permissioned excerpts if requested. No Vixentio integration or prize qualification is established. [Published prizes](https://forgehacks-december-2026.devpost.com/#prizes)

Prelint has a separate published route involving actual Prelint setup, pull requests, an observed finding, and a tagged post before the deadline. There is no verified qualifying Prelint finding or tagged post for this project. [Published prizes](https://forgehacks-december-2026.devpost.com/#prizes)

