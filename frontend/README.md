# Python Socratic Tutor frontend

The React chat sends the full conversation to the [Python backend](../backend/README.md). The backend runs the shared `range(1, 5)` exercise and needs no API key.

## Run locally

From the repository root, start the backend in one terminal.

```powershell
uv sync --locked
uv run fastapi dev backend/app.py
```

From the same repository root in a second terminal, install the frontend dependencies and start Vite.

```powershell
cd frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The backend URL defaults to `http://127.0.0.1:8000`. To change it, copy `.env.example` to `.env.local`, set `VITE_API_BASE_URL`, and restart Vite. A backend on another host must allow the frontend origin for CORS.

When working without the backend, set `VITE_CHAT_MODE=mock` in `.env.local` and restart Vite. The interface shows **Mock mode** and uses the [shared demo fixture](../demo/range-conversation.json). Remove that setting to use the backend again.

## Verify the chat

1. Select the starter question. The tutor should ask you to list the values.
2. Send “I'm stuck.” The tutor should give a hint. Send “4. So 5 is excluded?” and check that it explains `range(1, 6)`.
3. Select **New Chat**, start the exercise again, and send “It includes 5.” The tutor should ask a tracing question.
4. In API mode, stop the backend and send a message. The draft and transcript should stay in place. Restart the backend and use **Retry**. The transcript should gain one student message and one tutor reply.

Run `npm run build` to create `dist/`. To preview it on port 5173, stop the Vite development server and run `npm run preview`. The API URL and mode are set when the frontend is built.
