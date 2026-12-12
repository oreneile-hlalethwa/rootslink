import { useRef, useState } from "react";
import { BadgeCheck } from "lucide-react";
import Avatar from "./Avatar.jsx";
import useUserSearch from "../hooks/useUserSearch.js";

// Text box where typing @ and a name shows matching people to tag.
// value/onChange as usual; mentions/onMentionsChange keep the list of tagged people [{ id, name }].
export default function MentionInput({ value, onChange, mentions, onMentionsChange, multiline = false, placeholder, ...rest }) {
  const ref = useRef(null);
  const [query, setQuery] = useState(null); // text after @, or null when not tagging
  const { results } = useUserSearch(query);

  function findQuery(text, cursor) {
    const before = text.slice(0, cursor);
    const match = /@([^@\n]{0,30})$/.exec(before);
    if (!match) return null;
    // Stop suggesting once the text after @ already matches a tagged name plus a space
    if (mentions.some((m) => match[1].startsWith(m.name + " "))) return null;
    return match[1];
  }

  function handleChange(e) {
    onChange(e.target.value);
    setQuery(findQuery(e.target.value, e.target.selectionStart));
  }

  function pick(user) {
    const el = ref.current;
    const cursor = el.selectionStart;
    const before = value.slice(0, cursor).replace(/@([^@\n]{0,30})$/, `@${user.full_name} `);
    const next = before + value.slice(cursor);
    onChange(next);
    if (!mentions.some((m) => m.id === user.id)) onMentionsChange([...mentions, { id: user.id, name: user.full_name }]);
    setQuery(null);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(before.length, before.length);
    });
  }

  const Field = multiline ? "textarea" : "input";

  return (
    <div className="mention-wrap">
      {query !== null && results.length > 0 && (
        <div className="mention-list" role="listbox" aria-label="People">
          {results.map((u) => (
            <button key={u.id} type="button" className="mention-option" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(u)}>
              <Avatar name={u.full_name} url={u.avatar_url} size={32} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="mention-name">
                  {u.full_name}
                  {u.verification_status === "verified" && <BadgeCheck size={14} fill="#2F5D46" color="#FFFFFF" />}
                </span>
                <span className="mention-role">{u.role === "host" ? "Host" : "Visitor"}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      <Field
        ref={ref}
        value={value}
        onChange={handleChange}
        onBlur={() => setTimeout(() => setQuery(null), 150)}
        placeholder={placeholder}
        {...rest}
      />
    </div>
  );
}

// Keeps only the tags whose @name is still in the text (the person may have deleted it)
export function activeMentions(text, mentions) {
  return mentions.filter((m) => text.includes(`@${m.name}`));
}