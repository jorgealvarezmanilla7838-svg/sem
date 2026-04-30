// ============================================================
//  CHATBOT IA – Rectificadora Automotriz
//  Llama a la API de Anthropic directamente desde el cliente.
//  El widget se inyecta automáticamente al cargar este script.
// ============================================================

(function () {
  // ── SISTEMA PROMPT ──────────────────────────────────────
  const SYSTEM = `Eres el asistente virtual de Rectificadora Automotriz, un taller profesional en México.
Tu trabajo es ayudar a los clientes con preguntas sobre servicios, precios, citas y locaciones.
Sé amable, conciso y profesional. Responde siempre en español.
Usa máximo 3-4 oraciones por respuesta. Si no sabes algo, sugiere llamar al taller.

INFORMACIÓN DEL TALLER:
Servicios: Rectificación de motor ($3,500), Reparación mecánica ($1,200), Pintado automotriz ($4,500), Lavado profesional ($150), Encerado ($300).
Refacciones: Cera ($120), Limpiabrisas ($90), Parachoques ($1,500), Rueda deportiva ($2,200).
Sucursal Centro: Av. Principal #123 · (33) 1234-5678 · Lun-Sáb 9:00-18:00
Sucursal Norte: Calle Mecánicos #45 · (33) 8765-4321 · Lun-Sáb 9:00-18:00
Para agendar citas, los clientes deben iniciar sesión y usar la sección "Agendar".
Si preguntan sobre algo que no está en esta lista, indica que pueden llamar al taller para más información.`;

  // ── HISTORIAL DE CONVERSACIÓN ────────────────────────────
  let historial = [];

  // ── INYECTAR HTML DEL WIDGET ─────────────────────────────
  const css = `
  #chat-fab { position:fixed; bottom:24px; right:24px; z-index:9999; }
  #chat-btn {
    width:56px; height:56px; border-radius:50%; background:#e63946; border:none;
    color:white; font-size:1.6rem; cursor:pointer; box-shadow:0 4px 20px rgba(230,57,70,0.45);
    transition:transform 0.2s, box-shadow 0.2s; display:flex; align-items:center; justify-content:center;
  }
  #chat-btn:hover { transform:scale(1.1); box-shadow:0 6px 28px rgba(230,57,70,0.55); }
  #chat-window {
    position:fixed; bottom:90px; right:24px; z-index:9999;
    width:340px; max-width:calc(100vw - 48px);
    background:white; border-radius:16px;
    box-shadow:0 12px 48px rgba(0,0,0,0.22);
    display:none; flex-direction:column;
    overflow:hidden; font-family:'Segoe UI',system-ui,sans-serif;
    animation: chatIn 0.25s ease;
  }
  @keyframes chatIn { from { opacity:0; transform:translateY(16px) scale(0.97); } to { opacity:1; transform:none; } }
  #chat-header {
    background:#1a1a2e; color:white; padding:14px 16px;
    display:flex; align-items:center; gap:10px;
  }
  #chat-header .avatar { width:36px; height:36px; border-radius:50%; background:#e63946; display:flex; align-items:center; justify-content:center; font-size:1.1rem; flex-shrink:0; }
  #chat-header .info { flex:1; }
  #chat-header .info strong { display:block; font-size:0.95rem; }
  #chat-header .info span { font-size:0.75rem; color:rgba(255,255,255,0.6); }
  #chat-header button { background:none; border:none; color:rgba(255,255,255,0.7); font-size:1.1rem; cursor:pointer; padding:0 4px; }
  #chat-header button:hover { color:white; }
  #chat-messages {
    height:300px; overflow-y:auto; padding:14px 12px;
    display:flex; flex-direction:column; gap:10px;
    background:#f8f9fa;
  }
  .msg { max-width:85%; padding:9px 13px; border-radius:14px; font-size:0.87rem; line-height:1.45; word-break:break-word; }
  .msg-bot { background:white; color:#212529; border-bottom-left-radius:4px; align-self:flex-start; box-shadow:0 1px 4px rgba(0,0,0,0.08); }
  .msg-user { background:#e63946; color:white; border-bottom-right-radius:4px; align-self:flex-end; }
  .msg-typing { background:white; align-self:flex-start; box-shadow:0 1px 4px rgba(0,0,0,0.08); }
  .typing-dots { display:flex; gap:4px; padding:2px 0; }
  .typing-dots span { width:7px; height:7px; border-radius:50%; background:#adb5bd; animation:dot 1.2s infinite; }
  .typing-dots span:nth-child(2) { animation-delay:.2s; }
  .typing-dots span:nth-child(3) { animation-delay:.4s; }
  @keyframes dot { 0%,80%,100%{transform:scale(0.8);opacity:0.5} 40%{transform:scale(1.1);opacity:1} }
  #chat-sugs { padding:8px 12px 4px; display:flex; flex-wrap:wrap; gap:6px; background:#f8f9fa; border-top:1px solid #eee; }
  .sug-btn { background:white; border:1.5px solid #e63946; color:#e63946; border-radius:20px; padding:4px 11px; font-size:0.78rem; cursor:pointer; transition:all 0.18s; font-family:inherit; }
  .sug-btn:hover { background:#e63946; color:white; }
  #chat-input-row {
    display:flex; align-items:center; gap:8px;
    padding:10px 12px; border-top:1px solid #eee; background:white;
  }
  #chat-input {
    flex:1; border:1.5px solid #dee2e6; border-radius:20px; padding:8px 14px;
    font-size:0.87rem; outline:none; font-family:inherit; resize:none;
    transition:border-color 0.2s; line-height:1.4; max-height:80px;
  }
  #chat-input:focus { border-color:#e63946; }
  #chat-send {
    width:36px; height:36px; border-radius:50%; background:#e63946; border:none;
    color:white; cursor:pointer; display:flex; align-items:center; justify-content:center;
    font-size:1rem; transition:background 0.2s; flex-shrink:0;
  }
  #chat-send:hover { background:#c1121f; }
  #chat-send:disabled { background:#dee2e6; cursor:not-allowed; }
  `;

  const styleEl = document.createElement("style");
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  const fab = document.createElement("div");
  fab.id = "chat-fab";
  fab.innerHTML = `
    <div id="chat-window">
      <div id="chat-header">
        <div class="avatar">🔧</div>
        <div class="info">
          <strong>Asistente Virtual</strong>
          <span>Rectificadora Automotriz · IA</span>
        </div>
        <button id="chat-close" title="Cerrar">✕</button>
      </div>
      <div id="chat-messages"></div>
      <div id="chat-sugs">
        <button class="sug-btn">💰 Precios</button>
        <button class="sug-btn">📅 ¿Cómo agendar?</button>
        <button class="sug-btn">📍 Ubicaciones</button>
        <button class="sug-btn">🛠 Servicios</button>
      </div>
      <div id="chat-input-row">
        <textarea id="chat-input" rows="1" placeholder="Escribe tu pregunta…"></textarea>
        <button id="chat-send" title="Enviar">➤</button>
      </div>
    </div>
    <button id="chat-btn" title="Asistente IA">🤖</button>
  `;
  document.body.appendChild(fab);

  // ── REFERENCIAS ──────────────────────────────────────────
  const chatBtn    = document.getElementById("chat-btn");
  const chatWindow = document.getElementById("chat-window");
  const chatClose  = document.getElementById("chat-close");
  const chatMsgs   = document.getElementById("chat-messages");
  const chatInput  = document.getElementById("chat-input");
  const chatSend   = document.getElementById("chat-send");
  const sugs       = document.querySelectorAll(".sug-btn");

  let abierto = false;

  // Mensaje de bienvenida
  function welcome() {
    appendMsg("bot", "¡Hola! 👋 Soy el asistente virtual de Rectificadora Automotriz. ¿En qué puedo ayudarte hoy?");
  }

  // ── ABRIR / CERRAR ───────────────────────────────────────
  function toggleChat() {
    abierto = !abierto;
    chatWindow.style.display = abierto ? "flex" : "none";
    chatBtn.textContent = abierto ? "✕" : "🤖";
    if (abierto && chatMsgs.children.length === 0) welcome();
    if (abierto) chatInput.focus();
  }

  chatBtn.addEventListener("click", toggleChat);
  chatClose.addEventListener("click", toggleChat);

  // ── SUGERENCIAS ──────────────────────────────────────────
  sugs.forEach(btn => {
    btn.addEventListener("click", () => {
      chatInput.value = btn.textContent.replace(/^[^\w]*/u, "").trim();
      enviar();
    });
  });

  // ── ENVIAR CON ENTER (Shift+Enter = salto de línea) ──────
  chatInput.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(); }
  });
  chatSend.addEventListener("click", enviar);

  // ── APPEND MENSAJE ───────────────────────────────────────
  function appendMsg(tipo, texto) {
    const div = document.createElement("div");
    div.className = "msg " + (tipo === "user" ? "msg-user" : "msg-bot");
    div.textContent = texto;
    chatMsgs.appendChild(div);
    chatMsgs.scrollTop = chatMsgs.scrollHeight;
    return div;
  }

  // ── TYPING INDICATOR ─────────────────────────────────────
  function showTyping() {
    const div = document.createElement("div");
    div.className = "msg msg-typing";
    div.id = "typing";
    div.innerHTML = `<div class="typing-dots"><span></span><span></span><span></span></div>`;
    chatMsgs.appendChild(div);
    chatMsgs.scrollTop = chatMsgs.scrollHeight;
  }

  function hideTyping() {
    const el = document.getElementById("typing");
    if (el) el.remove();
  }

  // ── LLAMADA A LA API ──────────────────────────────────────
  async function enviar() {
    const texto = chatInput.value.trim();
    if (!texto) return;

    chatInput.value = "";
    chatSend.disabled = true;
    appendMsg("user", texto);

    historial.push({ role: "user", content: texto });

    showTyping();

    try {
      const resp = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: SYSTEM,
          messages: historial
        })
      });

      const data = await resp.json();
      hideTyping();

      const respuesta = data?.content?.[0]?.text || "Lo siento, no pude procesar tu consulta. Por favor llama al taller.";

      historial.push({ role: "assistant", content: respuesta });
      appendMsg("bot", respuesta);

    } catch (err) {
      hideTyping();
      appendMsg("bot", "Ups, hubo un problema de conexión. Por favor intenta de nuevo o llama al taller directamente.");
    }

    chatSend.disabled = false;
    chatInput.focus();
  }

})();
