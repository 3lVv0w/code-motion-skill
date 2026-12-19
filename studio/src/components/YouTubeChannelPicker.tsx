import type { YouTubeChannelSummary } from "../../lib/types"

interface Props {
  channels: YouTubeChannelSummary[]
  selectedProfileId: string | undefined
  onSelect: (profileId: string) => void
}

/** Chooses which YouTube channel's videos the Channel Hub lists; hidden with one channel. */
export function YouTubeChannelPicker({ channels, selectedProfileId, onSelect }: Readonly<Props>) {
  if (channels.length < 2) return null
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }} role="group" aria-label="YouTube channel videos">
      <span style={{ fontSize: 10, color: "var(--ink-muted)", letterSpacing: "0.06em" }}>VIDEOS OF</span>
      {channels.map((c) => (
        <button
          key={c.profileId}
          type="button"
          className={`btn btn-sm ${c.profileId === selectedProfileId ? "btn-primary" : "btn-ghost"}`}
          aria-pressed={c.profileId === selectedProfileId}
          onClick={() => onSelect(c.profileId)}
        >
          {c.channelTitle || c.handle || c.profileId}
          {c.active ? " · active" : ""}
        </button>
      ))}
    </div>
  )
}
