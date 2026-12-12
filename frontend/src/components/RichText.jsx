// Shows text with @mentions in bold colour. mentions: [{ id, name }]
export default function RichText({ text = "", mentions = [] }) {
  if (!mentions.length) return text;
  const names = [...new Set(mentions.map((m) => m.name))].sort((a, b) => b.length - a.length);
  const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = text.split(new RegExp(`(@(?:${escaped.join("|")}))`, "g"));
  return parts.map((part, i) =>
    part.startsWith("@") && names.includes(part.slice(1)) ? (
      <span key={i} className="mention">
        {part}
      </span>
    ) : (
      part
    )
  );
}