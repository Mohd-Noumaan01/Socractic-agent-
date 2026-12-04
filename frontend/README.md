# Python Socratic Tutor frontend

The React chat sends the full conversation to the [Python backend](../backend/README.md). Live tutoring uses a model through the backend.

## Run locally

Copy the repository-root `.env.example` to `.env` and add your Gemini API key there. The frontend uses its own optional environment file for the API address and mock mode. Run these commands from the repository root in one terminal.

```powershell
uv sync --locked
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
uv run --env-file .env fastapi dev backend/app.py
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). FastAPI serves the built React chat and the chat API from that address. Run the build again after editing the React files. On macOS or Linux, use `npm` instead of `npm.cmd`.

## Develop with Vite

Start the backend with the same FastAPI command. From the repository root in a second terminal, start Vite.

```powershell
cd frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The Vite dev server connects to `http://127.0.0.1:8000` by default. The built app connects to the same address that serves the chat. To override either default, copy `.env.example` to `.env.local` and set `VITE_API_BASE_URL`. Restart Vite or rebuild after changing it. A backend on another host must allow the frontend origin for CORS.

When working without the backend, set `VITE_CHAT_MODE=mock` in `.env.local` and restart Vite. The interface shows **Mock mode** and uses the [shared demo fixture](../demo/range-conversation.json). Remove that setting to use the backend again.

## Verify the chat

1. Select the starter question. The tutor should ask you to list the values.
2. Send “I'm stuck.” The tutor should give a hint. Send “4. So 5 is excluded?” and check that it explains `range(1, 6)`.
3. Select **New Chat**, start the exercise again, and send “It includes 5.” The tutor should ask a tracing question.
4. In API mode, stop the backend and send a message. The draft and transcript should stay in place. Restart the backend and use **Retry**. The transcript should gain one student message and one tutor reply.

To preview the built frontend on port 5173, stop the Vite development server, keep FastAPI running, and run `npm run preview`.
