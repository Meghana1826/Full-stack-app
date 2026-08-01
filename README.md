# LiveBoard

A real, multi-user Kanban board — sign up, create boards, add columns and cards, and drag cards between columns with the order persisted server-side. Built as a full-stack portfolio project to demonstrate production-style backend engineering.

## The problem

Task boards are a well-understood UI pattern, which makes them a good vehicle for showing engineering judgment rather than novelty: authentication that's actually secure, data that's actually scoped per user, and state that survives a page reload and a server restart — not just `useState` in the browser.

## Approach

- **Auth is real, not decorative.** Passwords are hashed with `bcrypt` (salt rounds: 10) before they ever touch the database; the hash is `select: false` by default so a stray `find()` can't leak it. Sessions are stateless JSON Web Tokens, so the API doesn't need sticky sessions or a session store to scale horizontally.
- **Every board query is scoped to owner `req.user.id`.** There's no "board by ID" endpoint that trusts the ID alone — ownership is re-checked on every read and write, so one user can't view or edit another user's board just by guessing an ID (IDOR is one of the most common real-world API bugs).
- **Drag-and-drop persists to the database, not just to browser state.** Moving a card fires a `PATCH /boards/:id/move` call that removes the card from its source column, re-inserts it at the drop index in the destination column, and re-numbers the order field on both columns so the next page load renders the same layout you left.
- **No framework build step on the frontend.** Vanilla HTML/CSS/JS keeps the deployment to a single Express service with zero build tooling — one git push is the entire release process.

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Runtime | Node.js + Express | Minimal, well-documented, easy to reason about for a solo project |
| Database | MongoDB (Atlas free tier) + Mongoose | Board documents are naturally nested (board -> columns -> cards); a document model avoids 3 join tables for what is fundamentally one aggregate |
| Auth | JWT (jsonwebtoken) + bcryptjs | Stateless tokens mean the API needs zero session infrastructure to deploy |
| Frontend | Vanilla JS, HTML5 drag-and-drop | No build step; ships as static files from the same Express server |
| Deployment | Render (web service, free tier) | Native Node support, auto-deploy from GitHub, free HTTPS |

## Project structure

```text
liveboard/
├── server.js               # Express app entry point
├── config/
│   └── db.js               # MongoDB connection
├── models/
│   ├── User.js             # Schema + bcrypt password hashing hook
│   └── Board.js            # Board -> columns -> cards (embedded documents)
├── middleware/
│   └── auth.js             # JWT verification middleware
├── routes/
│   ├── auth.js             # register / login / me
│   └── boards.js           # CRUD for boards, columns, cards + drag-drop move
└── public/                 # Static frontend (HTML/CSS/vanilla JS)
    ├── index.html
    ├── css/
    │   └── style.css
    └── js/
        └── app.js
```

## Running locally

1. Clone repo:
   ```bash
   git clone https://github.com/Meghana1826/liveboard.git
   cd liveboard
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set environment variables:
   ```bash
   cp .env.example .env
   ```
4. Start development server:
   ```bash
   npm run dev
   ```
5. Open http://localhost:5000 in browser.

## Pushing to GitHub

```bash
git init
git add .
git commit -m "Initial commit: LiveBoard full-stack Kanban app"
git branch -M main
git remote add origin https://github.com/Meghana1826/liveboard.git
git push -u origin main
```

## License

MIT — feel free to use and adapt this project.
