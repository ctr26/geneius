# Phylogenius - Development Notes

Node build that turns the markdown card decks into HTML cards, A4 print sheets, a rulebook and PDFs.
See `README.md` for the decks, commands and the markdown table contract.

## Git Workflow

**Work locally, PRs are the audit trail.**
- Build, test and verify every change on your machine before pushing:
  `npm test`, then `npm run build` (cards, rulebook and PDFs). Open the PDFs or sheet HTML to check the output.
- CI confirms the result. It is not the place to find out whether a change works.
- Every change goes through a branch and a PR, never a direct push to `main`.
  The PR description records what changed, why, and how it was verified.
- Commits are atomic with informative messages: `[feat] ...`, `[fix] ...`, `[docs] ...`, `[content] ...`.
- The build must never need the network: fonts are self-hosted in `styles/fonts`.
