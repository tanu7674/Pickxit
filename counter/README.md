# Download counter

Shows a real "photos downloaded so far" number on the home page. It needs a free Cloudflare account, because a GitHub Pages site can't store a number by itself.

1. In the Cloudflare dashboard, create a **D1 database** called `pikxit-counter`.
2. Create a **Worker** called `pikxit-counter`, and replace its code with `worker.js` from this folder.
3. In the Worker's settings, add a **D1 database binding** with the variable name `DB`, pointing to that database. Deploy it.
4. Open the Worker's address. You should see `{"downloads":0}`.
5. Put that address in `counterUrl`, in `CONFIG` near the start of the script in `index.html`.
6. Mention Cloudflare in `privacy.html`, because visitors' browsers will then contact it.

The number appears once it reaches 100. Each photo counts once, however many times it is saved. Someone determined could still add false counts, so use Google Analytics for decisions.

To see totals for each day, run `SELECT * FROM downloads ORDER BY day DESC` in the database's console.
