# Security review

In commit 01f94ca, test/core.test.mjs line 37 contained dummy URL user information in a rejection assertion. It never authenticated or made a network call. It was the only matching pattern in the commit. GitHub returned no secret alerts. GitGuardian’s private alert details were unavailable. The fixture now sets each prohibited field separately at runtime using random values and a reserved invalid domain. No real credential was identified. History is preserved.

Install Gitleaks and run `git config core.hooksPath .githooks`. The hook scans the staged diff and rejects credential-bearing URLs. CI scans history and the published artifact. Never paste credential values into issues. Report affected paths privately to the maintainer.

Private jobs, model transcripts, raw logs and SQLite records stay outside Git. Only the three reviewed aggregate files under runs/public are allowlisted. The browser demo ships two sanitized examples and public repository metadata. Prototypes run inside QuickJS without host bindings. Downloaded source remains untrusted. Use the standalone HTML app to run it in isolation. Optional profile files contain skills and a GitHub link in plain text. Keep them private. Loading a file never starts a job.
