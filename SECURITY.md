# Security policy

The 0.9.0 beta is not independently security-audited. Please use GitHub's private vulnerability reporting (if enabled) through the Security tab. Do not publish credentials, session headers, tokens, student IDs, raw HAR files, or private reservation records in public issues. If private reporting is unavailable, request a private contact without sharing sensitive details.

## Maintainer checklist

- Enable two-factor authentication and private vulnerability reporting.
- Verify university rules and allowed polling rates before broad distribution.
- Test Chrome on several authorized accounts; verify account switching, multi-tab use, session expiry, and reservation state after failures.
- Review the same-origin message bridge, in-memory session-header reuse, and all mutation safeguards; same-origin messages alone are not a security boundary.
- Verify each release archive matches the reviewed source; never include technical reports or personal screenshots.
- No stable 1.0.0 before live testing and independent review.
