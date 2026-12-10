# AgentBridge: market notes & opportunities

*Researched 23 Nov 2026. These notes cover what is happening in agentic commerce, the real problems merchants, shoppers and banks are hitting, and where AgentBridge can win with small additions to what we already have.*

---

## 1. Where the market is right now

| Signal | What it means for us |
|---|---|
| **Three protocol camps.** OpenAI/Stripe **ACP**, Google **UCP** (launched 2026; compatible with AP2, A2A and MCP), plus **MCP** tools used by Claude and others. Visa's *Intelligent Commerce Connect* already accepts TAP, MPP, ACP and UCP through one integration. | Merchants don't want one integration per protocol. Our "one backend, every protocol" pitch is exactly where the networks are heading. **UCP is the gap**, because we don't speak it yet. |
| **OpenAI scaled Instant Checkout back** to discovery plus redirect around March 2026. Only about a dozen Shopify merchants ever shipped on it. | Checkout inside the chat isn't solved by the agent platforms themselves. The value has moved to the merchant side: trust, rules and evidence. |
| **India: UPI is becoming agent-native.** Razorpay, NPCI and OpenAI piloted payments via UPI Reserve Pay and UPI Circle (Oct 2025). Razorpay and NPCI brought agentic UPI to Claude (Feb 2026). Pine Labs' **P3P** is live (Jun 2026). Reuters reports NPCI is preparing a **Unified Agent Protocol** for small payments with no approval per transaction (Sep 2026). The likely limits mirror the IoT delegation rules: **₹5,000 per transaction and ₹15,000 per month**. | Our spending rules are already shaped like UAP limits. We can ship "UPI-agent ready" defaults before UAP is final. |
| **Card networks verify agents with Web Bot Auth.** Visa TAP (`agent-browser-auth`, `agent-payer-auth`), Mastercard Agent Pay (`Agent-pay-auth`) and Amex ACE all sign HTTP requests, with public keys published in a directory. ChatGPT Agent Mode already signs its requests. | We can check those signatures and show a **"Verified agent" badge** at almost no cost. |
| **Consumers are hesitant.** Only **31%** are comfortable letting AI complete a payment. On automatic reorders, 49% say no, **35% say maybe** and 16% say yes (ESW Signals 2026). | The "maybe" group is won by visible, reversible control. That is our spending rules plus shopper approval. Lead the marketing with it. |
| **Banks are warning publicly.** NatWest, Bank of America, ING, Capital One and others published AI commerce principles in Sep 2026, citing gaps in scams, privacy and liability. | Merchants will be asked "can you prove the user authorised this?". Our signed mandates are that proof. |

## 2. Real problems we can solve (ranked by fit with what we already have)

### ① Chargebacks over "my agent did it, not me". This is the biggest one.
Chargebacks911, Justt, Infinicept and HLC all describe the same gap. Card disputes assume a human clicked "buy". When an agent buys under delegated authority, nobody can prove whether that specific purchase was in scope. *"That dispute is coming"*: when a shopper doesn't recognise a charge weeks later, merchants who lack an evidence trail lose by default.

**What we already have:** an ES256-signed (ECDSA P-256) mandate, a per-order policy decision with every check explained, and an event timeline.

**Small addition: a one-click "Dispute evidence pack" (PDF or JSON) per order.** It would contain the mandate and its signature, the scope the user set, the checks that passed, the exact approved cart hash, the time of approval and the payment reference. **Effort: about 1–2 days.** It could be sold as "win agent chargebacks in minutes".

### ② Telling real agents from bad bots
DataDome logged about 8 billion AI-agent requests in the first two months of 2026. The behavioural gap between legitimate automation and fraud is about 0.5 percentage points, so blocking all automation means declining real buyers.

**Small addition: verify Web Bot Auth signatures** (RFC 9421 message signatures against the Visa and Mastercard key directories) on incoming agent requests. Show **Verified by Visa TAP** or **Unverified agent** on each order, and add a policy check that reads *"Unverified agents always need shopper approval"*. **Effort: about 2–3 days.**

### ③ Prompt-injected agents and agent takeover
Palo Alto Unit 42 and Zscaler documented live campaigns where hidden text on web pages made agents pay attackers. Several models complied. A hijacked agent can buy fast across many stores.

**What we already have:** a hard budget, per-category autonomy levels and blocking by health tag.

**Small additions:**
- **Velocity and anomaly checks**: N orders in M minutes from one mandate, a sudden jump to a new category, or a cart unlike the shopper's history.
- **Intent echo**: store the user's original instruction on the mandate (as Mastercard's "Verifiable Intent" proposes) and flag carts that don't match it.

**Effort: about 1–2 days** for velocity checks.

### ④ Refund and promo abuse at machine speed
Agents can cycle promo codes, abuse referrals and industrialise "refund without return" (HLC).

**Small addition:** add per-mandate limits on **promo use and refunds** to the policy engine, plus a "this agent refunds a lot" signal. **Effort: about 1 day.**

### ⑤ India: get ready for the UPI Unified Agent Protocol
**Small additions:**
- A **"UPI agent" preset rule**: ₹5,000 per order, ₹15,000 per month, auto-buy only for daily essentials.
- A **UPI Reserve Pay** payment path next to the current Razorpay checkout.

This positions AgentBridge as *the merchant side of UAP* for Indian D2C stores. **Effort:** the preset takes hours. Reserve Pay depends on Razorpay API access.

### ⑥ Being discoverable to agents (UCP / Merchant Center)
Google UCP checkout uses Merchant Center feeds and a `native_commerce` attribute. New conversational fields (Q&A, compatible accessories, substitutes) are coming.

**Small addition:** export our catalogue as a **UCP-shaped feed** (the `products`/`variants` JSON) and add a **UCP endpoint** next to ACP, MCP and AP2. **Effort: about 3–5 days.** It would also make our "every protocol" claim true for Gemini and Google AI Mode.

### ⑦ The shopper's own "what did my agent buy?" view
Banks say consumers *"don't know who to turn to if things go wrong"*. We already have the shopper order page at `/o/[id]`.

**Small addition:** a **shopper ledger link** listing every order under a mandate, with "pause my agent" and "revoke" buttons. This turns a scary unknown into a visible control. **Effort: about 1 day.**

## 3. Suggested order

1. **Dispute evidence pack**: highest pain, mostly built already, easy to explain to merchants.
2. **Verified-agent badge (Web Bot Auth)**: visible trust signal, aligned with the card networks.
3. **Velocity and intent checks**: closes the prompt-injection story.
4. **UPI-agent preset plus shopper ledger**: the India go-to-market story.
5. **UCP endpoint**: completes protocol coverage.

## 4. Positioning line

> **AgentBridge lets any AI agent buy from your store, and proves every purchase was allowed.**
> One integration for ChatGPT, Claude and Gemini. Shopper-set spending rules. A signed record for every order, ready if anyone ever disputes it.

## Sources
- HLC, *Agentic payments and the new fraud landscape for retailers*: hlc.com
- Chargebacks911 via Finopotamus, *AI agents are creating a new era of dispute risk*
- ESW, *AI Shopping Agents and Fraud* (ESW Signals 2026; Reuters on six banks' principles, 22 Sep 2026)
- Corgi Labs, *Agentic Commerce Fraud* (DataDome agent traffic figures)
- Fintechlaw.ai, *Agentic Commerce Survived. Instant Checkout Did Not.*
- Reuters, *India preparing rollout of agentic payments on UPI* (1 Sep 2026); Yahoo Finance, *NPCI weighs agent protocol*
- Razorpay, *Agentic Payments & NPCI on Claude*; Appbrew, *Agentic Payments on UPI*
- Cloudflare, *Securing agentic commerce* (Web Bot Auth, Visa TAP, Mastercard Agent Pay)
- Mastercard Developers, *Level 1 Agentic Commerce guide*; Tacnode, *Visa Intelligent Commerce*
- Google, *Universal Commerce Protocol* (developers.google.com/merchant/ucp, ucp.dev); Semrush UCP guide
- Palo Alto Unit 42 and Zscaler ThreatLabz on indirect prompt injection targeting agents
