# Pour Decisions Agent

Make good ones about your NYC liquor license.

Presented at Claude Community x Tavily Build Day, New York, December 12, 2026. This archived copy keeps the deck viewable even if the original Google Slides link is removed.

[Download the PDF](pour-decisions-deck.pdf) · [Download the PowerPoint](pour-decisions-deck.pptx)

## Slide 1 — Pour Decisions Agent

![Slide 1](slides/slide-01.png)

- Make good ones about your NYC liquor license
- Nate · Tony · Hide | Track 2: Main Street

## Slide 2 — Serving drinks starts with a maze of questions

![Slide 2](slides/slide-02.png)

- New York City restaurant and bar owners wait >12 months for approvals that can be streamlined.
- Who do I contact?
- Which forms do I need?
- Where do I submit them?
- How long will it take?

## Slide 3 — Three bodies are involved, and the rules change

![Slide 3](slides/slide-03.png)

- **New York State Liquor Authority:** Issues the license. It is a state agency, not a city one.
- **Your community board:** Must be notified of an on-premises application and can send the State its opinion.
- **New York City agencies:** Handle the restaurant's other city permits.
- Notify the board 30 days before applying, or at the same time? Older State guidance says before. A 2025 change to State law allows notice at the same time, as long as the application waits 30 days. A static checklist can't keep up; our agent checks the current rule.
- Sources listed on the slide are sla.ny.gov/local-governments and SLA, Community Board Q&A (2023).

## Slide 4 — From one question to a filing plan

![Slide 4](slides/slide-04.png)

- **1. Intake** — The owner answers a few questions on the website: What are you stuck on?
- **2. Claude asks** — An agent converses with you to determine what you need: which filings, license type, board approvals, in what order.
- **3. Tavily checks** — Live search of official sources for current laws, rules and procedures. It identifies all forms, filings and board appearance scheduling.
- **4. Your plan** — Connects you to each form, pre-fills them and provides a guided timeline of what to file, in order, with turnaround times.

## Slide 5 — How Claude and Tavily power the agent

![Slide 5](slides/slide-05.png)

- **Claude API (Sonnet 5.5 with tool use)** — Asks follow-up questions, plans searches and page reads, orders steps, writes the plan.
- **Tavily (called live on every request)** — Search: ny.gov, nyc.gov only. Extract: reads forms and rules. Chained by Claude into research.
- **Claude Code (how we built it)** — Wrote the agent and API, locks sources to official sites, built this deck.
- Requirements met: uses both Claude and Tavily · Claude's reasoning with Tavily's live search and extract · built with Claude Code, the Claude API and Tavily.

## Slide 6 — Demo

![Slide 6](slides/slide-06.png)

- Intake → follow-up questions → forms and timeline

## Slide 7 — What's next

![Slide 7](slides/slide-07.png)

- **Watch for rule changes** — Tavily Monitor alerts owners when the State or city changes a requirement.
- **More permits** — The same flow for other permits, such as a food truck.
- **More languages** — Plans in the languages New York's business owners speak.

## Slide 8 — A clear, cited plan instead of a maze

![Slide 8](slides/slide-08.png)

- Pour Decisions Agent
- Nathaniel · Rickie · Hide
