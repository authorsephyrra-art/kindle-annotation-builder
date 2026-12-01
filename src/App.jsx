
  if (outputCanvas.toBlob) {
    outputCanvas.toBlob((blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob);
        downloadURL(url);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      } else {
        downloadURL(outputCanvas.toDataURL("image/png"));
      }
    }, "image/png");
  } else {
    downloadURL(outputCanvas.toDataURL("image/png"));
  }
}

// Canvas export uses textBaseline top to match this HTML overlay.
function NoteOverlay({ note, scale, selected, onSelect, onMove }) {
  const startRef = useRef(null);
  const color = NOTE_COLORS[note.color] || NOTE_COLORS.neonPink;

  const onPointerDown = (event) => {
    event.preventDefault();
    event.stopPropagation();
    onSelect(note.id);
    startRef.current = { px: event.clientX, py: event.clientY, x: note.x, y: note.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event) => {
    if (!startRef.current) return;
    const dx = (event.clientX - startRef.current.px) / scale;
    const dy = (event.clientY - startRef.current.py) / scale;
    onMove(note.id, startRef.current.x + dx, startRef.current.y + dy);
  };

  const endDrag = () => {
    startRef.current = null;
  };

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(note.id);
      }}
      style={{
        position: "absolute",
        left: note.x * scale,
        top: note.y * scale,
        transform: `rotate(${note.rotation || 0}deg)`,
        fontFamily: getNoteFontFamily(note),
        fontWeight: 700,
        fontSize: note.size * scale,
        lineHeight: 1,
        color: color.ink,
        textShadow: shimmerStyle(note),
        cursor: "move",
        userSelect: "none",
        touchAction: "none",
        outline: selected ? "2px dashed rgba(255,255,255,.92)" : "none",
        outlineOffset: 3,
        whiteSpace: "nowrap",
      }}
    >
      {note.shimmer !== "off" && (
        <span style={{ position: "absolute", left: -16 * scale, top: -10 * scale, fontSize: 14 * scale }}>✦</span>
      )}

      <span>{note.text}</span>

      {note.decor !== "none" && getDecorGlyph(note.decor) && (
        <span style={{ marginLeft: 6 * scale, fontSize: note.size * 0.68 * scale }}>{getDecorGlyph(note.decor)}</span>
      )}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label style={{ display: "block", marginBottom: 12 }}>
      <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: ".16em", color: "#bda98b", marginBottom: 6 }}>
        {label}
      </div>
      {children}
    </label>
  );
}

const inputStyle = {
  width: "100%",
  background: "#fff8e8",
  color: "#111",
  border: "1px solid rgba(0,0,0,.08)",
  borderRadius: 8,
  padding: "10px 12px",
};

const textareaStyle = {
  width: "100%",
  resize: "vertical",
  background: "#fff8e8",
  color: "#111",
  border: "1px solid rgba(0,0,0,.08)",
  borderRadius: 8,
  padding: "10px 12px",
  lineHeight: 1.45,
  minHeight: 220,
};

const toolBtn = {
  background: "rgba(255,255,255,.10)",
  color: "#efe2cf",
  border: "none",
  borderRadius: 8,
  padding: "10px 12px",
  cursor: "pointer",
};

export default function App() {
  const [fontReady, setFontReady] = useState(false);
  const [specText, setSpecText] = useState(DEFAULT_SPEC);
  const [doc, setDoc] = useState(() => parseSpec(DEFAULT_SPEC));
  const [notes, setNotes] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [previewWidth, setPreviewWidth] = useState(620);
  const [selectedGenre, setSelectedGenre] = useState("regency");
  const [settingsLocked, setSettingsLocked] = useState(true);
  const canvasRef = useRef(null);

  useEffect(() => {
    const style = document.createElement("style");
    style.innerHTML = `@import url('https://fonts.googleapis.com/css2?family=Patrick+Hand&family=Indie+Flower&family=Shadows+Into+Light&family=Kalam:wght@300;400;700&family=Dancing+Script:wght@400;700&family=Permanent+Marker&display=swap');`;
    document.head.appendChild(style);

    if (document.fonts?.ready) {
      document.fonts.ready.then(() => setFontReady(true));
    } else {
      setFontReady(true);
    }

    return () => style.remove();
  }, []);

  const buildFromSpec = useCallback((raw, genreKey = selectedGenre) => {
    const parsed = parseSpec(raw, genreKey);
    const preset = getGenrePreset(genreKey);

    const merged = settingsLocked
      ? {
          ...parsed,
          format: doc.format || parsed.format,
          lineGap: Number(doc.lineGap ?? parsed.lineGap),
          paragraphGap: Number(doc.paragraphGap ?? parsed.paragraphGap ?? 0),
          noteSize: Number(doc.noteSize ?? parsed.noteSize),
          highlightPadding: Number(doc.highlightPadding ?? parsed.highlightPadding ?? 8),
