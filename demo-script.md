# CampusCare Relay demo walkthrough
The demo is a compact presentation of real Node execution output, not a recorded production dashboard. All cases are synthetic. The static browser UI has the same engine (`agent.mjs`).

1. Problem: free-text reports miss details and may duplicate or conceal urgency.
2. Routine report: classify, check safety and open-ticket register, choose next action. The human approves local draft CC-104.
3. Duplicate report: same-location open ticket is flagged, saving another is blocked.
4. Hazard: safety policy overrides classifier and asks for human escalation. No external contact is made.
5. Low information: the agent requests clarification.
6. Test evidence: 11 deterministic checks passed; 12/12 on a small synthetic holdout, not real-world accuracy. Architecture runs locally without an API.
7. Limitations: no actual notifications, service directory or real campus data; no guarantee on classification.
