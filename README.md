# Apex Ventures

Inventory, purchase orders, and invoices in one website. This replaces the day-to-day work you do in Fishbowl and QuickBooks. You do not need to write code or use a terminal.

## Before the site will open your data

Do these steps in order.

### 1. Run two SQL files in Supabase

1. Open your Supabase project: [ayipoloolcqzchbeqeri](https://supabase.com/dashboard/project/ayipoloolcqzchbeqeri).
2. Click **SQL Editor** on the left, then **New query**.
3. On GitHub, open `supabase/migrations/001_security.sql`, select the whole file, and copy it.
4. Paste it into the SQL Editor and click **Run**. Wait until it says success.
5. Click **New query** again. Copy all of `supabase/migrations/002_payments_and_accounts.sql`, paste it, and click **Run**.

File 1 lets a signed-in person use the tables and stops the public internet from reading them. File 2 adds payment records, a reorder point on products, and empty bookkeeping tables for a later phase. Run file 1 first. Both files are safe to run again if you are not sure they finished.

### 2. Add the connection settings in Vercel

1. Open the Vercel project that deploys this repository.
2. Go to **Settings → Environment Variables**.
3. Add these two. Apply them to Production (and Preview, if you use preview links).

| Name | Where to copy the value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → **Project Settings** (gear) → **API** → **Project URL**. It is `https://ayipoloolcqzchbeqeri.supabase.co`. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The same API page. Copy the **publishable** key. Older screens call it the **anon** / **public** key. |

Do not paste the **secret** key or the **service_role** key. Those must stay in Supabase.

4. Open **Deployments**, open the latest one, and click **Redeploy**. Vercel only picks up these values when it builds again.

### 3. Create your sign-in

1. In Supabase, open **Authentication → Users → Add user → Create new user**.
2. Enter the email and password you want to use.
3. Turn on **Auto Confirm User** so you can sign in immediately.
4. Open **Authentication → Sign In / Providers** (or **Providers → Email**) and turn **off** “Enable sign ups” / “Allow new users to sign up”.

Anyone who can sign in can see every product, invoice, and purchase order. The website itself has no sign-up page, but Supabase will still accept new accounts until you turn that switch off.

### 4. Sign in

Open the Vercel site address and sign in with that email and password.

If you forget the password, set a new one under **Authentication → Users**. This version does not email a reset link.

## What the screens do

- **Dashboard** — stock value by warehouse, low stock, open invoices, open purchase orders.
- **Inventory** — on-hand quantity in each warehouse, search, add or edit a product, adjust stock, transfer between warehouses.
- **Purchase orders** — supplier, warehouse, and lines. Saving does not add stock. **Receive stock** does, when the goods arrive.
- **Invoices** — customer, warehouse, channel (Wholesale, Best Buy, eBay, Walmart), and lines. **Save invoice** removes the stock. **Mark paid** when the customer pays. **Print** opens a clean invoice.
- **Customers** and **Suppliers** — list, add, edit. You can also type a new name while writing an invoice or purchase order.
- **AR / AP** — unpaid invoices and open purchase orders in aging buckets (current, 1–30, 31–60, 61–90, over 90). After file 2, received purchase orders that are not paid yet show under bills to pay.

On an invoice or purchase order, Enter on a price adds the next line. Ctrl+Enter (or Cmd+Enter) saves.

## How this version counts things

- Low stock means a warehouse has the reorder point or fewer. After file 2 that number starts at 5 and you can change it on the product. Before file 2, the screen uses 5.
- Amber counts are low. Red means none on hand. A brand-new product with no stock row yet is not listed as low.
- Stock value is on-hand quantity times the cost on the product. Receiving a purchase order does not change that cost. The cost you type on the purchase order is kept on that order.
- Saving an invoice copies the product cost onto the line for a later cost-of-goods report. There is no separate sales-tax line.
- “Overdue” uses US Eastern time.
- Confirming an invoice reduces on-hand stock right away. It does not reserve stock first.
- Purchase-order status moves from Ordered to Received when you receive it. Partly received orders stay Partial.
- Invoice status is Draft, Unpaid, Paid, or Void. Void puts the stock back. A paid invoice has to be unmarked before it can be voided.
- The sales channel is stored on the invoice. Most invoices will be Wholesale.
- Full double-entry bookkeeping and bank or credit-card matching are not built yet. File 2 creates the chart of accounts and journal tables so that can be added later without starting over. Nothing posts to those journals today.
- Stock updates are saved as a series of writes. At about 15 invoices a day that is reliable. They are also safe to retry: confirming or receiving the same document again will not move the stock twice.
