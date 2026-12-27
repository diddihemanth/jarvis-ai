const appShell = document.getElementById("appShell");
const sidebar = document.getElementById("sidebar");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");
const menuBtn = document.getElementById("menuBtn");
const newChatBtn = document.getElementById("newChatBtn");
const chatSearchInput = document.getElementById("chatSearchInput");
const conversationList = document.getElementById("conversationList");
const docsToggleBtn = document.getElementById("docsToggleBtn");
const docsCount = document.getElementById("docsCount");
const uploadPdfBtn = document.getElementById("uploadPdfBtn");
const pdfFileInput = document.getElementById("pdfFileInput");
const documentList = document.getElementById("documentList");
const memoryToggleBtn = document.getElementById("memoryToggleBtn");
const memoryCount = document.getElementById("memoryCount");
const memoryList = document.getElementById("memoryList");
const themeBtn = document.getElementById("themeBtn");
const welcomeGreeting = document.getElementById("welcomeGreeting");
const suggestionGrid = document.getElementById("suggestionGrid");
const attachPdfBtn = document.getElementById("attachPdfBtn");
const dropOverlay = document.getElementById("dropOverlay");

// Settings modal
const settingsBtn = document.getElementById("settingsBtn");
const settingsModal = document.getElementById("settingsModal");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");
const cancelSettingsBtn = document.getElementById("cancelSettingsBtn");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");
const voiceSpeedInput = document.getElementById("voiceSpeedInput");
const voiceSpeedValue = document.getElementById("voiceSpeedValue");
const testVoiceBtn = document.getElementById("testVoiceBtn");
const customInstructionsInput = document.getElementById("customInstructionsInput");
const themeDarkBtn = document.getElementById("themeDarkBtn");
const themeLightBtn = document.getElementById("themeLightBtn");
const settingsStatus = document.getElementById("settingsStatus");

// Hands-free Voice Mode
const voiceModeBtn = document.getElementById("voiceModeBtn");
const voiceModeOverlay = document.getElementById("voiceModeOverlay");
const voiceOrb = document.getElementById("voiceOrb");
const voiceModeState = document.getElementById("voiceModeState");
const voiceModeCaption = document.getElementById("voiceModeCaption");
const exitVoiceModeBtn = document.getElementById("exitVoiceModeBtn");

// Sidebar chat menu & delete confirmation modal
const chatMenu = document.getElementById("chatMenu");
const chatMenuPin = document.getElementById("chatMenuPin");
const chatMenuPinLabel = document.getElementById("chatMenuPinLabel");
const chatMenuRename = document.getElementById("chatMenuRename");
const chatMenuExport = document.getElementById("chatMenuExport");
const chatMenuDelete = document.getElementById("chatMenuDelete");
const deleteChatModal = document.getElementById("deleteChatModal");
const deleteChatText = document.getElementById("deleteChatText");
const closeDeleteChatBtn = document.getElementById("closeDeleteChatBtn");
const cancelDeleteChatBtn = document.getElementById("cancelDeleteChatBtn");
const confirmDeleteChatBtn = document.getElementById("confirmDeleteChatBtn");

const muteBtn = document.getElementById("muteBtn");
const statsBtn = document.getElementById("statsBtn");
const metricsPanel = document.getElementById("metricsPanel");
const closeMetricsBtn = document.getElementById("closeMetricsBtn");
const clearMetricsBtn = document.getElementById("clearMetricsBtn");
const metricSttLast = document.getElementById("metricSttLast");
const metricSttAvg = document.getElementById("metricSttAvg");
const metricTtftLast = document.getElementById("metricTtftLast");
const metricTtftAvg = document.getElementById("metricTtftAvg");
const metricTotalLast = document.getElementById("metricTotalLast");
const metricTotalAvg = document.getElementById("metricTotalAvg");
const metricTtsLast = document.getElementById("metricTtsLast");
const metricTtsAvg = document.getElementById("metricTtsAvg");
const metricFirstSoundLast = document.getElementById("metricFirstSoundLast");
const metricFirstSoundAvg = document.getElementById("metricFirstSoundAvg");
const wakeBtn = document.getElementById("wakeBtn");
const wakeLabel = document.getElementById("wakeLabel");
const statusPill = document.getElementById("statusPill");
const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");

const chatScroll = document.getElementById("chatScroll");
const alertHost = document.getElementById("alertHost");
const welcomeScreen = document.getElementById("welcomeScreen");
const messagesEl = document.getElementById("messages");

const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const micBtn = document.getElementById("micBtn");
const sendBtn = document.getElementById("sendBtn");
const stopBtn = document.getElementById("stopBtn");
const composerHint = document.getElementById("composerHint");

const DEFAULT_HINT =
  "Enter to send \u00b7 Click mic to talk \u00b7 Shift+Enter for newline";
const MAX_MIC_RECORD_MS = 60000;
const ABBREVIATIONS = /\b(?:mr|mrs|ms|dr|prof|sr|jr|st|vs|etc|e\.g|i\.e)\.$/i;

let openMenuConv = null;
let openMenuRow = null;
let openMenuSelectBtn = null;
let openMenuMoreBtn = null;
let pendingDeleteConv = null;
let micMaxTimer = null;
let micCancelFlag = false;

let activeConversationId = null;
let allConversations = [];
let chatSearchQuery = "";
let isStreaming = false;
let abortController = null;
let currentTheme = localStorage.getItem("jarvis_theme") || "dark";
let sidebarCollapsed = localStorage.getItem("jarvis_sidebar_collapsed") === "true";
let appSettings = { voice_speed: 1.0, custom_instructions: "", theme: currentTheme };
let dragDepth = 0;

// Hands-free Voice Mode state
let voiceModeActive = false;
let voiceModePhase = "idle"; // "idle" | "listening" | "thinking" | "speaking"
let voiceModeSessionId = 0;
let voiceModeVadTimer = null;
let voiceModeAudioCtx = null;
let voiceModeStream = null;
let voiceModeRecorder = null;
let voiceModeChunks = [];

// Voice playback state
let isMuted = localStorage.getItem("jarvis_muted") === "true";
let speechRunId = 0;
let ttsTextQueue = [];
let speechQueue = [];
let isSynthesizingSpeech = false;
let isDrainingSpeech = false;
let isSpeaking = false;
let currentAudio = null;
let currentObjectUrl = null;
let speechFetchControllers = new Set();
let turnSentAt = null;
let firstSoundRecorded = false;

// Push-to-talk state
let mediaRecorder = null;
let micStream = null;
let recordedChunks = [];
let isRecording = false;
let isTranscribing = false;
let micHeld = false;
let recordStartTime = 0;
let hintTimer = null;

// Wake word state (always off by default)
const WAKE_SAMPLE_RATE = 16000;
const WAKE_FRAME_SAMPLES = 1280;
const AUTO_NO_SPEECH_MS = 6000;
const AUTO_SILENCE_MS = 1300;
const AUTO_MAX_RECORD_MS = 20000;
const WAKE_RESUME_COOLDOWN_MS = 500;

let wakeEnabled = false;
let wakeReady = false;
let wakeModelLabel = "Hey Jarvis";
let wakeIsCustom = false;
let wakeState = "off"; // "off" | "listening" | "recording" | "paused"
let wakeSocket = null;
let wakeStream = null;
let wakeAudioCtx = null;
let wakeSource = null;
let wakeProcessor = null;
let wakePcmCarry = [];
let wakeResumeTimer = null;
let wakeStartToken = 0;

// Auto-recording (after wake word) state
let isAutoRecording = false;
let autoVadTimer = null;
let autoAudioCtx = null;
let autoAnalyser = null;
let autoCancelFlag = false;

function applyTheme(theme) {
  currentTheme = theme === "light" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", currentTheme);
  localStorage.setItem("jarvis_theme", currentTheme);
  const nextLabel =
    currentTheme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  themeBtn.setAttribute("aria-label", nextLabel);
  themeBtn.title = nextLabel;
}

function updateGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) {
    welcomeGreeting.textContent = "Good morning. How can I help?";
  } else if (hour < 18) {
    welcomeGreeting.textContent = "Good afternoon. How can I help?";
  } else {
    welcomeGreeting.textContent = "Good evening. How can I help?";
  }
}

function isNarrowScreen() {
  return window.matchMedia("(max-width: 860px)").matches;
}

function applySidebarCollapsed() {
  appShell.classList.toggle("sidebar-collapsed", sidebarCollapsed);
}

function setSidebarOpen(open) {
  sidebar.classList.toggle("open", open);
  sidebarBackdrop.classList.toggle("open", open);
}

function toggleSidebar() {
  if (isNarrowScreen()) {
    setSidebarOpen(!sidebar.classList.contains("open"));
  } else {
    sidebarCollapsed = !sidebarCollapsed;
    localStorage.setItem("jarvis_sidebar_collapsed", String(sidebarCollapsed));
    applySidebarCollapsed();
  }
}

function setHint(text, autoResetMs = 0) {
  if (hintTimer) {
    clearTimeout(hintTimer);
    hintTimer = null;
  }
  composerHint.textContent = text;
  if (autoResetMs > 0) {
    hintTimer = setTimeout(() => {
      composerHint.textContent = DEFAULT_HINT;
      hintTimer = null;
    }, autoResetMs);
  }
}

function updateMuteUI() {
  muteBtn.classList.toggle("muted", isMuted);
  muteBtn.setAttribute("aria-pressed", String(isMuted));
  const label = isMuted ? "Unmute voice replies" : "Mute voice replies";
  muteBtn.setAttribute("aria-label", label);
  muteBtn.title = label;
}

function updateWakeUI() {
  wakeBtn.classList.remove("listening", "recording", "paused");
  wakeBtn.setAttribute("aria-pressed", String(wakeEnabled));

  if (!wakeEnabled) {
    wakeLabel.textContent = "Wake off";
    wakeBtn.title = `Turn on wake word (${wakeModelLabel}) — off by default`;
    wakeBtn.setAttribute("aria-label", "Enable wake word");
    return;
  }

  wakeBtn.setAttribute("aria-label", "Disable wake word");
  if (wakeState === "recording") {
    wakeBtn.classList.add("recording");
    wakeLabel.textContent = "Listening...";
    wakeBtn.title = "Recording your question";
  } else if (wakeState === "listening") {
    wakeBtn.classList.add("listening");
    wakeLabel.textContent = wakeModelLabel;
    wakeBtn.title = `Listening for "${wakeModelLabel}"`;
  } else {
    wakeBtn.classList.add("paused");
    wakeLabel.textContent = "Paused";
    wakeBtn.title = "Wake word paused while busy";
  }
}

function isBusyForWake() {
  return isStreaming || isSpeaking || isTranscribing || isRecording || isAutoRecording;
}

function clearWakeResumeTimer() {
  if (wakeResumeTimer) {
    clearTimeout(wakeResumeTimer);
    wakeResumeTimer = null;
  }
}

function stopWakeResources() {
  wakeStartToken += 1;
  clearWakeResumeTimer();

  if (wakeSocket) {
    wakeSocket.onopen = null;
    wakeSocket.onmessage = null;
    wakeSocket.onerror = null;
    wakeSocket.onclose = null;
    try {
      wakeSocket.close();
    } catch {
      // Already closed.
    }
    wakeSocket = null;
  }

  if (wakeProcessor) {
    wakeProcessor.onaudioprocess = null;
    try {
      wakeProcessor.disconnect();
    } catch {
      // Ignore disconnect errors.
    }
    wakeProcessor = null;
  }

  if (wakeSource) {
    try {
      wakeSource.disconnect();
    } catch {
      // Ignore disconnect errors.
    }
    wakeSource = null;
  }

  if (wakeAudioCtx) {
    wakeAudioCtx.close().catch(() => {});
    wakeAudioCtx = null;
  }

  if (wakeStream) {
    for (const track of wakeStream.getTracks()) {
      track.stop();
    }
    wakeStream = null;
  }

  wakePcmCarry = [];
}

function pauseWakeListening() {
  stopWakeResources();
  if (wakeEnabled && wakeState !== "recording") {
    wakeState = "paused";
    updateWakeUI();
  }
}

function scheduleWakeResume(delayMs = WAKE_RESUME_COOLDOWN_MS) {
  clearWakeResumeTimer();
  if (!wakeEnabled) return;
  if (isBusyForWake()) {
    wakeState = isAutoRecording ? "recording" : "paused";
    updateWakeUI();
    return;
  }
  wakeResumeTimer = setTimeout(() => {
    wakeResumeTimer = null;
    if (wakeEnabled && !isBusyForWake()) {
      startWakeListening();
    }
  }, delayMs);
}

function resampleTo16k(floatSamples, inputRate) {
  if (inputRate === WAKE_SAMPLE_RATE) return floatSamples;
  const ratio = inputRate / WAKE_SAMPLE_RATE;
  const outLength = Math.floor(floatSamples.length / ratio);
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i += 1) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = floatSamples[idx] ?? 0;
    const b = floatSamples[idx + 1] ?? a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

async function startWakeListening() {
  if (!wakeEnabled || isBusyForWake() || wakeSocket) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    wakeEnabled = false;
    wakeState = "off";
    updateWakeUI();
    setHint("Microphone is not supported in this browser.", 4500);
    return;
  }

  const myToken = wakeStartToken + 1;
  wakeStartToken = myToken;

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch {
    if (myToken !== wakeStartToken) return;
    wakeEnabled = false;
    wakeState = "off";
    updateWakeUI();
    setHint("Microphone permission denied.", 4000);
    return;
  }

  if (myToken !== wakeStartToken || !wakeEnabled || isBusyForWake()) {
    for (const track of stream.getTracks()) track.stop();
    return;
  }

  wakeStream = stream;

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  try {
    wakeAudioCtx = new AudioCtx({ sampleRate: WAKE_SAMPLE_RATE });
  } catch {
    wakeAudioCtx = new AudioCtx();
  }
  if (wakeAudioCtx.state === "suspended") {
    await wakeAudioCtx.resume().catch(() => {});
  }

  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(`${proto}//${location.host}/ws/wakeword`);
  ws.binaryType = "arraybuffer";
  wakeSocket = ws;

  ws.onmessage = (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }
    if (msg.type === "ready") {
      wakeModelLabel = msg.label || wakeModelLabel;
      wakeIsCustom = Boolean(msg.is_custom);
      wakeState = "listening";
      updateWakeUI();
    } else if (msg.type === "detected") {
      if (!wakeEnabled || isBusyForWake()) return;
      handleWakeDetected();
    } else if (msg.type === "error") {
      setHint(msg.error || "Wake word error.", 5000);
      wakeEnabled = false;
      wakeState = "off";
      stopWakeResources();
      updateWakeUI();
    }
  };

  ws.onerror = () => {
    if (ws !== wakeSocket) return;
    setHint("Wake word connection lost.", 4000);
    stopWakeResources();
    if (wakeEnabled) {
      wakeState = "paused";
      updateWakeUI();
      scheduleWakeResume(2000);
    }
  };

  ws.onclose = () => {
    if (ws !== wakeSocket) return;
    stopWakeResources();
    if (wakeEnabled && !isBusyForWake()) {
      wakeState = "paused";
      updateWakeUI();
      scheduleWakeResume(1500);
    }
  };

  wakeSource = wakeAudioCtx.createMediaStreamSource(stream);
  wakeProcessor = wakeAudioCtx.createScriptProcessor(2048, 1, 1);
  wakeProcessor.onaudioprocess = (event) => {
    if (
      !wakeEnabled ||
      isBusyForWake() ||
      !wakeSocket ||
      wakeSocket.readyState !== WebSocket.OPEN
    ) {
      return;
    }
    const input = event.inputBuffer.getChannelData(0);
    const mono16 = resampleTo16k(input, wakeAudioCtx.sampleRate);
    for (let i = 0; i < mono16.length; i += 1) {
      const clamped = Math.max(-1, Math.min(1, mono16[i]));
      wakePcmCarry.push(clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff);
    }

    while (wakePcmCarry.length >= WAKE_FRAME_SAMPLES) {
      const frame = new Int16Array(WAKE_FRAME_SAMPLES);
      for (let i = 0; i < WAKE_FRAME_SAMPLES; i += 1) {
        frame[i] = wakePcmCarry[i];
      }
      wakePcmCarry.splice(0, WAKE_FRAME_SAMPLES);
      wakeSocket.send(frame.buffer);
    }
  };

  // Connect through a muted gain node so audio processing runs without feedback.
  const silentGain = wakeAudioCtx.createGain();
  silentGain.gain.value = 0;
  wakeSource.connect(wakeProcessor);
  wakeProcessor.connect(silentGain);
  silentGain.connect(wakeAudioCtx.destination);

  wakeState = "listening";
  updateWakeUI();
}

function playWakeChime() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.setValueAtTime(780, now + 0.06);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
    setTimeout(() => ctx.close().catch(() => {}), 260);
  } catch {
    // Ignore audio context errors.
  }
}

function cleanupAutoVad() {
  if (autoVadTimer) {
    clearInterval(autoVadTimer);
    autoVadTimer = null;
  }
  autoAnalyser = null;
  if (autoAudioCtx) {
    autoAudioCtx.close().catch(() => {});
    autoAudioCtx = null;
  }
}

function stopAutoRecording(cancel = false) {
  if (!isAutoRecording) return;
  autoCancelFlag = cancel;
  cleanupAutoVad();
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    mediaRecorder.stop();
  } else {
    isAutoRecording = false;
    releaseMicStream();
    updateActionState();
    scheduleWakeResume();
  }
}

async function handleWakeDetected() {
  stopWakeResources();
  stopSpeech();
  wakeState = "recording";
  updateWakeUI();
  playWakeChime();
  setHint("Listening for your question...");

  await new Promise((resolve) => setTimeout(resolve, 180));
  if (!wakeEnabled || isStreaming || isSpeaking || isRecording || isTranscribing) {
    scheduleWakeResume();
    return;
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch {
    setHint("Microphone permission denied.", 4000);
    wakeEnabled = false;
    wakeState = "off";
    updateWakeUI();
    return;
  }

  if (!wakeEnabled || isStreaming || isSpeaking || isRecording) {
    for (const track of stream.getTracks()) track.stop();
    scheduleWakeResume();
    return;
  }

  micStream = stream;
  recordedChunks = [];
  autoCancelFlag = false;
  isAutoRecording = true;

  const mimeType = pickAudioMimeType();
  mediaRecorder = mimeType
    ? new MediaRecorder(stream, { mimeType })
    : new MediaRecorder(stream);

  mediaRecorder.addEventListener("dataavailable", (event) => {
    if (event.data && event.data.size > 0) {
      recordedChunks.push(event.data);
    }
  });

  mediaRecorder.addEventListener(
    "stop",
    async () => {
      const wasCancelled = autoCancelFlag;
      const recMime = (mediaRecorder && mediaRecorder.mimeType) || "audio/webm";
      const chunks = recordedChunks;
      recordedChunks = [];
      mediaRecorder = null;
      cleanupAutoVad();
      releaseMicStream();
      isAutoRecording = false;

      if (wasCancelled || chunks.length === 0) {
        updateActionState();
        scheduleWakeResume();
        return;
      }

      await transcribeAndSend(chunks, recMime);
      scheduleWakeResume();
    },
    { once: true }
  );

  // Set up RMS silence detection using Web Audio AnalyserNode.
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  autoAudioCtx = new AudioCtx();
  const src = autoAudioCtx.createMediaStreamSource(stream);
  autoAnalyser = autoAudioCtx.createAnalyser();
  autoAnalyser.fftSize = 1024;
  src.connect(autoAnalyser);
  const timeData = new Float32Array(autoAnalyser.fftSize);

  const startedAt = Date.now();
  let heardSpeech = false;
  let lastSpeechAt = startedAt;
  let noiseSamples = [];
  let speechThreshold = 0.018;

  recordStartTime = startedAt;
  mediaRecorder.start();
  updateActionState();
  updateWakeUI();

  autoVadTimer = setInterval(() => {
    if (!isAutoRecording || !autoAnalyser) return;
    autoAnalyser.getFloatTimeDomainData(timeData);
    let sumSq = 0;
    for (let i = 0; i < timeData.length; i += 1) {
      sumSq += timeData[i] * timeData[i];
    }
    const rms = Math.sqrt(sumSq / timeData.length);
    const now = Date.now();
    const elapsed = now - startedAt;

    if (elapsed < 300) {
      noiseSamples.push(rms);
      if (noiseSamples.length >= 3) {
        const avg =
          noiseSamples.reduce((a, b) => a + b, 0) / noiseSamples.length;
        speechThreshold = Math.max(0.018, avg * 3.0);
      }
      return;
    }

    if (rms > speechThreshold) {
      if (!heardSpeech) {
        heardSpeech = true;
        setHint("Recording... pause to send");
      }
      lastSpeechAt = now;
    } else if (heardSpeech && rms < speechThreshold * 0.8) {
      if (now - lastSpeechAt >= AUTO_SILENCE_MS) {
        stopAutoRecording(false);
        return;
      }
    } else if (!heardSpeech && elapsed >= AUTO_NO_SPEECH_MS) {
      setHint("Didn't hear a question.", 2500);
      stopAutoRecording(true);
      return;
    }

    if (elapsed >= AUTO_MAX_RECORD_MS) {
      stopAutoRecording(false);
    }
  }, 60);
}

function updateActionState() {
  const hasText = messageInput.value.trim().length > 0;
  const busyTalking = isRecording || isAutoRecording || isTranscribing;
  sendBtn.disabled = isStreaming || busyTalking || !hasText;
  sendBtn.hidden = isStreaming;
  stopBtn.hidden = !(isStreaming || isSpeaking || isAutoRecording);
  micBtn.disabled = isStreaming || isTranscribing || isAutoRecording;
  micBtn.classList.toggle("recording", isRecording);
  micBtn.classList.toggle("transcribing", isTranscribing);
  updateWakeUI();
}

function resizeInput() {
  messageInput.style.height = "auto";
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 180)}px`;
}

function isNearBottom() {
  const distance =
    chatScroll.scrollHeight - chatScroll.scrollTop - chatScroll.clientHeight;
  return distance < 100;
}

function scrollToBottom(force = false) {
  if (force || isNearBottom()) {
    chatScroll.scrollTop = chatScroll.scrollHeight;
  }
}

function updateWelcomeVisibility() {
  welcomeScreen.hidden = messagesEl.children.length > 0;
}

function stopSpeech() {
  speechRunId += 1;
  ttsTextQueue = [];
  speechQueue = [];
  isSynthesizingSpeech = false;
  isSpeaking = false;

  for (const ctrl of speechFetchControllers) {
    ctrl.abort();
  }
  speechFetchControllers.clear();

  if (currentAudio) {
    currentAudio.onended = null;
    currentAudio.onerror = null;
    currentAudio.pause();
    currentAudio.removeAttribute("src");
    currentAudio.load();
    currentAudio = null;
  }

  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
    currentObjectUrl = null;
  }

  updateActionState();
}

function stopAll() {
  if (isAutoRecording) {
    stopAutoRecording(true);
  }
  if (abortController) {
    abortController.abort();
  }
  stopSpeech();
  scheduleWakeResume();
}

function hasSpeakableText(text) {
  return /[\p{L}\p{N}]/u.test(text);
}

function createSpeechBuffer() {
  let buffer = "";
  let inCodeBlock = false;

  function emitLines(text, onSentence) {
    let chunk = text;
    while (true) {
      const nl = chunk.indexOf("\n");
      const sentenceMatch = /([.!?])(?=\s)/.exec(chunk);
      let cutAt = -1;

      if (nl !== -1 && (!sentenceMatch || nl < sentenceMatch.index)) {
        cutAt = nl + 1;
      } else if (sentenceMatch) {
        const candidate = chunk.slice(0, sentenceMatch.index + 1).trim();
        if (!ABBREVIATIONS.test(candidate)) {
          cutAt = sentenceMatch.index + 1;
        }
      }

      if (cutAt === -1) break;

      const sentence = chunk.slice(0, cutAt).trim();
      chunk = chunk.slice(cutAt);
      if (sentence) onSentence(sentence);
    }
    return chunk;
  }

  return {
    push(token, onSentence) {
      buffer += token;

      while (true) {
        const fence = buffer.indexOf("```");
        if (fence === -1) break;

        if (!inCodeBlock) {
          const before = buffer.slice(0, fence).trim();
          if (before) onSentence(before);
          inCodeBlock = true;
        } else {
          inCodeBlock = false;
        }
        buffer = buffer.slice(fence + 3);
      }

      if (inCodeBlock) {
        // Keep trailing backticks in case the closing fence is split.
        const trailing = /`{1,2}$/.exec(buffer);
        buffer = trailing ? trailing[0] : "";
        return;
      }

      // Hold back trailing backticks so a split opening fence isn't spoken.
      const trailing = /`{1,2}$/.exec(buffer);
      if (trailing) {
        const safe = buffer.slice(0, trailing.index);
        buffer = emitLines(safe, onSentence) + trailing[0];
      } else {
        buffer = emitLines(buffer, onSentence);
      }
    },

    flush(onSentence) {
      if (!inCodeBlock) {
        const tail = buffer.trim();
        if (tail) onSentence(tail);
      }
      buffer = "";
      inCodeBlock = false;
    },
  };
}

function recordFirstSoundDelay() {
  if (firstSoundRecorded || turnSentAt === null) return;
  firstSoundRecorded = true;
  const elapsedMs = Math.max(0, performance.now() - turnSentAt);
  fetch("/api/metrics/client", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "tts_first", duration_ms: elapsedMs }),
  })
    .then(() => loadMetrics())
    .catch(() => {});
}

function enqueueSpeech(text, runId, forceSpeak = false) {
  if ((!forceSpeak && isMuted) || runId !== speechRunId) return;
  const trimmed = text.trim();
  if (!trimmed || !hasSpeakableText(trimmed)) return;

  ttsTextQueue.push({ text: trimmed, runId, forceSpeak });
  isSpeaking = true;
  pauseWakeListening();
  updateActionState();
  if (!isSynthesizingSpeech) {
    drainTtsSynthQueue();
  }
}

async function drainTtsSynthQueue() {
  isSynthesizingSpeech = true;
  try {
    // Synthesize one sentence at a time so requests never pile up on the server lock.
    while (ttsTextQueue.length > 0) {
      const item = ttsTextQueue.shift();
      if (item.runId !== speechRunId || (!item.forceSpeak && isMuted)) continue;

      const fetchCtrl = new AbortController();
      speechFetchControllers.add(fetchCtrl);
      let blob = null;
      try {
        const res = await fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: item.text }),
          signal: fetchCtrl.signal,
        });
        if (res.status === 204) {
          blob = null;
        } else if (!res.ok) {
          let detail = "Speech synthesis failed.";
          try {
            const body = await res.json();
            if (body.detail) detail = body.detail;
          } catch {
            // Use fallback detail.
          }
          if (item.runId === speechRunId) {
            setHint(detail, 4500);
          }
        } else {
          blob = await res.blob();
          loadMetrics();
        }
      } catch (err) {
        if (err.name !== "AbortError" && item.runId === speechRunId) {
          setHint(err.message || "Voice output unavailable.", 4500);
        }
      } finally {
        speechFetchControllers.delete(fetchCtrl);
      }

      if (blob && item.runId === speechRunId && (item.forceSpeak || !isMuted)) {
        speechQueue.push({
          runId: item.runId,
          blob,
          forceSpeak: item.forceSpeak,
        });
        if (!isDrainingSpeech) {
          drainSpeechQueue();
        }
      }
    }
  } finally {
    isSynthesizingSpeech = false;
    if (ttsTextQueue.length === 0 && speechQueue.length === 0 && !currentAudio) {
      isSpeaking = false;
      updateActionState();
      scheduleWakeResume();
    }
  }
}

function playBlob(blob, runId, forceSpeak = false) {
  return new Promise((resolve) => {
    if (runId !== speechRunId || (!forceSpeak && isMuted)) {
      resolve();
      return;
    }

    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    currentAudio = audio;
    currentObjectUrl = url;

    const cleanup = () => {
      audio.onplaying = null;
      audio.onended = null;
      audio.onerror = null;
      if (currentAudio === audio) currentAudio = null;
      if (currentObjectUrl === url) currentObjectUrl = null;
      URL.revokeObjectURL(url);
      resolve();
    };

    audio.onplaying = () => {
      if (!forceSpeak && runId === speechRunId) {
        recordFirstSoundDelay();
      }
    };
    audio.onended = cleanup;
    audio.onerror = cleanup;
    audio.play().catch(cleanup);
  });
}

async function drainSpeechQueue() {
  isDrainingSpeech = true;
  try {
    while (speechQueue.length > 0) {
      const item = speechQueue.shift();
      if (item.runId !== speechRunId || (!item.forceSpeak && isMuted)) continue;
      await playBlob(item.blob, item.runId, item.forceSpeak);
    }
  } finally {
    isDrainingSpeech = false;
    if (ttsTextQueue.length === 0 && speechQueue.length === 0 && !currentAudio) {
      isSpeaking = false;
      updateActionState();
      scheduleWakeResume();
    }
  }
}

function playAlertChime() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const notes = [660, 880, 1046];
    notes.forEach((freq, i) => {
      const start = ctx.currentTime + i * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
    setTimeout(() => ctx.close().catch(() => {}), 800);
  } catch {
    // Ignore audio context errors.
  }
}

function showAlertBanner(alert) {
  const banner = document.createElement("div");
  banner.className = "alert-banner";

  const title = document.createElement("span");
  title.className = "alert-title";
  title.textContent = alert.title;

  const dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.className = "alert-dismiss";
  dismiss.textContent = "Dismiss";
  dismiss.addEventListener("click", () => banner.remove());

  banner.appendChild(title);
  banner.appendChild(dismiss);
  alertHost.appendChild(banner);
}

async function pollAlerts() {
  try {
    const res = await fetch("/api/alerts");
    if (!res.ok) return;
    const data = await res.json();
    const alerts = data.alerts || [];
    for (const alert of alerts) {
      showAlertBanner(alert);
      playAlertChime();
      enqueueSpeech(alert.speech || alert.title, speechRunId, true);
    }
  } catch {
    // Ignore transient polling failures.
  }
}

function formatDuration(ms) {
  if (ms === null || ms === undefined || Number.isNaN(ms)) return "--";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

async function loadMetrics() {
  try {
    const res = await fetch("/api/metrics");
    if (!res.ok) return;
    const data = await res.json();
    const pairs = [
      ["stt", metricSttLast, metricSttAvg],
      ["ttft", metricTtftLast, metricTtftAvg],
      ["total", metricTotalLast, metricTotalAvg],
      ["tts", metricTtsLast, metricTtsAvg],
      ["tts_first", metricFirstSoundLast, metricFirstSoundAvg],
    ];
    for (const [key, lastEl, avgEl] of pairs) {
      const entry = data[key] || {};
      lastEl.textContent = formatDuration(entry.last_ms);
      avgEl.textContent = `avg ${formatDuration(entry.avg_ms)}`;
    }
  } catch {
    // Ignore transient failures.
  }
}

function addSources(bubble, sources) {
  const host = bubble.parentElement;
  if (!host || !sources || !sources.length) return;

  const list = document.createElement("div");
  list.className = "source-list";
  for (const src of sources) {
    const badge = document.createElement("span");
    badge.className = "source-badge";
    badge.textContent = `${src.filename} \u00b7 p. ${src.page}`;
    list.appendChild(badge);
  }
  host.appendChild(list);
  scrollToBottom(true);
}

async function loadDocuments() {
  try {
    const res = await fetch("/api/documents");
    if (!res.ok) return;
    const docs = await res.json();
    docsCount.textContent = String(docs.length);
    documentList.textContent = "";

    if (!docs.length) {
      const empty = document.createElement("div");
      empty.className = "conversation-empty";
      empty.textContent = "No PDFs uploaded.";
      documentList.appendChild(empty);
      return;
    }

    for (const doc of docs) {
      const item = document.createElement("div");
      item.className = "sublist-item";

      const name = document.createElement("span");
      name.className = "sublist-text";
      name.textContent = doc.filename;
      name.title = `${doc.filename} (${doc.page_count} pages)`;

      const meta = document.createElement("span");
      meta.className = "sublist-meta";
      meta.textContent = `${doc.page_count}p`;

      const del = document.createElement("button");
      del.type = "button";
      del.className = "delete-btn";
      del.textContent = "\u00d7";
      del.title = `Delete ${doc.filename}`;
      del.setAttribute("aria-label", `Delete ${doc.filename}`);
      del.addEventListener("click", async () => {
        await fetch(`/api/documents/${doc.id}`, { method: "DELETE" });
        loadDocuments();
      });

      item.appendChild(name);
      item.appendChild(meta);
      item.appendChild(del);
      documentList.appendChild(item);
    }
  } catch {
    // Ignore transient errors.
  }
}

async function uploadPdf(file) {
  if (!file) return;
  const form = new FormData();
  form.append("file", file);
  uploadPdfBtn.disabled = true;
  uploadPdfBtn.textContent = "...";
  setHint(`Indexing ${file.name}...`);

  try {
    const res = await fetch("/api/documents", { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setHint(data.detail || "PDF upload failed.", 9000);
      return;
    }
    setHint(
      `Indexed ${data.filename} (${data.page_count} pages, ${data.chunk_count} chunks).`,
      4000
    );
    await loadDocuments();
  } catch {
    setHint("Could not upload PDF.", 4000);
  } finally {
    uploadPdfBtn.disabled = false;
    uploadPdfBtn.textContent = "+ PDF";
    pdfFileInput.value = "";
  }
}

async function loadMemories() {
  try {
    const res = await fetch("/api/memories");
    if (!res.ok) return;
    const memories = await res.json();
    memoryCount.textContent = String(memories.length);
    memoryList.textContent = "";

    if (!memories.length) {
      const empty = document.createElement("div");
      empty.className = "conversation-empty";
      empty.textContent = "No saved memories.";
      memoryList.appendChild(empty);
      return;
    }

    for (const mem of memories) {
      const item = document.createElement("div");
      item.className = "sublist-item";

      const text = document.createElement("span");
      text.className = "sublist-text";
      text.textContent = mem.content;
      text.title = mem.content;

      const del = document.createElement("button");
      del.type = "button";
      del.className = "delete-btn";
      del.textContent = "\u00d7";
      del.title = "Delete memory";
      del.setAttribute("aria-label", `Delete memory: ${mem.content}`);
      del.addEventListener("click", async () => {
        await fetch(`/api/memories/${mem.id}`, { method: "DELETE" });
        loadMemories();
      });

      item.appendChild(text);
      item.appendChild(del);
      memoryList.appendChild(item);
    }
  } catch {
    // Ignore transient errors.
  }
}

function addConfirmCard(bubble, confirmEvent) {
  const host = bubble.parentElement;
  if (!host) return;

  const card = document.createElement("div");
  card.className = "confirm-card";

  const summary = document.createElement("p");
  summary.className = "confirm-summary";
  summary.textContent = confirmEvent.summary;

  const actions = document.createElement("div");
  actions.className = "confirm-actions";

  const confirmBtn = document.createElement("button");
  confirmBtn.type = "button";
  confirmBtn.className = "confirm-btn primary";
  confirmBtn.textContent = "Confirm";

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "confirm-btn secondary";
  cancelBtn.textContent = "Cancel";

  const resultEl = document.createElement("div");
  resultEl.className = "confirm-result";

  async function resolveAction(endpoint, label) {
    confirmBtn.disabled = true;
    cancelBtn.disabled = true;
    try {
      const res = await fetch(endpoint, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        resultEl.textContent = data.detail || "Action could not be completed.";
        return;
      }
      if (data.ok === false && data.error) {
        resultEl.textContent = data.error;
      } else {
        resultEl.textContent = label;
        loadMemories();
      }
    } catch {
      resultEl.textContent = "Failed to contact local server.";
    }
  }

  confirmBtn.addEventListener("click", () => {
    resolveAction(
      `/api/actions/${confirmEvent.action_id}/confirm`,
      "Confirmed and completed."
    );
  });

  cancelBtn.addEventListener("click", () => {
    resolveAction(
      `/api/actions/${confirmEvent.action_id}/cancel`,
      "Cancelled."
    );
  });

  actions.appendChild(confirmBtn);
  actions.appendChild(cancelBtn);
  card.appendChild(summary);
  card.appendChild(actions);
  card.appendChild(resultEl);
  host.appendChild(card);
  scrollToBottom(true);
}

function copyTextSafe(text, button) {
  const markCopied = () => {
    button.textContent = "Copied!";
    button.classList.add("copied");
    setTimeout(() => {
      button.textContent = "Copy";
      button.classList.remove("copied");
    }, 1800);
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(markCopied).catch(() => {
      fallbackCopy(text, markCopied);
    });
  } else {
    fallbackCopy(text, markCopied);
  }
}

function fallbackCopy(text, onDone) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    onDone();
  } catch {
    // Ignore clipboard restriction.
  } finally {
    ta.remove();
  }
}

function appendInlineMarkdown(container, text) {
  // Strictly safe DOM inline parser: links (http/https only), code, bold, italic, strikethrough.
  const tokenPattern =
    /(\[[^\]]+\]\(https?:\/\/[^)\s]+\)|`[^`\n]+`|\*\*[^*\n]+\*\*|~~[^~\n]+~~|\*[^*\n]+\*)/g;
  let lastIdx = 0;
  let match;

  while ((match = tokenPattern.exec(text)) !== null) {
    if (match.index > lastIdx) {
      container.appendChild(document.createTextNode(text.slice(lastIdx, match.index)));
    }
    const tok = match[0];
    if (tok.startsWith("`") && tok.endsWith("`")) {
      const code = document.createElement("code");
      code.className = "inline-code";
      code.textContent = tok.slice(1, -1);
      container.appendChild(code);
    } else if (tok.startsWith("**") && tok.endsWith("**")) {
      const strong = document.createElement("strong");
      strong.textContent = tok.slice(2, -2);
      container.appendChild(strong);
    } else if (tok.startsWith("~~") && tok.endsWith("~~")) {
      const del = document.createElement("del");
      del.textContent = tok.slice(2, -2);
      container.appendChild(del);
    } else if (tok.startsWith("*") && tok.endsWith("*")) {
      const em = document.createElement("em");
      em.textContent = tok.slice(1, -1);
      container.appendChild(em);
    } else if (tok.startsWith("[")) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(tok);
      if (linkMatch) {
        const a = document.createElement("a");
        a.className = "md-link";
        a.href = linkMatch[2];
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = linkMatch[1];
        container.appendChild(a);
      } else {
        container.appendChild(document.createTextNode(tok));
      }
    }
    lastIdx = tokenPattern.lastIndex;
  }

  if (lastIdx < text.length) {
    container.appendChild(document.createTextNode(text.slice(lastIdx)));
  }
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(line) {
  const trimmed = line.trim();
  if (!trimmed.includes("-") || !trimmed.includes("|")) return false;
  return /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?$/.test(trimmed);
}

function appendMarkdownBlocks(container, text) {
  const lines = text.split("\n");
  let i = 0;
  let activeOl = null;
  let activeOlNext = 1;

  function resetOrderedList() {
    activeOl = null;
    activeOlNext = 1;
  }

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(?:---+|\*\*\*+|___+)$/.test(trimmed)) {
      resetOrderedList();
      const hr = document.createElement("hr");
      hr.className = "md-hr";
      container.appendChild(hr);
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      resetOrderedList();
      const level = Math.min(4, Math.max(2, headingMatch[1].length + 1));
      const h = document.createElement(`h${level}`);
      h.className = "md-heading";
      appendInlineMarkdown(h, headingMatch[2]);
      container.appendChild(h);
      i += 1;
      continue;
    }

    // Markdown table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      resetOrderedList();
      const wrap = document.createElement("div");
      wrap.className = "table-wrap";
      const table = document.createElement("table");
      table.className = "md-table";

      const thead = document.createElement("thead");
      const headRow = document.createElement("tr");
      for (const cell of splitTableRow(line)) {
        const th = document.createElement("th");
        appendInlineMarkdown(th, cell);
        headRow.appendChild(th);
      }
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = document.createElement("tbody");
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        const tr = document.createElement("tr");
        for (const cell of splitTableRow(lines[i])) {
          const td = document.createElement("td");
          appendInlineMarkdown(td, cell);
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
        i += 1;
      }
      table.appendChild(tbody);
      wrap.appendChild(table);
      container.appendChild(wrap);
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      resetOrderedList();
      const bq = document.createElement("blockquote");
      bq.className = "md-blockquote";
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      appendInlineMarkdown(bq, quoteLines.join("\n"));
      container.appendChild(bq);
      continue;
    }

    // Unordered list (nests inside the previous ordered item so numbering continues 1, 2, 3)
    if (/^[-*+]\s+/.test(trimmed)) {
      const ul = document.createElement("ul");
      ul.className = "md-list";
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const li = document.createElement("li");
        appendInlineMarkdown(li, lines[i].trim().replace(/^[-*+]\s+/, ""));
        ul.appendChild(li);
        i += 1;
      }
      if (activeOl && activeOl.lastElementChild) {
        activeOl.lastElementChild.appendChild(ul);
      } else {
        container.appendChild(ul);
      }
      continue;
    }

    // Ordered list (continues numbering across intervening bullet items)
    if (/^\d+\.\s+/.test(trimmed)) {
      let ol = activeOl;
      if (!ol) {
        ol = document.createElement("ol");
        ol.className = "md-list";
        if (activeOlNext > 1) {
          ol.setAttribute("start", String(activeOlNext));
        }
        container.appendChild(ol);
        activeOl = ol;
      }
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const li = document.createElement("li");
        appendInlineMarkdown(li, lines[i].trim().replace(/^\d+\.\s+/, ""));
        ol.appendChild(li);
        activeOlNext += 1;
        i += 1;
      }
      continue;
    }

    // Paragraph (collect consecutive plain lines)
    resetOrderedList();
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s+|[-*+]\s+|\d+\.\s+|>\s?|---+|\*\*\*+|___+)/.test(
        lines[i].trim()
      ) &&
      !(
        lines[i].includes("|") &&
        i + 1 < lines.length &&
        isTableSeparator(lines[i + 1])
      )
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    const p = document.createElement("p");
    p.className = "md-p";
    appendInlineMarkdown(p, paraLines.join("\n"));
    container.appendChild(p);
  }
}

function renderAssistantContent(container, rawText, showCursor = false) {
  container.textContent = "";
  const pattern = /```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(rawText)) !== null) {
    if (match.index > lastIndex) {
      appendMarkdownBlocks(container, rawText.slice(lastIndex, match.index));
    }

    const block = document.createElement("div");
    block.className = "code-block";

    const codeText = match[2].replace(/\n$/, "");
    const lang = match[1].trim() || "code";

    const header = document.createElement("div");
    header.className = "code-header";

    const langSpan = document.createElement("span");
    langSpan.textContent = lang;

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "copy-btn";
    copyBtn.textContent = "Copy";
    copyBtn.addEventListener("click", () => copyTextSafe(codeText, copyBtn));

    header.appendChild(langSpan);
    header.appendChild(copyBtn);
    block.appendChild(header);

    const pre = document.createElement("pre");
    const code = document.createElement("code");
    code.textContent = codeText;
    pre.appendChild(code);
    block.appendChild(pre);
    container.appendChild(block);

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < rawText.length) {
    appendMarkdownBlocks(container, rawText.slice(lastIndex));
  }

  if (showCursor) {
    const cursor = document.createElement("span");
    cursor.className = "typing-cursor";
    cursor.setAttribute("aria-hidden", "true");
    container.appendChild(cursor);
  }
}

function createCopyIconSvg(isTick = false) {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("width", "14");
  svg.setAttribute("height", "14");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  if (isTick) {
    const poly = document.createElementNS(svgNS, "polyline");
    poly.setAttribute("points", "20 6 9 17 4 12");
    svg.appendChild(poly);
  } else {
    const rect = document.createElementNS(svgNS, "rect");
    rect.setAttribute("x", "9");
    rect.setAttribute("y", "9");
    rect.setAttribute("width", "13");
    rect.setAttribute("height", "13");
    rect.setAttribute("rx", "2");
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1");
    svg.appendChild(rect);
    svg.appendChild(path);
  }
  return svg;
}

function addMessageElement(role, content = "", messageId = null) {
  const row = document.createElement("div");
  row.className = `message ${role}`;
  if (messageId !== null && messageId !== undefined) {
    row.dataset.messageId = String(messageId);
  }
  row.dataset.rawContent = content;

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";

  if (role === "assistant") {
    const avatar = document.createElement("img");
    avatar.src = "/logo.png";
    avatar.alt = "Jarvis AI";
    avatar.className = "message-avatar";
    row.appendChild(avatar);

    const body = document.createElement("div");
    body.className = "message-body";

    const topCopyBtn = document.createElement("button");
    topCopyBtn.type = "button";
    topCopyBtn.className = "reply-copy-icon";
    topCopyBtn.title = "Copy reply";
    topCopyBtn.setAttribute("aria-label", "Copy reply");
    topCopyBtn.appendChild(createCopyIconSvg(false));
    topCopyBtn.addEventListener("click", () => {
      const raw = row.dataset.rawContent || "";
      const markDone = () => {
        topCopyBtn.textContent = "";
        topCopyBtn.appendChild(createCopyIconSvg(true));
        topCopyBtn.classList.add("copied");
        topCopyBtn.title = "Copied!";
        setTimeout(() => {
          topCopyBtn.textContent = "";
          topCopyBtn.appendChild(createCopyIconSvg(false));
          topCopyBtn.classList.remove("copied");
          topCopyBtn.title = "Copy reply";
        }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(raw).then(markDone).catch(() => fallbackCopy(raw, markDone));
      } else {
        fallbackCopy(raw, markDone);
      }
    });

    body.appendChild(topCopyBtn);
    body.appendChild(bubble);
    renderAssistantContent(bubble, content, false);

    const actions = document.createElement("div");
    actions.className = "msg-actions";

    const readBtn = document.createElement("button");
    readBtn.type = "button";
    readBtn.className = "msg-action-btn read-reply-btn";
    readBtn.textContent = "Read aloud";
    readBtn.addEventListener("click", () => {
      const raw = row.dataset.rawContent || "";
      if (!raw.trim()) return;
      stopSpeech();
      const runId = speechRunId;
      const buf = createSpeechBuffer();
      buf.push(raw, (sentence) => enqueueSpeech(sentence, runId, true));
      buf.flush((sentence) => enqueueSpeech(sentence, runId, true));
    });

    const regenBtn = document.createElement("button");
    regenBtn.type = "button";
    regenBtn.className = "msg-action-btn regen-reply-btn";
    regenBtn.textContent = "Regenerate";
    regenBtn.addEventListener("click", () => {
      if (isStreaming || activeConversationId === null) return;
      regenerateLastReply();
    });

    actions.appendChild(readBtn);
    actions.appendChild(regenBtn);
    body.appendChild(actions);
    row.appendChild(body);
  } else {
    bubble.textContent = content;
    row.appendChild(bubble);

    const actions = document.createElement("div");
    actions.className = "msg-actions";
    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "msg-action-btn edit-msg-btn";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => startInlineEdit(row));
    actions.appendChild(editBtn);
    row.appendChild(actions);
  }

  messagesEl.appendChild(row);
  updateWelcomeVisibility();
  updateRegenerateButtons();
  return bubble;
}

function updateRegenerateButtons() {
  const buttons = messagesEl.querySelectorAll(".regen-reply-btn");
  buttons.forEach((btn, idx) => {
    btn.hidden = idx !== buttons.length - 1;
  });
}

function startInlineEdit(userRow) {
  if (isStreaming || activeConversationId === null) return;
  const msgId = Number(userRow.dataset.messageId);
  if (!msgId) return;
  if (userRow.querySelector(".edit-box")) return;

  const original = userRow.dataset.rawContent || "";
  const bubble = userRow.querySelector(".message-bubble");
  const actions = userRow.querySelector(".msg-actions");
  if (bubble) bubble.hidden = true;
  if (actions) actions.hidden = true;

  const box = document.createElement("div");
  box.className = "edit-box";
  const textarea = document.createElement("textarea");
  textarea.value = original;
  textarea.setAttribute("aria-label", "Edit message");

  const btnRow = document.createElement("div");
  btnRow.className = "edit-box-actions";

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "confirm-btn secondary";
  cancelBtn.textContent = "Cancel";
  cancelBtn.addEventListener("click", () => {
    box.remove();
    if (bubble) bubble.hidden = false;
    if (actions) actions.hidden = false;
  });

  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = "confirm-btn primary";
  saveBtn.textContent = "Save & send";
  saveBtn.addEventListener("click", () => {
    const edited = textarea.value.trim();
    if (!edited) return;
    // Remove this message and all subsequent bubbles, then resend without action tools.
    let node = userRow;
    while (node) {
      const next = node.nextElementSibling;
      node.remove();
      node = next;
    }
    sendMessage(edited, { replaceFromMessageId: msgId });
  });

  btnRow.appendChild(cancelBtn);
  btnRow.appendChild(saveBtn);
  box.appendChild(textarea);
  box.appendChild(btnRow);
  userRow.appendChild(box);
  textarea.focus();
}

function addErrorMessage(bubble, message) {
  const errorEl = document.createElement("div");
  errorEl.className = "message-error";
  errorEl.textContent = message;
  bubble.appendChild(errorEl);
}

async function checkHealth() {
  try {
    const res = await fetch("/api/health");
    if (!res.ok) throw new Error("Health check failed");
    const data = await res.json();

    statusDot.classList.remove("online", "warn", "offline");
    if (!data.ollama_online) {
      statusDot.classList.add("offline");
      statusText.textContent = "Offline model";
      statusPill.title = `Ollama offline (${data.model || "qwen3:4b-instruct"})`;
    } else if (!data.model_ready) {
      statusDot.classList.add("warn");
      statusText.textContent = "Offline model";
      statusPill.title = `${data.model} not installed`;
    } else {
      statusDot.classList.add("online");
      statusText.textContent = "Ready";
      statusPill.title = `Model: ${data.model}`;
    }

    if (typeof data.wake_ready === "boolean") {
      wakeReady = data.wake_ready;
    }
    if (data.wake_label) {
      wakeModelLabel = data.wake_label;
    }
    if (typeof data.wake_is_custom === "boolean") {
      wakeIsCustom = data.wake_is_custom;
    }
    updateWakeUI();
  } catch {
    statusDot.classList.remove("online", "warn");
    statusDot.classList.add("offline");
    statusText.textContent = "Offline model";
    statusPill.title = "Server offline";
  }
}

function getDateGroup(isoDate) {
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return "Older";

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startYesterday = new Date(startToday);
  startYesterday.setDate(startYesterday.getDate() - 1);
  const startWeek = new Date(startToday);
  startWeek.setDate(startWeek.getDate() - 7);

  if (dt >= startToday) return "Today";
  if (dt >= startYesterday) return "Yesterday";
  if (dt >= startWeek) return "Previous 7 days";
  return "Older";
}

function renderConversations(conversations) {
  conversationList.textContent = "";
  const query = chatSearchQuery.trim().toLowerCase();
  const filtered = query
    ? conversations.filter((c) => (c.title || "").toLowerCase().includes(query))
    : conversations;

  if (!filtered.length) {
    if (query) {
      const empty = document.createElement("div");
      empty.className = "conversation-empty";
      empty.textContent = "No matching chats.";
      conversationList.appendChild(empty);
    } else {
      const empty = document.createElement("div");
      empty.className = "history-empty-state";
      const svgNS = "http://www.w3.org/2000/svg";
      const icon = document.createElementNS(svgNS, "svg");
      icon.setAttribute("width", "20");
      icon.setAttribute("height", "20");
      icon.setAttribute("viewBox", "0 0 24 24");
      icon.setAttribute("fill", "none");
      icon.setAttribute("stroke", "currentColor");
      icon.setAttribute("stroke-width", "1.7");
      icon.setAttribute("stroke-linecap", "round");
      icon.setAttribute("stroke-linejoin", "round");
      icon.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(svgNS, "path");
      path.setAttribute(
        "d",
        "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
      );
      icon.appendChild(path);
      const text = document.createElement("span");
      text.textContent = "Your chats will appear here";
      empty.appendChild(icon);
      empty.appendChild(text);
      conversationList.appendChild(empty);
    }
    return;
  }

  const groupOrder = ["Pinned", "Today", "Yesterday", "Previous 7 days", "Older"];
  const groups = new Map();
  for (const label of groupOrder) groups.set(label, []);

  for (const conv of filtered) {
    const label = conv.pinned ? "Pinned" : getDateGroup(conv.created_at);
    groups.get(label).push(conv);
  }

  for (const label of groupOrder) {
    const items = groups.get(label);
    if (!items.length) continue;

    const header = document.createElement("div");
    header.className = "history-group-label";
    header.textContent = label;
    conversationList.appendChild(header);

    for (const conv of items) {
      const item = document.createElement("div");
      item.className = "conversation-item";
      if (conv.id === activeConversationId) {
        item.classList.add("active");
      }

      const selectBtn = document.createElement("button");
      selectBtn.type = "button";
      selectBtn.className = "conversation-select";
      if (conv.pinned) {
        const pinMark = document.createElement("span");
        pinMark.className = "conv-pin-dot";
        pinMark.textContent = "\u2605 ";
        selectBtn.appendChild(pinMark);
      }
      selectBtn.appendChild(document.createTextNode(conv.title));
      selectBtn.title = conv.title;
      selectBtn.addEventListener("click", () => {
        if (!isStreaming) {
          closeChatMenu();
          stopSpeech();
          openConversation(conv.id);
          setSidebarOpen(false);
        }
      });

      const moreBtn = document.createElement("button");
      moreBtn.type = "button";
      moreBtn.className = "conv-more-btn";
      moreBtn.title = "Chat options";
      moreBtn.setAttribute("aria-label", `Options for ${conv.title}`);
      moreBtn.setAttribute("aria-haspopup", "menu");
      moreBtn.setAttribute("aria-expanded", "false");
      moreBtn.textContent = "\u2026";
      moreBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        openChatMenu(moreBtn, conv, item, selectBtn);
      });

      item.appendChild(selectBtn);
      item.appendChild(moreBtn);
      conversationList.appendChild(item);
    }
  }
}

function closeChatMenu() {
  chatMenu.hidden = true;
  if (openMenuMoreBtn) {
    openMenuMoreBtn.setAttribute("aria-expanded", "false");
  }
  openMenuConv = null;
  openMenuRow = null;
  openMenuSelectBtn = null;
  openMenuMoreBtn = null;
}

function openChatMenu(anchorBtn, conv, row, selectBtn) {
  if (openMenuMoreBtn === anchorBtn && !chatMenu.hidden) {
    closeChatMenu();
    return;
  }
  closeChatMenu();
  openMenuConv = conv;
  openMenuRow = row;
  openMenuSelectBtn = selectBtn;
  openMenuMoreBtn = anchorBtn;

  chatMenuPinLabel.textContent = conv.pinned ? "Unpin" : "Pin";
  anchorBtn.setAttribute("aria-expanded", "true");
  chatMenu.hidden = false;

  const rect = anchorBtn.getBoundingClientRect();
  const menuW = chatMenu.offsetWidth || 192;
  const menuH = chatMenu.offsetHeight || 168;
  const left = Math.min(Math.max(8, rect.left), window.innerWidth - menuW - 8);
  const top =
    rect.bottom + menuH + 8 > window.innerHeight
      ? Math.max(8, rect.top - menuH - 4)
      : rect.bottom + 4;
  chatMenu.style.left = `${left}px`;
  chatMenu.style.top = `${top}px`;
}

function askDeleteConversation(conv) {
  pendingDeleteConv = conv;
  deleteChatText.textContent = `Delete "${conv.title}"? This cannot be undone.`;
  deleteChatModal.hidden = false;
  confirmDeleteChatBtn.focus();
}

function closeDeleteModal() {
  deleteChatModal.hidden = true;
  pendingDeleteConv = null;
}

function startInlineRename(item, selectBtn, moreBtn, conv) {
  const input = document.createElement("input");
  input.type = "text";
  input.className = "conv-rename-input";
  input.value = conv.title;
  input.maxLength = 120;
  selectBtn.hidden = true;
  moreBtn.hidden = true;
  item.appendChild(input);
  input.focus();
  input.select();

  let done = false;
  const finish = async (save) => {
    if (done) return;
    done = true;
    const nextTitle = input.value.trim();
    input.remove();
    selectBtn.hidden = false;
    moreBtn.hidden = false;
    if (save && nextTitle && nextTitle !== conv.title) {
      await fetch(`/api/conversations/${conv.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: nextTitle }),
      });
      await loadConversations();
    }
  };

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      finish(true);
    } else if (e.key === "Escape") {
      finish(false);
    }
  });
  input.addEventListener("blur", () => finish(true));
}

async function loadConversations() {
  try {
    const res = await fetch("/api/conversations");
    if (!res.ok) return [];
    const list = await res.json();
    allConversations = list;
    renderConversations(allConversations);
    return list;
  } catch {
    return [];
  }
}

async function openConversation(conversationId) {
  try {
    const res = await fetch(`/api/conversations/${conversationId}/messages`);
    if (!res.ok) return;
    const history = await res.json();

    activeConversationId = conversationId;
    messagesEl.textContent = "";
    for (const msg of history) {
      addMessageElement(msg.role, msg.content, msg.id);
    }
    updateWelcomeVisibility();
    scrollToBottom(true);
    await loadConversations();
  } catch {
    // Keep existing UI state if loading fails.
  }
}

async function deleteConversation(conversationId) {
  try {
    const res = await fetch(`/api/conversations/${conversationId}`, {
      method: "DELETE",
    });
    if (!res.ok) return;

    if (activeConversationId === conversationId) {
      startNewChat();
    }
    await loadConversations();
  } catch {
    // Ignore transient failure.
  }
}

function startNewChat() {
  stopAll();
  activeConversationId = null;
  messagesEl.textContent = "";
  updateWelcomeVisibility();
  loadConversations();
  messageInput.focus();
}

async function regenerateLastReply() {
  if (isStreaming || activeConversationId === null) return;
  const rows = messagesEl.querySelectorAll(".message");
  const lastRow = rows[rows.length - 1];
  if (lastRow && lastRow.classList.contains("assistant")) {
    lastRow.remove();
  }
  await sendMessage("", { regenerate: true, allowTools: false });
}

async function sendMessage(text, options = {}) {
  const isRegenerate = Boolean(options.regenerate);
  const replaceFromMessageId = options.replaceFromMessageId ?? null;
  const allowTools = options.allowTools !== false && !isRegenerate && replaceFromMessageId === null;
  const trimmed = (text || "").trim();
  if ((!isRegenerate && !trimmed) || isStreaming) return;

  stopSpeech();
  pauseWakeListening();
  const runId = speechRunId;
  turnSentAt = performance.now();
  firstSoundRecorded = false;
  const speechBuffer = createSpeechBuffer();

  isStreaming = true;
  abortController = new AbortController();
  updateActionState();

  if (!isRegenerate && replaceFromMessageId === null) {
    messageInput.value = "";
    resizeInput();
  }

  let userBubble = null;
  if (!isRegenerate) {
    userBubble = addMessageElement("user", trimmed);
  }
  const assistantBubble = addMessageElement("assistant", "");
  const assistantRow = assistantBubble.closest(".message");
  renderAssistantContent(assistantBubble, "", true);
  scrollToBottom(true);

  let fullReply = "";
  let hadError = false;

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversation_id: activeConversationId,
        message: trimmed,
        allow_tools: allowTools,
        regenerate: isRegenerate,
        replace_from_message_id: replaceFromMessageId,
      }),
      signal: abortController.signal,
    });

    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      try {
        const body = await res.json();
        if (body.detail) detail = body.detail;
      } catch {
        // Use fallback message.
      }
      renderAssistantContent(assistantBubble, "", false);
      addErrorMessage(assistantBubble, detail);
      hadError = true;
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;

        let event;
        try {
          event = JSON.parse(line);
        } catch {
          continue;
        }

        if (event.type === "meta") {
          activeConversationId = event.conversation_id;
          if (userBubble && event.user_message_id) {
            const userRow = userBubble.closest(".message");
            if (userRow) userRow.dataset.messageId = String(event.user_message_id);
          }
        } else if (event.type === "sources") {
          addSources(assistantBubble, event.sources);
        } else if (event.type === "memory_saved") {
          loadMemories();
        } else if (event.type === "metrics") {
          loadMetrics();
        } else if (event.type === "confirm") {
          addConfirmCard(assistantBubble, event);
        } else if (event.type === "token") {
          const stick = isNearBottom();
          fullReply += event.content;
          if (assistantRow) assistantRow.dataset.rawContent = fullReply;
          renderAssistantContent(assistantBubble, fullReply, true);
          speechBuffer.push(event.content, (sentence) => {
            enqueueSpeech(sentence, runId, voiceModeActive);
          });
          if (voiceModeActive) {
            setVoiceModePhase("speaking", fullReply.slice(0, 160));
          }
          if (stick) scrollToBottom(true);
        } else if (event.type === "error") {
          hadError = true;
          renderAssistantContent(assistantBubble, fullReply, false);
          addErrorMessage(assistantBubble, event.error || "Unknown error.");
          break;
        } else if (event.type === "done") {
          renderAssistantContent(assistantBubble, fullReply, false);
          speechBuffer.flush((sentence) => {
            enqueueSpeech(sentence, runId, voiceModeActive);
          });
        }
      }
    }

    if (!hadError) {
      if (assistantRow) assistantRow.dataset.rawContent = fullReply;
      renderAssistantContent(assistantBubble, fullReply, false);
      speechBuffer.flush((sentence) => {
        enqueueSpeech(sentence, runId, voiceModeActive);
      });
    }
  } catch (err) {
    if (err.name === "AbortError") {
      if (assistantRow) assistantRow.dataset.rawContent = fullReply;
      renderAssistantContent(assistantBubble, fullReply, false);
    } else {
      renderAssistantContent(assistantBubble, fullReply, false);
      addErrorMessage(
        assistantBubble,
        "Lost connection to the local Jarvis AI server."
      );
    }
  } finally {
    isStreaming = false;
    abortController = null;
    updateActionState();
    scheduleWakeResume();
    await loadConversations();
    await loadMemories();
    if (!voiceModeActive) messageInput.focus();
  }
  return fullReply;
}

function releaseMicStream() {
  if (micStream) {
    for (const track of micStream.getTracks()) {
      track.stop();
    }
    micStream = null;
  }
}

function pickAudioMimeType() {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  for (const type of candidates) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return "";
}

function clearMicMaxTimer() {
  if (micMaxTimer) {
    clearTimeout(micMaxTimer);
    micMaxTimer = null;
  }
}

async function startRecording() {
  if (isRecording || isTranscribing || isStreaming) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setHint("Microphone recording is not supported in this browser.", 4500);
    return;
  }

  stopSpeech();
  pauseWakeListening();
  recordedChunks = [];
  micCancelFlag = false;

  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    setHint("Microphone permission denied.", 4000);
    return;
  }

  const mimeType = pickAudioMimeType();
  mediaRecorder = mimeType
    ? new MediaRecorder(micStream, { mimeType })
    : new MediaRecorder(micStream);

  mediaRecorder.addEventListener("dataavailable", (event) => {
    if (event.data && event.data.size > 0) {
      recordedChunks.push(event.data);
    }
  });

  mediaRecorder.addEventListener("stop", handleRecordingStop, { once: true });

  recordStartTime = Date.now();
  isRecording = true;
  mediaRecorder.start();
  updateActionState();
  micBtn.title = "Stop recording";
  micBtn.setAttribute("aria-label", "Stop recording");
  setHint("Listening... click mic to stop \u00b7 Esc to cancel");

  clearMicMaxTimer();
  micMaxTimer = setTimeout(() => {
    if (isRecording) {
      stopRecording(false);
    }
  }, MAX_MIC_RECORD_MS);
}

function stopRecording(cancel = false) {
  clearMicMaxTimer();
  if (!isRecording || !mediaRecorder) return;
  micCancelFlag = cancel;
  isRecording = false;
  micBtn.title = "Click to talk";
  micBtn.setAttribute("aria-label", "Click to talk");
  if (mediaRecorder.state !== "inactive") {
    mediaRecorder.stop();
  }
  updateActionState();
}

async function transcribeAndSend(chunks, mimeType) {
  const ext = mimeType.includes("ogg")
    ? "ogg"
    : mimeType.includes("mp4")
      ? "mp4"
      : "webm";
  const blob = new Blob(chunks, { type: mimeType });

  const formData = new FormData();
  formData.append("audio", blob, `speech.${ext}`);

  isTranscribing = true;
  pauseWakeListening();
  updateActionState();
  setHint("Transcribing...");

  try {
    const res = await fetch("/api/transcribe", {
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
      let detail = "Transcription failed.";
      try {
        const body = await res.json();
        if (body.detail) detail = body.detail;
      } catch {
        // Use fallback detail.
      }
      setHint(detail, 5000);
      return;
    }

    const data = await res.json();
    const transcript = (data.text || "").trim();
    if (!transcript) {
      setHint("Didn't catch anything. Try again.", 3500);
      return;
    }

    setHint(DEFAULT_HINT);
    loadMetrics();
    isTranscribing = false;
    updateActionState();
    await sendMessage(transcript);
  } catch {
    setHint("Could not reach the local server for transcription.", 4500);
  } finally {
    isTranscribing = false;
    updateActionState();
    scheduleWakeResume();
  }
}

async function handleRecordingStop() {
  clearMicMaxTimer();
  const wasCancelled = micCancelFlag;
  micCancelFlag = false;
  const durationMs = Date.now() - recordStartTime;
  const mimeType = (mediaRecorder && mediaRecorder.mimeType) || "audio/webm";
  const chunks = recordedChunks;
  recordedChunks = [];
  mediaRecorder = null;
  releaseMicStream();

  if (wasCancelled) {
    setHint("Recording cancelled.", 2500);
    updateActionState();
    scheduleWakeResume();
    return;
  }

  if (durationMs < 250 || chunks.length === 0) {
    setHint("Recording too short. Click mic to talk.", 3000);
    updateActionState();
    scheduleWakeResume();
    return;
  }

  await transcribeAndSend(chunks, mimeType);
}

// Settings modal helpers
function updateSettingsThemeButtons(theme) {
  themeDarkBtn.classList.toggle("active", theme === "dark");
  themeLightBtn.classList.toggle("active", theme === "light");
}

async function loadSettings() {
  try {
    const res = await fetch("/api/settings");
    if (!res.ok) return;
    const data = await res.json();
    appSettings = data;
    if (data.theme && !localStorage.getItem("jarvis_theme")) {
      applyTheme(data.theme);
    }
  } catch {
    // Keep defaults.
  }
}

function openSettingsModal() {
  voiceSpeedInput.value = String(appSettings.voice_speed ?? 1.0);
  voiceSpeedValue.textContent = `${Number(voiceSpeedInput.value).toFixed(1)}x`;
  customInstructionsInput.value = appSettings.custom_instructions || "";
  settingsStatus.textContent = "";
  updateSettingsThemeButtons(currentTheme);
  settingsModal.hidden = false;
}

function closeSettingsModal() {
  settingsModal.hidden = true;
}

// Hands-free Voice Mode helpers
function setVoiceModePhase(phase, caption = "") {
  voiceModePhase = phase;
  voiceOrb.classList.remove("idle", "listening", "thinking", "speaking");
  voiceOrb.classList.add(phase);

  const labels = {
    idle: "Ready",
    listening: "Listening...",
    thinking: "Thinking...",
    speaking: "Speaking...",
  };
  voiceModeState.textContent = labels[phase] || "Ready";
  if (caption) voiceModeCaption.textContent = caption;
}

function cleanupVoiceModeAudio() {
  if (voiceModeVadTimer) {
    clearInterval(voiceModeVadTimer);
    voiceModeVadTimer = null;
  }
  if (voiceModeRecorder && voiceModeRecorder.state !== "inactive") {
    try {
      voiceModeRecorder.stop();
    } catch {
      // Already stopped.
    }
  }
  voiceModeRecorder = null;
  if (voiceModeAudioCtx) {
    voiceModeAudioCtx.close().catch(() => {});
    voiceModeAudioCtx = null;
  }
  if (voiceModeStream) {
    for (const track of voiceModeStream.getTracks()) track.stop();
    voiceModeStream = null;
  }
  voiceModeChunks = [];
}

function waitForSpeechToFinish(sessionId) {
  return new Promise((resolve) => {
    const check = () => {
      if (!voiceModeActive || sessionId !== voiceModeSessionId) {
        resolve();
        return;
      }
      if (!isStreaming && !isSpeaking) {
        setTimeout(resolve, 450);
        return;
      }
      setTimeout(check, 150);
    };
    check();
  });
}

async function runVoiceModeLoop(sessionId) {
  while (voiceModeActive && sessionId === voiceModeSessionId) {
    setVoiceModePhase("listening", "Speak anytime. Pause when you're done.");
    const blob = await recordOneUtterance(sessionId);
    if (!voiceModeActive || sessionId !== voiceModeSessionId) return;
    if (!blob) continue;

    setVoiceModePhase("thinking", "Transcribing your message...");
    const form = new FormData();
    form.append("audio", blob, "voice.webm");
    let transcript = "";
    try {
      const res = await fetch("/api/transcribe", { method: "POST", body: form });
      if (res.ok) {
        const data = await res.json();
        transcript = (data.text || "").trim();
        loadMetrics();
      }
    } catch {
      setVoiceModePhase("listening", "Transcription failed. Try again.");
      await new Promise((r) => setTimeout(r, 800));
      continue;
    }

    if (!voiceModeActive || sessionId !== voiceModeSessionId) return;
    if (!transcript) {
      setVoiceModePhase("listening", "Didn't catch that. Speak again.");
      await new Promise((r) => setTimeout(r, 400));
      continue;
    }

    setVoiceModePhase("thinking", `"${transcript}"`);
    await sendMessage(transcript);
    await waitForSpeechToFinish(sessionId);
  }
}

function recordOneUtterance(sessionId) {
  return new Promise(async (resolve) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setVoiceModePhase("idle", "Microphone not supported in this browser.");
      resolve(null);
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch {
      setVoiceModePhase("idle", "Microphone permission denied.");
      exitVoiceMode();
      resolve(null);
      return;
    }

    if (!voiceModeActive || sessionId !== voiceModeSessionId) {
      for (const track of stream.getTracks()) track.stop();
      resolve(null);
      return;
    }

    voiceModeStream = stream;
    voiceModeChunks = [];
    const mimeType = pickAudioMimeType();
    const rec = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);
    voiceModeRecorder = rec;

    let resolved = false;
    let heardSpeech = false;
    const finish = (cancelled) => {
      if (resolved) return;
      resolved = true;
      const chunks = voiceModeChunks;
      cleanupVoiceModeAudio();
      if (cancelled || !heardSpeech || chunks.length === 0) {
        resolve(null);
      } else {
        resolve(new Blob(chunks, { type: rec.mimeType || "audio/webm" }));
      }
    };

    rec.addEventListener("dataavailable", (e) => {
      if (e.data && e.data.size > 0) voiceModeChunks.push(e.data);
    });
    rec.addEventListener("stop", () => finish(!voiceModeActive || sessionId !== voiceModeSessionId), { once: true });

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    voiceModeAudioCtx = new AudioCtx();
    const src = voiceModeAudioCtx.createMediaStreamSource(stream);
    const analyser = voiceModeAudioCtx.createAnalyser();
    analyser.fftSize = 1024;
    src.connect(analyser);
    const data = new Float32Array(analyser.fftSize);

    const startedAt = Date.now();
    let lastSpeechAt = startedAt;
    let noiseSamples = [];
    let threshold = 0.018;

    rec.start();
    voiceModeVadTimer = setInterval(() => {
      if (!voiceModeActive || sessionId !== voiceModeSessionId) {
        finish(true);
        return;
      }
      analyser.getFloatTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
      const rms = Math.sqrt(sum / data.length);
      const now = Date.now();
      const elapsed = now - startedAt;

      if (elapsed < 300) {
        noiseSamples.push(rms);
        if (noiseSamples.length >= 3) {
          const avg = noiseSamples.reduce((a, b) => a + b, 0) / noiseSamples.length;
          threshold = Math.max(0.018, avg * 3.0);
        }
        return;
      }

      if (rms > threshold) {
        heardSpeech = true;
        lastSpeechAt = now;
      } else if (heardSpeech && rms < threshold * 0.8 && now - lastSpeechAt >= 1200) {
        if (rec.state !== "inactive") rec.stop();
      } else if (elapsed >= 20000) {
        if (rec.state !== "inactive") rec.stop();
      }
    }, 60);
  });
}

function enterVoiceMode() {
  stopAll();
  pauseWakeListening();
  voiceModeActive = true;
  voiceModeSessionId += 1;
  voiceModeOverlay.hidden = false;
  runVoiceModeLoop(voiceModeSessionId);
}

function exitVoiceMode() {
  if (!voiceModeActive && voiceModeOverlay.hidden) return;
  voiceModeActive = false;
  voiceModeSessionId += 1;
  cleanupVoiceModeAudio();
  stopAll();
  voiceModeOverlay.hidden = true;
  scheduleWakeResume();
}

menuBtn.addEventListener("click", () => {
  toggleSidebar();
});

settingsBtn.addEventListener("click", () => {
  openSettingsModal();
});

closeSettingsBtn.addEventListener("click", closeSettingsModal);
cancelSettingsBtn.addEventListener("click", closeSettingsModal);

settingsModal.addEventListener("click", (e) => {
  if (e.target === settingsModal) closeSettingsModal();
});

voiceSpeedInput.addEventListener("input", () => {
  voiceSpeedValue.textContent = `${Number(voiceSpeedInput.value).toFixed(1)}x`;
});

testVoiceBtn.addEventListener("click", async () => {
  const speed = Number(voiceSpeedInput.value);
  try {
    const res = await fetch("/api/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: "Hello, this is Jarvis speaking at your selected speed.",
        speed,
      }),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    audio.onerror = () => URL.revokeObjectURL(url);
    audio.play().catch(() => URL.revokeObjectURL(url));
  } catch {
    // Ignore preview error.
  }
});

themeDarkBtn.addEventListener("click", () => {
  applyTheme("dark");
  updateSettingsThemeButtons("dark");
});

themeLightBtn.addEventListener("click", () => {
  applyTheme("light");
  updateSettingsThemeButtons("light");
});

saveSettingsBtn.addEventListener("click", async () => {
  const payload = {
    voice_speed: Number(voiceSpeedInput.value),
    custom_instructions: customInstructionsInput.value,
    theme: currentTheme,
  };
  try {
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      settingsStatus.textContent = "Failed to save.";
      return;
    }
    appSettings = await res.json();
    settingsStatus.textContent = "Saved!";
    setTimeout(closeSettingsModal, 450);
  } catch {
    settingsStatus.textContent = "Server error.";
  }
});

voiceModeBtn.addEventListener("click", enterVoiceMode);
exitVoiceModeBtn.addEventListener("click", exitVoiceMode);

async function triggerMenuPin() {
  const conv = openMenuConv;
  closeChatMenu();
  if (!conv) return;
  await fetch(`/api/conversations/${conv.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pinned: !conv.pinned }),
  });
  await loadConversations();
}

function triggerMenuRename() {
  const conv = openMenuConv;
  const row = openMenuRow;
  const selectBtn = openMenuSelectBtn;
  const moreBtn = openMenuMoreBtn;
  closeChatMenu();
  if (!conv || !row || !selectBtn || !moreBtn) return;
  startInlineRename(row, selectBtn, moreBtn, conv);
}

function triggerMenuExport() {
  const conv = openMenuConv;
  closeChatMenu();
  if (!conv) return;
  window.location.href = `/api/conversations/${conv.id}/export`;
}

function triggerMenuDelete() {
  const conv = openMenuConv;
  closeChatMenu();
  if (!conv || isStreaming) return;
  askDeleteConversation(conv);
}

chatMenuPin.addEventListener("click", triggerMenuPin);
chatMenuRename.addEventListener("click", triggerMenuRename);
chatMenuExport.addEventListener("click", triggerMenuExport);
chatMenuDelete.addEventListener("click", triggerMenuDelete);

closeDeleteChatBtn.addEventListener("click", closeDeleteModal);
cancelDeleteChatBtn.addEventListener("click", closeDeleteModal);
deleteChatModal.addEventListener("click", (e) => {
  if (e.target === deleteChatModal) closeDeleteModal();
});
confirmDeleteChatBtn.addEventListener("click", async () => {
  const conv = pendingDeleteConv;
  closeDeleteModal();
  if (conv) await deleteConversation(conv.id);
});

document.addEventListener("click", (event) => {
  if (!chatMenu.hidden && !chatMenu.contains(event.target) && event.target !== openMenuMoreBtn) {
    closeChatMenu();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (!chatMenu.hidden) {
      closeChatMenu();
      return;
    }
    if (!deleteChatModal.hidden) {
      closeDeleteModal();
      return;
    }
    if (isRecording) {
      stopRecording(true);
      return;
    }
    if (!voiceModeOverlay.hidden) {
      exitVoiceMode();
      return;
    }
    if (!settingsModal.hidden) {
      closeSettingsModal();
      return;
    }
  }

  // Shortcut keys work ONLY while the chat options menu is open.
  if (!chatMenu.hidden) {
    const key = event.key.toLowerCase();
    if (key === "p") {
      event.preventDefault();
      triggerMenuPin();
    } else if (key === "r") {
      event.preventDefault();
      triggerMenuRename();
    } else if (event.key === "backspace") {
      event.preventDefault();
      triggerMenuDelete();
    }
  }
});

// Drag-and-drop PDF upload
function isFileDrag(event) {
  return (
    event.dataTransfer &&
    Array.from(event.dataTransfer.types || []).includes("Files")
  );
}

window.addEventListener("dragenter", (event) => {
  if (!isFileDrag(event)) return;
  event.preventDefault();
  dragDepth += 1;
  dropOverlay.hidden = false;
});

window.addEventListener("dragover", (event) => {
  if (!isFileDrag(event)) return;
  event.preventDefault();
});

window.addEventListener("dragleave", (event) => {
  if (!isFileDrag(event)) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dropOverlay.hidden = true;
});

window.addEventListener("drop", (event) => {
  if (!isFileDrag(event)) return;
  event.preventDefault();
  dragDepth = 0;
  dropOverlay.hidden = true;
  const files = Array.from(event.dataTransfer.files || []);
  const pdf = files.find(
    (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
  );
  if (!pdf) {
    setHint("Only PDF files can be dropped here.", 4000);
    return;
  }
  uploadPdf(pdf);
});

themeBtn.addEventListener("click", () => {
  const next = currentTheme === "dark" ? "light" : "dark";
  applyTheme(next);
  appSettings.theme = next;
  fetch("/api/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ theme: next }),
  }).catch(() => {});
});

chatSearchInput.addEventListener("input", () => {
  chatSearchQuery = chatSearchInput.value;
  renderConversations(allConversations);
});

docsToggleBtn.addEventListener("click", () => {
  const expanded = docsToggleBtn.getAttribute("aria-expanded") === "true";
  docsToggleBtn.setAttribute("aria-expanded", String(!expanded));
  documentList.hidden = expanded;
});

memoryToggleBtn.addEventListener("click", () => {
  const expanded = memoryToggleBtn.getAttribute("aria-expanded") === "true";
  memoryToggleBtn.setAttribute("aria-expanded", String(!expanded));
  memoryList.hidden = expanded;
});

attachPdfBtn.addEventListener("click", () => {
  pdfFileInput.click();
});

suggestionGrid.addEventListener("click", (event) => {
  const card = event.target.closest(".suggestion-card");
  if (!card || isStreaming) return;
  const prompt = card.getAttribute("data-prompt");
  if (prompt) sendMessage(prompt);
});

sidebarBackdrop.addEventListener("click", () => {
  setSidebarOpen(false);
});

statsBtn.addEventListener("click", () => {
  const open = metricsPanel.hidden;
  metricsPanel.hidden = !open;
  statsBtn.setAttribute("aria-expanded", String(open));
  if (open) loadMetrics();
});

closeMetricsBtn.addEventListener("click", () => {
  metricsPanel.hidden = true;
  statsBtn.setAttribute("aria-expanded", "false");
});

clearMetricsBtn.addEventListener("click", async () => {
  await fetch("/api/metrics", { method: "DELETE" });
  loadMetrics();
});

uploadPdfBtn.addEventListener("click", () => {
  pdfFileInput.click();
});

pdfFileInput.addEventListener("change", () => {
  const file = pdfFileInput.files && pdfFileInput.files[0];
  if (file) uploadPdf(file);
});

newChatBtn.addEventListener("click", () => {
  startNewChat();
  setSidebarOpen(false);
});

wakeBtn.addEventListener("click", () => {
  if (!wakeEnabled) {
    if (!wakeReady) {
      setHint("Wake word models not found. Run setup_voice.py first.", 5000);
      return;
    }
    wakeEnabled = true;
    if (isBusyForWake()) {
      wakeState = "paused";
      updateWakeUI();
    } else {
      startWakeListening();
    }
    setHint(`Wake word active: say "${wakeModelLabel}".`, 4000);
  } else {
    wakeEnabled = false;
    if (isAutoRecording) {
      stopAutoRecording(true);
    }
    stopWakeResources();
    wakeState = "off";
    updateWakeUI();
    setHint(DEFAULT_HINT);
  }
});

muteBtn.addEventListener("click", () => {
  isMuted = !isMuted;
  localStorage.setItem("jarvis_muted", String(isMuted));
  updateMuteUI();
  if (isMuted) {
    stopSpeech();
  }
});

micBtn.addEventListener("click", () => {
  if (isRecording) {
    stopRecording(false);
  } else {
    startRecording();
  }
});

messageInput.addEventListener("input", () => {
  resizeInput();
  updateActionState();
});

messageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    if (!sendBtn.disabled) {
      sendMessage(messageInput.value);
    }
  }
});

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(messageInput.value);
});

stopBtn.addEventListener("click", () => {
  stopAll();
});

async function init() {
  applyTheme(currentTheme);
  applySidebarCollapsed();
  updateGreeting();
  updateMuteUI();
  updateWakeUI();
  updateActionState();
  await loadSettings();
  await checkHealth();
  setInterval(checkHealth, 15000);
  await pollAlerts();
  setInterval(pollAlerts, 2000);

  const conversations = await loadConversations();
  await loadDocuments();
  await loadMemories();
  await loadMetrics();
  if (conversations.length > 0) {
    await openConversation(conversations[0].id);
  }
  messageInput.focus();
}

init();
