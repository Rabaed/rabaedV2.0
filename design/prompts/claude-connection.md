# Design request: Connect Claude page and Allow page (spec RP-1328)

Self-contained: paste everything below the line. It repeats what it needs from the shared brief in `design-requests-2026-10-07.md`. Decisions: ADR 0032.

---

Design two pages for **Rabaed**, a construction management platform for companies in Saudi Arabia. Use the existing Rabaed design system in this project: its type, spacing, colours, cards, buttons, switches and dialogs. Create no new visual style.

## What the feature is

A Member (a person with a Rabaed login) can let **Claude**, Anthropic's AI assistant, read their work in Rabaed. They can then ask Claude "what is waiting on me?" and get the answer from Rabaed.

- Claude sees exactly what this Member sees on their own screens, never more.
- Claude can only read. It can't create, edit, send or approve anything.
- Each Member decides for themselves. No Company approval is needed.
- The connection starts **in Claude**, not in Rabaed: the Member copies Rabaed's address, adds it in Claude, and Claude then opens Rabaed's Allow page. So there is no "Connect" button that connects by itself.

## Page 1: Connect Claude

Inside the app shell, opened from the Member's **Profile & notifications** page. Also show the small card or row on that page that opens it.

Content, in this order:

1. **Title:** Connect Claude. **One line under it:** "Ask Claude about your work in Rabaed. Claude sees only what you can see, and can't change anything."
2. **How to connect**, as short numbered steps:
   1. Copy the Rabaed address. Show `https://rabaed.example/mcp` in a read-only field with a **Copy** button, and its "Copied" state.
   2. In Claude, open Settings, then Connectors, and add a custom connector with this address.
   3. Sign in to Rabaed when Claude asks, and choose Allow.
3. **A note for work plans:** "On a Claude Team or Enterprise plan, a Claude admin in your organization must add Rabaed first."
4. **Your connections:** one row for each, with "Claude", "Connected on 2 Jan 2027", "Last used today at 10:42" and a **Disconnect** button. A Member can have more than one.
   - Line under the list: "A connection ends by itself after 30 days without use, and when your password changes."
   - Only this Member sees the list. Nobody else in their Company does.
5. **Disconnect** opens a small confirmation: "Disconnect Claude? Claude stops reading Rabaed at once. You can connect again at any time." Buttons: Disconnect, Cancel.

States to draw:

- No connection yet (the steps lead the page)
- One connection
- Three connections, one never used ("Not used yet")
- The Disconnect confirmation
- Just disconnected, with a short confirmation message
- Connecting Claude is switched off: "Connecting Claude is not available right now." No steps, no address
- Loading, and an error: "Something went wrong. Try again."

## Page 2: Allow

**Outside** the app shell, in the same family as the Rabaed sign-in page. Claude opens it in a browser, often on a phone. A Member who isn't signed in sees the normal sign-in page first, then this page. It must look official and calm, and be quick to read.

Content, in this order:

1. The Rabaed logo and the language switch (العربية / English).
2. **Title:** "Allow Claude to read your Rabaed work?"
3. **Who is connecting:** the Member's name, email and Company, clearly visible: "Hafiz · hafiz@example.com · TMC Constructions". Beside it, a quiet link: "Not you? Sign in as someone else".
4. **Claude can read what you can see:** your Projects, Work Items with their details and history, Packages, Approved Supplier Lists, and your Company's internal notes on them.
5. **Claude can't:** create, edit, send or approve anything, or see anything you can't.
6. **Where it goes:** "What you ask for is sent to Anthropic, the company that makes Claude." This must be easy to notice, not small print.
7. **Buttons:** **Allow** (primary) and **Don't allow**. Both must be easy to find and the same size. Don't hide or weaken "Don't allow".
8. Quiet line: "You can disconnect at any time in your Rabaed profile."

States to draw:

- The normal page
- Allow pressed: working, buttons disabled
- This request can't be used (expired, or not from Claude): "This connection request is no longer valid. Start again from Claude." No Allow button
- Connecting Claude is switched off: "Connecting Claude is not available right now."
- Error: "Something went wrong. Try again."

After Allow or Don't allow the browser returns to Claude, so no success page is needed.

## Rules for both pages

- **Languages:** English and Arabic for every frame. Arabic mirrors the whole layout, right to left. Latin digits in both languages. The Rabaed address and email addresses always read left to right, also inside Arabic text.
- **Words:** say "Member", never "user". Say "Claude" for the assistant. Say "connection", never "integration", "token", "OAuth" or "MCP".
- **Dates:** never show a due date, deadline or countdown. Don't show "expires in 12 days".
- **Claude's name:** write it as text. Don't draw or invent a Claude or Anthropic logo; leave a neutral icon.
- **Accessibility:** every control works by keyboard with a visible focus, text contrast is at least 4.5:1, and touch targets are at least 44 px on a phone.
- **Mock data:** only the names above. No real people, phone numbers or addresses.

## Frames

- **Connect Claude:** desktop 1366 and 1920, tablet 820, phone 402.
- **Allow:** desktop 1366 and phone 402. Design the phone first.
- Each in English and Arabic. Draw the other states at desktop 1366 and phone 402.
