# Manual test steps: Pangandaran Hub

Follow these in order. Each step says what you should see. Instant Demo needs **no AI model and
no key**. Only the optional Live AI test at the end uses one.

## 0. Before you start

You need Node 22 and a desktop browser (Chrome, Chromium, Firefox or Edge).

**Use exactly `http://127.0.0.1:8090/`.** Do not open `http://localhost:8090/`. The three
businesses accept calls only from `127.0.0.1:8090`. At any other address the page shows
**"Wrong address"** with a link to the right one, and the demo button stays disabled.

## 1. Switch to local addresses and start the four sites

The repository is committed with the **production** (Vercel) addresses. For local testing, switch
the four sites to their local addresses first, from the repository root:

```shell
node examples/pangandaran_hub/tools/set-origins.mjs dev
```

It prints "Now: dev". Run `node examples/pangandaran_hub/tools/set-origins.mjs` with no argument
to see the current state. Switch back with `... set-origins.mjs prod` before you commit.

Then start the sites:

From the repository root (`agentic-web/`), in one terminal:

```shell
NODE=~/.nvm/versions/node/v22.24.0/bin/node
SERVE=skills/agentify-website/scripts/serve_site.mjs
$NODE $SERVE examples/pangandaran_hub           --host 127.0.0.1 --port 8090 &
$NODE $SERVE examples/teras_laut_guesthouse     --host 127.0.0.1 --port 8091 &
$NODE $SERVE examples/samudra_pangandaran_tours --host 127.0.0.1 --port 8092 &
$NODE $SERVE examples/pesisir_karya_umkm        --host 127.0.0.1 --port 8093 &
```

Keep that terminal open. Closing it stops the sites.

"Port 8090 is in use" means a server is already running there. Check which folder it serves:

```shell
ss -ltnp | grep -E ':809[0-3]'
ps -o args= -p <pid>
```

If an old server still serves `examples/ardianova_local_concierge` (the folder before the
rename), stop it with `kill <pid>` and start the new one.

**Check:** each of these opens in the browser and shows a page:
`http://127.0.0.1:8090/`, `:8091/`, `:8092/`, `:8093/`.

## 2. Open a clean browser window

Use a private or incognito window, so no saved settings or orders from earlier tries apply.
Open `http://127.0.0.1:8090/`.

**Expect:**
- The header says **Pangandaran Hub**.
- Under "Plan the trip", the status reads **"Ready. The demo needs no account or API key."**
  This can take a few seconds.
- "The request" lists: a stay for 4 people (2 nights, starting 2 days from today), a full-day
  tour (nature, water, sunset), gifts with no peanuts, and a package budget of Rp 2.000.000.

If the status stays at "Connecting the assistant…", see Troubleshooting.

## 3. Run the Instant Demo

Click **Run complete demo — no API key**. Clicking **Instant Demo** does the same.

**Expect:** the **Instant Demo** button looks pressed. The mode line says
"Mode: Instant Demo — Scripted local demo — no LLM or external API used".

Three consent cards appear in the chat, one at a time:

| Card | Business | Address |
| --- | --- | --- |
| 1 | Teras Laut Guesthouse (fictional) | 127.0.0.1:8091 |
| 2 | Samudra Pangandaran Tours (fictional) | 127.0.0.1:8092 |
| 3 | Pesisir Karya UMKM Collective (fictional) | 127.0.0.1:8093 |

Click **Allow** on each one. Not "Always allow", which saves the choice and skips the card next
time.

**Check on each card:** the quoted request lists only trip fields (dates, party size, budget,
preferences). There is no name, email, phone or key.

## 4. Check the package

After the third card, "Your package" appears above the chat.

**Expect:**
- Status: **Complete simulated package**.
- **Where to stay:** Family Courtyard Room, 2 nights, **Rp 850.000**.
- **Safe tour:** a timed itinerary, **Rp 400.000**. It has at least one yellow swap line: on
  the high-tide day a water activity is replaced, and the line gives the tide reason.
- **Local gifts:** banana chips, coconut sugar cookies and a woven pouch, **Rp 245.000**.
  Pickup is at Pantai Barat Cooperative Counter. There is a warning that listed ingredients are
  not proof of safety.
- Each card shows "Match x/y" with a score breakdown and **"commission used: no"**.
- **What you pay:** coordination fee Rp 25.000, **Total Rp 1.520.000**, remaining of budget
  Rp 480.000.
- **Who receives what:** commissions of 5%, 7% and 3%, and **Pangandaran Hub earns Rp 102.850**.

## 5. Check the proof tabs

Under "Proof: what happened and where data went":

- **Flow:** a list of agent steps across all four sites.
- **Data:** mode "Scripted local demo", model provider "none", and the fields each business
  received. Requests made by the page are the four `127.0.0.1:809x` addresses only, with
  **blocked: 0**.
- **Money:** the same totals as step 4, and "Commission used in ranking: no".
- **Transaction:** "No reservation has been started."

**Keyboard:** click the Flow tab, then press the Right arrow, End and Home. The selected tab
and the visible panel change together.

## 6. Reserve the gift pickup (lost-reply simulation)

Click **Reserve the gift pickup (simulate a lost reply)**.

1. A consent card for Pesisir Karya appears. Click **Allow**.
2. A prompt says Pesisir Karya will open its own window. Click **Open Pesisir Karya…**. If the
   browser blocks the popup, allow popups for `127.0.0.1:8090` and try again.
3. In the Pesisir window: the order shows the three items, the pickup place and **Total:
   Rp 245.000 (simulated)**. Type any pickup name, for example `Rina`, and click **Confirm
   simulated order**.
4. The window reports that the reply was lost, then closes.
5. A second prompt says Pesisir Karya will open its own window. Click **Open Pesisir Karya…**
   again. A small window says "Pesisir Karya is checking your simulated order" and closes by
   itself. This is the status read. It runs in Pesisir's own window because its orders are kept
   in Pesisir's own browser storage.

**Expect:**
- In the **Transaction** tab, the timeline reads proposed → unknown → reconciled.
- The reference is `DEMO-PK-0000n` and the tab shows **Write attempts: 1**. It says the write
  was not repeated and a status read found the order.
- The chat ends with "Reservation reconciled … never by a second write. No payment was taken."
- The pickup name you typed appears nowhere on the Pangandaran Hub page.

## 7. Decline one business

Reload the page, click **Run complete demo — no API key** again, and click **Allow** for the
first two cards. On the Pesisir Karya card, click **Decline**.

**Expect:**
- Status: **Partial package**.
- The stay and tour still appear.
- **No gifts are shown.**
- A line says Pesisir Karya was declined.
- The total covers only the stay, the tour and the fee.

## 8. Mobile layout

Open the browser's developer tools and turn on device mode at **360 px** wide. Reload and scroll
the whole page.

**Expect:** nothing is cut off on the right, and the page does not scroll sideways.

## 9. Wrong address (optional)

Open `http://localhost:8090/`.

**Expect:**
- A **"Wrong address"** notice with a link to `http://127.0.0.1:8090/`.
- The demo buttons are disabled.

## 10. Live AI (optional, needs a model)

Your AI provider must allow browser requests (CORS) from `http://127.0.0.1:8090`.

1. Click **Model settings**. Enter the provider URL (for example `http://localhost:3001/v1`),
   a model that supports tool calling, and your key. Click **Save**.
2. Click **Live AI**. Type a full request, for example:

   > Plan my trip with all three businesses. Do not ask me questions. Stay: check in
   > <date in 2 days>, check out <date in 4 days>, 4 people, accommodation budget Rp 900,000.
   > Tour: full day, nature, water and sunset, budget Rp 600,000. Gifts: no peanuts, not
   > fragile, shelf life at least 7 days, budget Rp 300,000. Total budget Rp 2,000,000.

3. Allow each consent card.

**Expect:** the same three consent cards and a package. Free-tier models can be slow or hit
limits. When that happens the page says so, for example "reached its limit (HTTP 429)" or "did
not finish within the 90 seconds each message gets". That is a provider limit, not a site
fault. Instant Demo is unaffected.

## 11. The live Vercel sites

No servers or switching needed. Open **https://pangandaran-hub.vercel.app/** in a private window
and repeat steps 2 to 8. Differences from local:

- Consent cards show `teraslautguesthouse.vercel.app`, `samudrapangandarantours.vercel.app` and
  `pesisirkaryaumkm.vercel.app` in place of the `127.0.0.1` addresses.
- The Data tab lists those three addresses plus `pangandaran-hub.vercel.app`, with **blocked: 0**.
- The reservation popup opens on `pesisirkaryaumkm.vercel.app`.
- Opening a preview deployment address (the long `pangandaran-hub-<id>-….vercel.app` kind) shows
  **"Wrong address"**. Only the main address works, because the businesses accept exactly that one.

## Troubleshooting

| What you see | Likely cause | What to do |
| --- | --- | --- |
| "Wrong address" notice, or both businesses "declined" without you clicking Decline | Site opened as `localhost`, or origins still set to `prod` | Use `http://127.0.0.1:8090/` and run `set-origins.mjs dev` |
| Page does not load, or "This site can't be reached" | Servers not running | Repeat step 1 and keep the terminal open |
| Stuck on "Connecting the assistant…" | 8090 serves an old folder, or a file failed to load | Check step 1; open developer tools → Console for errors |
| Demo answers "Live AI" and does nothing | You typed your own question in Instant Demo | Instant Demo only runs its fixed scenario. Use the button, or switch to Live AI |
| No consent cards appear | A card was answered "Always allow" or "Decline" earlier | Use a fresh private window |
| Popup never opens in step 6 | Popup blocked | Allow popups for `127.0.0.1:8090` |
| Live AI: 401 | Wrong key | Fix it in Model settings |
| Live AI: 429 or time-out | Free-tier limit or slow model | Wait, or pick a faster model |

## Automated equivalent

The same checks run unattended (Node 22, sites running):

```shell
cd examples/pangandaran_hub
npm test
node tests/browser/check-ui.mjs        # steps 3, 4, 5, 7 and 8
ORIGINS=prod node tests/browser/check-ui.mjs   # the same against the Vercel sites
node tests/browser/run-demo.mjs        # steps 3 to 6, printed
node tests/browser/check-redirect.mjs  # a redirecting business is refused
```
