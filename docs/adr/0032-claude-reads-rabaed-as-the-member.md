# Claude reads Rabaed as the Member who connected it

Members want to ask Claude about their work in Rabaed ("what is waiting on me?", "how many MARs are open in Electrical?"). Claude reaches outside services through the Model Context Protocol (MCP): a service offers a set of tools, and Claude calls them from Anthropic's cloud with a token the person granted. That is a new way for Project data to leave Rabaed, so it must obey `docs/visibility.md` exactly as the screens do.

We decided (the product owner, grilling of 2027-01-01) that **a Member may give Claude a Claude Connection, through which Claude reads Rabaed as that Member and changes nothing**.

- **It is the Member, never more.** Every call runs as the Member through the same reads and the same row-level security as the app (ADR 0007), checked at that moment. A narrowed Visibility, a removal from a Project or a withdrawn Participant takes effect at the next call. An item the Member can't see answers like one that doesn't exist. No Position, Authorized Person or Project Admin gets anything through Claude that their own screens don't show. It covers all the Member's Projects; Closed ones only when asked for.
- **Read only.** The tools are a closed list, and none creates, edits, sends, marks or generates anything. A read in the app that also writes (marking a notification as read, requesting a Working Copy) is not offered. The only things Rabaed writes are the connection and its access log.
- **The Member decides alone.** Any active Member may connect; their Company does not approve it. The connection is made by OAuth: the Member signs in on Rabaed's own page and allows it, so Claude never holds their password. Its token works only for these tools and is never a session of the app.
- **It ends** when the Member disconnects, after 30 days without use, and at once when their password changes or they are deactivated. A Rabaed Engineer can end one Member's connections, or switch the feature off for the Instance, from Rabaed Admin with a reason (ADR 0010).
- **Every call is recorded** in an append-only access log: who, when, the tool, what was asked (filters and search words included), the ids of the items returned, and the result, refused calls too. It does not copy the content returned. The Member's chat with Claude never reaches Rabaed, so it can't be recorded. The Member sees when each connection was last used; the log itself is read only in Rabaed Admin, with a reason.
- **First version:** Projects, Need My Action, Work Items (search, details, answers, history, Links), Packages, the Approved Supplier List, and counts Rabaed works out over what the Member sees. A Company's own internal content is included, marked as internal to that Company. Files (Documents, photos, Documental Records) come in a second version.
- **Claude only.** Rabaed gives a token only to Claude's own callback address. Claude Code, which calls back to the person's own computer, can't be told from any other program that does, so it is not accepted in the first version.
- **Where:** UAT first, with demo data. Off on the KSA Instance, since what a Member asks for goes to Anthropic, outside the Kingdom (ADR 0005). Whether production turns it on is decided with RP-1215.

## Considered Options

- **The Company's Authorized Person allows it first.** Recommended in the grilling and not chosen: the product owner wants each Member to connect with no step in between. A Member can already export what they see. The cost is that a Company can't stop its Members' use; only the Rabaed Engineers' switch can.
- **A separate MCP service with its own database access.** Rejected: a second read path would need every visibility rule written and tested again. The tools live in the customer api and call the reads it already has.
- **A personal key the Member copies into Claude.** Rejected: people paste keys into chats and files, and a key doesn't say which app holds it.
- **Any MCP app, not only Claude.** Deferred: the standard is open, so this is a change to what Rabaed accepts, not to what it offers.
- **Recording the content returned.** Rejected: it would copy every Company's data into a second place needing the same protection. The ids, with the item's own history, show what was read.

## Consequences

- The customer api becomes an OAuth authorization server for this one purpose, and its MCP address is public, as Claude calls it from Anthropic's cloud.
- MCP is a new leak channel: the PR that builds it adds its rule and its row to `docs/visibility.md`, and every tool ships with its scenarios at both seams.
- Rabaed had no record of what Members read. This log is the first, and covers Claude's reads only.
- Text on an item was typed by people in several Companies and could try to instruct Claude, which may hold other tools of the Member's. Results mark such text as content, which lowers that risk and doesn't remove it. Read-only tools mean nothing in Rabaed can be changed by it.
- Anthropic handles the data under its own terms once the Member asks for it, so the page where the Member allows the connection says so. Before production, Anthropic's retention terms are checked against the privacy policy.
- Claude's public directory, which would spare Members copying an address, is applied for once production is live.
