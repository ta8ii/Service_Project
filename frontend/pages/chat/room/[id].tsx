// RENDERING METHOD: CSR (Client-Side Rendering)
// There is no getStaticProps or getServerSideProps. The browser loads the data with useEffect.
//
// REAL-TIME METHOD: WebSockets (Socket.IO)
// 1. Load the last 50 messages with HTTP.
// 2. Open ONE socket to the gateway, and join the group's room.
// 3. The server pushes every new message to us ("newMessage"), so we never ask again.
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { FormEvent, useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { AlertIcon, ArrowLeftIcon } from "@/components/Icons";
import { API_URL, apiFetch } from "@/lib/api";
import { getToken, readUser } from "@/lib/auth";
import styles from "../chat.module.css";

type ChatMessage = {
  id: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
};

// 24-hour clock in the browser's time, for example 18:05
function clock(date: string) {
  return new Date(date).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export default function RoomPage() {
  const router = useRouter();
  const id = router.query.id as string | undefined; // empty on the very first render

  const [title, setTitle] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [myId, setMyId] = useState("");

  useEffect(() => {
    if (!id) return;
    const token = getToken();
    if (!token) {
      setNeedsLogin(true);
      return;
    }
    setMyId(readUser(token)?.sub ?? "");
    let pageIsOpen = true;

    // The title is public
    apiFetch(`/api/groups/${id}`)
      .then((group) => pageIsOpen && setTitle(group.courseTitle))
      .catch(() => {});

    // Step 1: the history (the server answers 403 if we are not a member)
    apiFetch(`/api/messages/${id}`)
      .then((history: { _id: string; userId: string; userName: string; text: string; createdAt: string }[]) => {
        if (!pageIsOpen) return;
        setMessages(history.map((m) => ({ ...m, id: m._id })));
      })
      .catch((e) => pageIsOpen && setError(e instanceof Error ? e.message : "Could not load the messages"));

    // Step 2: the live connection. The token proves who we are.
    const socket = io(API_URL, { path: "/chat-socket", auth: { token } });
    socketRef.current = socket;

    socket.on("connect", () => socket.emit("joinGroup", { groupId: id }));
    socket.on("joined", () => {
      setJoined(true);
      setError("");
    });
    socket.on("newMessage", (message: ChatMessage) => {
      // Ignore a message we already have
      setMessages((old) => (old.some((m) => m.id === message.id) ? old : [...old, message]));
    });
    // "error" = the server refused (for example: not a member)
    socket.on("error", (data: { message: string }) => setError(data.message));
    // "exception" = a message we sent was not valid (for example: text too long)
    socket.on("exception", (data: { message: string }) => setError(data.message));
    socket.on("connect_error", () => setError("Could not connect to the chat"));
    socket.on("disconnect", () => setJoined(false));

    // Leaving the page: stop listening and close the connection
    return () => {
      pageIsOpen = false;
      socket.emit("leaveGroup", { groupId: id });
      socket.disconnect();
      socketRef.current = null;
    };
  }, [id]);

  // Scroll down when a new message arrives
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  function send(event: FormEvent) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !joined || !socketRef.current) return;
    socketRef.current.emit("sendMessage", { groupId: id, text: trimmed });
    setText("");
  }

  if (needsLogin) {
    return (
      <div className={`container ${styles.page}`}>
        <div className="card empty">
          <span className="empty-icon">
            <AlertIcon size={26} />
          </span>
          <h2>Please log in to chat.</h2>
          <Link href={`/login?next=/chat/room/${id}`} className="btn btn-primary">
            Log in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`container ${styles.page} ${styles.narrow}`}>
      <Head>
        <title>{`${title || "Chat"} · Campus Hub`}</title>
      </Head>

      <Link href="/chat/my-groups" className={styles.backLink}>
        <ArrowLeftIcon size={16} /> My groups
      </Link>

      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>{title || "Group chat"}</h1>
          <span className={`badge badge-dot ${joined ? "badge-success" : "badge-warning"}`} style={{ marginTop: 8 }}>
            {joined ? "Connected" : "Connecting..."}
          </span>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
          <AlertIcon size={18} />
          <span>{error}</span>
        </div>
      )}

      <section className={`card ${styles.room}`}>
        <div className={styles.messages}>
          {messages.length === 0 && <p className={styles.subtitle}>No messages yet. Say hello!</p>}
          {messages.map((message) => (
            <div key={message.id} className={`${styles.bubble} ${message.userId === myId ? styles.mine : ""}`}>
              {message.userId !== myId && <span className={styles.author}>{message.userName}</span>}
              {message.text}
              <span className={styles.time}>{clock(message.createdAt)}</span>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        <form className={styles.composer} onSubmit={send}>
          <input
            className="input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder="Write a message"
            aria-label="Message"
          />
          <button className="btn btn-primary" type="submit" disabled={!joined || !text.trim()}>
            Send
          </button>
        </form>
      </section>
    </div>
  );
}
