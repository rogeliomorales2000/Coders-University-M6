import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, Loader2, Mic, Send, Square, Volume2 } from "lucide-react";
import {
  createPersonalConversation,
  getPersonalMessages,
  listPersonalConversations,
  sendPersonalAudioMessage,
  streamPersonalMessage,
  type PersonalConversation,
  type PersonalMessage,
} from "../api/personal-ai.api";

type LocalMsg = {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  status?: string;
  audioBase64?: string;
  audioMime?: string;
};

export function PersonalAiPage() {
  const [conversations, setConversations] = useState<PersonalConversation[]>(
    [],
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<LocalMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  async function refreshConversations(selectId?: string) {
    const res = await listPersonalConversations();
    setConversations(res.data);
    if (selectId) setActiveId(selectId);
  }

  useEffect(() => {
    void refreshConversations();
  }, []);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  async function openConversation(id: string) {
    setActiveId(id);
    setError(null);
    const res = await getPersonalMessages(id);
    setMessages(
      res.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        status: m.status,
      })),
    );
  }

  async function ensureConversation() {
    if (activeId) return activeId;
    const created = await createPersonalConversation("Conversa pessoal");
    await refreshConversations(created.id);
    setActiveId(created.id);
    setMessages([]);
    return created.id;
  }

  async function onSend() {
    const content = draft.trim();
    if (!content || loading || streaming) return;
    setError(null);
    setNotice(null);
    const convId = await ensureConversation();
    const userMsg: LocalMsg = {
      id: crypto.randomUUID(),
      role: "USER",
      content,
    };
    setMessages((p) => [...p, userMsg]);
    setDraft("");
    setStreaming(true);
    const assistantId = crypto.randomUUID();
    setMessages((p) => [
      ...p,
      { id: assistantId, role: "ASSISTANT", content: "" },
    ]);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await streamPersonalMessage(convId, content, {
        signal: controller.signal,
        onEvent: (e) => {
          if (e.type === "delta")
            setMessages((p) =>
              p.map((m) =>
                m.id === assistantId
                  ? { ...m, content: m.content + e.data.content }
                  : m,
              ),
            );
          if (e.type === "done")
            setMessages((p) =>
              p.map((m) =>
                m.id === assistantId ? { ...m, content: e.data.content } : m,
              ),
            );
          if (e.type === "error") {
            setError(e.data.message);
            setMessages((p) =>
              p.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      content: m.content || e.data.message,
                      status: "FAILED",
                    }
                  : m,
              ),
            );
          }
        },
      });
      await refreshConversations(convId);
    } catch (e: any) {
      if (!controller.signal.aborted)
        setError(e?.message ?? "Falha ao enviar mensagem.");
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  async function startRecording() {
    setError(null);
    setNotice(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Microfone não suportado neste navegador.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, {
          type: mr.mimeType || "audio/webm",
        });
        await sendAudio(blob);
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setRecording(true);
      setNotice("Gravando áudio...");
    } catch {
      setError("Não foi possível acessar o microfone.");
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    setRecording(false);
    setNotice("Transcrevendo e gerando resposta...");
  }

  async function sendAudio(blob: Blob) {
    setLoading(true);
    setError(null);
    try {
      const convId = await ensureConversation();
      setMessages((p) => [
        ...p,
        {
          id: crypto.randomUUID(),
          role: "USER",
          content: "(áudio enviado...)",
        },
      ]);
      const res = await sendPersonalAudioMessage(convId, blob);
      setMessages((p) => {
        const copy = [...p];
        const idx = copy.findIndex(
          (m) => m.content === "(áudio enviado...)" && m.role === "USER",
        );
        const existing = copy[idx];
        if (idx >= 0 && existing)
          copy[idx] = {
            ...existing,
            content: res.transcription?.text || "(áudio)",
          };
        copy.push({
          id: crypto.randomUUID(),
          role: "ASSISTANT",
          content: res.assistantText,
          audioBase64: res.audio?.base64,
          audioMime: res.audio?.mimeType,
        });
        return copy;
      });
      await refreshConversations(convId);
      setNotice(null);
    } catch (e: any) {
      setError(e?.message ?? "Falha ao processar áudio.");
      setNotice(null);
    } finally {
      setLoading(false);
    }
  }

  function playAudio(msg: LocalMsg) {
    if (!msg.audioBase64) return;
    const src = `data:${msg.audioMime || "audio/wav"};base64,${msg.audioBase64}`;
    const audio = new Audio(src);
    void audio.play();
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f6f4ef",
        color: "#1f2a1f",
        fontFamily: "Georgia, 'Times New Roman', serif",
      }}
    >
      <div
        style={{ maxWidth: 1180, margin: "0 auto", padding: "24px 20px 40px" }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 24,
          }}
        >
          <div>
            <Link
              to="/agents"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                color: "#5b6a5b",
                textDecoration: "none",
                fontSize: 14,
              }}
            >
              <ArrowLeft size={16} /> voltar
            </Link>
            <p
              style={{
                margin: "18px 0 6px",
                fontSize: 12,
                letterSpacing: "0.22em",
                textTransform: "uppercase",
                color: "#6a7a68",
              }}
            >
              assistente privado
            </p>
            <h1
              style={{
                margin: 0,
                fontSize: 44,
                lineHeight: 1,
                fontWeight: 500,
                color: "#1f3a2e",
              }}
            >
              Personal AI
            </h1>
            <p
              style={{
                marginTop: 10,
                color: "#5f6d5d",
                fontFamily: "system-ui, sans-serif",
                fontSize: 14,
              }}
            >
              Texto com streaming. Áudio com transcrição e resposta falada.
            </p>
          </div>
          <button
            onClick={async () => {
              const c = await createPersonalConversation("Nova conversa");
              await refreshConversations(c.id);
              setActiveId(c.id);
              setMessages([]);
            }}
            style={{
              border: "1px solid #b9c7b3",
              background: "#fbfaf7",
              padding: "10px 16px",
              borderRadius: 999,
              cursor: "pointer",
              fontFamily: "system-ui, sans-serif",
            }}
          >
            Nova conversa
          </button>
        </div>

        <div
          style={{ display: "grid", gridTemplateColumns: "280px 1fr", gap: 20 }}
        >
          <aside
            style={{
              background: "#fbfaf7",
              border: "1px solid #d9e1d4",
              borderRadius: 20,
              padding: 14,
              minHeight: 520,
            }}
          >
            <p
              style={{
                margin: "4px 6px 12px",
                fontSize: 12,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "#71806f",
                fontFamily: "system-ui, sans-serif",
              }}
            >
              Conversas
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {conversations.length === 0 && (
                <p
                  style={{
                    color: "#7b8778",
                    fontFamily: "system-ui, sans-serif",
                    fontSize: 13,
                    padding: 8,
                  }}
                >
                  Nenhuma conversa ainda.
                </p>
              )}
              {conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => void openConversation(c.id)}
                  style={{
                    textAlign: "left",
                    padding: "12px 12px",
                    borderRadius: 14,
                    border:
                      "1px solid " +
                      (activeId === c.id ? "#7f9a7a" : "transparent"),
                    background: activeId === c.id ? "#edf3ea" : "transparent",
                    cursor: "pointer",
                  }}
                >
                  <div
                    style={{
                      fontSize: 14,
                      color: "#243528",
                      fontFamily: "system-ui, sans-serif",
                    }}
                  >
                    {c.title || "Conversa"}
                  </div>
                  <div
                    style={{
                      marginTop: 4,
                      fontSize: 12,
                      color: "#778575",
                      fontFamily: "system-ui, sans-serif",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {c.lastMessage || "Sem mensagens"}
                  </div>
                </button>
              ))}
            </div>
          </aside>

          <main
            style={{
              background: "#fffdf9",
              border: "1px solid #d9e1d4",
              borderRadius: 24,
              minHeight: 520,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div style={{ flex: 1, padding: 24, overflowY: "auto" }}>
              {messages.length === 0 && (
                <div
                  style={{
                    padding: "40px 10px",
                    color: "#6e7b6d",
                    maxWidth: 520,
                  }}
                >
                  <h2
                    style={{
                      fontSize: 30,
                      fontWeight: 500,
                      margin: 0,
                      color: "#2d4337",
                    }}
                  >
                    Como posso ajudar?
                  </h2>
                  <p
                    style={{
                      fontFamily: "system-ui, sans-serif",
                      lineHeight: 1.7,
                    }}
                  >
                    Pergunte algo por texto ou use o microfone. Quando você
                    falar, a resposta volta em áudio.
                  </p>
                </div>
              )}
              {messages.map((m) => (
                <div
                  key={m.id}
                  style={{
                    marginBottom: 16,
                    display: "flex",
                    justifyContent:
                      m.role === "USER" ? "flex-end" : "flex-start",
                  }}
                >
                  <div
                    style={{
                      maxWidth: "78%",
                      padding: "14px 16px",
                      borderRadius: 18,
                      background: m.role === "USER" ? "#1f3a2e" : "#f1f5ee",
                      color: m.role === "USER" ? "#f7f8f4" : "#223126",
                      fontFamily: "system-ui, sans-serif",
                      lineHeight: 1.65,
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        opacity: 0.7,
                        marginBottom: 6,
                      }}
                    >
                      {m.role === "USER" ? "Você" : "Personal AI"}
                    </div>
                    {m.content}
                    {m.audioBase64 && (
                      <button
                        onClick={() => playAudio(m)}
                        style={{
                          marginTop: 10,
                          display: "inline-flex",
                          gap: 8,
                          alignItems: "center",
                          border: "1px solid #bfd0b8",
                          background: "#fff",
                          color: "#2d4337",
                          borderRadius: 999,
                          padding: "6px 10px",
                          cursor: "pointer",
                        }}
                      >
                        <Volume2 size={14} /> Ouvir resposta
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {loading && (
                <div
                  style={{
                    color: "#6e7b6d",
                    fontFamily: "system-ui, sans-serif",
                    display: "flex",
                    gap: 8,
                    alignItems: "center",
                  }}
                >
                  <Loader2 size={16} className="animate-spin" /> Processando
                  áudio...
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <div
              style={{
                borderTop: "1px solid #e3e8df",
                padding: 16,
                background: "#fbfaf7",
                borderRadius: "0 0 24px 24px",
              }}
            >
              {error && (
                <div
                  style={{
                    marginBottom: 10,
                    color: "#8a3b2e",
                    fontSize: 13,
                    fontFamily: "system-ui, sans-serif",
                  }}
                >
                  {error}
                </div>
              )}
              {notice && (
                <div
                  style={{
                    marginBottom: 10,
                    color: "#5f6d5d",
                    fontSize: 13,
                    fontFamily: "system-ui, sans-serif",
                  }}
                >
                  {notice}
                </div>
              )}
              <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
                <button
                  onClick={() =>
                    recording ? stopRecording() : void startRecording()
                  }
                  disabled={loading || streaming}
                  title={recording ? "Parar gravação" : "Gravar áudio"}
                  style={{
                    height: 46,
                    width: 46,
                    borderRadius: 14,
                    border: "1px solid #c8d5c2",
                    background: recording ? "#8a3b2e" : "#f3f6f1",
                    color: recording ? "#fff" : "#2d4337",
                    cursor: "pointer",
                  }}
                >
                  {recording ? <Square size={18} /> : <Mic size={18} />}
                </button>
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Escreva para seu assistente pessoal..."
                  rows={2}
                  style={{
                    flex: 1,
                    resize: "none",
                    borderRadius: 16,
                    border: "1px solid #d4ddd0",
                    padding: "12px 14px",
                    fontFamily: "system-ui, sans-serif",
                    fontSize: 14,
                    background: "#fff",
                  }}
                />
                <button
                  onClick={() => void onSend()}
                  disabled={loading || streaming || !draft.trim()}
                  style={{
                    height: 46,
                    padding: "0 18px",
                    borderRadius: 14,
                    border: "none",
                    background: "#1f3a2e",
                    color: "#f7f8f4",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    fontFamily: "system-ui, sans-serif",
                  }}
                >
                  {streaming ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Send size={16} />
                  )}{" "}
                  Enviar
                </button>
              </div>
              <p
                style={{
                  margin: "10px 2px 0",
                  fontSize: 12,
                  color: "#7a8678",
                  fontFamily: "system-ui, sans-serif",
                }}
              >
                Áudio é processado no backend (STT/TTS local). Entrada por áudio
                gera resposta em áudio.
              </p>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
