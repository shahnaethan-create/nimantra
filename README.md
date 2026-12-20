# Nimantra: put your invitation app on the internet

Nimantra makes invitation cards for 648 festivals, national days and life events. Visitors type one line in any language, the AI writes and designs the card, and they share it to WhatsApp or Gmail.

This guide takes about 20 minutes. You need no coding and no money to start.

## What's in this folder

| File | What it does |
|---|---|
| `index.html` | The whole app: home page, card designer, editor and sharing |
| `festivals.json` | The 648 occasions and 190 countries |
| `functions/api/card.js` | The small server part that talks to the AI and keeps your key secret |
| `README.md` | This guide |

## Step 1: Get a free AI key (5 minutes)

1. Go to **aistudio.google.com** and sign in with your Google account.
2. Click **Get API key**, then **Create API key**.
3. Copy the key, which starts with `AIza…`. Keep it private. Never paste it into `index.html`, a chat or a public place.

The free tier is enough to start, but read "What it costs" below before you have real customers.

## Step 2: Put the files on GitHub (5 minutes)

1. Make a free account at **github.com**.
2. Click **+** (top right), then **New repository**. Name it `nimantra`, keep it **Public** or **Private**, and click **Create repository**.
3. On the next page click **uploading an existing file**.
4. Drag in **everything** from this folder: `index.html`, `festivals.json`, `README.md` and the whole `functions` folder. Check that the list shows `functions/api/card.js`.
5. Click **Commit changes**.

## Step 3: Publish it free with Cloudflare Pages (5 minutes)

1. Make a free account at **dash.cloudflare.com**.
2. Open **Workers & Pages**, click **Create**, choose the **Pages** tab, then **Connect to Git** (it may say *Import an existing Git repository*).
3. Pick your `nimantra` repository.
4. Under build settings set **Framework preset: None**, leave **Build command** empty, and set **Build output directory** to `/`.
5. Click **Save and Deploy**. After a minute you get a link such as `nimantra.pages.dev`.

Don't use the "drag and drop / upload assets" option. Cloudflare's drag-and-drop upload ignores the `functions` folder, so the AI would not work.

## Step 4: Add your AI key (2 minutes)

1. In your Cloudflare Pages project, open **Settings**, then **Variables and Secrets**.
2. Click **Add**, choose **Secret**, name it exactly `GEMINI_API_KEY` and paste your key.
3. Save, then open **Deployments** and click **Retry deployment** on the latest one so the key takes effect.
4. Open your site. Under the big text box it should say **"AI is on."**

That's it: your app is live. Share the link anywhere.

## Optional: your own domain

Buy a name such as `nimantra.in` (about ₹500–1,000 a year), then in Cloudflare Pages open **Custom domains** and follow the steps.

## What it costs (be honest with yourself here)

- **Cloudflare Pages:** the free plan serves the website without limit and allows 100,000 AI requests a day through the function. Vercel's free plan is *not* allowed for commercial use, which is why this guide uses Cloudflare.
- **Gemini free tier:** costs nothing but allows only a handful of AI requests per minute per project, and **Google may use free-tier prompts to improve its products**. If many people use the app at once, some will see "The AI is busy right now". Cards still work from templates when that happens.
- **When you grow:** turn on billing in Google AI Studio. One AI card uses roughly 2,000 tokens, which at current paid Gemini prices is well under ₹1 per card. Or use Claude instead (below) for the best writing.
- The app limits each visitor to 40 AI cards a day by default. Change it by adding a plain variable `DAILY_LIMIT_PER_IP`.

## Using Claude instead of Gemini

Add a secret named `ANTHROPIC_API_KEY` (from console.anthropic.com, paid) instead of, or as well as, the Gemini key. If both are set, Claude is used. You can pick the model with a plain variable `ANTHROPIC_MODEL`.

## Ideas for earning money

- Keep the free app with the small "made with nimantra" credit on every card. Every shared card advertises you.
- Charge for a "Pro" card: no credit, HD and all three sizes, for ₹29–99. You would add a payment button (for example Razorpay) next; ask Claude to help with that.
- Sell done-for-you wedding and event invites on Instagram and WhatsApp, using Nimantra to make them in minutes.
- Make seasonal packs before big festivals (Diwali, Eid, Christmas, Holi) and promote them two weeks before.

## If something doesn't work

| What you see | What to do |
|---|---|
| "AI isn't set up yet" | The secret name must be exactly `GEMINI_API_KEY`. Then redeploy (Step 4.3). |
| "The AI couldn't finish that one" on every try | Google may have renamed its models. In AI Studio, copy a current Flash model id and add it as a plain variable `GEMINI_MODEL`, then redeploy. |
| "The AI is busy right now" | You hit the free-tier limit. Wait a minute, or turn on billing. |
| Fonts look plain | The page loads its fonts from Google Fonts. Check the visitor's internet connection or ad blocker. |

## Good to know

- Festivals that follow lunar calendars (Diwali, Eid, Holi, Chinese New Year…) are listed by their usual month, because their dates move every year. The user types the real date on the card.
- Saved cards stay in each visitor's own browser. Nothing is stored on a server.
- On phones, **Share**, **WhatsApp** and **Gmail** open the phone's share sheet with the card image attached. On computers, the card downloads and WhatsApp Web or Gmail opens with the message ready, so the visitor attaches the downloaded image.
